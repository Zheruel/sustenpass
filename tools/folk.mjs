// Drives at people and cows from everywhere: at full speed, sideways and out
// of the air, on and off the road. Prints the smallest gap ever seen.
import {test} from './browser.mjs'
import assert from 'node:assert/strict'
await test(async page=>{
 const r=await page.evaluate(()=>{
  const g=susten.game,{c}=g,F=c.folk,w=g.stage.world;susten.freeze=true;g.wander.stop();g.opening=false
  const seed=(n=>()=>{n=(Math.imul(n,1664525)+1013904223)|0;return (n>>>0)/4294967296})(5)
  // The real outline: a box, against the round body of a person or a cow.
  const gap=()=>{let m=9;const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);for(const q of F.near(c.x,c.z,9)){const dx=q.x-c.x,dz=q.z-c.z,f=dx*cs+dz*sn-.15,r=-dx*sn+dz*cs,a=Math.max(0,Math.abs(f)-2.27),b=Math.max(0,Math.abs(r)-.93),d=Math.hypot(a,b)-(q.cow?.95:.28);if(d<m)m=d}return m}
  let hard=0,touched=0;const K=F.keep.bind(F);F.keep=c=>{const v=Math.hypot(c.u,c.v),h=K(c);if(h){touched=1;hard=Math.max(hard,v-Math.hypot(c.u,c.v))}return h}
  const out={};let worst=[]
  for(const kind of ['speed','drift','air','stand','road'])for(const cow of [false,true]){
   let least=9,runs=0,peak=0,near=0;const shocks=[]
   for(const q of F.list.filter(q=>q.cow===cow)){
    if(seed()>(cow?.5:.35))continue
    const a=seed()*6.283,d=kind==='stand'?7+seed()*4:35+seed()*50,v=kind==='stand'?2:Math.min(25+seed()*60,Math.sqrt(66*(d-9))),s=q.s
    c.reset(Math.min(16400,Math.max(20,s)),1,v);c.x=q.x-Math.cos(a)*d;c.z=q.z-Math.sin(a)*d;c.yaw=a+(kind==='drift'?.8*(seed()<.5?1:-1):0)
    if(kind==='road'){const l=g.road.position(Math.max(30,q.s-45),0,0,{});c.reset(Math.max(30,q.s-45),1,v);c.yaw=Math.atan2(q.z-c.z,q.x-c.x);c.v=0;void l}
    else{const y=w.height(c.x,c.z);if(y<-1e3)continue;c.y=c.ground=y;c.away=true;c.path=g.road.locate(c.x,c.z,c.s,c.path);const p=c.nearest(c.path);c.s=p.s;c.lateral=p.lateral;if(F.near(c.x,c.z,kind==='stand'?6:Math.min(d-8,v*v/70)).length)continue}
    if(kind==='drift'){c.u=v*Math.cos(.8);c.v=-Math.sign(c.yaw-a)*v*Math.sin(.8);c.driftDir=Math.sign(c.yaw-a);c.drift=1}
    if(kind==='air'){c.y+=1.5+seed()*3;c.vy=2+seed()*5;c.air=.2;c.airFrom={x:c.x,z:c.z};c.hop=2}
    c.seenFolk=null;c.lastKept=null;runs++;touched=hard=0;let last=c.u
    for(let i=0;i<420;i++){
     // Hands that aim at the one they have chosen, all the way.
     const to=Math.atan2(q.z-c.z,q.x-c.x),e=Math.atan2(Math.sin(to-c.yaw),Math.cos(to-c.yaw))
     c.step({gas:1,brake:0,steer:Math.max(-1,Math.min(1,e*3)),analog:true,handbrake:kind==='drift'&&i<60,boost:true},1/120)
     const m=gap();if(m<least){least=m;if(m<.05)worst.push([kind,cow?'cow':'crowd',q.s|0,m.toFixed(2),(v*3.6|0)+' km/h'].join(' '))}
     const v2=Math.hypot(c.u,c.v);peak=Math.max(peak,(last-v2)*120/9.81);last=v2
    }
    near+=touched;shocks.push(hard*3.6);if(hard>12)worst.push([kind,cow?'cow':'crowd',q.s|0,(v*3.6|0)+' km/h lost',hard*3.6|0,'away',c.away,'hop',c.hop.toFixed(1),'struck',c.struck].join(' '))
   }
   out[kind+(cow?' cow':' crowd')]={runs,least:+least.toFixed(2),'reached the last word':near,'km/h lost there, worst':Math.round(Math.max(...shocks)),'peak g':+peak.toFixed(1)}
  }
  return {out,worst:worst.slice(-8),n:F.list.length,fenced:F.list.filter(q=>q.fenced).length}
 })
  console.table(r.out);console.log(r.n,'people and cows,',r.fenced,'behind something',r.worst)
 for(const k in r.out)assert(r.out[k].least>0,k)
 console.log('folk ok')
})
