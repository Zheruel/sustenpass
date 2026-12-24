// Render identical frames with and without ground masks and visibility tests.
// Read the scene colour before temporal filtering, jitter or the film grain
// can conceal an error. CAR_URL may point at a dev or production build.
import {test} from '../browser.mjs'
import assert from 'node:assert/strict'

await test(async(page,errors)=>{
 await page.evaluate(()=>{
  const g=susten
  g.freeze=true
  g.game.awake(true)
  g.stage.fit.hold=true
  g.stage.economy(0)
  g.stage.renderer.setSize(1920,1080,false)
 })
 const stations=[[386,2,1],[493,0,-1],[740,0,1],[2901,0,1],[5140,0,1],[11005,1,-1],[11038,0,1],[11074,2,-1],[14500,2,-1],[16010,0,-1]]
 for(const [s,mode,direction] of stations){
  const stats=await page.evaluate(async({s,mode,direction})=>{
   const g=susten,{stage:st,c}=g,{camera,scene,meadow,renderer}=st
   g.mode=mode
   g.pilotOn=true
   g.jump(s,direction,18)
   g.simulate(2)
   await st.ortho.ready()
   for(let i=0;i<8;i++)g.simulate(2)
   await meadow.planted
   const mask=meadow.grown,target=st.optics.main
   if(mask?.revision!==meadow.revision)throw Error('Missing ground readback')
   function frame(ground,rocks,flowers=false){
    st.rocks.enabled=rocks
    st.flowers.enabled=flowers
    meadow.grown=ground
    meadow.update(c)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    const triangles=renderer.info.render.triangles
    renderer.setRenderTarget(null)
    const Buffer=st.optics.hdr?Uint16Array:Uint8Array
    const pixels=new Buffer(target.width*target.height*4)
    renderer.readRenderTargetPixels(target,0,0,target.width,target.height,pixels)
    if(!pixels.some(x=>x))throw Error('Empty image')
    return {pixels,triangles}
   }
   const all=frame(null,false),planted=frame(mask,false),visible=frame(mask,true)
   const windows=frame(mask,true,true)
   let plants=0,stones=0,flowers=0
   for(let i=0;i<all.pixels.length;i++){
    plants+=all.pixels[i]!==planted.pixels[i]
    stones+=planted.pixels[i]!==visible.pixels[i]
    flowers+=visible.pixels[i]!==windows.pixels[i]
   }
   return {plants,stones,flowers,saved:all.triangles-planted.triangles,savedFlowers:visible.triangles-windows.triangles,
    savedRocks:planted.triangles-visible.triangles,error:renderer.getContext().getError()}
  },{s,mode,direction})
  assert.equal(stats.error,0)
  assert.equal(stats.plants,0,'A visible plant was culled at '+s+' m')
  assert.equal(stats.stones,0,'A visible rock was culled at '+s+' m')
  assert.equal(stats.flowers,0,'A visible window box was culled at '+s+' m')
  if(s===386||s===493)assert.ok(stats.savedFlowers>50000)
  if(s===11038||s===11074)assert.ok(stats.savedRocks>100000)
  assert.ok(stats.saved>0)
  console.log(s,stats)
 }
 assert.deepEqual(errors,[])
})
