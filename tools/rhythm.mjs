// What a drive gives back: rows, pushes out of bends, bests, how often
// something good happens, and how often a line of text shows. Much faster
// than life. node tools/rhythm.mjs [who,who] [minutes]
import {test} from './browser.mjs'
import {seat} from './play.mjs'
const who=(process.argv[2]||'novice,beginner,cruiser,quick,drifter').split(','),minutes=+process.argv[3]||10
await test(async(page,errors)=>{
 await seat(page)
 for(const name of who)console.log(name.padEnd(9),JSON.stringify(await page.evaluate(async({name,minutes})=>{
  const m=await import('/tools/people.js'),g=susten.game,r=g.rhythm,log=[],own=r.say
  susten.freeze=true;g.store.clear();g.forget();g.awake(true);g.wander.blend=0
  let dir=1,t=0,p=m.PEOPLE[name](1),turn=false,clock=0,wrong=0,text=0;r.say=(k,e)=>{log.push([t,k,e]);own(k,e)};g.arrival.begin=()=>{turn=true}
  const tell=g.hud.tell.bind(g.hud);g.hud.tell=(...a)=>{text++;tell(...a);g.hud.wait.length=0}
  g.jump(300,1,0);let up=0,gain=[]
  for(let i=0;i<minutes*7200;i++){
   t=i/120;if(turn){turn=false;dir=-dir;p=m.PEOPLE[name](dir);g.jump(dir>0?300:16038,dir,8)}
   if(g.c.direction!==dir&&!g.c.away&&Math.abs(g.c.u)>4){if(++wrong>600){wrong=0;g.jump(g.c.s,dir,8)}}else wrong=0
   if(g.c.time<clock)p=m.PEOPLE[name](dir);clock=g.c.time
   Object.assign(g.controls,{gas:0,brake:0,steer:0,handbrake:false,boost:false,analog:false},p.input(g.c));g.advance(1/120)
   if(i%7200===7199)await new Promise(q=>setTimeout(q,0))
  }
  r.say=own;delete g.hud.tell;delete g.arrival.begin
  const of=k=>log.filter(l=>l[1]===k),n=k=>of(k).length,good=[0,...of('link').map(l=>l[0]),minutes*60],gaps=good.slice(1).map((x,i)=>x-good[i]).sort((a,b)=>b-a)
  const kinds={};for(const l of of('link')){const k=l[2].text.replace(/[\d ]+(m|km\/h)?$/,'')||'Speed';kinds[k]=(kinds[k]||0)+1}
  return {perMinute:+(n('link')/minutes).toFixed(1),pushes:+(n('sling')/minutes).toFixed(1),power:+(of('sling').reduce((a,l)=>a+l[2].power,0)/Math.max(1,n('sling'))).toFixed(2),rows:n('end'),longest:Math.max(0,...of('end').map(l=>l[2].n)),kinds,quiet:gaps.slice(0,4).map(x=>x|0),lines:+(text/minutes).toFixed(1),best:r.best}
 },{name,minutes})))
 console.log('errors',errors.length)
})
