import {clamp,damp,mix,smooth,SUMMIT,STATIONS} from '../route.js'
import {CHAPTERS,key,gate,finish,PLACES} from './chapters.js'
import {findBends} from './bends.js'

const at=(a,s)=>{s=clamp(s,0,a.length-1.001);return mix(a[s|0],a[(s|0)+1],s%1)}
export const KNOWN=2
/** Reads the drive. No drawing and no sound in here, so the same code runs
 * in the browser and against scripted drivers in Node.
 * Emits: bend, chapter, arrive, place, able. */
export class Session{
  constructor(road,plans,store,emit=()=>{}){
    Object.assign(this,{road,plans,store,emit})
    this.bends={}
    for(const dir of [1,-1])this.bends[dir]=findBends(road,plans[dir],dir)
    const seen=store.get('bends',{})
    this.known={1:this.restore(seen.u,1),[-1]:this.restore(seen.d,-1)}
    this.records=store.get('chapters',{})
    this.full=store.get('full',{})
    this.places=store.get('places',[])
    this.flow=0;this.feel=0;this.skill=0;this.able=!!store.get('able')
    this.run=null
    this.now=0;this.busy=0;this.jerk=0;this.lastAy=0;this.lastSteer=0;this.still=0
    this.lastS=null;this.bend=null;this.cursor={1:0,[-1]:0};this.quiet=true
  }
  restore(row,dir){
    const out=new Float32Array(this.bends[dir].length)
    if(Array.isArray(row)&&row.length===out.length)row.forEach((v,i)=>out[i]=clamp(+v||0,0,KNOWN))
    return out
  }
  saveBends(){this.store.set('bends',{u:[...this.known[1]],d:[...this.known[-1]]})}
  knowledge(dir,id){return clamp(this.known[dir][id]/KNOWN,0,1)}
  tally(dir,a=0,b=1e9){
    let known=0,total=0
    for(const bend of this.bends[dir])if(bend.apex>=a&&bend.apex<b){total++;if(this.known[dir][bend.id]>=KNOWN)known++}
    return {known,total}
  }
  /** Call after any jump. Nothing that was running still counts. */
  moved(c){
    this.run=null;this.bend=null;this.lastS=c.s;this.lastDir=c.direction;this.lastAy=c.ay;this.lastSteer=c.steer;this.still=0
    this.trip=null
  }
  /** One drive, from wherever it began until an end of the road. */
  travel(c,dt,manual,hit){
    const dir=c.direction,s=c.s
    let t=this.trip
    if(t&&dir!==t.dir){t.turned+=dt;if(t.turned>2.5)t=null}else if(t)t.turned=0
    if(!t){
      if(!u0(c))return
      t={dir,s0:s,t0:this.now,time:0,penalty:0,touches:0,learned:0,flows:[],pilot:0,length:0,turned:0,last:s}
    }
    this.trip=t
    t.length+=Math.abs(s-t.last);t.last=s;t.time=this.now-t.t0+t.penalty
    if(hit)t.touches++
    if(!manual)t.pilot+=dt
    if(dir!==t.dir||t.length<2500||!(dir>0?s>=SUMMIT:s<=STATIONS[0]))return
    this.trip=null
    const whole=dir>0?t.s0<=STATIONS[0]+60:t.s0>=16460,drove=t.pilot<1
    const e={dir,time:t.time,length:t.length,touches:t.touches,learned:t.learned,flow:mean(t.flows),from:t.s0,whole,drove,t0:t.t0}
    if(whole&&drove)e.full=this.whole(dir,t.time)
    this.emit('arrive',e)
  }
  whole(dir,time){
    const k=dir>0?'u':'d',old=this.full[k]?.t,best=old===undefined||time<old
    this.full[k]={t:best?time:old,runs:(this.full[k]?.runs||0)+1};this.store.set('full',this.full)
    return {dir,time,best,old}
  }
  /** A reset keeps the clock running and costs three seconds and the clean mark. */
  recovered(c){
    if(this.run){this.run.penalty+=3;this.run.clean=false}
    if(this.trip){this.trip.penalty+=3;this.trip.last=c.s}
    this.flow*=.3;this.bend=null;this.lastS=c.s;this.lastDir=c.direction
  }
  /** For rewinding. What was running, as it was. */
  save(){
    const copy=o=>o&&{...o,flows:o.flows.slice()}
    return {run:copy(this.run),trip:copy(this.trip),flow:this.flow}
  }
  load(o,c,t){
    this.now=t;this.run=o.run;this.trip=o.trip;this.flow=o.flow;this.bend=null;this.touching=false
    this.lastS=c.s;this.lastDir=c.direction;this.lastSteer=c.steer;this.lastAy=c.ay;this.savedAt=Math.min(this.savedAt||0,t)
  }
  step(c,dt,manual=true){
    const {direction:dir}=c,s=c.s,prev=this.lastS??s
    this.now+=dt
    const plan=this.plans[dir],ref=at(plan.speed,s),u=Math.max(0,c.u),ratio=u/ref
    if(this.lastDir!==undefined&&dir!==this.lastDir&&this.run){const {trip}=this;this.moved(c);this.trip=trip}
    this.lastDir=dir
    // Hands: how much more the steering works than the road asks for.
    const rate=Math.abs(c.steer-this.lastSteer)/dt*(u*.08+.4),jerk=Math.abs(c.ay-this.lastAy)/dt
    this.lastSteer=c.steer;this.lastAy=c.ay
    this.busy=damp(this.busy,rate,2.6,dt);this.jerk=damp(this.jerk,jerk,2.6,dt)
    const hit=c.contact&&c.impact>.35,touch=hit&&!this.touching
    if(hit)this.touchAt=this.now
    if(hit&&!this.touching){
      this.flow*=1-.5*smooth(.3,4,c.impact);this.touching=true
      if(this.run)this.run.clean=false
      if(this.bend)this.bend.hit=true
    }
    // Rattling along one wall is one touch.
    if(!c.contact&&this.now-(this.touchAt??-9)>1.3)this.touching=false
    if(!manual&&this.run)this.run.assisted=true
    this.watchBend(c,dt,u,ref,manual)
    // Standing still lets it go gently. Slow driving does not.
    if(u<4)this.flow*=Math.exp(-dt*.12)
    this.feel=damp(this.feel,this.flow,.9,dt)
    this.clock(c,dt,prev,s,dir,manual)
    this.travel(c,dt,manual,touch)
    this.look(c,dt,u,manual)
    this.lastS=s
  }
  watchBend(c,dt,u,ref,manual){
    const dir=c.direction,list=this.bends[dir],s=c.s
    let i=this.cursor[dir]
    while(i<list.length&&(s-list[i].exit)*dir>14)i++
    while(i>0&&(s-list[i-1].exit)*dir<=0)i--
    this.cursor[dir]=i
    const b=list[i];this.next=b||null
    if(this.bend&&(this.bend.b!==b||(s-b.exit)*dir>0)){
      if((s-this.bend.b.exit)*dir>-1)this.closeBend(manual)
      this.bend=null
    }
    if(!b||(s-b.entry)*dir<-6||(s-b.exit)*dir>0||u<3)return
    if(!this.bend){
      if((s-b.apex)*dir>0)return
      this.bend={b,t:0,low:9,busy:0,jerk:0,wild:0,stab:0,spin:0,late:0,exit:0,aid:0,hand:0,flips:0,sign:0,keys:!c.analog,hit:false,away:0,manual}
    }
    const q=this.bend,past=(s-b.apex)*dir>0
    q.t+=dt;q.low=Math.min(q.low,u/ref);q.busy+=this.busy*dt;q.jerk+=this.jerk*dt
    q.manual&&=manual
    const slide=smooth(.12,.3,Math.abs(c.slide))+smooth(.15,.26,Math.abs(c.slipF))*.6
    q.wild+=slide*dt
    q.late+=smooth(1.1,1.3,u/ref)*dt
    if(past){q.stab+=smooth(.1,.5,c.brake)*dt;q.spin+=smooth(.12,.5,c.wheelSpin)*dt;q.exit=u/ref}
    // Fingers can only tap, so on keys count corrections instead of movement.
    const sign=Math.abs(c.steerInput)>.45?Math.sign(c.steerInput):0
    if(sign&&sign!==q.sign){if(q.sign)q.flips++;q.sign=sign}
    if(Math.abs(c.lateral)>c.path.width-.72)q.away+=dt
  }
  /** Marks out of one for hands, balance, carried speed and the exit. */
  grade(q){
    const t=Math.max(.4,q.t)
    const hands=q.keys?1-.9*smooth(.25,1.5,q.flips/(1+t*.35)):1-smooth(.16,.62,q.busy/t)*.75-smooth(10,34,q.jerk/t)*.25
    const balance=1-smooth(.06,.6,q.wild/t+q.away*.35)
    const carry=.48+.52*smooth(.42,.93,q.low)
    const exit=1-.6*smooth(.1,.7,q.stab)-.4*smooth(.15,.7,q.spin)
    const score=(.34*hands+.24*balance+.26*carry+.16*exit)*(q.hit?.25:1)
    return {hands,balance,carry,exit,score:clamp((score-.3)/.64,0,1)}
  }
  closeBend(manual){
    const q=this.bend,b=q.b
    if(!q.manual||!manual)return
    const marks=this.grade(q),dir=b.dir,was=this.known[dir][b.id]
    this.flow+=(marks.score-this.flow)*(marks.score>this.flow?.17:.2)*mix(.7,1.25,smooth(.4,2.6,b.turn))
    if(this.run)this.run.flows.push(marks.score)
    if(this.trip)this.trip.flows.push(marks.score)
    // Two good passes and the bend is yours. A calm one counts for half.
    let now=was
    if(q.hit||q.wild>1.1)now=Math.max(0,was-1)
    else if(q.away<.5){
      // With the car's help a bend can be half yours, never all of it.
      const aided=q.aid>.25||q.hand>q.t*.55
      now=aided?Math.max(was,Math.min(1,was+.6)):Math.min(KNOWN,was+(q.low>.74&&marks.score>.4?1:.7))
      this.skill=clamp(this.skill+(!aided&&q.low>.84&&marks.score>.55?1:-.5),0,6)
      if(this.skill>=5&&!this.able){this.able=true;this.store.set('able',1);this.emit('able',{})}
    }
    if(now!==was){this.known[dir][b.id]=now;this.dirty=true}
    if(this.trip&&now>=KNOWN&&was<KNOWN)this.trip.learned++
    this.emit('bend',{bend:b,marks,learned:now>=KNOWN&&was<KNOWN,known:now/KNOWN})
  }
  clock(c,dt,prev,s,dir,manual){
    const moving=(s-prev)*dir
    if(this.run){
      const r=this.run,end=finish(r.chapter,dir)
      r.time=this.now-r.t0+r.penalty
      if((s-end)*dir>=0&&(prev-end)*dir<0){
        const over=moving>0?(s-end)*dir/moving*dt:0
        this.close(r,this.now-over-r.t0+r.penalty,this.now-over)
      }
    }
    if(moving>0&&moving<4)for(const chapter of CHAPTERS){
      const g=gate(chapter,dir)
      if((s-g)*dir>=0&&(prev-g)*dir<0){
        const over=(s-g)*dir/moving*dt
        this.run={chapter,dir,t0:this.now-over,time:over,penalty:0,clean:true,flows:[],assisted:!manual}
      }
    }
    if(this.dirty&&(this.now-(this.savedAt||0)>4)){this.dirty=false;this.savedAt=this.now;this.saveBends()}
  }
  close(r,time,t1){
    this.run=null
    const {chapter,dir}=r,k=key(chapter.id,dir)
    if(r.assisted)return
    const old=this.records[k],best=!old||time<old.t
    this.records[k]={t:best?time:old.t,runs:(old?.runs||0)+1};this.store.set('chapters',this.records)
    this.emit('chapter',{chapter,dir,time,best,old:old?.t,clean:r.clean,t0:r.t0,t1})
  }
  look(c,dt,u,manual){
    this.still=u<.4&&manual?this.still+dt:0
    if(this.still<2.2)return
    const place=PLACES.find(p=>Math.abs(p.s-c.s)<34)
    if(place&&!this.places.includes(place.id)&&this.now>3){
      this.places.push(place.id);this.store.set('places',this.places)
      this.emit('place',place)
    }
  }
}
const u0=c=>Math.abs(c.u)>.05
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0
