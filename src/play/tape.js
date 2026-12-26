import {SURFACE as GROUND} from '../world/ground.js'
import {Vehicle,RF,RR} from '../dynamics.js'
import {clamp,mix,angle} from '../route.js'

/** Everything the car, the cameras and the sound need to live a moment
 * again. A fixed ring, written forty times a second, never reallocated. */
const SMOOTH=['x','y','z','s','lateral','u','v','r','ax','ay','pitch','roll','bob','grade','bank','steer','steerRear','rpm','throttle','brake','gasLoad','skid','wheelSpin','wheelSpeed','slide','rough','snow','impact','scrape','thud','jolt','seam','tc','abs','esc','slipF','slipR','scrubF','scrubR','tyrePan','travel','sport','hand','pop','blip','drift','hop','vy','steerInput','odometer','runtime','coolant','oil','range']
const STEP=['gear','limiter','shiftSerial','direction','assist','auto','contact','paddle','away']
const EXTRA=['yaw','m0','m1','m2','m3','cut','hf','ht','hm','ha','hr','hq','un','ls','lt','lm','lh','a0','a1','a2','a3','h0','cx','cy','cz','q0','q1','q2','q3','v0','v1','v2','w0','w1','w2']
const POSE=['cx','cy','cz','q0','q1','q2','q3','v0','v1','v2','w0','w1','w2']
const NAMES=[...SMOOTH,...STEP,...EXTRA],K=NAMES.length
const I=Object.fromEntries(NAMES.map((n,i)=>[n,i]))
export const HZ=40
export class Tape{
  constructor(minutes=20){
    this.size=Math.round(minutes*60*HZ);this.data=new Float32Array(this.size*K)
    this.clock=new Float64Array(this.size)
    this.head=0;this.count=0;this.cuts=0;this.tick=0;this.tag=0
  }
  get start(){return this.count?this.clock[(this.head-this.count+this.size)%this.size]:0}
  get end(){return this.count?this.clock[(this.head-1+this.size)%this.size]:0}
  cut(){this.cuts++;this.tick=0}
  push(c,now){
    if(this.tick++%3)return
    const o=this.head*K,d=this.data
    for(let i=0;i<SMOOTH.length;i++)d[o+i]=c[SMOOTH[i]]
    d[o+I.gear]=c.gear;d[o+I.limiter]=c.limiter;d[o+I.shiftSerial]=c.shiftSerial;d[o+I.direction]=c.direction
    d[o+I.assist]=c.assist;d[o+I.auto]=+c.auto;d[o+I.contact]=c.contact;d[o+I.paddle]=c.paddle
    const q=c.shift;d[o+I.hf]=q.from;d[o+I.ht]=q.to;d[o+I.hm]=+q.manual;d[o+I.ha]=q.age;d[o+I.hr]=q.rpmFrom;d[o+I.hq]=q.rpmTo
    d[o+I.away]=+c.away;d[o+I.un]=Math.max(0,GROUND.indexOf(c.under));const e0=c.landing;d[o+I.ls]=e0.serial;d[o+I.lt]=e0.time;d[o+I.lm]=e0.metres;d[o+I.lh]=e0.hard
    d[o+I.yaw]=c.yaw
    for(let k=0;k<4;k++){d[o+I.m0+k]=c.axleMotion[k]%6283.185307179586;d[o+I.a0+k]=c.axleSpeeds[k]}
    d[o+I.h0]=c.susp[0];const pose=c.pose;for(const k of POSE)d[o+I[k]]=pose[k]
    d[o+I.cut]=this.cuts;
    this.clock[this.head]=now
    this.head=(this.head+1)%this.size;this.count=Math.min(this.count+1,this.size)
  }
  slot(i){return (this.head-this.count+i+this.size*2)%this.size}
  /** Index of the last sample at or before t. */
  find(t){
    let a=0,b=this.count-1
    while(a<b){const m=(a+b+1)>>1;if(this.clock[this.slot(m)]<=t)a=m;else b=m-1}
    return a
  }
  value(i,name){return this.data[this.slot(i)*K+I[name]]}
  /** Fill an actor with the state at time t. Cubic for the path, so slow
   * motion stays smooth, and never across a jump. */
  read(t,actor){
    t=clamp(t,this.start,this.end)
    const i=Math.min(this.find(t),this.count-2),d=this.data
    if(i<0)return actor
    const A=this.slot(i),B=this.slot(i+1),ta=this.clock[A],tb=this.clock[B],a=A*K,b=B*K
    const joined=d[a+I.cut]===d[b+I.cut],f=joined?clamp((t-ta)/Math.max(1e-6,tb-ta),0,1):0
    for(let k=0;k<SMOOTH.length;k++)actor[SMOOTH[k]]=mix(d[a+k],d[b+k],f)
    if(joined&&i>0&&i<this.count-2){
      const z=this.slot(i-1)*K,e=this.slot(i+2)*K
      if(d[z+I.cut]===d[a+I.cut]&&d[e+I.cut]===d[b+I.cut])for(let k=0;k<3;k++){
        const p0=d[z+k],p1=d[a+k],p2=d[b+k],p3=d[e+k]
        actor[SMOOTH[k]]=p1+.5*f*(p2-p0+f*(2*p0-5*p1+4*p2-p3+f*(3*(p1-p2)+p3-p0)))
      }
    }
    actor.yaw=d[a+I.yaw]+angle(d[b+I.yaw]-d[a+I.yaw])*f
    for(const n of STEP)actor[n]=d[a+I[n]]
    actor.auto=!!actor.auto;actor.away=!!actor.away;actor.under=GROUND[d[a+I.un]];const l=actor.landing;l.serial=d[a+I.ls];l.time=d[a+I.lt];l.metres=d[a+I.lm];l.hard=d[a+I.lh]
    actor.cutId=d[a+I.cut]
    const q=actor.shift;q.serial=actor.shiftSerial;q.from=d[a+I.hf];q.to=d[a+I.ht];q.manual=!!d[a+I.hm];q.down=q.to<q.from;q.rpmFrom=d[a+I.hr];q.rpmTo=d[a+I.hq];q.age=d[a+I.ha]+(joined?(tb-ta)*f:0)
    for(let k=0;k<4;k++){
      // Above 152 km/h a front wheel turns more than half a revolution
      // between samples. Unwrap about its measured travel, not zero.
      const v0=d[a+I.a0+k],v1=d[b+I.a0+k],start=d[a+I.m0+k]
      const travel=.5*(v0+v1)*(tb-ta)/(k<2?RF:RR)
      actor.axleMotion[k]=start+(travel+angle(d[b+I.m0+k]-start-travel))*f
      actor.axleSpeeds[k]=mix(v0,v1,f)
    }
    for(const k of POSE)actor[k]=d[a+I[k]]+(d[b+I[k]]-d[a+I[k]])*f
    const h=mix(d[a+I.h0],d[b+I.h0],f);actor.susp[0]=actor.susp[3]=h;actor.susp[1]=actor.susp[2]=-h
    actor.time=t
    actor.path=actor.road.at(actor.s,actor.path);actor.path.lateral=actor.lateral
    actor.shelter=actor.road.shelter(actor.s)
    return actor
  }
  /** Forget everything after time t. */
  back(t){while(this.count>1&&this.clock[this.slot(this.count-1)]>t){this.head=(this.head-1+this.size)%this.size;this.count--}this.tick=0}
  /** The earliest moment that belongs to the same piece of driving. */
  joined(from){
    let i=this.count-1;if(i<0)return 0;const id=this.value(i,'cut')
    while(i>0&&this.clock[this.slot(i-1)]>=from&&this.value(i-1,'cut')===id)i--
    return this.clock[this.slot(i)]
  }
  actor(road){const c=new Vehicle(road);c.playback=true;c.tape=this;return c}
}
