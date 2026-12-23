// Match measured real camera poses in a real WebGL context, using the same
// shaders, geometry and environment reflections as gameplay.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {test} from './browser.mjs'
const {views}=JSON.parse(readFileSync('reports/comparisons/measurements.json'))
const [revision='current',...subset]=process.argv.slice(2)
const dir='reports/comparisons/'+revision
mkdirSync(dir,{recursive:true})
const ids=subset.length?subset:Object.keys(views)
await test(async(page,errors)=>{
 const counts=await page.evaluate(()=>{
   const g=window.susten,s=g.stage
   g.freeze=true;g.mode=0;g.pilotOn=false
   g.jump(840,1,0,0);g.frame(.016)
   const world=g.car.root.children[0]
   world.updateMatrixWorld(true)
   const stats={triangles:0,meshes:0,vertices:0,largest:0}
   const inverse=world.matrixWorld.clone().invert()
   const measure=(o)=>{
     if(!o.isMesh||o.geometry.type==='PlaneGeometry'&&o.material.polygonOffset&&!o.material.uniforms?.film)return
     if(o.material.map&&o.material.transparent&&o.geometry.parameters?.width>3)return
     o.layers.enable(4);stats.meshes++
     const geom=o.geometry
     stats.triangles+=(geom.index?.count||geom.attributes.position.count)/3
     stats.vertices+=geom.attributes.position.count
     stats.largest=Math.max(stats.largest,geom.attributes.position.count)
   }
   world.traverseVisible(measure)
   s.camera.layers.set(4)
   const mask=window.mask=s.depth.clone()
   mask.colorWrite=true;mask.color.setRGB(1,1,1);mask.side=2
   return stats
 })
 console.log('Car geometry',counts)
 for(const n of ids){
   const cfg=views[n]
   const {car,mask,err}=await page.evaluate(({pos,R,fov,size})=>{
     const g=window.susten,{camera,scene,renderer}=g.stage,scaf=g.car.root.children[0]
     const vec=a=>camera.position.clone().fromArray(a)
     const [w,h]=size
     camera.position.copy(scaf.localToWorld(vec(pos)))
     const mat=camera.matrixWorld.clone().makeBasis(...R.map(vec))
     const inv=camera.quaternion.clone()
     camera.quaternion.setFromRotationMatrix(mat).premultiply(scaf.getWorldQuaternion(inv))
     camera.near=Math.max(.225,Math.hypot(...pos)-3.3)
     camera.far=Math.hypot(...pos)+4.4
     camera.fov=fov;camera.aspect=w/h;camera.updateProjectionMatrix()
     renderer.setSize(2*w,2*h,false)
     renderer.setClearColor(0xa6b1bf)
     renderer.render(scene,camera)
     const car=renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1]
     scene.overrideMaterial=window.mask
     renderer.setClearColor(0x000000)
     renderer.render(scene,camera)
     const mask=renderer.domElement.toDataURL('image/png').split(',')[1]
     scene.overrideMaterial=null
     return {car,mask,err:renderer.getContext().getError()}
   },cfg)
   for(const [name,text]of [['render-'+n+'.jpg',car],['mask-'+n+'.png',mask]])writeFileSync(dir+'/'+name,Buffer.from(text,'base64'))
   if(err)throw Error('WebGL '+err)
   console.log(n,car.length)
 }
},{warm:120,url:process.env.CAR_URL||'http://127.0.0.1:5185/?coach'})

