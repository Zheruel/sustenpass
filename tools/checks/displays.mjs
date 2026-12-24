import {test,sleep} from '../browser.mjs'
import assert from 'node:assert/strict'

// Terrain pages upload through WebGL. Between those uploads, the 2D
// instrument surfaces must still reach the GPU with the canvas top row up.
await test(async(page,errors)=>{
 await page.keyboard.press('w');await sleep(450)
 const readings=await page.evaluate(async()=>{
   const g=susten,{car,stage}=g,{renderer:r,ortho}=stage,gl=r.getContext()
   g.freeze=true;g.mode=2
   const displays=['instrument panel','stopwatch','pcm'].flatMap(name=>
     car.body.getObjectByName(name).children.map(m=>m.material.uniforms.art.value))
   function compare(map){
     const img=map.image,{width:w,height:h}=img,ref=img.getContext('2d').getImageData(0,0,w,h).data
     const gpu=new Uint8Array(ref.length),fb=gl.createFramebuffer()
     const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
     gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,r.properties.get(map).__webglTexture,0)
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,gpu)
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
     gl.deleteFramebuffer(fb)
     let upright=0,inverted=0
     for(let i=0;i<ref.length;i+=4){
       const j=4*w*(h-1-Math.floor(i/(w*4)))+i%(w*4)
       upright+=Math.abs(gpu[j]-ref[i])
       inverted+=Math.abs(gpu[i]-ref[i])
     }
     return upright<inverted*.02
   }
   const out=[]
   for(const s of [430,5200,14400]){
     g.jump(s,1,16);g.simulate(3)
     for(const t of displays){t.needsUpdate=true;r.initTexture(t)}
     const count=ortho.count
     await ortho.ready()
     for(const t of displays){t.needsUpdate=true;r.initTexture(t)}
     const correct=displays.map(compare)
     // The printed dials stay fixed, with their two mechanical hands
     // moving independently. Exercise an exact seek as well as a shift.
     const tach=car.body.getObjectByName('tachometer needle')
     const clock=car.body.getObjectByName('chrono seconds hand')
     let aligned=true
     for(const [rpm,runtime] of [[5000,15],[9000,30],[950,0]]){
       const pose=Object.assign(Object.create(g.c),{rpm,runtime})
       car.update(pose,2)
       const a=Math.PI*(.85+1.3*rpm/10000)
       const t=2*Math.PI*(runtime/60-.25)
       aligned&&=Math.abs(tach.rotation.z+a)<1e-5&&Math.abs(Math.sin(clock.rotation.z+t))<1e-6&&Math.cos(clock.rotation.z+t)>.999
     }
     out.push({s,uploads:ortho.count-count,correct,aligned,error:gl.getError()})
   }
   return out
 })
 console.log(readings)
 assert.deepEqual(errors,[])
 assert.ok(readings.some(r=>r.uploads>0))
 for(const r of readings){
   assert.equal(r.error,0)
   assert.ok(r.aligned,'misaligned instrument hand at '+r.s+' m')
   assert.deepEqual(r.correct,[true,true,true,true],`inverted instrument texture at ${r.s} m`)
 }
})
