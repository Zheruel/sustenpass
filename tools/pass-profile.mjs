// Fixed 1080p samples over the entire route. Use an asynchronous hardware
// timer where available and a separate blocking readback for end-to-end cost.
import {test} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
await test(async(page,errors)=>{
 const report=await page.evaluate(async()=>{
  const {stage:s,game:g}=susten,r=s.renderer,gl=r.getContext()
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const sync=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))}
  susten.freeze=true;g.awake(true);s.fit.hold=true;s.economy(0);r.setSize(1920,1080,false)
  const data=[],median=a=>a.sort((x,y)=>x-y)[a.length>>1]
  const at=[300,840,1500,2400,3480,4040,5200,6200,7400,8100,9100,9850,10940,11800,12350,13200,14400,15100,16000,16600]
  for(const station of at){
   g.mode=station===3480||station===9100||station===10940?2:0
   g.jump(station,1,22,g.line[station]);g.pilotOn=true;g.frame(.016);await s.ortho.ready()
   g.frame(0);await s.meadow.planted;for(let j=0;j<12;j++)g.frame(.016)
   sync()
   const cpu=[],total=[],gpu=[],queries=[]
   for(let j=0;j<9;j++){
    const q=timer&&gl.createQuery()
    if(q){queries.push(q);gl.beginQuery(timer.TIME_ELAPSED_EXT,q)}
    const t=performance.now()
    susten.simulate(3)
    cpu.push(performance.now()-t)
    if(q)gl.endQuery(timer.TIME_ELAPSED_EXT)
    sync();total.push(performance.now()-t)
   }
   // Timer results may arrive several browser turns after readPixels on Metal.
   if(queries.length){
    gl.flush()
    const until=performance.now()+2000
    while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)&&performance.now()<until)
     await new Promise(done=>setTimeout(done,4))
   }
   const disjoint=timer&&gl.getParameter(timer.GPU_DISJOINT_EXT)
   for(const q of queries){
    if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
    gl.deleteQuery(q)
   }
   const {calls,triangles}=s.optics.stats
   data.push({station,calls,triangles,cpu:+median(cpu).toFixed(2),gpu:gpu.length?+median(gpu).toFixed(2):null,synced:+median(total).toFixed(2)})
  }
  return {data,timer:!!timer,error:gl.getError(),end:g.road.end}
 })
 console.table(report.data);console.log(JSON.stringify(report))
 assert.equal(report.error,0);assert.deepEqual(errors,[])
},{url:pathToFileURL(process.cwd()+'/'+(process.argv[2]||'dist')+'/index.html').href,warm:2200})
