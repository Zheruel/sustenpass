// Scripted people. Only the local gets direct rack access, for a smooth recording.
// Everyone else presses keys or moves a stick, late and a little wrong.
// Runs in Node through drivers.mjs and in the page through play.mjs.
import {DT} from '../src/dynamics.js'
import {clamp,mix,smooth,angle} from '../src/route.js'
import {bestLine,envelope} from '../src/play/line.js'
let road,cached
export const use=(r,l=null)=>{road=r;cached=l;plans.clear()}
export const line=()=>cached||=bestLine(road)
export function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}}
/** What the car can do, so that nobody drives the generous one like the real
 * one. The shares below are shares of this. */
let F={grip:1.42,brake:1.4,power:1.45}
export const feel=real=>{F=real?{grip:1,brake:1,power:1}:{grip:1.42,brake:1.4,power:1.45};plans.clear()}
const plans=new Map()
export function plan(dir,opts){
 const key=dir+JSON.stringify(opts)
 if(!plans.has(key))plans.set(key,envelope(road,line(),dir,{...opts,grip:opts.grip*F.grip,brake:opts.brake*F.brake,power:opts.power*F.power}))
 return plans.get(key)
}
const at=(a,s)=>{s=clamp(s,0,a.length-1.001);return mix(a[s|0],a[(s|0)+1],s%1)}
/** One aim shared by all drivers: curvature to a point ahead, speed from the plan. */
export class Driver{
 constructor(dir,{grip=.9,brake=.75,power=1,lane=0,seed=7,village=0,wander=.08,look=.42,top=75}={}){
  Object.assign(this,{dir,lane,wander,look,village,rand:random(seed),p:{},drift:0,aimDrift:0,mood:0,aimMood:0,next:0})
  this.plan=plan(dir,{grip,brake,power,top});this.line=line()
 }
 lateral(s){
  // A lane driver stays on the right and only uses part of the line.
  return mix(at(this.line,s),this.dir*1.45+at(this.line,s)*.14,this.lane)+this.drift
 }
 aim(c,dt=DT){
  const {dir}=this,u=Math.max(3,c.u),lag=this.ahead||0,s=c.s+dir*u*lag*.9
  // People steer for where the car will be when their hands have moved.
  const yaw=c.yaw+c.r*lag,mid=c.yaw+c.r*lag*.5+c.slide,X=c.x+Math.cos(mid)*u*lag,Z=c.z+Math.sin(mid)*u*lag
  if(c.time>this.next){this.next=c.time+1.1+this.rand()*1.6;this.aimDrift=(this.rand()*2-1)*this.wander;this.aimMood=(this.rand()*2-1)*.02}
  this.drift+=(this.aimDrift-this.drift)*dt*1.3;this.mood+=(this.aimMood-this.mood)*dt
  const reach=clamp(3.2+this.look*u,5,24),t=road.position(s+dir*reach,this.lateral(s+dir*reach),0,this.p)
  const dx=t.x-X,dz=t.z-Z,h=yaw+Math.atan2(c.v,u)*.35
  const cross=dz*Math.cos(h)-dx*Math.sin(h)
  const k=2*cross/Math.max(9,dx*dx+dz*dz)
  // Steady-state understeer of the front tyres, from their own load curve.
  const g=Math.min(1,Math.abs(k)*u*u/(10.6*F.grip)),slip=.072*g+.062*g**5
  const rack=clamp(Math.atan(2.457*k)+Math.sign(k)*(slip-.05*g),-.5,.5)
  let v=at(this.plan.speed,s+dir*u*.12)*(1+this.mood)
  const soon=at(this.plan.speed,s+dir*(u*.12+2+u*.25))*(1+this.mood)
  if(this.village&&s<520)v=Math.min(v,mix(this.village,30,smooth(440,520,s)))
  if(this.village&&dir<0&&s<640)v=Math.min(v,mix(this.village,at(this.plan.speed,s),smooth(500,640,s)))
  const err=angle(c.yaw-c.path.h-(dir<0?Math.PI:0))
  const off=Math.abs(c.lateral-this.lateral(s))
  v*=1-.12*smooth(.8,2,off)
  const want=(v-u)*2.6+clamp((soon-v)/(2+u*.25)*u,-11*F.brake,4)+9.8*c.grade+.15+.0003*u*u
  return {rack,k,v,soon,want,err,off}
 }
}
export class Local extends Driver{
 constructor(dir,seed=11){super(dir,{grip:.86,brake:.7,village:16,seed,wander:.1});this.foot=0}
 input(c){
  const a=this.aim(c),limit=Math.min(8.8,210/Math.max(10,c.u))*F.power
  const gas=clamp(a.want/limit,0,1),brake=clamp(-a.want/(11.6*F.brake),0,.96)
  // One foot, and it needs a moment to move from pedal to pedal.
  const foot=gas>0?gas:-brake
  this.foot+=clamp(foot-this.foot,-DT*11,DT*6)
  return {pilot:true,rack:a.rack,gas:Math.max(0,this.foot),brake:Math.max(0,-this.foot)}
 }
}
export class Keys extends Driver{
 constructor(dir,o={}){super(dir,o);this.every=Math.round((o.react||.1)/DT);this.lag=o.lag||.16;this.ahead=this.lag+.12;this.sloppy=o.sloppy||0;this.n=0;this.debt=0;this.key=0;this.out={gas:0,brake:0,steer:0};this.queue=[]}
 input(c){
  if(this.n++%this.every===0){
   const a=this.aim(c,this.every*DT),u=Math.max(3,c.u)
   const full=Math.min(.57,Math.atan(35.5*F.grip/(u*u+30))+.02)
   // Tap for part lock, hold for full. Fingers average out over a few taps.
   const need=clamp(a.rack/full,-1.3,1.3)*(1+(this.rand()*2-1)*this.sloppy)
   this.debt=clamp(this.debt+need-this.key,-1.1,1.1)
   this.key=Math.abs(this.debt)>.5&&Math.abs(need)>.06?Math.sign(this.debt):0
   const hot=u-a.v,past=u-a.soon
   const gas=hot<-.4&&past<1.2?1:0,brake=hot>1.1+this.sloppy*3*this.rand()?1:0
   this.queue.push([c.time+this.lag*(1+this.sloppy*this.rand()),{gas,brake,steer:this.key}])
  }
  while(this.queue.length&&this.queue[0][0]<=c.time)this.out=this.queue.shift()[1]
  return this.out
 }
}
export class Pad extends Driver{
 constructor(dir,o={}){super(dir,o);this.sloppy=o.sloppy||0;this.lag=o.lag||.1;this.ahead=this.lag+.04;this.queue=[];this.out={gas:0,brake:0,steer:0,analog:true};this.n=0}
 input(c){
  if(this.n++%4===0){
   const a=this.aim(c,4*DT),u=Math.max(3,c.u),full=Math.min(.57,Math.atan(35.5*F.grip/(u*u+30))+.02-.008*smooth(36,68,u))
   this.queue.push([c.time+this.lag,{analog:true,steer:clamp(a.rack/full+(this.rand()*2-1)*this.sloppy,-1,1),
    gas:clamp(a.want/Math.min(8.8,210/Math.max(10,u))*F.power,0,1),brake:clamp(-a.want/(11.6*F.brake),0,1)}])
  }
  while(this.queue.length&&this.queue[0][0]<=c.time)this.out=this.queue.shift()[1]
  return this.out
 }
}
/** Has never held a pad or used WASD to drive. Holds keys until it looks
 * right, notices late, brakes when the sign turns amber. No clever tapping. */
export class Novice extends Driver{
 constructor(dir,o={}){super(dir,{grip:.6,brake:.6,lane:.7,wander:.35,seed:41,top:31,...o});this.queue=[];this.out={gas:0,brake:0,steer:0};this.n=0;this.key=0;this.stop=false}
 input(c){
  if(this.n++%6===0){
   const u=Math.max(4,c.u),d=u*.75+3,t=road.position(c.s+this.dir*d,this.lateral(c.s+this.dir*d),0,this.p)
   this.aim(c,6*DT)
   const h=c.yaw+c.slide*.5+c.r*.22,cross=(t.z-c.z)*Math.cos(h)-(t.x-c.x)*Math.sin(h)
   const off=cross/d
   if(this.key===0){if(Math.abs(off)>.075)this.key=Math.sign(off)}else if(off*this.key<.012)this.key=0
   const v=at(this.plan.speed,c.s+this.dir*u*.35)
   if(u>v*1.05)this.stop=true;if(u<v*.96)this.stop=false
   this.queue.push([c.time+.24,{steer:this.key,brake:this.stop?1:0,gas:!this.stop&&u<Math.min(v*.97,34)?1:0}])
  }
  while(this.queue.length&&this.queue[0][0]<=c.time)this.out=this.queue.shift()[1]
  return this.out
 }
}
/** Slides through everything. Keys only: a dab of handbrake at the turn-in,
 * then throttle, and the steering keys say where to go. Reacts like a hand. */
export class Drifter extends Driver{
 constructor(dir,o={}){super(dir,{grip:.8,brake:.7,lane:0,wander:.1,seed:77,top:62,...o});this.queue=[];this.out={gas:0,brake:0,steer:0};this.n=0;this.dab=0;this.lazy=o.lazy||0}
 input(c){
  if(this.n++%7===0){
   const a=this.aim(c,7*DT),u=Math.max(4,c.u),dir=this.dir,curve=x=>road.val(c.s+dir*(3+u*x),4)*dir
   const bend=(curve(.25)+curve(.5)+curve(.8))/3,sharp=Math.abs(bend)>.012,side=Math.sign(bend),D=c.driftDir
   // Where the car will be in half a second against where it should be.
   const course=c.yaw+Math.atan2(c.v,u),T=.55,x=c.x+Math.cos(course)*u*T,z=c.z+Math.sin(course)*u*T
   const p=road.locate(x,z,c.s+dir*u*T,this.p),off=p.lateral*dir-Math.sign(bend)*.5
   let steer=0,gas=u<a.v?1:0,brake=u>a.v*1.06?1:0,hand=false
   if(D){steer=!sharp||side!==D?(off*D<-1.2?D:-D):off*D<-.1?D:off*D>.9?-D:D*(this.n%14<7?1:0);gas=1;brake=u>a.v*1.25?1:0}
   else if(sharp&&u>9){steer=side;if(c.time>this.dab){hand=true;this.dab=c.time+1.1}}
   else steer=Math.abs(a.rack)>.02?Math.sign(a.rack)*(this.rand()<Math.min(1,Math.abs(a.rack)*7)?1:0):0
   this.queue.push([c.time+.13+this.lazy*this.rand(),{gas,brake,steer,handbrake:hand,boost:!D&&c.wind>.5&&!sharp&&u<a.v}])
  }
  while(this.queue.length&&this.queue[0][0]<=c.time)this.out=this.queue.shift()[1]
  return this.out
 }
}
/** Drives everything into everything. Full throttle, never looks
 * at the walls, and mashes keys when stuck. */
export class Wrecker extends Driver{
 constructor(dir,o={}){super(dir,{grip:1.3,brake:.9,lane:0,wander:1.6,seed:99,...o});this.out={gas:1,brake:0,steer:0};this.n=0}
 input(c){
  if(this.n++%14===0){
   const u=Math.max(4,c.u),d=u*.55+4,t=road.position(c.s+this.dir*d,this.lateral(c.s+this.dir*d),0,this.p);this.aim(c,14*DT)
   const h=c.yaw+c.slide*.4,cross=(t.z-c.z)*Math.cos(h)-(t.x-c.x)*Math.sin(h),r=this.rand()
   this.out={gas:r<.96?1:0,brake:r>.97?1:0,steer:Math.abs(cross/d)>.05?Math.sign(cross):0,handbrake:r>.93&&r<.96,boost:c.wind>.3}
  }
  return this.out
 }
}
export const PEOPLE={
 drifter:d=>new Drifter(d),
 wrecker:d=>new Wrecker(d),
 novice:d=>new Novice(d),
 beginner:d=>new Keys(d,{grip:.62,brake:.62,lane:.5,react:.115,lag:.24,sloppy:.3,wander:.5,seed:5,top:36}),
 cruiser:d=>new Keys(d,{grip:.36,brake:.36,lane:.9,react:.075,lag:.16,sloppy:.05,wander:.12,seed:9,top:25}),
 quick:d=>new Keys(d,{grip:.74,brake:.68,lane:.1,react:.06,lag:.12,sloppy:.04,wander:.12,seed:3,top:60}),
 expert:d=>new Pad(d,{grip:.86,brake:.76,lane:0,lag:.07,sloppy:.012,wander:.05,seed:21})
}
