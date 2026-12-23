// Is there anything that brakes, throws or stops the car and cannot be seen?
// Whole road up and down with several drivers and lanes. Every loss of speed
// that is not brakes, drag or a wall in the road data is listed.
import {test} from './browser.mjs'
import {seat} from './play.mjs'
await test(async(page,errors)=>{
 await seat(page)
 const r=await page.evaluate(async()=>{
  const m=await import('/tools/people.js'),g=susten.game,{c}=g,w=g.stage.world,F=c.folk;susten.freeze=true;g.wander.stop();g.opening=false;g.forget()
  const kinds={};for(const cell of w.marks.values())for(const q of cell){const l=g.road.locate(q.x,q.z,(()=>{let s=0,b=1e18;for(let k=0;k<=g.road.end;k+=24){const d=(g.road.val(k,0)-q.x)**2+(g.road.val(k,2)-q.z)**2;if(d<b){b=d;s=k}}return s})(),{}),k=kinds[q.kind]||={n:0,nearest:1e9,at:0},d=Math.abs(l.lateral)-l.width-q.r;k.n++;if(d<k.nearest){k.nearest=+d.toFixed(2);k.at=l.s|0}}
  const out={},where=[];let shyOn=0
  for(const who of ['cruiser','quick','drifter'])for(const dir of [1,-1]){
   const id=who+(dir>0?' up':' down'),q=out[id]={km:0,walls:0,struck:0,shy:0,unexplained:0};let s0=dir>0?300:16400,stuck=0
   g.arrival.begin=()=>{};g.jump(s0,dir,15,g.line[s0]);let p=m.PEOPLE[who](dir),clock=0,wrong=0
   for(let i=0;i<120*900;i++){
    if((dir>0?c.s>16350:c.s<260))break
    if(c.time<clock)p=m.PEOPLE[who](dir);clock=c.time
    if(c.direction!==dir&&!c.away){if(++wrong>400){wrong=0;g.jump(c.s,dir,8);p=m.PEOPLE[who](dir)}}else wrong=0
    Object.assign(g.controls,{gas:0,brake:0,steer:0,handbrake:false,boost:false,analog:false},p.input(c))
    const v=Math.hypot(c.u,c.v),x=c.x,z=c.z;c.struck=null;g.advance(1/120);const lost=(v-Math.hypot(c.u,c.v))*3.6,far=Math.hypot(c.x-x,c.z-z);q.km+=far/1000
    if(!c.away&&c.shy>0&&!q.wasShy){q.shy++;where.push(id+' shy on the road '+(c.s|0)+' lat '+c.lateral.toFixed(1))}q.wasShy=c.shy>0
    if(lost>1.6||far>v/120+.2){const why=c.struck?'struck':c.contact?'walls':c.shy>0?'shy':'unexplained';q[why]++
     if(why==='struck'||why==='unexplained')where.push([id,why,c.struck||'',c.s|0,'lat',c.lateral.toFixed(1),(v*3.6)|0,'km/h lost',lost.toFixed(1),'hop',c.hop.toFixed(1),'drift',c.drift.toFixed(1),'moved',far.toFixed(2)].join(' '))}
   }
   q.km=+q.km.toFixed(1);delete q.wasShy;await new Promise(r=>setTimeout(r,0))
  }
  return {kinds,out,where}
 })
 console.table(r.kinds);console.table(r.out);console.log(r.where.length,r.where.slice(0,45).join('\n'));console.log('errors',errors.length)
})
