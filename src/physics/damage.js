import {clamp,smooth} from '../route.js'
export const DENTS=10
/** What the car has been through. Every blow leaves a dent where it landed;
 * hard ones bend the steering, cost power and grip. Positions are in the
 * space of the car: forward, right, up from the road. */
export class Damage{
 constructor(car){this.car=car;this.on=2;this.serial=0;this.log=[];this.rubs=[0,0,0,0];this.clear()}
 /** As new. What was before stays known, for the film. */
 clear(){if(this.level||this.rubs.some(x=>x))this.keep();this.dents=[];this.last=null;this.rubs=[0,0,0,0];this.level=0;this.pull=0;this.power=1;this.grip=1;this.front=this.rear=this.left=this.right=0;this.serial++}
 /** Paint that stays on a wall: left, right, front, rear, 0 to 1. */
 rub(f,r,metres){
  if(!this.on)return;const i=Math.abs(r)>.7?r<0?0:1:f>0?2:3,was=this.rubs[i];this.rubs[i]=Math.min(1,was+metres*.02)
  if(Math.floor(was*12)!==Math.floor(this.rubs[i]*12))this.keep(was,i)
  this.serial++
 }
 /** A blow at (f,r,h), from the car outwards along (df,dr,dh), as a change of
  * speed in m/s within one step. */
 hit(f,r,h,df,dr,dh,dv,kind){
  if(!this.on||!(dv>.02))return
  // One crash lasts several steps. They add up to one dent.
  const now=this.car.time,o=this.last
  if(o&&now-o.t<.22&&Math.hypot(f-o.f,r-o.r)<1.1){o.dv+=dv;o.t=now}
  else this.last={f,r,h,df,dr,dh,dv,t:now,done:0}
  const q=this.last;if(q.dv<.7)return
  const deep=clamp((q.dv-.7)*.036,0,.30);if(deep-q.done<.004)return
  if(!q.dent){
   this.keep()
   // Close to an old one it goes deeper there.
   q.dent=this.dents.find(d=>Math.hypot(d.f-f,d.r-r,d.h-h)<.45)
   if(!q.dent){q.dent={f,r,h,df,dr,dh,deep:0,size:.4};if(this.dents.length>=DENTS){let w=0;this.dents.forEach((d,i)=>{if(d.deep<this.dents[w].deep)w=i});this.dents.splice(w,1)}this.dents.push(q.dent)}
  }
  const more=deep-q.done;q.done=deep
  q.dent.deep=Math.min(.36,q.dent.deep+more);q.dent.size=.34+q.dent.deep*1.7;this.serial++
  if(f>1.2)this.front+=more;if(f<-1.2)this.rear+=more
  this.level=clamp(this.level+more*2.2,0,1)
  if(this.on>1){
   if(Math.abs(f)>.7&&Math.abs(r)>.6)this.pull=clamp(this.pull+Math.sign(r)*more*.045*(f>0?1:.3),-.014,.014)
   this.power=1-.30*smooth(.12,.7,this.rear);this.grip=1-.07*smooth(.15,1,this.level)
  }
 }
 state(){return {rubs:[...this.rubs],dents:this.dents.map(d=>({...d})),level:this.level,pull:this.pull,power:this.power,grip:this.grip,front:this.front,rear:this.rear}}
 keep(was,i){this.log.push({t:this.clock?.()??this.car.time,s:this.state()});if(i!==undefined)this.log.at(-1).s.rubs[i]=was;if(this.log.length>160)this.log.shift()}
 /** What it looked like at time t. */
 at(t){for(const e of this.log)if(e.t>t)return e.s;return this}
 /** As it was at time t. */
 back(t){let s=null;while(this.log.length&&this.log.at(-1).t>t)s=this.log.pop().s;if(s){Object.assign(this,s);this.serial++}this.last=null}
}
