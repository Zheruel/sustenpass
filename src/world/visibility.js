import {Matrix4,Frustum} from 'three'
import {binary} from '../assets.js'

// A small, independent WebGPU depth renderer. Compute compacts the visible
// terrain cells into an indirect draw. Only a visibility flag per tile returns to WebGL.
// If the result is late or the camera cuts, draw every candidate as usual.
const shader=`
struct View { clip:mat4x4f, eye:vec4f }
struct Box { lo:vec4f, hi:vec4f }
struct Draw { count:u32, instances:atomic<u32>, first:u32, base:u32 }
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> heights:array<i32>;
@group(0) @binding(2) var<storage,read_write> list:array<u32>;
@group(0) @binding(3) var<storage,read_write> args:array<Draw,2>;
@compute @workgroup_size(8,8)
fn compact(@builtin(global_invocation_id) id:vec3u){
 // Both grids share a snapped centre. Far cells cover four survey
 // squares and use the minimum over their entire footprint.
 let off=vec2i(id.xy)-64;
 let tier=id.z;
 let step=1<<tier;
 let base=vec2i(floor(view.eye.xz/64.))*2+192;
 let p=base+off*step;
 if(tier==1u&&all(off>=vec2i(-32))&&all(off<vec2i(32))){return;}
 if(any(p<vec2i(1))||any(p+step>=vec2i(384))){return;}
 let k=u32(p.y*384+p.x);
 let center=vec3f(f32(p.x-192)*32.+16.,f32(heights[k]),f32(p.y-192)*32.+16.);
 if(distance(center.xz,view.eye.xz)<100.){return;}
 let projected=view.clip*vec4f(center,1.);
 if(projected.w < -190.){return;}
 list[tier*16384u+atomicAdd(&args[tier].instances,1u)]=k;
}
@group(0) @binding(4) var<storage,read> cells:array<u32>;
@vertex fn terrain(@builtin(vertex_index) v:u32,@builtin(instance_index) i:u32)->@builtin(position) vec4f{
 let offsets=array<u32,6>(0,1,384,1,385,384);
 let tier=v/6u;
 let root=cells[i+tier*16384u];
 let k=root+offsets[v%6u]*(1u+tier);
 var y=min(min(heights[k],heights[k-1]),min(heights[k-384],heights[k-385]));
 if(tier==1u){y=min(y,min(min(heights[root],heights[root+1]),min(heights[root+384],heights[root+385])));}
 let p=vec3f(f32(k%384u)*32.-6144.,f32(y),f32(k/384u)*32.-6144.);
 let q=view.clip*vec4f(p,1.);
 return vec4f(q.xy,q.w*q.w/12000.,q.w);
}
@group(0) @binding(5) var depth:texture_depth_2d;
@group(0) @binding(6) var<storage,read> boxes:array<Box>;
@group(0) @binding(7) var<storage,read_write> hidden:array<u32>;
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
@compute @workgroup_size(64)
fn query(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=arrayLength(&boxes)){return;}
 hidden[i]=0u;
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
 hidden[i]=1u;
}`
async function backend(tiles){
 const adapter=await navigator.gpu.requestAdapter()
 if(!adapter)return
 const device=await adapter.requestDevice()
 const source=await binary('horizon'),U=GPUBufferUsage
 const module=device.createShaderModule({code:shader})
 const compute=entryPoint=>device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})
 const [compact,terrain,query,reduce]=await Promise.all([compute('compact'),device.createRenderPipelineAsync({
  layout:'auto',vertex:{module,entryPoint:'terrain'},depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'less'}
 }),compute('query'),compute('reduce')])
 const buffer=(size,usage)=>device.createBuffer({size,usage})
 const upload=data=>{
  const b=buffer(data.byteLength,U.STORAGE|U.COPY_DST)
  device.queue.writeBuffer(b,0,data);return b
 }
 const heights=upload(Int32Array.from(new Int16Array(source)))
 const bounds=upload(new Float32Array(tiles.flatMap(({box})=>[...box.min,0,...box.max,0])))
 const camera=buffer(80,U.UNIFORM|U.COPY_DST),cells=buffer(2*128*128*4,U.STORAGE)
 const args=buffer(32,U.STORAGE|U.INDIRECT|U.COPY_DST),bytes=tiles.length*4
 const answer=buffer(bytes,U.STORAGE|U.COPY_SRC),read=buffer(bytes,U.COPY_DST|U.MAP_READ)
 const depth=device.createTexture({size:[192,108],format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView()
 const group=(pipeline,items)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
  entries:Object.entries(items).map(([k,b])=>({binding:+k,resource:b===depth?depth:{buffer:b}}))})
 const prepare=group(compact,{0:camera,1:heights,2:cells,3:args})
 const draw=group(terrain,{0:camera,1:heights,4:cells})
 const groups=buffer(48*27*4,U.STORAGE)
 const shrink=group(reduce,{5:depth,8:groups})
 const check=group(query,{0:camera,5:depth,6:bounds,7:answer,8:groups})
 return {device,async render(matrix,eye){
  device.queue.writeBuffer(camera,0,new Float32Array([...matrix.elements,...eye,1]))
  device.queue.writeBuffer(args,0,new Uint32Array([6,0,0,0,6,0,6,0]))
  const cmd=device.createCommandEncoder()
  function dispatch(pipeline,bindings,x,y=1,z=1){
   const pass=cmd.beginComputePass()
   pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);pass.dispatchWorkgroups(x,y,z);pass.end()
  }
  dispatch(compact,prepare,16,16,2)
  const pass=cmd.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}})
  pass.setPipeline(terrain);pass.setBindGroup(0,draw);pass.drawIndirect(args,0);pass.drawIndirect(args,16);pass.end()
  dispatch(reduce,shrink,6,4)
  dispatch(query,check,Math.ceil(tiles.length/64))
  cmd.copyBufferToBuffer(answer,0,read,0,bytes);device.queue.submit([cmd.finish()])
  await read.mapAsync(GPUMapMode.READ)
  const result=new Uint32Array(read.getMappedRange()).slice();read.unmap()
  return result
 }}
}
export function visibility(stage,tiles){
 const camera=stage.camera,clip=new Matrix4(),frustum=new Frustum()
 const state=stage.visibility={
  hidden:0,stands:0,backend:'webgl2',
  add(mesh,box){tiles.push({full:mesh,box,forest:true})}
 }
 let gpu,pending=false,last,tick=0
 const disable=()=>{gpu=null;last=null;state.backend='webgl2'}
 // Wait for vegetation to register its boxes before uploading the list.
 let start=navigator.gpu&&new URLSearchParams(location.search).get('gpu')==='on'
 function initialize(){
  start=false
  backend(tiles).then(b=>{
   if(!b)return
   gpu=b;state.backend='webgpu';b.device.lost.then(disable)
  }).catch(e=>{disable();console.warn('Terrain visibility unavailable',e.message)})
 }
 const excluded=[]
 state.restore=()=>{
  for(const mesh of excluded)mesh.layers.enable(0)
  excluded.length=0
 }
 return ()=>{
  if(start)initialize()
  camera.updateMatrixWorld()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(clip)

  if(gpu&&!pending&&tick++%8===0){
   pending=true
   const eye=camera.position.clone(),orientation=camera.quaternion.clone()
   // Extend the field for bounds that only partly intersect the picture.
   for(const i of [0,1,4,5,8,9,12,13])clip.elements[i]*=.69
   gpu.render(clip,eye).then(bits=>{if(gpu)last={eye,orientation,bits}}).catch(disable).finally(()=>{pending=false})
  }
  const valid=last&&last.eye.distanceToSquared(camera.position)<36&&Math.abs(last.orientation.dot(camera.quaternion))>.99
  state.hidden=state.stands=0
  for(let i=0;i<tiles.length;i++){
   const {box,full,lod,forest}=tiles[i]
   const mesh=lod?.visible?lod:full
   if(!mesh.visible||!mesh.layers.isEnabled(0))continue
   // Layer zero only. The mirror, lighting and physics need the other side.
   const hidden=valid&&last.bits[i]
   if(hidden){state.hidden++;if(forest)state.stands++}
   const show=!hidden&&frustum.intersectsBox(box)
   if(!show){
    mesh.layers.disable(0);excluded.push(mesh)
   }
  }
 }
}
