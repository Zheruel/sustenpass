import {test} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

// The mirror atlas stores only opaque bodywork and a transparent clear.
// Every coloured texel must block the background road behind the car.
const out=process.argv[2]||'.tmp/mirrors'
mkdirSync(out,{recursive:true})
await test(async(page,errors)=>{
 const results=[]
 for(const [s,mood] of [[3480,'morning'],[11000,'golden']]){
  const result=await page.evaluate(async({s,mood})=>{
   const {stage:t,game:g}=susten,r=t.renderer
   susten.freeze=true;t.fit.hold=true;t.economy(0);g.awake(true);g.garage.light=mood
   await t.mood(mood);g.moodNow=mood;g.mode=2;g.jump(s,1,25,g.line[s]);g.pilotOn=true
   r.setSize(1920,1080,false);g.frame(1/60);await t.ortho.ready()
   g.frame(0);await t.meadow.planted
   for(let i=0;i<31;i++)susten.simulate(3)
   const target=t.reflections.nearMirror.value.renderTarget
   const {width:w,height:h}=target,data=new Uint8Array(w*h*4)
   r.readRenderTargetPixels(target,0,0,w,h,data)
   const panels=[0,0,0]
   let transparent=0,clear=0
   for(let i=0;i<data.length;i+=4){
    const x=(i/4)%w
    if(data[i+3]===255)panels[x<256?0:x<768?1:2]++
    else if(data[i]||data[i+1]||data[i+2])transparent++
    else clear++
   }
   return {s,panels,transparent,clear,gl:r.getContext().getError()}
  },{s,mood})
  console.log(JSON.stringify(result));results.push(result)
  await page.screenshot({path:out+'/'+s+'.png'})
 }
 for(const r of results){
  assert.equal(r.gl,0);assert.equal(r.transparent,0)
  assert.ok(r.panels[1]>1000&&r.clear>1000)
 }
 assert.deepEqual(errors,[])
},{url:process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href})
