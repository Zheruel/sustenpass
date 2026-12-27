// Fixed pose and time isolate jitter from motion. Read resolved HDR before
// film grain, lens effects and display sharpening. Report noise and contrast.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href+'?gpu=off'
await test(async(page,errors)=>{
 await page.evaluate(async()=>{
  const {stage:t,game:g}=susten
  susten.freeze=true;g.awake(true);t.fit.rate=120;t.fit.pace=()=>{}
  await t.detail.ready
 })
 for(const [s,mode] of [[351,0],[840,0],[3480,2]]){
  const rows=await page.evaluate(async({s,mode})=>{
   const {stage:t,game:g,c}=susten,r=t.renderer,o=t.optics,gl=r.getContext()
   if(!o.hdr)throw Error('HDR unavailable')
   g.mode=mode;g.jump(s,1,0,g.line[s]);g.frame(.016);await t.ortho.ready();await t.meadow.planted
   const rows=[]
   for(const step of [7,10]){
    t.fit.put(step)
    for(let i=0;i<32;i++)t.render(c,0)
    const w=1024,h=256,data=new Float32Array(w*h*4),previous=new Float32Array(w*h)
    let noise=0,detail=0,n=0
    for(let i=0;i<=16;i++){
     t.render(c,0)
     r.setRenderTarget(o.history)
     gl.readPixels(448,570,w,h,gl.RGBA,gl.FLOAT,data)
     r.setRenderTarget(null)
     for(let j=0;j<w*h;j++){
      const y=.25*data[j*4]+.5*data[j*4+1]+.25*data[j*4+2]
      if(i&&j%w){
       noise+=Math.abs(y-previous[j]);detail+=Math.abs(y-previous[j-1]);n++
      }
      previous[j]=y
     }
    }
    rows.push({s,width:o.main.width,output:o.history.width,change:noise*255/n,contrast:detail*255/n,error:gl.getError()})
   }
   return rows
  },{s,mode})
  for(const row of rows){
   console.log(JSON.stringify(row))
   assert.equal(row.output,1920);assert.equal(row.error,0)
   assert.ok(Number.isFinite(row.change)&&row.contrast>0)
  }
 }
 assert.deepEqual(errors,[])
},{url})
