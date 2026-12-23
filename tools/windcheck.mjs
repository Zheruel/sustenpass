import {test} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const root='.tmp/stage3/motion/'
mkdirSync(root,{recursive:true})
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.evaluate(()=>{susten.freeze=true;document.querySelector('#overlay').hidden=true})
 for(const [name,s,l,h,aim] of [['meadow',841,6,.86,.27],['birch',346,13,1.3,3.8],['spruce',6200,8.9,1.66,4.6]]){
   await page.evaluate(({s,l,h,aim})=>{
     const g=susten
     g.mode=0;g.jump(s,1,0);g.frame(.016)
     const cam=g.stage.camera,eye=g.road.position(s-2.2,l-3.52,h),v=g.road.position(s,l,aim)
     cam.position.copy(eye);cam.lookAt(v.x,v.y,v.z)
     cam.fov=52;cam.updateProjectionMatrix()
   },{s,l,h,aim})
   for(const [state,t,speed] of [['still',3,0],['repeat',3,0],['wind',4.35,0],['wake',3,36]]){
     await page.evaluate(({t,speed})=>{
       const {stage,c}=susten
       c.u=speed
       for(let j=0;j<20;j++){
         stage.u.t.value=t-.016;stage.render(c,.016)
       }
     },{t,speed})
     await page.screenshot({path:root+name+'-'+state+'.png'})
   }
 }
 console.log('Motion views',errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

