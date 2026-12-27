// Isolate one rigid part from camera motion, then poison the previous
// frame to check that a different object cannot leave a coloured trail.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

await test(async(page,errors)=>{
 const result=await page.evaluate(async()=>{
  const {stage:t,game:g,c}=susten,r=t.renderer,o=t.optics,gl=r.getContext()
  susten.freeze=true;t.fit.hold=true;g.awake(true);t.economy(0)
  g.mode=2;g.jump(3480,1,0,g.line[3480]);g.frame(.016)
  await t.ortho.ready();await t.meadow.planted
  for(let i=0;i<4;i++)t.render(c,0)
  const wheel=t.vehicle.getObjectByName('steering')
  const id=o.parts.findIndex(p=>p.mesh.name==='wheel')+2
  const {width:w,height:h}=o.history,data=new Float32Array(w*h*4)
  function measure(){
   t.render(c,0)
   r.setRenderTarget(o.history);gl.readBuffer(gl.COLOR_ATTACHMENT1)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data)
   gl.readBuffer(gl.COLOR_ATTACHMENT0);r.setRenderTarget(null)
   let body=0,rim=0,bodySpeed=0,rimSpeed=0,peak=0
   for(let i=0;i<data.length;i+=4){
    const speed=Math.hypot(data[i]*w,data[i+1]*h)
    peak=Math.max(peak,speed)
    if(data[i+2]===1){body++;bodySpeed+=speed}
    if(data[i+2]===id){rim++;rimSpeed+=speed}
   }
   return {rim,body,rimSpeed:rimSpeed/rim,bodySpeed:bodySpeed/body,peak}
  }
  wheel.rotation.z+=.24
  const turning=measure(),still=measure()
  // Replay the same resolve with an impossible object ID everywhere.
  // Both colours must give exactly the same result as a cut.
  function replay(red,keep){
   r.setRenderTarget(o.current)
   gl.clearBufferfv(gl.COLOR,0,new Float32Array([red,1-red,red,1]))
   gl.clearBufferfv(gl.COLOR,1,new Float32Array([0,0,42,0]))
   o.u.retention.value=keep
   r.setRenderTarget(o.history);r.render(o.integrate,o.draw)
   const image=new Float32Array(512*256*4)
   gl.readPixels(w/2-256,64,512,256,gl.RGBA,gl.FLOAT,image)
   r.setRenderTarget(null)
   return image
  }
  const clean=replay(0,0),green=replay(0,.88),pink=replay(1,.88)
  let leaks=0
  for(let i=0;i<clean.length;i++)if(clean[i]!==green[i]||clean[i]!==pink[i])leaks++
  t.camera.rotateY(.6)
  const cut=measure()
  const keep=o.u.retention.value
  // A 240 Hz display presents a frame halfway between 120 Hz physics steps.
  g.jump(3480,1,25,g.line[3480]);g.rest=0;g.frame(1/240)
  c.axleSpeeds.set([33.6,-33.6,0,17.55])
  const initial=Array.from(c.axleMotion)
  g.rest=1/240;g.frame(1/240)
  const angles=initial.map((v,i)=>g.shown.axleMotion[i]-v)
  const mutated=initial.some((v,i)=>v!==c.axleMotion[i])
  return {parts:o.parts.length,id,turning,still,leaks,cut,keep,angles,mutated,
   exposure:t.u.exposureSeconds.value,error:gl.getError()}
 })
 console.log(JSON.stringify(result))
 const {id,turning,still,cut,keep,leaks,error}=result
 assert.ok(id>1&&turning.rim>500&&turning.body>10000)
 assert.ok(turning.rimSpeed>5&&turning.bodySpeed<.1&&still.rimSpeed<.1)
 assert.equal(cut.peak,0);assert.equal(keep,0);assert.equal(leaks,0)
 assert.equal(result.mutated,false)
 for(const [i,rate] of [100,-100,0,50].entries())assert.ok(Math.abs(result.angles[i]-rate/240)<1e-8)
 assert.ok(Math.abs(result.exposure-1/480)<1e-8)
 assert.equal(error,0);assert.deepEqual(errors,[])
},{url:pathToFileURL(resolve('dist/index.html')).href+'?gpu=off'})
