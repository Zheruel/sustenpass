import {smooth} from '../route.js'
import {boundary,roadGap} from '../margin.js'

/** Metres of air between the car's flank and the wall on that side. */
export function wallGap(road,c,side){
  const kind=boundary(road,c.s,side)
  if(c.path.tunnel)return 3.7-side*c.lateral-.93-Math.abs(Math.sin(c.yaw-c.path.h))*1.2
  if(kind===0||kind===7)return 9
  return road.val(c.s,7)+roadGap(road,c.s,side,.92,kind)-side*c.lateral-.93-Math.abs(Math.sin(c.yaw-c.path.h))*1.2
}
export const sliding=c=>c.drift>.5&&Math.hypot(c.u,c.v)>6.5
/** The memory behind the rewind, and the top speed. Driving is its own
 * reward: nothing is counted and nobody is praised. No pixels and no sound,
 * so it runs in Node too. say(type, e): best {kind,value,old}. */
export class Rhythm{
  constructor({road,c,session,plans,store,say=()=>{}}){
    Object.assign(this,{road,c,session,plans,store,say})
    this.best={speed:0,...store.get('best',{})};this.tick=0;this.memory=30;this.fresh()
  }
  /** After any jump: nothing from before can be wound back. */
  fresh(){this.floor=this.session.now;this.marks=[];this.top=0}
  step(dt,pilot=false){
    const {c,session}=this
    if(++this.tick%15===0){this.marks.push({t:session.now,session:session.save()});if(this.marks.length>270)this.marks.shift()}
    if(pilot||c.hop>.5||c.away)return
    const v=Math.hypot(c.u,c.v)*3.6;if(v>this.top){this.top=v;return}
    // Noted once it is over, not while the eyes are needed.
    if(v<this.top-14){
      const now=Math.round(this.top),old=this.best.speed;this.top=0
      if(now>=150&&now>old){this.best.speed=now;this.store.set('best',this.best);this.say('best',{kind:'speed',value:now,old})}
    }
    if(this.top<100)this.top=Math.min(this.top,v+10)
  }
  /** Rewind to time t. The car has to be put there by the caller first. */
  back(t){
    const {marks,session,c}=this
    while(marks.length>1&&marks.at(-1).t>t+.01)marks.pop()
    const m=marks.at(-1);this.top=0
    if(!m){session.now=t;return}
    session.load(m.session,c,t);marks[marks.length-1]={t:m.t,session:session.save()}
  }
}
export {smooth}
