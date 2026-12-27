import {binary} from '../assets.js'

// A single indexed meshlet template spans 16 survey cells. The GPU picks
// patches from both resolution rings and fills one indexed indirect command.
export function patchIndices(){
 const data=new Uint16Array(96)
 for(let z=0,i=0;z<4;z++)for(let x=0;x<4;x++){
  const k=z*5+x
  data.set([k,k+1,k+5,k+1,k+6,k+5],i);i+=6
 }
 return data
}

const shader=`
struct View { clip:mat4x4f, eye:vec4f }
struct Box { lo:vec4f, hi:vec4f }
struct Draw { count:u32, instances:atomic<u32>, first:u32, base:i32, offset:u32 }
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> heights:array<i32>;
@group(0) @binding(2) var<storage,read_write> list:array<u32>;
@group(0) @binding(3) var<storage,read_write> args:Draw;
@compute @workgroup_size(8,8)
fn compact(@builtin(global_invocation_id) id:vec3u){
 let off=vec2i(id.xy)-16;
 let tier=id.z;
 let step=1<<tier;
 let base=vec2i(floor(view.eye.xz/128.))*4+192;
 let p=base+off*4*step;
 if(tier==1u&&all(off>=vec2i(-8))&&all(off<vec2i(8))){return;}
 if(any(p<vec2i(2))||any(p+4*step>=vec2i(382))){return;}
 let width=f32(step)*128.;
 let corner=vec2f(p-192)*32.;
 // A partial patch must never become an occluder under the vehicle.
 if(distance(clamp(view.eye.xz,corner,corner+width),view.eye.xz)<100.){return;}
 let center=vec3f(corner.x+width*.5,2000.,corner.y+width*.5);
 let clip=view.clip*vec4f(center,1.);
 let extent=abs(view.clip[0])*width*.5+abs(view.clip[2])*width*.5+abs(view.clip[1])*2400.;
 if(clip.w+extent.w<=0.||any(abs(clip.xy)>clip.w+extent.w+extent.xy)){return;}
 list[atomicAdd(&args.instances,1u)]=u32(p.y*384+p.x)|(tier<<31u);
}
@group(0) @binding(4) var<storage,read> cells:array<u32>;
@vertex fn terrain(@builtin(vertex_index) v:u32,@builtin(instance_index) i:u32)->@builtin(position) vec4f{
 let cell=cells[i];
 let step=1u+(cell>>31u);
 let k=(cell&0x7fffffffu)+(v%5u+v/5u*384u)*step;
 // At a shared vertex take the lowest cell on all four sides. A coarse
 // vertex bounds all 16 fine cells rather than just the current quad.
 var y=heights[k];
 for(var z=0u;z<2u*step;z++){
  for(var x=0u;x<2u*step;x++){
   y=min(y,heights[k+(step-1u)*385u-z*384u-x]);
  }
 }
 let p=vec3f(f32(k%384u)*32.-6144.,f32(y),f32(k/384u)*32.-6144.);
 let q=view.clip*vec4f(p,1.);
 return vec4f(q.xy,q.w*q.w/12000.,q.w);
}
@group(0) @binding(5) var depth:texture_depth_2d;
@group(0) @binding(6) var<storage,read> boxes:array<Box>;
@group(0) @binding(7) var<storage,read_write> hidden:array<atomic<u32>>;
// Second level of a max-depth hierarchy. A hole (depth 1) propagates
// to the parent. Fully covered blocks can be checked in one read.
@group(0) @binding(8) var<storage,read_write> groups:array<f32>;
@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=48u||id.y>=27u){return;}
 var d=0.;
 for(var y=0;y<4;y++){
  for(var x=0;x<4;x++){
   d=max(d,textureLoad(depth,vec2i(id.xy)*4+vec2i(x,y),0));
  }
 }
 groups[id.y*48+id.x]=d;
}
// Round up odd rows. The last parent only covers the remaining children.
fn parent(xy:vec2u,base:u32,width:u32,height:u32,next:u32){
 if(any(xy*2u>=vec2u(width,height))){return;}
 let i=base+xy.y*2u*width+xy.x*2u;
 let j=select(i,i+width,xy.y*2u+1u<height);
 groups[next+xy.y*(width/2u)+xy.x]=max(max(groups[i],groups[i+1u]),max(groups[j],groups[j+1u]));
}
@compute @workgroup_size(8,8)
fn level8(@builtin(global_invocation_id) id:vec3u){parent(id.xy,0u,48u,27u,1296u);}
@compute @workgroup_size(8,8)
fn level16(@builtin(global_invocation_id) id:vec3u){parent(id.xy,1296u,24u,14u,1632u);}
@compute @workgroup_size(8,8)
fn level32(@builtin(global_invocation_id) id:vec3u){parent(id.xy,1632u,12u,7u,1716u);}
@compute @workgroup_size(64)
fn query(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=arrayLength(&boxes)){return;}

 let box=boxes[i];var lo=vec2f(2.);var hi=-lo;var closest=12000.;
 for(var j=0u;j<8u;j++){
  let p=select(box.lo.xyz,box.hi.xyz,(vec3u(j)&vec3u(1,2,4))!=vec3u(0));
  let q=view.clip*vec4f(p,1.);
  if(q.w<320.){return;}
  closest=min(closest,q.w);
  let uv=q.xy/q.w*vec2f(.5,-.5)+.5;
  lo=min(lo,uv);hi=max(hi,uv);
 }
 // Test the entire padded rectangle. Any hole means visible.
 let size=vec2i(textureDimensions(depth));
 let start=vec2i(floor(lo*vec2f(size)))-3;
 let end=vec2i(ceil(hi*vec2f(size)))+3;
 if(any(start<vec2i(0))||any(end>=size)){return;}
 for(var y=start.y/4;y<=end.y/4;y++){
  for(var x=start.x/4;x<=end.x/4;x++){
   // Skip a span only if even its farthest depth hides the entire box.
   if(groups[1716+(y/8)*6+x/8]*12000.+55.<closest){x=x|7;continue;}
   if(groups[1632+(y/4)*12+x/4]*12000.+55.<closest){x=x|3;continue;}
   if(groups[1296+(y/2)*24+x/2]*12000.+55.<closest){x=x|1;continue;}
   if(groups[y*48+x]*12000.+55.<closest){continue;}
   let a=vec2i(x,y)*4;
   if(all(a>=start)&&all(a+3<=end)){return;}
   for(var iy=max(a.y,start.y);iy<=min(a.y+3,end.y);iy++){
    for(var ix=max(a.x,start.x);ix<=min(a.x+3,end.x);ix++){
     if(textureLoad(depth,vec2i(ix,iy),0)*12000.+55.>=closest){return;}
    }
   }
  }
 }
 atomicOr(&hidden[i>>5u],1u<<(i&31u));
}`
export async function backend(tiles){
 const adapter=await navigator.gpu.requestAdapter()
 if(!adapter)return
 const device=await adapter.requestDevice()
 const source=await binary('horizon'),U=GPUBufferUsage
 device.pushErrorScope('validation')
 const module=device.createShaderModule({code:shader})
 const compute=entryPoint=>device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})
 const [compact,terrain,query,reduce,...levels]=await Promise.all([compute('compact'),device.createRenderPipelineAsync({
  layout:'auto',vertex:{module,entryPoint:'terrain'},depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'less'}
 }),compute('query'),compute('reduce'),...['level8','level16','level32'].map(compute)])
 const buffer=(size,usage)=>device.createBuffer({size,usage})
 const upload=data=>{
  const b=buffer(data.byteLength,U.STORAGE|U.COPY_DST)
  device.queue.writeBuffer(b,0,data);return b
 }
 const heights=upload(Int32Array.from(new Int16Array(source)))
 const bounds=upload(new Float32Array(tiles.flatMap(({box})=>[...box.min,0,...box.max,0])))
 const camera=buffer(80,U.UNIFORM|U.COPY_DST),cells=buffer(2*32*32*4,U.STORAGE)
 const pattern=patchIndices(),index=buffer(pattern.byteLength,U.INDEX|U.COPY_DST)
 device.queue.writeBuffer(index,0,pattern)
 const args=buffer(20,U.STORAGE|U.INDIRECT|U.COPY_DST|U.COPY_SRC),bytes=Math.ceil(tiles.length/32)*4
 const answer=buffer(bytes,U.STORAGE|U.COPY_SRC|U.COPY_DST),read=buffer(bytes+4,U.COPY_DST|U.MAP_READ)
 const depth=device.createTexture({size:[192,108],format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView()
 const group=(pipeline,items)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
  entries:Object.entries(items).map(([k,b])=>({binding:+k,resource:b===depth?depth:{buffer:b}}))})
 const prepare=group(compact,{0:camera,2:cells,3:args})
 const draw=group(terrain,{0:camera,1:heights,4:cells})
 const groups=buffer((48*27+24*14+12*7+6*4)*4,U.STORAGE)
 const shrink=group(reduce,{5:depth,8:groups})
 const parents=levels.map(level=>group(level,{8:groups}))
 const check=group(query,{0:camera,5:depth,6:bounds,7:answer,8:groups})
 const error=await device.popErrorScope()
 if(error){device.destroy();throw Error(error.message)}
 return {device,async render(matrix,eye){
  device.queue.writeBuffer(camera,0,new Float32Array([...matrix.elements,...eye,1]))
  device.queue.writeBuffer(args,0,new Uint32Array([pattern.length,0,0,0,0]))
  const cmd=device.createCommandEncoder()
  function dispatch(pipeline,bindings,x,y=1,z=1){
   const pass=cmd.beginComputePass()
   pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);pass.dispatchWorkgroups(x,y,z);pass.end()
  }
  cmd.clearBuffer(answer)
  dispatch(compact,prepare,4,4,2)
  const pass=cmd.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}})
  pass.setPipeline(terrain);pass.setBindGroup(0,draw);pass.setIndexBuffer(index,'uint16');pass.drawIndexedIndirect(args,0);pass.end()
  dispatch(reduce,shrink,6,4)
  levels.forEach((level,i)=>dispatch(level,parents[i],[3,2,1][i],[2,1,1][i]))
  dispatch(query,check,Math.ceil(tiles.length/64))
  cmd.copyBufferToBuffer(args,4,read,bytes,4)
  cmd.copyBufferToBuffer(answer,0,read,0,bytes);device.queue.submit([cmd.finish()])
  await read.mapAsync(GPUMapMode.READ)
  const result=new Uint32Array(read.getMappedRange()).slice();read.unmap()
  return result
 }}
}
