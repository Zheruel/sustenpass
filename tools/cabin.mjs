import {test} from './browser.mjs'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
const [name='current',...subset]=process.argv.slice(2)
const dir='reports/comparisons/'+name
mkdirSync(dir,{recursive:true})
const {views}=JSON.parse(readFileSync('reports/comparisons/interior.json'))
const shots={
  98:views[98],19:views[19],
  wheel:{pos:[-.342,.896,.188],aim:[-.34,.804,-.295],fov:42,size:[1250,930]},
  console:{pos:[-.361,.908,.111],aim:[0,.59,-.342],fov:38,size:[1250,896]},
  cards:{pos:[-.38,.975,.35],aim:[.5,.702,-.33],fov:41,size:[1250,768]},
  seats:{pos:[-.556,1.10,-.393],aim:[.021,.778,.374],fov:49,size:[1250,805],seats:true},
  close:{pos:[-.342,.896,.188],aim:[-.34,.804,-.295],fov:48,size:[1250,930],withDriver:true},
  drive:{mode:2},bend:{mode:2,angle:.056},full:{mode:2,angle:-.196},hands:{mode:2,angle:-.13},handsMax:{mode:2,angle:.436}
}
await test(async(page,errors)=>{
 await page.evaluate(()=>{
   const g=window.susten
   g.freeze=true;g.mode=2
   g.jump(834,1,25,1.4)
   g.pilotOn=true;g.simulate(34)
   g.c.steer=0
   document.getElementById('overlay').style.display='none'
 })
 for(const id of subset.length?subset:Object.keys(shots)){
   const cfg=shots[id]
   if(!cfg)throw new Error('No camera '+id)
   const {car,err}=await page.evaluate(({pos,R,aim,fov,size=[1920,1080],angle=0,seats,withDriver,mode})=>{
     const g=window.susten,{camera,scene,renderer}=g.stage,scaf=g.car.root.children[0]
     const vec=a=>camera.position.clone().fromArray(a)
     const [w,h]=size
     camera.aspect=w/h
     renderer.setSize(w*(pos?2:1),h*(pos?2:1),false)
     g.c.steer=angle;g.frame(.016)
     if(pos){
       scaf.updateMatrixWorld(true)
       const driver=scaf.getObjectByName('driver'),seating=scaf.getObjectByName('seats')
       if(driver)driver.visible=!!withDriver
       if(seating)seating.visible=!!seats
       camera.position.copy(scaf.localToWorld(vec(pos)))
       if(R){
         const mat=camera.matrixWorld.clone().makeBasis(...R.map(vec))
         const inv=camera.quaternion.clone()
         camera.quaternion.setFromRotationMatrix(mat).premultiply(scaf.getWorldQuaternion(inv))
       }else{
         camera.up.set(0,1,0).applyQuaternion(scaf.getWorldQuaternion(camera.quaternion.clone()))
         camera.lookAt(scaf.localToWorld(vec(aim)))
       }
       camera.near=seats?.119:.064;camera.far=24000;camera.fov=fov;camera.updateProjectionMatrix()
       // Force an accurate view of the interior even where the glass would
       // otherwise reflect the landscape over it.
       renderer.render(scene,camera)
     }
     return {car:renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1],err:renderer.getContext().getError()}
   },cfg)
   if(err)throw Error('WebGL '+err)
   writeFileSync(dir+'/render-'+id+'.jpg',Buffer.from(car,'base64'))
   console.log(id,car.length)
 }
},{url:process.env.CAR_URL||'http://127.0.0.1:5185/',warm:190})

