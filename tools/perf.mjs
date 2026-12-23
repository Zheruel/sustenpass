import {test,sleep} from './browser.mjs'
let states=process.argv.slice(2)
if(!states.length)states=['210,0','4150,2','14500,0','9600,1']
const seconds=+(process.env.SECONDS_PER||5)
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 for(const state of states){
   const [s,m,d=1]=state.split(',').map(Number)
   await page.evaluate(({s,m,d})=>{
     const g=window.susten
     g.mode=m;g.pilotOn=true;g.jump(s,d,Math.min(31,(d===1?g.pilot.up:g.pilot.down).speed[s]*.85))
   },{s,m,d})
   await sleep(950)
   await page.evaluate(()=>window.susten.fps.length=0)
   await sleep(seconds*1000)
   console.log(state,await page.evaluate(()=>{
     const g=window.susten
     const f=g.fps.slice()
     const mean=f.reduce((a,b)=>a+b)/f.length
     f.sort((a,b)=>a-b)
     const q=x=>(f[Math.floor((f.length-1)*x)]*1000).toFixed(2)
     return {fps:(1/mean).toFixed(1),frameTimes:[q(.5),q(.95),q(.99),q(1)],slow:f.filter(x=>x>.020).length,frames:f.length,calls:g.stage.optics.stats.calls,tris:g.stage.optics.stats.triangles,s:~~g.c.s}
   }))
 }
},{url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

