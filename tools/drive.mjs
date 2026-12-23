import {readFileSync,writeFileSync} from 'node:fs'
import {Vehicle,DT} from '../src/dynamics.js'
import {Road,SUMMIT,STATIONS,angle,mix,clamp} from '../src/route.js'
import {Pilot} from '../src/pilot.js'

import {road} from './drivers.mjs'
const pilot=new Pilot(road)
const car=new Vehicle(road)
const deg=180/Math.PI
const fixed=n=>+n.toFixed(3)
let failures=0
function check(condition,label){
 if(!condition){console.log('FAIL:',label);failures++}
}
function hold(c,sec,input){for(let j=0;j<sec/DT;j++)c.step(input)}
function timeline(c,n,input,tick=1/10){
 let log=[]
 for(let i=0;i<n/DT;i++){
   c.step(input)
   if(i%Math.round(tick/DT)===0)log.push([c.time,c.u*3.6,c.r*deg,c.steer*deg,c.slide*deg,c.ax/9.81,c.ay/9.81,c.lateral,c.rpm,c.gear,c.contact].map(fixed))
 }
 return log
}
console.log('Reverse and launch')
car.reset(STATIONS[0],1)
hold(car,2.1,{brake:1})
console.log('Reverse',fixed(car.u*3.6),'km/h',car.gear)
check(car.u<0&&car.gear===0,'can reverse')
hold(car,3.8,{gas:1})
console.log('Forward',fixed(car.u*3.6),'km/h',car.gear)
check(car.u>0&&car.gear>0,'engage drive from reverse')
car.reset(STATIONS[0],1)
hold(car,1.5,{gas:1,handbrake:true})
console.log('Standing launch',fixed(car.u*3.6),'km/h',~~car.rpm)
check(Math.abs(car.u)<.2,'stationary handbrake')
hold(car,.8,{gas:1});check(car.u>3.1,'launch')
for(const kph of [40,80,120,165]){
 car.reset(785,1,kph/3.6,.1)
 let rows=timeline(car,.16,{gas:.28,steer:1},.05).concat(timeline(car,.82,{gas:.28,steer:0},.05))
 const col=i=>Math.max(...rows.map(r=>Math.abs(r[i])))
 console.log('tap 160 ms at',kph,'max steering/rate/g, displacement',col(3),col(2),col(6),car.lateral.toFixed(3))
}
console.log('Stalling test with oblique and head-on impacts')
for(const assist of [2,0]){
 let stuck=0,broken=0,unusual=0,maxRecovery=0,tries=0,hit=0,stuckIds=[]
 for(const s of [247,417,2526,3036,3732,4812,5971,7740,9085,11764,11967,12215,14814,15437,15995,16324]){
  for(const entry of [-90,-65,-29,-12,14,30,62,90]){
   for(const v of [3.2,29.3,48]){
    tries++
    car.assist=assist
    car.reset(s,1,v,0)
    car.yaw+=entry/deg
    let impact=0
    for(let i=0;i<.9/DT;i++){
      car.step({gas:1})
      impact=Math.max(impact,car.impact)
      if(!Number.isFinite(car.y+car.u)||Math.abs(car.lateral)>car.path.width+1)broken++
      if(Math.abs(car.v)>46||Math.abs(car.u)>61)unusual++
    }
    if(impact>.5)hit++
    const start=car.s
    for(let i=0;i<6/DT;i++){
       car.step(pilot.command(car))
       if(Math.abs(car.s-start)>12){
         maxRecovery=Math.max(i*DT,maxRecovery)
         break
       }
    }
    if(Math.abs(car.s-start)<11){
      stuck++
      if(stuckIds.length<5)stuckIds.push([s,entry,v,+angle(car.yaw-car.path.h).toFixed(2),+car.u.toFixed(2),car.lateral.toFixed(1)])
    }
   }
  }
 }
 console.log({assist,tries,hit,stuck,broken,unusual,maxRecovery,stuckIds})
 check(stuck===0&&broken===0&&unusual===0,'all collision cases recover with assist '+assist)
}
car.assist=2
// A deliberately coarse driver with 100 ms key decisions, no direct rack access.
function keyboard(dir,pace,step,logname){
 const c=car,rows=[]
 c.reset(dir>0?STATIONS[0]:road.end-50,dir)
 let next=0,steer=0,gas=0,brake=0,last=0,reverse=0
 let err=0,max=0,vMax=0,contact=0,count=0,margin=10,throttle=0,off=0,hits=[]
 for(let i=0;i<1300/DT;i++){
  if(i>=next){
    const ref=pilot.command(c),f=dir>0?pilot.up:pilot.down
    const u=Math.abs(c.u)
    const target=f.speed[clamp(Math.round(c.s+dir*(u*.47+5)),0,road.end)]*pace
    const error=ref.rack-c.steer
    const weight=Math.min(.57,Math.atan(35.5/(u*u+30))+.02)
    const demand=(ref.rack+error*.41)/weight
    steer=Math.abs(demand)>.18?Math.sign(demand):0
    gas=u<target-.65?1:0
    brake=u>target+1.6?1:0
    next=i+step
    if(steer!==last&&steer!==0)count++
    last=steer
  }
  c.step({steer,gas,brake})
  if(i%12===0)rows.push([c.time,c.s,c.u*3.6,c.lateral,c.r,c.ay/9.81,c.steer,c.gear,c.rpm,c.ax/9.81,c.slide,gas,brake,c.path.curve,c.contact,steer].map(fixed))
  if(c.contact) {
    contact++
    if(!hits.length||Math.abs(c.s-hits.at(-1))>5)hits.push(~~c.s)
  }
  throttle+=gas*DT
  if(c.direction!==dir)reverse+=DT
  const gap=c.path.width-.91-Math.abs(c.lateral)
  if(gap<0)off+=DT
  margin=Math.min(margin,gap)
  err+=Math.abs(c.lateral-1.22*dir)*DT
  max=Math.max(max,Math.abs(c.slide));vMax=Math.max(c.u,vMax)
  if(dir>0?c.s>=SUMMIT:c.s<=STATIONS[0])break
 }
 console.log('keys',dir,pace,'step',Math.round(step*DT*1000),{s:~~c.s,t:fixed(c.time),contact,peakKmh:fixed(vMax*3.6),throttle:fixed(throttle/c.time),reverse:fixed(reverse),off:fixed(off),maxSlip:fixed(max*deg),margin:fixed(margin),err:fixed(err/c.time),steeringPerSec:fixed(count/c.time),hits:hits.slice(0,16)})
 if(logname)writeFileSync('reports/'+logname+'.csv','time,s,speed,lateral,yawRate,ay,steer,gear,rpm,ax,beta,gas,brake,curve,contact,key\n'+rows.map(row=>row.join(',')).join('\n'))
}
for(const dir of [1,-1]){
 keyboard(dir,.85,12,dir>0?'keys-up':'keys-down')
 keyboard(dir,.78,18)
}
if(failures)process.exitCode=1
