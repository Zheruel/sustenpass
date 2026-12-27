// Fixed simulation and camera positions for build-to-build comparisons.
// Count geometry in the main view only. Record the unmodified canvas.
import {test} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
// FAST=1 follows the high-refresh lighting path at the same native size.
const fast=process.env.FAST==='1'
const out=process.argv[3]||'.tmp/drive'
mkdirSync(out,{recursive:true})
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href+(process.env.OPTIONS||'')
await test(async(page,errors)=>{
 for(const [s,mode,mood] of [[840,0,'morning'],[3480,2,'morning'],[395,0,'morning'],[5340,0,'mist'],[11000,2,'golden'],[14390,0,'golden']]){
  const stats=await page.evaluate(async({s,mode,mood,fast})=>{
   const {stage:t,game:g}=susten,r=t.renderer
   susten.freeze=true;t.fit.hold=!fast
   if(fast){t.fit.rate=120;t.fit.pace=()=>{};t.fit.put(7)}
   t.economy(0);g.awake(true);g.garage.light=mood
   await t.mood(mood);g.moodNow=mood;g.mode=mode;g.jump(s,1,25,g.line[s]);g.pilotOn=true
   r.setSize(1920,1080,false)
   g.frame(1/60);await t.ortho.ready()
   g.frame(0);await t.meadow.planted;for(let i=0;i<30;i++)susten.simulate(3)
   const totals={},draw=r.renderBufferDirect
   r.renderBufferDirect=function(camera,scene,geometry,mat,obj,group){
    const a=r.info.render.triangles
    draw.apply(this,arguments)
    if(camera!==t.camera)return
    const n=r.info.render.triangles-a
    const key=obj.userData.land?'land':obj.userData.meadow?'meadow':obj.isInstancedMesh?'instances':geometry.isInstancedBufferGeometry?'otherInst':'order'+obj.renderOrder
    totals[key]=(totals[key]||0)+n
   }
   try{susten.simulate(3)}finally{r.renderBufferDirect=draw}
   const shaders=new Set()
   t.scene.traverse(obj=>{
    for(const m of [obj.material].flat())if(m?.isShaderMaterial)shaders.add(m.vertexShader+'\n'+m.fragmentShader)
   })
   const sectors=[...t.terrainStream.sectors.values()]
   const backend=t.visibility.backend
   return {backend,lightWidth:t.optics.rough.width,shaders:shaders.size,programs:r.info.programs.length,sectors:sectors.filter(x=>x.ready).length,
    failed:sectors.filter(x=>x.retry&&!x.ready).length,s,station:susten.c.s,totals,triangles:t.optics.stats.triangles,err:r.getContext().getError()}
  },{s,mode,mood,fast})
  console.log(JSON.stringify(stats));assert.equal(stats.err,0)
  assert.ok(stats.sectors>0);assert.equal(stats.failed,0)
  if(new URL(url).searchParams.get('gpu')==='on')assert.equal(stats.backend,'webgpu')
  await page.screenshot({path:out+'/'+s+'.png'})
 }
 assert.deepEqual(errors,[])
},{url,warm:1500})
