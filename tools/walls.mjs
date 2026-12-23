// Lean on every edge of the road, at several angles and speeds, and look for
// two faults: the car is stopped by nothing, or its body goes through something.
import {Vehicle,DT} from '../src/dynamics.js'
import {road} from './drivers.mjs'
import {boundary,roadGap} from '../src/margin.js'
const NAMES=['turf','rail','parapet','stone wall','rock','snow','posts','pavement','granite'],stats={},worst=[]
const HULL=[[1.545,.922],[.185,.913],[-1.2,.926]]
for(let s=120;s<16480;s+=31)for(const side of [-1,1])for(const [deg,kph] of [[2,70],[8,70],[20,60],[5,140]]){
 if(road.shelter(s)>-20)continue
 const kind=boundary(road,s,side),c=new Vehicle(road,s)
 c.reset(s,1,kph/3.6,side*(road.val(s,7)-1.15));c.yaw+=side*deg/57.3
 const q=stats[NAMES[kind]]||(stats[NAMES[kind]]={n:0,touch:0,stops:0,sharp:0,through:0,lost:0})
 q.n++
 let through=0,long=0,drop=0,free=0
 for(let i=0;i<1.6/DT;i++){
  const before=Math.hypot(c.u,c.v)
  c.step({gas:.5,steer:0})
  const after=Math.hypot(c.u,c.v)
  drop=Math.max(drop,before-after)
  if(!c.contact&&before-after>.5)free++
  let now=0
  const cs=Math.cos(c.yaw-c.path.h),sn=Math.sin(c.yaw-c.path.h)
  for(const [f,r] of HULL){
   const st=c.s+f*cs,l=c.lateral+f*sn-.5*c.path.curve*(f*cs)**2,sd=l>0?1:-1,k=boundary(road,st,sd)
   if(road.val(st,8))continue
   now=Math.max(now,Math.abs(l)+r-road.val(st,7)-roadGap(road,st,sd,r,k))
  }
  through=Math.max(through,now);if(now>.12)long++
 }
 if(c.time&&drop>0)q.touch++
 const lost=kph/3.6-Math.hypot(c.u,c.v)
 q.lost+=Math.max(0,lost)
 if(Math.hypot(c.u,c.v)<3&&deg<21)q.stops++
 if(drop>5)q.sharp++
 if(free||long*DT>.1){q.through++;worst.push([+through.toFixed(2),+(long*DT).toFixed(2),free,s,side,deg,kph,NAMES[kind]])}
}
for(const k in stats){const q=stats[k];q.lost=+(q.lost/q.n*3.6).toFixed(1)}
console.table(stats)
worst.sort((a,b)=>b[0]-a[0]);console.log('through or stopped by nothing:',worst.length);console.log(worst.slice(0,12).join('\n'))
