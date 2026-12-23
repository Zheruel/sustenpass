import {test} from './browser.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
const root='reports/eyes/'
mkdirSync(root,{recursive:true})
const settings=[
 [269,1069,65,.135], [123,1065,63,.094], [58,1031,61,.067],
 [191,1071,56,.076], [101,1070,54,.068],[161,1050,55,.099],
 [39,1057,66,.123], [128,1075,59,.083],[191,1098,61,.108],
 [244,1059,57,.082], [161,1057,53,.086],[121,1068,49,.094]
]
const station=+(process.argv[2]||840)
await test(async(page,errors)=>{
 await page.evaluate(station=>{
   const g=window.susten
   g.freeze=true;g.mode=2
   g.jump(station,1,25,1.3)
   g.pilotOn=true;g.simulate(36)
   g.c.steer=0;g.frame(.016)
 },station)
 for(const [i,[z,y,fov,tilt]]of settings.entries()){
    const out=await page.evaluate(({z,y,fov,tilt})=>{
      const g=window.susten,scaf=g.car.root.children[0]
      const {renderer,camera,scene}=g.stage
      scaf.updateMatrixWorld(true)
      camera.position.copy(scaf.localToWorld(camera.position.clone().set(-.345,y*.001,z*.001)))
      camera.quaternion.copy(scaf.getWorldQuaternion(camera.quaternion.clone()))
      camera.rotateX(-tilt)
      camera.fov=fov;camera.near=.102;camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    },{z,y,fov,tilt})
    writeFileSync(root+i+'.jpg',Buffer.from(out,'base64'))
 }
},{warm:100})

