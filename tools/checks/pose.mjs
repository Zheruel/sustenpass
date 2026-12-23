import {test,sleep} from '../../tools/browser.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('.tmp/d/pose',{recursive:true})
await test(async page=>{
 await page.evaluate(()=>{const g=susten;g.freeze=true;document.querySelector('#overlay').hidden=true;document.querySelector('#title').hidden=true;document.querySelector('#load').style.display='none';g.stage.fit.hold=true
  g.view=(roll,a,d,h,fov)=>{const {c}=g;g.game.mode=0;g.jump(764,1,0);g.simulate(10);c.bank=roll;c.y+=1.3;const cam=g.stage.camera,w=c.yaw+a/57.3;g.car.update(c,0);cam.position.set(c.x+Math.cos(w)*d,c.y+h,c.z+Math.sin(w)*d);cam.up.set(0,1,0);cam.lookAt(c.x,c.y+.3,c.z);cam.fov=fov;cam.updateProjectionMatrix();for(let j=0;j<6;j++)g.stage.render(c,.0001)}})
 let i=0;for(const v of [[1.6,-90,5,.4,40],[2.2,-60,5,1,40],[3.1,150,5,2.2,40]]){await page.evaluate(v=>susten.view(...v),v);await sleep(60);await page.screenshot({path:`.tmp/d/pose/0_${i++}.jpg`,quality:92})}
},{url:'http://127.0.0.1:5186/',warm:300,viewport:{width:1280,height:720,deviceScaleFactor:1}})
