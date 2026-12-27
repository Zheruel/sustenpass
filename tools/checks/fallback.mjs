// The packaged game on chips with less: half-float targets only, no float
// targets at all, and with multisampling. Needs dist.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href
const without=pattern=>page=>page.evaluateOnNewDocument(p=>{
 const P=WebGL2RenderingContext.prototype,get=P.getExtension,list=P.getSupportedExtensions,no=new RegExp(p)
 P.getExtension=function(n){return no.test(n)?null:get.call(this,n)}
 P.getSupportedExtensions=function(){return list.call(this).filter(n=>!no.test(n))}
},pattern)
for(const [name,setup,hdr,query] of [['half',without('^EXT_color_buffer_float$'),true,''],['none',without('^EXT_color_buffer_'),false,''],['msaa',null,true,'?msaa=on']])
 await test(async(page,errors)=>{
  for(const [s,mood] of [[840,'morning'],[14390,'golden']]){
   const r=await page.evaluate(async({s,mood})=>{
    const {stage:t,game:g}=susten,r=t.renderer,gl=r.getContext()
    susten.freeze=true;t.fit.hold=true;g.awake(true);await t.mood(mood);g.mode=0;g.jump(s,1,25,g.line[s]);g.pilotOn=true
    g.frame(1/60);await t.ortho.ready();g.frame(0);for(let i=0;i<8;i++)susten.simulate(2)
    // Blue has to outweigh red high in the sky of a clear morning.
    const w=r.domElement.width,h=r.domElement.height,p=new Uint8Array(w*4*8);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,h-10,w,8,gl.RGBA,gl.UNSIGNED_BYTE,p)
    let red=0,blue=0;for(let i=0;i<p.length;i+=4){red+=p[i];blue+=p[i+2]}
    return {hdr:t.optics.hdr,error:gl.getError(),red:red/w/8,blue:blue/w/8}
   },{s,mood})
   console.log(name,s,JSON.stringify(r));assert.equal(r.hdr,hdr);if(hdr)assert.equal(r.error,0);if(mood==='morning')assert.ok(r.blue>r.red)
  }
  assert.deepEqual(errors,[])
 },{url:url+query,setup,warm:600})
