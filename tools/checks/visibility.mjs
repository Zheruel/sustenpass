// Exercise actual asynchronous results. A backend label alone cannot catch
// invalid bind groups, an empty draw command or a failed readback.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const mode=process.env.GPU||'on'
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href+'?gpu='+mode
await test(async(page,errors)=>{
 await page.evaluate(async()=>{
  susten.freeze=true;susten.game.awake(true);await susten.stage.detail.ready
 })
 for(const [station,view] of [[840,0],[3480,2],[4040,1],[11000,2],[14390,0]]){
  const stats=await page.evaluate(async({station,view,mode})=>{
   const {stage:t,game:g}=susten,s=t.visibility
   g.mode=view;g.jump(station,1,25,g.line[station]);g.pilotOn=true
   g.frame(.016)
   const cutHidden=s.hidden
   await t.ortho.ready()
   const before=s.completed,used=s.applied
   let hidden=0
   for(let i=0;i<60;i++){
    susten.simulate(1)
    hidden=Math.max(hidden,s.hidden)
    if(i>=16&&(mode==='off'||s.completed>before&&s.applied>used))break
    await new Promise(resolve=>requestAnimationFrame(resolve))
   }
   // Freeze all uniforms and the actual projection. Compare raw HDR
   // renders before any temporal filter can mask missing geometry.
   const r=t.renderer,out=t.optics.main
   function snapshot(cull){
    r.setRenderTarget(out)
    try{
     if(cull)t.cullLand()
     r.render(t.scene,t.camera)
     const pixels=t.optics.hdr?new Uint16Array(out.width*out.height*4):new Uint8Array(out.width*out.height*4)
     r.readRenderTargetPixels(out,0,0,out.width,out.height,pixels)
     return pixels
    }finally{
     if(cull)s.restore()
     r.setRenderTarget(null)
    }
   }
   const ref=snapshot(false),candidate=snapshot(true)
   if(!ref.some(Boolean))throw Error('Empty frame')
   let changed=0
   for(let i=0;i<ref.length;i+=4){
    if(ref[i]!==candidate[i]||ref[i+1]!==candidate[i+1]||ref[i+2]!==candidate[i+2])changed++
   }
   return {station,changed,pixels:out.width*out.height,backend:s.backend,completed:s.completed-before,used:s.applied-used,patches:s.patches,hidden,cutHidden,gl:t.renderer.getContext().getError()}
  },{station,view,mode})
  console.log(JSON.stringify(stats))
  assert.equal(stats.changed,0)
  assert.equal(stats.cutHidden,0)
  assert.equal(stats.gl,0)
  if(mode==='on'){
   assert.equal(stats.backend,'webgpu')
   assert.ok(stats.completed&&stats.used&&stats.patches>0&&stats.patches<=1792)
  }else{
   assert.equal(stats.backend,'webgl2')
   assert.equal(stats.completed+stats.used+stats.hidden,0)
  }
 }
 assert.deepEqual(errors,[])
},{url})
