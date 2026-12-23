// Watches a drive like a player: five pictures a second, in exact game time,
// and the camera and the car sixty times a second.
// node tools/watch.mjs name who station dir [seconds] [view]
import {test} from './browser.mjs'
import {seat} from './play.mjs'
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
const [name='hairpins',who='quick',s='11600',dir='-1',seconds='60',view='0']=process.argv.slice(2),out='reports/watch-'+name
mkdirSync(out,{recursive:true})
await test(async(page,errors)=>{
 await page.setViewport({width:960,height:540})
 await page.evaluate(()=>{for(const k of ['car','go','brake','steer','drift','wind','back'])susten.game.store.set('met.'+k,1);susten.game.lessons.told={book:1,view:1};susten.game.basic=null})
 await seat(page);await page.keyboard.press('w')
 await page.evaluate(([s,dir,who,view])=>{
  const g=susten.game;g.mode=view;g.jump(s,dir,18,g.line[s]);sit(who,dir);susten.freeze=true;window.log=[]
  window.some=()=>{const g=susten.game;for(let k=0;k<12;k++){
   g.input(1/60);g.rest+=g.pace/60;while(g.rest>=1/120){g.advance(1/120);g.rest-=1/120}susten.stage.calm=g.calm;g.frame(1/60)
   const c=susten.c,m=susten.stage.camera,e=m.matrixWorld.elements,car=m.position.clone().set(c.x,c.y+.6,c.z).project(m)
   log.push([c.time,c.s,c.u,c.v,c.r,c.ax,c.ay,c.slide,c.drift,c.steer,c.roll,c.pitch,c.blow||0,c.throttle,c.brake,c.impact||0,
    Math.atan2(-e[10],-e[8]),Math.asin(Math.max(-1,Math.min(1,-e[9]))),Math.asin(Math.max(-1,Math.min(1,e[1]))),m.fov,car.x,car.y,Math.hypot(m.position.x-c.x,m.position.z-c.z),m.position.y-c.y,c.bank,c.grade,c.lateral,g.state==='drive'?1:0])
  }}
 },[+s,+dir,who,+view])
 for(let i=0;i<seconds*5;i++){await page.evaluate(()=>some());await page.screenshot({path:`${out}/${String(i).padStart(3,'0')}.jpg`,quality:80})}
 const log=await page.evaluate(()=>log)
 writeFileSync(out+'/log.json',JSON.stringify(log))
 for(let i=0;i*30<seconds*5;i++)execFileSync('ffmpeg',['-loglevel','error','-y','-start_number',String(i*30),'-i',out+'/%03d.jpg','-vf','scale=384:-2,tile=5x6','-frames:v','1',`${out}/sheet-${i}.jpg`])
 console.log(name,log.length,'errors',errors.length)
})
