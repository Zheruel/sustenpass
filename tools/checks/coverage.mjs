// Look for asphalt moving with the car, directly under the bumper. The
// third channel of the resolved motion target identifies the player.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
await test(async(page,errors)=>{
 const results=await page.evaluate(async()=>{
  const {stage:t,game:g}=susten,r=t.renderer,gl=r.getContext()
  susten.freeze=true;g.awake(true);t.economy(0);g.mode=0
  if(!t.optics.hdr)return []
  const runs=[]
  for(const native of [true,false]){
   t.fit.hold=native
   if(native)r.setSize(1920,1080,false)
   else t.fit.put(8)
   for(const [s,mood] of [[395,'morning'],[840,'morning'],[5340,'mist'],[14390,'golden']]){
    await t.mood(mood);g.garage.light=g.moodNow=mood
    g.jump(s,1,25,g.line[s]);g.pilotOn=true;g.frame(.016);await t.ortho.ready()
    let asphalt=0,body=0,edge=0
    for(let i=1;i<=53;i++){
     susten.simulate(3)
     if(![14,31,53].includes(i))continue
     const h=t.optics.history,w=h.width,x=Math.floor(.33*w),wide=Math.floor(.34*w),tall=Math.floor(.054*h.height)
     const pixels=new Float32Array(wide*tall*4)
     // On a descending bend the diffuser enters this strip. Exclude only
     // actual opaque coverage within two input texels (jitter and nearest
     // depth dilation). Read it separately from the original scene target.
     const raw=t.optics.main,scale=raw.width/w,ox=Math.floor(x*scale)-3,oy=Math.floor(.05*raw.height)-3
     const rw=Math.ceil(wide*scale)+7,rh=Math.ceil(tall*scale)+7
     const colour=new Float32Array(rw*rh*4)
     r.setRenderTarget(raw)
     gl.readPixels(ox,oy,rw,rh,gl.RGBA,gl.FLOAT,colour)
     r.setRenderTarget(h);gl.readBuffer(gl.COLOR_ATTACHMENT1)
     const visible=j=>{
      const px=Math.floor((x+j%wide+.5)*scale)-ox
      const py=Math.floor((Math.floor(.05*h.height)+Math.floor(j/wide)+.5)*scale)-oy
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
       if(colour[((py+dy)*rw+px+dx)*4+3]<-.25)return true
      return false
     }
     const coverage=y=>{
      gl.readPixels(x,Math.floor(y*h.height),wide,tall,gl.RGBA,gl.FLOAT,pixels)
      let n=0
      for(let j=2;j<pixels.length;j+=4)if(pixels[j]>.8){
       if(y===.05&&visible((j-2)/4))edge++
       else n++
      }
      return n
     }
     asphalt+=coverage(.05);body+=coverage(.246)
     gl.readBuffer(gl.COLOR_ATTACHMENT0);r.setRenderTarget(null)
    }
    runs.push({s,input:t.optics.main.width,output:t.optics.history.width,asphalt,edge,body,gl:gl.getError()})
   }
  }
  return runs
 })
 if(!results.length)console.log('HDR temporal resolve unavailable')
 for(const r of results)console.log(JSON.stringify(r))
 for(const r of results){
  assert.equal(r.gl,0);assert.ok(r.body>1000);assert.equal(r.asphalt,0)
 }
 assert.deepEqual(errors,[])
},{viewport:{width:2560,height:1440,deviceScaleFactor:1},url:process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href})
