// Run against a packaged build. Keep all probes out of the shipping renderer.
// node tools/gpu-profile.mjs [dist] [report.json]   SCALE=1 uses reconstruction.
import {test} from './browser.mjs'
import {RedFormat} from 'three'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const cases=[[840,0],[3480,2],[5340,0],[11000,2],[14390,0],[395,0]]
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href
const frames=Number(process.env.FRAMES||24)
assert.ok(Number.isInteger(frames)&&frames>=12&&frames<=600)
const scale=process.env.SCALE==='1'
await test(async(page,errors)=>{
 const info=await page.evaluate(async scale=>{
  const {stage:s,game:g}=susten,r=s.renderer,gl=r.getContext()
  susten.freeze=true;g.awake(true);await s.detail.ready
  s.fit.rate=120;s.fit.pace=()=>{};s.fit.put(scale?10:7)
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),
   timer:!!timer,output:r.domElement.width,scale}
 },scale)
 const report={info,frames,scenes:[]}
 console.log(info)
 for(const [station,mode] of cases){
  const scene=await page.evaluate(async({station,mode,frames,red})=>{
   const {stage:s,game:g}=susten,r=s.renderer,o=s.optics,gl=r.getContext()
   const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const pixel=new Uint8Array(4),buffers=new Map()
   const flush=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)}
   const next=()=>new Promise(done=>setTimeout(done,4))
   const step=()=>susten.simulate(1)
   const setup=()=>{
    g.mode=mode;g.jump(station,1,25,g.line[station]);g.pilotOn=true
    for(let i=0;i<24;i++)step()
    flush()
   }
   setup();await s.ortho.ready();g.frame(0);await s.meadow.planted;setup()
   const pending=[],dropped={disjoint:0,timeout:0,invalid:0}
   const measure=(record,fn)=>{
    const q=ext&&gl.createQuery()
    // On ANGLE/Metal back-to-back elapsed queries can include previous
    // encoders. Drain the actual attachment on both sides, outside the
    // interval. These isolated latencies are diagnostic, never additive.
    const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)
    const format=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT)
    if(!buffers.has(type))buffers.set(type,type===gl.FLOAT?new Float32Array(4):type===gl.UNSIGNED_BYTE?pixel:type===gl.HALF_FLOAT?new Uint16Array(4):new Uint32Array(4))
    const buf=buffers.get(type)
    const barrier=()=>gl.readPixels(0,0,1,1,format,type,buf)
    barrier()
    if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    const start=performance.now()
    try{return fn()}finally{
     record.cpu=performance.now()-start
     if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push([q,record])}
     barrier();record.wall=performance.now()-start
    }
   }
   // WebGL exposes completed queries only after returning to the event loop.
   // Drain small batches, reject clock changes, never read an unfinished query.
   async function drain(){
    if(!pending.length)return
    gl.flush()
    const until=performance.now()+2000
    while(pending.length){
     await next()
     const ready=gl.getQueryParameter(pending.at(-1)[0],gl.QUERY_RESULT_AVAILABLE)
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
     if(!disjoint&&!ready&&performance.now()<until)continue
     for(const [q,record] of pending){
      if(disjoint)dropped.disjoint++
      else if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))dropped.timeout++
      else{
       const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
       if(ms>=0&&Number.isFinite(ms))record.gpu=ms
       else dropped.invalid++
      }
      gl.deleteQuery(q)
     }
     pending.length=0
    }
   }
   const whole=[],batches=[],submission=[]
   // Uninstrumented throughput and whole-frame queries are separate from
   // individual passes. Query boundaries can disturb tile-based renderers.
   if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT)
   for(let i=0;i<Math.max(5,Math.ceil(frames/12));i++){
    const t=performance.now()
    for(let k=0;k<12;k++){
     const start=performance.now();step();submission.push(performance.now()-start)
    }
    flush();batches.push((performance.now()-t)/12)
   }
   setup()
   for(let i=0;i<frames;i++){
    const row={};whole.push(row);measure(row,step)
    if(i%12===11)await drain()
   }
   await drain()
   setup()
   const stages=new Map(['airLight','smoothAir','compose','integrate','bright','adapt','zones','fitLine','develop','cinema','lift'].map(k=>[o[k],k]))
   function identify(scene,camera){
    if(stages.has(scene))return stages.get(scene)
    if(camera===s.camera)return scene===s.scene?'main':'particles'
    if(camera===s.shadowCamera)return camera.layers.isEnabled(7)?'carShadow':'nearShadow'
    if(camera===s.ridgeCamera)return 'ridgeShadow'
    if(camera===s.skyward?.cam)return 'heightSurvey'
    if(camera===s.clouds.camera)return 'clouds'
    if(camera===s.air.camera)return 'atmosphere'
    if(camera===s.meadow.dummy)return 'meadow'
    if(r.getRenderTarget()?.isWebGLCubeRenderTarget)return 'paintProbe'
    if(camera.layers.isEnabled(3)||r.getRenderTarget()?.width===1024)return 'mirror'
    return 'other'
   }
   const passes={},original=r.render
   let frame=0
   r.render=function(scene,camera){
    const name=identify(scene,camera),row={frame}
    ;(passes[name]??=[]).push(row)
    measure(row,()=>original.call(this,scene,camera))
    row.calls=r.info.render.calls;row.triangles=r.info.render.triangles
   }
   try{
    for(;frame<frames;frame++){
     step()
     if(frame%6===5)await drain()
    }
    await drain()
   }finally{
    r.render=original
    for(const [q] of pending)gl.deleteQuery(q)
   }
   // Count a separate main view so the per-draw hook never changes a timing.
   const draws={},direct=r.renderBufferDirect
   r.renderBufferDirect=function(camera,scene,geometry,mat,obj,group){
    const n=r.info.render.triangles
    direct.apply(this,arguments)
    if(camera!==s.camera||scene!==s.scene)return
    const a=geometry.attributes,d=obj.userData
    const name=d.land?'terrain':d.meadow?'meadow':a.driven?'asphalt':a.kind?'GT3':
     d.roadStyle!=null?'road '+d.roadStyle:a.shelter&&a.origin?'stands':a.iMood?'forest':a.waterline?'stream':
     mat.defines?.NEARBY?'branches':(obj.name||Object.keys(a).join('/'))
    const entry=draws[name]??={calls:0,triangles:0}
    entry.calls++;entry.triangles+=r.info.render.triangles-n
   }
   try{step()}finally{r.renderBufferDirect=direct}
   // Logical allocation only. Driver padding, depth and compression are excluded.
   const targets=[s.shadowTarget,s.ridgeTarget,s.shadowCache?.map,s.skyward?.target].filter(Boolean)
   const shadowColourBytes=targets.reduce((n,t)=>n+t.width*t.height*(t.texture.format===red?1:4),0)
   return {station,mode,input:o.main.width,backend:s.visibility.backend,whole,batches,submission,draws,passes,dropped,
    resources:{...r.info.memory,shadowColourBytes,programs:r.info.programs.length},error:gl.getError()}
  },{station,mode,frames,red:RedFormat})
  const round=v=>v==null?null:+v.toFixed(3)
  const pct=(a,p)=>round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*p)-1])
  const gpu=a=>a.map(v=>v.gpu).filter(Number.isFinite)
  const summary={}
  for(const [name,rows] of Object.entries(scene.passes)){
   const sum=k=>rows.reduce((n,r)=>n+r[k],0)
   summary[name]={renders:rows.length,calls:round(sum('calls')/frames),triangles:Math.round(sum('triangles')/frames),
    cpuPerFrame:round(sum('cpu')/frames),gpuDraw:pct(gpu(rows),.5),
    p95Draw:pct(gpu(rows),.95),samples:gpu(rows).length}
  }
  scene.summary=summary
  scene.cost={submit:pct(scene.submission,.5),submit95:pct(scene.submission,.95),gpu:pct(gpu(scene.whole),.5),gpu95:pct(gpu(scene.whole),.95),batch:pct(scene.batches,.5)}
  console.log(station,scene.input,scene.cost,scene.dropped)
  console.table(summary)
  assert.equal(scene.error,0);assert.ok(summary.main?.renders===frames&&summary.develop?.renders===frames)
  report.scenes.push(scene)
 }
 assert.deepEqual(errors,[])
 if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report)+'\n')
},{url,warm:1500})
