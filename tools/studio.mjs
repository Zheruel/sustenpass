import {test,sleep} from './browser.mjs'
const args=process.argv.slice(2)
await test(async(page,errors)=>{
 await page.evaluate(()=>{
   const g=window.susten
   g.freeze=true
   g.mode=0
   g.pilotOn=true
   g.jump(840,1,18)
   g.simulate(36)
   document.querySelector('#overlay').style.display='none'
 })
 await sleep(600)
 for(const name of (args.length?args:['chase','rear','side','tail','nose','front','top'])){
  await page.evaluate((name)=>{
   const g=window.susten,s=g.stage,c=g.c,cam=s.camera,root=g.car.root
   if(name==='chase'){g.frame(.016);return}
   const [x,y,z,fov,h=.63]=({rear:[-3.4,1.83,6.42,26],side:[-8,.93,.01,24],tail:[0,1.,7.53,19],nose:[3,1.56,-6.78,24],front:[0,.9,-7.43,18],top:[0,7.36,2.4,42],wing:[-1.4,1.66,4.4,28,.76]})[name]
   const pt=root.position.clone()
   function world(x,y,z){return root.localToWorld(pt.clone().set(x,y,z))}
   cam.position.copy(world(x,y,z));cam.lookAt(world(0,h,-.16));cam.fov=fov;cam.updateProjectionMatrix()
   s.render(c,.016)
  },name)
  await sleep(100)
  await page.screenshot({path:'reports/car-'+name+'.jpg',quality:96})
 }
})
