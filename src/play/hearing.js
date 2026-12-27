import {marmot} from './whistle.js'
import {Ear} from '../ear.js'
import {clamp} from '../route.js'

/** The one place where the game talks to the sound. `audio.js`, `engine.js` and
 * `ear.js` belong to the sound side and can be replaced. */
export class Hearing{
  constructor(game){
    const {audio}=game
    this.g=game;this.audio=audio;this.ear=new Ear(audio);this.desk=null;this.open=new Set()
    this.group=null;this.nextCrowd=0
    this.calls=[];this.call=0
    if(audio.context&&globalThis.Worker){
      const code=`const make=${marmot};for(let i=0;i<5;i++){
        const data=make(null,1,false);postMessage(data,[data.buffer])
      }`
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
      try{
        const worker=new Worker(url)
        worker.onmessage=e=>{
          const b=audio.context.createBuffer(1,e.data.length,24000)
          b.copyToChannel(e.data,0);this.calls.push(b)
          if(this.calls.length===5)worker.terminate()
        }
        worker.onerror=e=>{e.preventDefault();worker.terminate()}
      }catch{}finally{URL.revokeObjectURL(url)}
    }
    this.heard=null;this.started=false;this.far=null;this.loud=this.set=1
  }
  /** 0 to 1. Works on the common input, so it holds for everything. */
  volume(v){
    this.loud=v;const g=this.audio.enabled&&this.audio.bus?.gain;if(!g)return
    this.full??=g.value;g.setTargetAtTime(this.full*v,this.audio.context.currentTime,.05)
  }
  fader(){
    const f=this.audio.context.createGain();f.connect(this.audio.bus);this.open.add(f);return f
  }
  fade(f,sec){
    if(!f||!this.open.delete(f))return
    const t=this.audio.context.currentTime;f.gain.setValueAtTime(1,t);f.gain.linearRampToValueAtTime(0,t+sec)
    setTimeout(()=>f.disconnect(),sec*1000+250)
  }
  /** Nothing from the road may outlive the moment it belongs to. */
  hush(sec=.12){for(const f of [...this.open])this.fade(f,sec);this.desk=null;this.group=null;this.g.jingle?.hush();this.audio.params.epoch=(this.audio.params.epoch||0)+1}
  /** car: anything shaped like the vehicle. at: where the microphone stands,
   * or null for the driver. dt: seconds of driving, not of watching. */
  update(car,view,dt,paused,{at=null,cut=false,rate=1,flow=0}={}){
    const {audio}=this,h=this.heard?.of===car?this.heard:this.heard=Object.assign(Object.create(car),{of:car})
    if(cut||paused&&!this.paused){
      for(const f of this.open)this.fade(f,.024)
      this.desk=this.group=null;this.g.jingle?.hush()
    }
    this.paused=paused
    if(audio.enabled&&this.g.stage.world&&car.path&&
       (cut||h.facing!==car.direction||Math.hypot(car.x-h.probeX,car.z-h.probeZ)>3)){
      habitat(this.g.stage,car,h)
      h.facing=car.direction;h.probeX=car.x;h.probeZ=car.z
      h.returnL=reflector(this.g.stage.world,car,-car.direction)
      h.returnR=reflector(this.g.stage.world,car,car.direction)
    }
    // The joints in the tarmac are smaller than the ones on bridges.
    h.jolt=Math.max(car.jolt||0,(car.seam||0)*.55)
    this.ear.update(at,dt,cut);audio.rate=clamp(rate,.25,1);audio.flow=clamp(flow,0,1)
    if(audio.enabled&&this.set!==this.loud){this.set=this.loud;this.volume(this.loud)}
    const water=Math.max((this.g.road.water[car.s|0]||0)/255,h.stream||0)
    const log=car.edges?.log,event=log?.[log.length-1]
    if(event!==this.event){
      if(event?.at&&this.log===log&&!paused&&!cut){
        h.prop=event.at.kind;h.knocked=(h.knocked||0)+1
      }
      this.event=event
    }
    this.log=log
    if(audio.enabled&&!this.started&&!paused){
      this.started=true
      // The first key is usually the throttle, and the car has left before
      // the sound is up. Show the engine one moment at rest, so it starts.
      if(this.g.begun||Math.abs(car.u)<1)audio.update(Object.assign(Object.create(h),{rpm:900,u:0,throttle:0,gasLoad:0}),view,dt,false,water)
    }
    if(audio.enabled)this.audience(car,view,paused)
    audio.update(h,view,dt,paused,water)
  }
  cheer(x,z,power=1){
    const c=this.g.c,ctx=this.audio.context
    if(!this.audio.enabled||!ctx)return
    if(!this.audio.crowd)return
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    source.buffer=this.audio.crowd
    const soft=power<.2,side=Math.random()<.5?-1:1
    const out=this.desk||=this.fader()
    gain.connect(pan).connect(out)
    const group={x:x+Math.cos(c.yaw)*7-side*6*Math.sin(c.yaw),z:z+Math.sin(c.yaw)*7+side*6*Math.cos(c.yaw),power,source,pan,gain,rate:(soft?.87:.94)+.13*Math.random()}
    if(this.group)this.group.gain.gain.setTargetAtTime(0,ctx.currentTime,.085)
    this.group=group
    source.onended=()=>{if(this.group===group)this.group=null;pan.disconnect()}
    gain.gain.value=0
    const at=ctx.currentTime,env=ctx.createGain()
    source.connect(env).connect(gain)
    env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(1,at+.08)
    env.gain.setTargetAtTime(0,at+1.65,.24)
    source.start(at,Math.random()*2.68);source.stop(at+3.45)
    this.nextCrowd=ctx.currentTime+3.6+Math.random()*2.9
  }
  whistle(x,z,near=1){
    const ctx=this.audio.context,c=this.g.c;if(!this.audio.enabled||ctx?.state!=='running')return
    const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz,2),pan=ctx.createStereoPanner(),source=ctx.createBufferSource()
    pan.pan.value=clamp((dz*Math.cos(c.yaw)-dx*Math.sin(c.yaw))/d,-1,1)*.85
    const inside=this.g.mode===2
    const calls=this.audio.marmots||this.calls
    if(!calls.length)return
    const gain=ctx.createGain(),air=ctx.createBiquadFilter()
    source.buffer=calls[this.call++%calls.length]
    source.playbackRate.value=.965+.058*Math.random()
    gain.gain.value=clamp(near,0,1)*(inside?.31:1)*(calls===this.calls?1:.054)
    air.frequency.value=(inside?4700:7400)+near*3200
    source.connect(air).connect(gain).connect(pan)
    pan.connect(this.desk||=this.fader())
    source.onended=()=>{source.disconnect();pan.disconnect()}
    source.start()
  }
  audience(c,view,paused){
    const t=this.audio.context.currentTime
    if(!paused&&c.s<790&&t>this.nextCrowd)this.cheer(c.x,c.z,.11)
    const g=this.group
    if(!g)return
    const dx=g.x-c.x,dz=g.z-c.z,d=Math.hypot(dx,dz,2)
    const a=Math.cos(c.yaw),b=Math.sin(c.yaw)
    g.gain.gain.setTargetAtTime(paused?0:(view===2?.32:.64)*g.power*13/(7+d),t,.038)
    g.pan.pan.setTargetAtTime((dz*a-dx*b)/d,t,.046)
    g.source.playbackRate.setTargetAtTime(g.rate*343/(343-clamp(c.u*(dx*a+dz*b)/d,-90,90)),t,.048)
  }
  /** Where the microphone is, seen from the car, and how fast they close. */
  microphone(cam,car,step,cut){
    const dx=cam.position.x-car.x,dy=cam.position.y-car.y-.5,dz=cam.position.z-car.z,distance=Math.hypot(dx,dy,dz),e=cam.matrixWorld.elements
    const closing=cut||!this.far||step<=0?this.approach(cam,car,distance):this.closing+((this.far-distance)/step-this.closing)*Math.min(1,step*14)
    this.far=distance;this.closing=clamp(closing,-110,110)
    return {distance,side:clamp(-(dx*e[0]+dy*e[1]+dz*e[2])/Math.max(4,distance),-1,1),closing:this.closing,angle:Math.acos(clamp((dx*Math.cos(car.yaw)+dz*Math.sin(car.yaw))/Math.max(.1,distance),-1,1))}
  }
  /** On the first frame of a shot there is no history. A camera that rides
   * along keeps its distance, one that stands is passed at full speed. */
  approach(cam,car,distance){
    if(this.g.film.director.moving)return 0
    return car.u*((cam.position.x-car.x)*Math.cos(car.yaw)+(cam.position.z-car.z)*Math.sin(car.yaw))/Math.max(1,distance)
  }
}

// Search along the road normal for terrain rising above the exhaust.
// Interpolate the crossing to avoid discrete jumps between range samples.
export function reflector(world,c,side){
 const p=c.path
 let prev=0,last=-1
 for(const d of [5,8,13,21,34,55,80]){
   const y=world.land(c.x-p.sn*d*side,c.z+p.c*d*side)-c.y-1.5-.09*d
   if(y>0)return prev+(d-prev)*(-last)/(y-last)
   prev=d;last=y
 }
 return 80
}

// Probe on the reflector cadence, using the positions accepted by the world.
function habitat(stage,c,h){
 const co=Math.cos(c.yaw),sn=Math.sin(c.yaw)
 h.herd=h.stream=h.falls=h.waterPan=h.herdPan=0
 for(const a of stage.cattleSites||[]){
   const x=a[0]-c.x,z=a[2]-c.z,d=x*x+z*z+(a[1]-c.y)**2
   if(d>14400)continue
   const power=(1-d/14400)*30/Math.sqrt(600+d)
   if(power>h.herd){h.herd=power;h.herdPan=(co*z-sn*x)/Math.sqrt(d+4)}
 }
 for(const a of stage.fallSites||[]){
   const x=a[0]-c.x,z=a[2]-c.z,d=x*x+z*z+(a[3]-c.y)**2
   if(d>90000)continue
   const power=(1-d/90000)*62/Math.sqrt(3900+d)
   if(power>h.falls){h.falls=power;h.waterPan=(co*z-sn*x)/Math.sqrt(d+4)}
 }
 for(const course of stage.world.streams?.courses||[]){
   const step=Math.max(1,Math.round(5/course.step))
   for(let i=0;i<course.rows;i+=step){
     const a=course.points[i],x=a.x-c.x,z=a.z-c.z,d=x*x+z*z+(a.y-c.y)**2
     if(d>4900)continue
     const power=(1-d/4900)*12/Math.sqrt(144+d)
     if(power>h.stream){h.stream=power;if(power>h.falls)h.waterPan=(co*z-sn*x)/Math.sqrt(d+4)}
   }
 }
}
