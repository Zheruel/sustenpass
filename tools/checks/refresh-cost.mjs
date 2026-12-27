// Fixed 120 Hz rendering policy, independent of the test screen's refresh.
// Time batches up to a completed GPU readback, not a live FPS estimate.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const locationOf=dir=>pathToFileURL(resolve(dir,'index.html')).href
const url=locationOf(process.argv[2]||'dist')
async function prepare(page){
 await page.evaluate(async()=>{
  const {stage:t,game:g}=susten
  susten.freeze=true
  t.fit.rate=120;t.fit.pace=()=>{}
  g.awake(true)
  await t.detail.ready
 })
}
await test(async(current,errors)=>{
 await prepare(current)
 const builds=[['current',current]]
 // Interleave on the same GPU, reversing the order at every location.
 if(process.argv[3]){
  const prior=await current.browser().newPage()
  prior.on('pageerror',e=>errors.push(e.message))
  prior.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await prior.goto(locationOf(process.argv[3]),{waitUntil:'domcontentloaded'})
  await prior.waitForFunction(()=>window.susten,{timeout:100000})
  await prepare(prior)
  builds.push(['prior',prior])
 }
 for(const [s,mode] of [[840,0],[3480,2],[395,0],[14390,0],[11000,2],[5340,0]]){
  for(const [build,page] of builds.reverse()){
   await page.bringToFront()
   const result=await page.evaluate(async({s,mode})=>{
    const {stage:t,game:g}=susten,r=t.renderer,gl=r.getContext(),p=new Uint8Array(4)
    const flush=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)}
    const measure=step=>{
     // Match older builds which only reconstruct to 1080p on explicit request.
     if('upscale' in t.fit)t.fit.upscale=1
     t.fit.put(step)
     g.mode=mode;g.jump(s,1,25,g.line[s]);g.pilotOn=true
     for(let i=0;i<24;i++)susten.simulate(1)
     flush()
     const samples=[]
     for(let i=0;i<9;i++){
      const start=performance.now()
      for(let j=0;j<12;j++)susten.simulate(1)
      flush();samples.push((performance.now()-start)/12)
     }
     return [t.optics.main.width,t.optics.history.width,+samples.sort((a,b)=>a-b)[4].toFixed(2),t.optics.stats.triangles]
    }
    g.mode=mode;g.jump(s,1,25,g.line[s]);g.pilotOn=true;g.frame(.016);await t.ortho.ready();g.frame(.016);await t.meadow.planted
    return {s,mode,backend:t.visibility.backend,native:measure(7),scaled:measure(10),error:gl.getError()}
   },{s,mode})
   console.log(JSON.stringify({build,...result}))
   assert.deepEqual(result.native.slice(0,2),[1920,1920])
   assert.deepEqual(result.scaled.slice(0,2),[1398,1920])
   assert.equal(result.error,0)
  }
 }
 assert.deepEqual(errors,[])
},{url,warm:2200})
