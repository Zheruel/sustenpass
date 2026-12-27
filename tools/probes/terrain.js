// Standalone WebGPU colour experiment. Nothing from this file ships in the game.
// Run against the complete survey (including terrain outside the frustum).
import {partition} from '../../src/world/clusters.js'

const shader=`
struct Leaf { lo:vec3f, first:u32, hi:vec3f, count:u32 }
struct Draw { count:atomic<u32>, instances:u32, first:u32, base:i32, offset:u32 }
@group(0) @binding(0) var<uniform> clip:mat4x4f;
@group(0) @binding(1) var<storage,read> leaves:array<Leaf>;
@group(0) @binding(2) var<storage,read> source:array<u32>;
@group(0) @binding(3) var<storage,read_write> dest:array<u32>;
@group(0) @binding(4) var<storage,read_write> args:Draw;
var<workgroup> base:u32;
@compute @workgroup_size(64)
fn compact(@builtin(workgroup_id) g:vec3u,@builtin(local_invocation_index) j:u32){
 let i=g.x+256u*g.y;
 if(i>=arrayLength(&leaves)){return;}
 let leaf=leaves[i];
 let halfSize=(leaf.hi-leaf.lo)*.5;
 let q=clip*vec4f((leaf.hi+leaf.lo)*.5,1.);
 let r=abs(clip[0])*halfSize.x+abs(clip[1])*halfSize.y+abs(clip[2])*halfSize.z;
 if(any(abs(q.xyz)>q.w+r.w+r.xyz)){return;}
 if(j==0u){base=atomicAdd(&args.count,leaf.count);}
 workgroupBarrier();
 for(var k=j;k<leaf.count;k+=64u){dest[base+k]=source[leaf.first+k];}
}
struct Sample { @builtin(position) pos:vec4f, @location(0) light:f32 }
@vertex fn vertex(@location(0) p:vec4f)->Sample{
 let q=clip*vec4f(p.xyz,1.);
 return Sample(vec4f(q.xy,.5*(q.z+q.w),q.w),p.w);
}
@fragment fn colour(p:Sample)->@location(0) vec4f{
 return vec4f(vec3f(.5,.57,.45)*p.light,1.);
}`

function survey(scene){
 const tiles=[]
 let vertices=0,indices=0
 scene.traverse(m=>{
  if(!m.userData.land||m.userData.landProxy||!m.layers.isEnabled(0))return
  tiles.push(m.geometry)
  vertices+=m.geometry.attributes.position.count;indices+=m.geometry.index.count
 })
 const xyz=new Float32Array(vertices*4),faces=new Uint32Array(indices),bounds=[]
 let v=0,start=0
 for(const tile of tiles){
  const {geometry,bins}=partition(tile)
  const {position,normal}=geometry.attributes
  for(let i=0;i<position.count;i++){
   const k=(i+v)*4
   xyz[k]=position.getX(i);xyz[k+1]=position.getY(i);xyz[k+2]=position.getZ(i)
   xyz[k+3]=.25+.75*Math.max(0,.8*normal.getX(i)+.6*normal.getY(i))
  }
  for(const bin of bins)for(const leaf of bin.leaves){
   bounds.push(...leaf.box.min,start+leaf.start,...leaf.box.max,leaf.count)
  }
  for(const idx of geometry.index.array)faces[start++]=v+idx
  v+=position.count
 }
 const leaves=new Float32Array(bounds),ints=new Uint32Array(leaves.buffer)
 for(let i=3;i<bounds.length;i+=4)ints[i]=bounds[i]
 return {xyz,faces,leaves}
}

export async function inspect(){
 const {stage:t,game:g}=susten
 susten.freeze=true;g.awake(true);await t.detail.ready
 const adapter=await navigator.gpu?.requestAdapter()
 if(!adapter)throw Error('WebGPU unavailable')
 const device=await adapter.requestDevice(),U=GPUBufferUsage
 try{
  device.pushErrorScope('validation')
  const module=device.createShaderModule({code:shader})
  const compute=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'compact'}})
  const raster=await device.createRenderPipelineAsync({layout:'auto',
   vertex:{module,entryPoint:'vertex',buffers:[{arrayStride:16,attributes:[{shaderLocation:0,offset:0,format:'float32x4'}]}]},
   fragment:{module,entryPoint:'colour',targets:[{format:'rgba8unorm'}]},
   depthStencil:{depthWriteEnabled:true,depthCompare:'less',format:'depth32float'}})
  const {xyz,faces,leaves}=survey(t.scene)
  const buffer=(size,usage)=>device.createBuffer({size,usage})
  function upload(a,usage){
   const b=buffer(a.byteLength,usage|U.COPY_DST)
   device.queue.writeBuffer(b,0,a);return b
  }
  const pos=upload(xyz,U.VERTEX),src=upload(faces,U.STORAGE|U.INDEX)
  const dest=buffer(faces.byteLength,U.STORAGE|U.INDEX),boxes=upload(leaves,U.STORAGE)
  const clip=buffer(64,U.UNIFORM|U.COPY_DST),args=upload(new Uint32Array([0,1,0,0,0]),U.INDIRECT|U.STORAGE|U.COPY_SRC)
  const group=(pipeline,items)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
   entries:items.map((buffer,binding)=>({binding,resource:{buffer}}))})
  const filter=group(compute,[clip,boxes,src,dest,args]),draw=group(raster,[clip])
  const width=1920,height=1080,size=[width,height],bytes=width*height*4
  const image=device.createTexture({size,format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
  const depth=device.createTexture({size,format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT})
  const read=buffer(bytes+4,U.MAP_READ|U.COPY_DST)
  const render={colorAttachments:[{view:image.createView(),clearValue:[0,0,0,0],loadOp:'clear',storeOp:'store'}],
   depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}}
  const check=async()=>{
   const e=await device.popErrorScope()
   if(e)throw Error(e.message)
   device.pushErrorScope('validation')
  }
  await check()
  function encode(cmd,indirect){
   if(indirect){
    cmd.clearBuffer(args,0,4)
    const pass=cmd.beginComputePass()
    pass.setPipeline(compute);pass.setBindGroup(0,filter)
    pass.dispatchWorkgroups(256,Math.ceil(leaves.length/8/256));pass.end()
   }
   const pass=cmd.beginRenderPass(render)
   pass.setPipeline(raster);pass.setBindGroup(0,draw);pass.setVertexBuffer(0,pos)
   pass.setIndexBuffer(indirect?dest:src,'uint32')
   if(indirect)pass.drawIndexedIndirect(args,0)
   else pass.drawIndexed(faces.length)
   pass.end()
  }
  async function frame(indirect){
   const cmd=device.createCommandEncoder()
   encode(cmd,indirect)
   cmd.copyTextureToBuffer({texture:image},{buffer:read,bytesPerRow:width*4},size)
   cmd.copyBufferToBuffer(args,0,read,bytes,4)
   device.queue.submit([cmd.finish()])
   await check()
   await read.mapAsync(GPUMapMode.READ)
   const pixels=new Uint32Array(read.getMappedRange()).slice();read.unmap()
   return pixels
  }
  // Include compaction and queue completion, without the coverage readback.
  // Interleave after both paths have rendered the same fixed camera.
  async function costs(){
   const samples=[[],[]]
   for(let round=0;round<5;round++)for(const path of round%2?[1,0]:[0,1]){
    const begin=performance.now(),cmd=device.createCommandEncoder()
    for(let i=0;i<8;i++)encode(cmd,path)
    device.queue.submit([cmd.finish()])
    await device.queue.onSubmittedWorkDone()
    samples[path].push((performance.now()-begin)/8)
   }
   await check()
   const [directMs,indirectMs]=samples.map(rows=>+rows.sort((a,b)=>a-b)[2].toFixed(3))
   return {directMs,indirectMs}
  }
  const results=[]
  for(const s of [840,3480,5340,11000,14390]){
   g.mode=s===3480?2:0;g.jump(s,1,25,g.line[s]);g.frame(.016)
   const camera=t.camera
   camera.updateMatrixWorld()
   const matrix=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
   device.queue.writeBuffer(clip,0,new Float32Array(matrix.elements))
   const ref=await frame(false),result=await frame(true)
   let covered=0,mismatch=0
   for(let i=0;i<width*height;i++){
    if(ref[i])covered++
    if(!!ref[i]!==!!result[i])mismatch++
   }
   results.push({s,covered,mismatch,triangles:result.at(-1)/3,...await costs()})
  }
  return {meshlets:leaves.length/8,triangles:faces.length/3,geometryBytes:pos.size+src.size+dest.size+boxes.size,results}
 }finally{device.destroy()}
}
