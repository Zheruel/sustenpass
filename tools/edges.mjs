import {test,sleep} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const [name='after',...args]=process.argv.slice(2)
const dir='reports/stage2/'+name
mkdirSync(dir,{recursive:true})
const details={rock:[5400,-1,1.05,1.9],wall:[1700,-1,1.02,1.83],bank:[14592,-1,.88,2.1],granite:[12500,1,.62,1.76],rail:[2600,-1,.78,2.1],water:[10602,-1,1.34,6]}
const states=args.length?args:[241,840,1700,2600,3480,5400,6500,7426,8600,9800,10602,10942,11762,12500,13500,14592,15705,15960,16500,...Object.keys(details)]
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.evaluate(()=>{susten.freeze=true;document.querySelector('#overlay').hidden=true})
 for(const a of states){
   await page.evaluate(({s,detail})=>{
     const g=susten
     g.mode=0;g.pilotOn=true;g.jump(detail?s-13:s-6,1,detail?0:Math.min(25,g.pilot.up.speed[s]*.85))
     if(detail){
       const [,side,height,distance]=detail
       const {road,stage,c}=g,cam=stage.camera,w=road.at(s).width+.44
       const eye=road.position(s-distance*.59,side*(w-distance*.81),height),target=road.position(s,side*w,height*.72)
       g.frame(.016);cam.position.copy(eye);cam.lookAt(target.x,target.y,target.z)
       cam.fov=52;cam.updateProjectionMatrix()
       for(let j=0;j<8;j++)stage.render(c,.016)
     }else for(let j=0;j<16;j++)g.simulate(2)
   },{s:details[a]?.[0]??+a,detail:details[a]})
   await sleep(55)
   await page.screenshot({path:dir+'/'+a+'.jpg',quality:96})
 }
 console.log(name,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

