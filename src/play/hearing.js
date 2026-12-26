import spectator from '../sound/festival.js'
import {Ear} from '../ear.js'
import {clamp} from '../route.js'

/** The one place where the game talks to the sound. `audio.js`, `engine.js` and
 * `ear.js` belong to the sound side and can be replaced. */
export class Hearing{
  constructor(game){
    const {audio}=game
    this.g=game;this.audio=audio;this.ear=new Ear(audio);this.desk=null;this.open=new Set()
    this.group=null;this.nextCrowd=0
    const raw=atob(spectator),pcm=new Int16Array(raw.length/2-22)
    for(let i=0;i<pcm.length;i++)pcm[i]=raw.charCodeAt(44+i*2)|(raw.charCodeAt(45+i*2)<<8)
    this.crowd=Float32Array.from(pcm,x=>x/32768)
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
  hush(sec=.12){for(const f of [...this.open])this.fade(f,sec);this.desk=null}
  /** car: anything shaped like the vehicle. at: where the microphone stands,
   * or null for the driver. dt: seconds of driving, not of watching. */
  update(car,view,dt,paused,{at=null,cut=false,rate=1,flow=0}={}){
    const {audio}=this,h=this.heard?.of===car?this.heard:this.heard=Object.assign(Object.create(car),{of:car})
    if(audio.enabled&&this.g.stage.world&&car.path&&
       (cut||h.facing!==car.direction||Math.hypot(car.x-h.probeX,car.z-h.probeZ)>3)){
      h.facing=car.direction;h.probeX=car.x;h.probeZ=car.z
      h.returnL=reflector(this.g.stage.world,car,-car.direction)
      h.returnR=reflector(this.g.stage.world,car,car.direction)
    }
    // The joints in the tarmac are smaller than the ones on bridges.
    h.jolt=Math.max(car.jolt||0,(car.seam||0)*.55)
    this.ear.update(at,dt,cut);audio.rate=clamp(rate,.25,1);audio.flow=clamp(flow,0,1)
    if(audio.enabled&&this.set!==this.loud){this.set=this.loud;this.volume(this.loud)}
    const water=this.g.road.water[car.s|0]/255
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
    if(!this.sample){
      this.sample=ctx.createBuffer(1,this.crowd.length,16000)
      this.sample.copyToChannel(this.crowd,0)
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    source.buffer=this.sample
    const soft=power<.2,side=Math.random()<.5?-1:1
    const out=this.desk||=this.fader()
    source.connect(gain).connect(pan).connect(out)
    const group={x:x+Math.cos(c.yaw)*7-side*6*Math.sin(c.yaw),z:z+Math.sin(c.yaw)*7+side*6*Math.cos(c.yaw),power,source,pan,gain,rate:(soft?.57:.94)+.16*Math.random()}
    if(this.group)this.group.gain.gain.setTargetAtTime(0,ctx.currentTime,.085)
    this.group=group
    source.onended=()=>{if(this.group===group)this.group=null;pan.disconnect()}
    gain.gain.value=0;source.start()
    this.nextCrowd=ctx.currentTime+3.6+Math.random()*2.9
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
