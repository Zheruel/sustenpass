// Handling probes on a flat, unlimited surface. Keyboard and pad inputs only, no direct rack access.
import {Vehicle,DT} from '../src/dynamics.js'
import {Road,STRIDE} from '../src/route.js'
const flat=new Float32Array(40000*STRIDE)
for(let i=0;i<40000;i++){flat[i*STRIDE]=i;flat[i*STRIDE+7]=5000}
const track=new Road(flat,[]),deg=180/Math.PI,f=(n,k=2)=>+n.toFixed(k)
function run(kph,seconds,drive,{assist=2,gear=0,before=()=>{}}={}){
 const c=new Vehicle(track,20000);c.assist=assist
 c.reset(20000,1,kph/3.6,0);before(c)
 const log=[]
 for(let i=0;i<seconds/DT;i++){
  c.step(drive(i*DT,c))
  log.push({t:i*DT,u:c.u*3.6,ay:c.ay/9.81,r:c.r*deg,b:c.slide*deg,sf:c.slipF*deg,sr:c.slipR*deg,st:c.steer*deg,tc:c.tc,z:c.z,yaw:c.yaw*deg})
 }
 return log
}
const hold=(c,v)=>({gas:c.u<v?.55:.12})
console.log('KEY HOLD  steady g, time to 50/90 %, overshoot, front slip peak/steady, body slip')
for(const kph of [40,60,90,130,180]){
 const v=kph/3.6,L=run(kph,1.6,(t,c)=>({...hold(c,v),steer:1})),end=L.at(-1).ay,pk=Math.max(...L.map(q=>q.ay))
 const at=x=>f(L.find(q=>q.ay>=x*end)?.t??-1)
 console.log(kph,{g:f(end),t50:at(.5),t90:at(.9),over:f(pk/end),slipPeak:f(Math.max(...L.map(q=>q.sf)),1),slipEnd:f(L.at(-1).sf,1),beta:f(L.at(-1).b,1),steer:f(L.at(-1).st,1),speedLost:f(kph-L.at(-1).u,1)})
}
console.log('KEY RELEASE after 1 s: time until yaw rate < 10 %, swing back')
for(const kph of [60,90,130]){
 const v=kph/3.6,L=run(kph,3,(t,c)=>({...hold(c,v),steer:t<1?1:0})),r0=L[119].r
 const back=L.slice(120).find(q=>Math.abs(q.r)<.1*r0)
 console.log(kph,{settle:f(back.t-1),swing:f(Math.min(...L.slice(120).map(q=>q.r))/r0)})
}
console.log('KEY TAP 60/120 ms: heading change')
for(const kph of [60,100,150])console.log(kph,[.06,.12].map(d=>f(run(kph,2,(t,c)=>({...hold(c,kph/3.6),steer:t<d?1:0})).at(-1).yaw)))
console.log('POWER in a 55 km/h corner, held key, full throttle after 1 s: max body slip, max TC, outcome')
for(const assist of [2,1,0]){
 const L=run(55,4,(t,c)=>t<1?{...hold(c,15),steer:1}:{gas:1,steer:1},{assist})
 console.log(assist,{beta:f(Math.min(...L.map(q=>q.b)),1),tc:f(Math.max(...L.map(q=>q.tc))),spun:L.some(q=>Math.abs(q.b)>60),out:f(L.at(-1).u,0)})
}
console.log('POWER then keyboard counter-steer with 220 ms reaction')
for(const assist of [2,1,0])for(const kph of [55,80]){
 const past=[]
 const L=run(kph,6,(t,c)=>{past.push(c.slide);const seen=past[Math.max(0,past.length-27)]
  if(t<1)return {...hold(c,kph/3.6),steer:1}
  if(t<1.6)return {gas:1,steer:1}
  return {gas:.3,steer:seen<-.09?-1:seen>.09?1:0}},{assist})
 console.log(assist,kph,{beta:f(Math.min(...L.map(q=>q.b)),1),swing:f(Math.max(...L.slice(200).map(q=>q.b)),1),spun:L.some(q=>Math.abs(q.b)>70),settled:f(Math.abs(L.at(-1).b),1)})
}
console.log('HAIRPIN EXIT on keys, 45 km/h, gas and steer held for 1.6 s, then steer released: body slip at .5/1/1.6 s, 1 s later')
for(const assist of [2,1,0]){
 const L=run(45,3.4,(t,c)=>t<.9?{...hold(c,12.5),steer:1}:t<2.5?{gas:1,steer:1}:{gas:1,steer:0},{assist}),b=t=>f(L[Math.round((.9+t)/DT)].b,1)
 console.log(assist,{b5:b(.5),b10:b(1),b16:b(1.55),after:b(2.4),peak:f(Math.min(...L.map(q=>q.b)),1),kph:f(L[Math.round(2.5/DT)].u,0)})
}
console.log('HANDBRAKE flick .5 s then counter-steer')
for(const assist of [2,1,0]){
 const past=[]
 const L=run(70,5,(t,c)=>{past.push(c.slide);const seen=past[Math.max(0,past.length-27)]
  return t<.5?{steer:1,handbrake:true}:{gas:.3,steer:seen<-.09?-1:seen>.09?1:0}},{assist})
 console.log(assist,{beta:f(Math.min(...L.map(q=>q.b)),1),swing:f(Math.max(...L.slice(80).map(q=>q.b)),1),spun:L.some(q=>Math.abs(q.b)>70),settled:f(Math.abs(L.at(-1).b),1)})
}
console.log('LIFT and TRAIL BRAKE at .85 g, 90 km/h, pad: yaw rate before, peak after, body slip')
for(const assist of [2,1,0])for(const [name,after] of [['lift',{gas:0}],['trail',{gas:0,brake:.35}],['full brake',{gas:0,brake:1}],['power',{gas:1}]]){
 const L=run(90,2.2,(t,c)=>({...(t<1.2?hold(c,25):after),steer:.62,analog:true}),{assist})
 const a=L[143],s=L.slice(144)
 console.log(assist,name,{g:f(a.ay),before:f(a.r,1),after:f(Math.max(...s.map(q=>q.r)),1),end:f(s.at(-1).r,1),beta:f(Math.min(...s.map(q=>q.b)),1)})
}
