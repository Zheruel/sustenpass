// The gearbox: one paddle, then hands off. When is it back in D, what does
// that feel like, and does the automatic change its mind?
// node tools/box.mjs
import {test} from './browser.mjs'
await test(async page=>{
 const r=await page.evaluate(async()=>{
  const m=await import('/tools/people.js'),g=susten.game,{c}=g;m.use(g.road,g.line)
  susten.freeze=true;g.wander.stop();g.opening=false;g.forget()
  const put=k=>Object.assign(g.controls,{gas:0,brake:0,steer:0,handbrake:false,boost:false,analog:false},k),table=[]
  for(const who of ['quick','drifter','cruiser'])for(const s of [900,2600,4400,6700,9100,12500,14600])for(const up of [false,true]){
   g.jump(s,1,16);const p=m.PEOPLE[who](1);let t=0
   const step=()=>{put(p.input(c));g.advance(1/120);t+=1/120}
   while(t<3||c.shiftLeft>0||t<20&&(up?c.gear>5||c.rpmFor(c.gear+1)<2200:c.gear<2||c.rpmFor(c.gear-1)>8900))step()
   const from=c.gear;c.pull(up);let held=0,hot=0,top=0,brake=0,bend=0
   while(c.paddle>0||c.queued){step();held+=1/120;top=Math.max(top,c.rpm);if(c.rpm>8600&&c.throttle<.75)hot+=1/120;if(c.brake>.4)brake+=1/120;if(Math.abs(c.ay)>6)bend+=1/120;if(held>40)break}
   // The second and a half after it has gone back.
   const gear=c.gear,rpm=c.rpm|0,serial=c.shiftSerial;let ax=c.ax,jolt=0,first=9,stop=0
   for(let i=0;i<180;i++){const b=c.ax,q=c.brake;step();if(i<36&&Math.abs(c.brake-q)<.02)jolt=Math.max(jolt,Math.abs(c.ax-b));if(c.brake>.2)stop=1;if(c.shiftSerial!==serial&&first===9)first=(i+1)/120}
   table.push({who,s,pull:up?'up':'down',from,'back after s':+held.toFixed(1),'braking s':+brake.toFixed(1),'bend s':+bend.toFixed(1),'over 8600 on part throttle s':+hot.toFixed(1),'gear, rpm then':gear+' '+rpm,'next shift after s':first===9?'-':+first.toFixed(2)+(stop?' braking':'')+' '+gear+'>'+c.gear,'g step':+(jolt/9.81).toFixed(2)})
  }
  // Hunting: an upshift taken back within a second without the brake.
  const hunt=[]
  for(const who of ['quick','drifter','cruiser','beginner'])for(const [a,dir] of [[400,1],[8000,1],[15500,-1]]){
   g.jump(a,dir,20);const p=m.PEOPLE[who](dir);let last=c.shiftSerial,was=null,n=0,bad=0,list=[],braked=-9
   for(let i=0;i<120*70;i++){
    put(p.input(c));g.advance(1/120);const t=i/120;if(c.brake>.12||c.brakeHelp>.05)braked=t
    if(c.shiftSerial!==last){last=c.shiftSerial;n++;const q=c.shift;if(was&&!was.down&&q.down&&t-was.t<1&&braked<was.t){bad++;list.push((c.s|0)+':'+q.from+'>'+q.to+' '+(t-was.t).toFixed(2)+'s u'+(c.u*3.6|0)+' gas'+c.throttle.toFixed(1)+' drift'+c.drift.toFixed(1))}was={t,down:q.down}}
   }
   hunt.push({who,from:a,dir,shifts:n,'taken back':bad,where:list.slice(0,4).join(' | ')})
  }
  return {table,hunt}
 })
 console.table(r.table);console.table(r.hunt)
 const back=r.table.map(x=>x['back after s']);console.log('back after',Math.min(...back),'to',Math.max(...back),'s; taken back',r.hunt.reduce((a,x)=>a+x['taken back'],0))
})
