// The crowd reacts: stills of one free camera before and after a cheer, and of
// the car driving past. node tools/crowd.mjs [out] ['station,lateral,height,yaw,pitch,lens']
import {test} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const [out='.tmp/crowd',view='16005,-2,1.7,-60,0,40']=process.argv.slice(2);mkdirSync(out,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(v=>{
  const g=susten;g.freeze=true;for(const q of ['#overlay','#title'])document.querySelector(q).hidden=true;document.querySelector('#load').style.display='none'
  g.stage.fit.hold=true;g.game.awake?.(true);g.stage.renderer.setSize(1920,1080,false)
  const [s,l,h,yaw,pitch,fov]=v.split(',').map(Number),{road,stage,c}=g,cam=stage.camera
  g.pilotOn=true;g.jump(Math.max(5,s-60),1,0);g.frame(.016)
  // The car stands sixty metres back until `past` puts it on the road.
  window.look=(n,d=.016,at=null,speed=0)=>{
   const p=road.position(s,l,h),a=p.h+yaw*Math.PI/180,q=pitch*Math.PI/180
   for(let i=0;i<n;i++){if(at!==null){const o=road.position(at,0,0);c.x=o.x;c.y=o.y;c.z=o.z;c.s=at;c.u=speed;c.yaw=o.h;at+=speed*d}
    cam.position.set(p.x,p.y,p.z);cam.up.set(0,1,0);cam.lookAt(p.x+Math.cos(a)*Math.cos(q),p.y+Math.sin(q),p.z+Math.sin(a)*Math.cos(q));cam.fov=fov;cam.near=.1;cam.updateProjectionMatrix();stage.render(c,d)}
   return at}
  look(14)
 },view)
 const shot=async n=>{await page.screenshot({path:`${out}/${n}.jpg`,quality:92})}
 await shot('0-rest')
 const s=+view.split(',')[0]
 await page.evaluate(s=>{const p=susten.road.position(s+6,-4,0);susten.stage.crowd.cheer(p.x,p.z,1,45);look(12)},s);await shot('1-0.2s')
 await page.evaluate(()=>look(38));await shot('2-0.8s')
 await page.evaluate(()=>look(60));await shot('3-1.8s')
 await page.evaluate(()=>look(400));await shot('4-8s')
 for(const [i,b] of [-14,2,12].entries()){await page.evaluate((s,b)=>{look(16,.016,s+b-16*.016*22,22)},s,b);await shot('5-past'+i)}
 console.log('errors',errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:300})
