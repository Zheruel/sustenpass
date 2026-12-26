import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

// Sample actual transforms, temporal history and the car's reflection
// weight, including the first frame after each cut, at fixed simulation dt.
await test(async(page,errors)=>{
 const results=await page.evaluate(async()=>{
  const {stage:t,game:g}=susten,{camera,renderer,optics:o}=t
  susten.freeze=true;t.fit.hold=true;t.economy(0);g.awake(true)
  renderer.setSize(1600,900,false)
  const runs=[]
  for(const [s,mode,speed] of [[820,0,33],[3480,2,23],[5210,1,18],[14300,0,38]]){
   g.mode=mode;g.jump(s,1,speed,g.line[s]);g.pilotOn=true
   g.frame(1/60)
   const {retention,shutter}=o.u,refl=t.kit.uniforms.screenWeight
   const cut=[retention.value,shutter.value,refl.value]
   await t.ortho.ready()
   const p=camera.position.clone(),q=camera.quaternion.clone()
   let maxStep=0,maxAngle=0,history=0
   for(let j=0;j<90;j++){
    susten.simulate(3)
    maxStep=Math.max(maxStep,p.distanceTo(camera.position))
    maxAngle=Math.max(maxAngle,q.angleTo(camera.quaternion))
    if(retention.value>0)history++
    p.copy(camera.position);q.copy(camera.quaternion)
   }
   runs.push({s,mode,cut,maxStep,maxAngle,history,hdr:o.hdr,blur:shutter.value,reflection:refl.value,gl:renderer.getContext().getError()})
  }
  return runs
 })
 for(const r of results){
  console.log(JSON.stringify(r))
  assert.deepEqual(r.cut,[0,0,0]);assert.equal(r.gl,0)
  assert.ok(r.maxStep<2&&r.maxAngle<.1)
  if(r.hdr){
   assert.equal(r.history,90)
   assert.ok(r.blur>0&&r.blur<=.76)
   if(r.mode===0)assert.ok(r.reflection>0)
  }
 }
 assert.deepEqual(errors,[])
},{url:process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href})
