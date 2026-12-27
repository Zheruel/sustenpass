// Confirm that restoring the GT3 footprint produces the same scene as
// restoring all 2048² depth texels. Exercise the replay overlooks both ways.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

await test(async(page,errors)=>{
 const result=await page.evaluate(async()=>{
  const {stage:t,game:g}=susten,r=t.renderer
  susten.freeze=true;g.awake(true);t.fit.hold=true;t.economy(0)
  const d=g.film.director,road=g.road,overlooks=[]
  d.land.step(Infinity)
  for(const s of [840,2140,4745,6030,9760,11020,11230,12430,14390,14520,15930]){
   for(const dir of [1,-1]){
    const track=Array.from({length:27},(_,i)=>{
     const p=road.at(s+dir*(i*.36*22-52))
     return {...p,yaw:p.h+(dir<0?Math.PI:0),dir,t:i*.36,u:22,l:0,dark:road.shelter(p.s)>-3}
    })
    const shot=d.still(track,'hill')
    if(shot?.vista===s)overlooks.push(dir*s)
   }
  }
  g.jump(840,1,25,g.line[840]);g.pilotOn=true;g.mode=0
  g.frame(.016);await t.ortho.ready();await t.meadow.planted
  const scene=()=>{
   const out=t.optics.main
   r.setRenderTarget(out);r.render(t.scene,t.camera)
   const pixels=new Uint16Array(out.width*out.height*4)
   r.readRenderTargetPixels(out,0,0,out.width,out.height,pixels)
   r.setRenderTarget(null)
   return pixels
  }
  const changed=[]
  for(let i=0;i<32&&changed.length<4;i++){
   susten.simulate(3)
   const cache=t.shadowCache
   if(cache.age<2)continue
   const patch=scene()
   cache.patch.min.set(0,0);cache.patch.max.set(2048,2048)
   t.shadows(t.shadowCamera,t.shadowTarget,t.u.shadowProj.value,11)
   const reference=scene()
   if(!reference.some(Boolean))throw Error('Empty shadow comparison')
   let mismatch=0
   for(let j=0;j<patch.length;j++)if(patch[j]!==reference[j])mismatch++
   changed.push(mismatch)
  }
  // Compile and draw the replay-only iris without depending on which
  // shot the director chooses for the test drive.
  t.lens={mm:200,stop:2.8,focus:18}
  try{susten.simulate(3)}finally{t.lens=null}
  t.fx.heat=[.9,.5]
  t.optics.haze(t,{u:8})
  const hot=t.optics.u.brakeHaze.value
  t.optics.haze(t,{u:40})
  return {overlooks,changed,hot,cooled:t.optics.u.brakeHaze.value,gl:r.getContext().getError()}
 })
 console.log(JSON.stringify(result))
 assert.equal(result.gl,0)
 assert.deepEqual(result.changed,[0,0,0,0])
 assert.ok(result.overlooks.some(s=>s>0)&&result.overlooks.some(s=>s<0))
 assert.ok(result.hot>0&&result.cooled===0)
 assert.deepEqual(errors,[])
},{url:pathToFileURL(resolve('dist/index.html')).href,viewport:{width:960,height:540,deviceScaleFactor:1}})
