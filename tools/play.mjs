// Plays the real game in Chrome with scripted hands and photographs it.
// node tools/play.mjs who,station,dir,view,seconds[,every] ...
import {test,sleep} from './browser.mjs'
export const seat=page=>page.evaluate(async()=>{
 const m=await import('/tools/people.js'),g=susten.game
 m.use(g.road,g.line)
 const sample=g.inputs.sample.bind(g.inputs)
 window.person=null
 window.sit=(who,dir)=>{window.person=who&&m.PEOPLE[who](dir);window.sat=[who,dir];g.pilotOn=false}
 // A jump sets the clock of the car back, and hands start afresh.
 let clock=0;const hands=c=>{if(c.time<clock)person=m.PEOPLE[sat[0]](g.c.direction);clock=c.time;return person.input(c)}
 g.inputs.sample=dt=>{const own=sample(dt);return window.person&&g.state==='drive'?{handbrake:false,boost:false,...hands(g.c),rewind:own.rewind}:own}
})
if(import.meta.url==='file://'+encodeURI(process.argv[1])){
 const jobs=process.argv.slice(2)
 await test(async page=>{
  await seat(page)
  for(const job of jobs){
   const [who,s,dir,view,seconds,every=2]=job.split(',').map((x,i)=>i?+x:x)
   await page.evaluate(({who,s,dir,view})=>{const g=susten.game;g.mode=view;g.jump(s,dir,Math.min(25,g.plans[dir].speed[s]*.8),g.line[s]);sit(who,dir);g.hud.hintEnd=0;susten.fps.length=0},{who,s,dir,view})
   for(let t=0,n=0;t<seconds;t+=every,n++){
    await sleep(every*1000)
    await page.screenshot({path:`reports/p-${who}-${s}-${dir}-${view}-${n}.jpg`,quality:88})
   }
   console.log(job,await page.evaluate(()=>{const f=susten.fps.slice(20).sort((a,b)=>a-b),g=susten.game;return JSON.stringify({s:g.c.s|0,kmh:g.c.u*3.6|0,flow:+g.session.flow.toFixed(2),fps:+(f.length/f.reduce((a,b)=>a+b,0)).toFixed(1),p99:+(f[f.length*.99|0]*1000).toFixed(1),records:g.session.records,gap:g.gapNow})}))
  }
 })
}
