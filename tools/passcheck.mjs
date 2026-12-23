import {test} from './browser.mjs'
// Compare render costs using a synchronous read at the end of each batch.
// The image stays fixed. All temporary overrides live only in this test tab.
await test(async page=>{
 await page.keyboard.press('p')
 for(const station of [3480,2600,5400]){
 const samples=await page.evaluate(async s=>{
  const g=susten
  g.freeze=true;g.mode=0;g.pilotOn=true;g.jump(s,1,25)
  const S=g.stage,r=S.renderer,gl=r.getContext()
  for(let i=0;i<18;i++)g.simulate(2)
  const byte=new Uint8Array(4)
  const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,byte)
  const raf=()=>new Promise(res=>requestAnimationFrame(res))
  const original=r.render,cache=new Set()
  S.scene.traverse(o=>{if(o.isMesh&&o.material.visible)cache.add(o.material)})
  const out={}
  for(const name of ['base','trees','grass','shadows','probe','veg','base']){
   r.render=function(scene,camera){
    if(name==='shadows'&&(camera===S.shadowCamera||camera===S.ridgeCamera))return
    if(name==='probe'&&camera.layers.mask===4)return
    return original.call(this,scene,camera)
   }
   for(const m of cache){
     const isTree=m.vertexShader?.includes('distanceXZ')||m.fragmentShader?.includes('crown,forest')
     const isHerb=m.vertexShader?.includes('attribute vec4 location')
     if((isTree&&['trees','veg'].includes(name))||(isHerb&&['grass','veg'].includes(name)))m.visible=false
   }
   const batch=[]
   for(let j=0;j<3;j++){
    await raf();sync()
    const begin=performance.now()
    for(let i=0;i<6;i++)S.render(g.c,.01667)
    sync();batch.push(+((performance.now()-begin)/6).toFixed(2))
   }
   for(const m of cache)m.visible=true
   out[name+(out[name]?'Again':'')]=batch
  }
  r.render=original
  return out
 },station)
 console.log(station,samples)
 }
})

