import {clamp,smooth,mix,angle} from '../route.js'

/** A spring that is exact at any frame rate. Heavy things use one of these. */
export class Spring{
  constructor(hz,ratio=1){this.w=hz*2*Math.PI;this.r=ratio;this.x=0;this.v=0}
  to(target,dt){
    const n=Math.max(1,Math.ceil(dt*180)),h=dt/n,{w,r}=this
    for(let i=0;i<n;i++){this.v+=((target-this.x)*w*w-2*r*w*this.v)*h;this.x+=this.v*h}
    return this.x
  }
  set(x){this.x=x;this.v=0}
}
/** The three player views. They carry the weight of the car: back under
 * power, forward and down on the brakes, and into the bend before it comes. */
export class Rig{
  constructor(stage,road){
    this.stage=stage;this.road=road;this.p={}
    this.gap=new Spring(1.05,.82);this.dive=new Spring(1.75,.78);this.lean=new Spring(1.5,.8);this.rise=new Spring(3.4,.76)
    this.lens=new Spring(.8,1);this.head=new Spring(2.5,.75);this.side=new Spring(2.4,.62);this.nod=new Spring(2.9,.76)
    this.gaze=new Spring(1.35,1);this.tip=new Spring(2.1,.7);this.swing=new Spring(2.15,1);this.loft=new Spring(2.3,.85)
    this.pitchLag=new Spring(4.4,.74);this.rollLag=new Spring(4.8,.72);this.windLag=new Spring(2.2,.83);this.pace=new Spring(1.3,1);this.bend=new Spring(1.7,.95);this.beat=0
    this.springs=[this.pitchLag,this.rollLag,this.windLag,this.gap,this.dive,this.lean,this.rise,this.lens,this.head,this.side,this.nod,this.gaze,this.tip,this.swing,this.loft,this.bend]
    this.yaw=0;this.aim=0;this.x=1e9;this.z=0
  }
  cut(c){
    for(const s of this.springs)s.set(0)
    this.yaw=this.aim=c.yaw;this.pace.set(Math.abs(c.u))
  }
  /** Heading of the road a moment ahead, seen from the car. */
  ahead(c,seconds,near){
    // Follow the bend through its apex. A single distant sample can
    // point out of the corner entirely on a descending switchback.
    const d=near+Math.min(41,Math.abs(c.u))*seconds
    const heading=f=>angle(this.road.val(c.s+c.direction*d*f,3)+(c.direction<0?Math.PI:0)-c.yaw)
    const mid=heading(.68),late=heading(1.35)
    return angle(mid+angle(late-mid)*(.45-.25*smooth(.28,.92,Math.abs(mid))))
  }
  update(c,dt,view,look,steady=false){
    const motion=steady?.16:1
    const {stage}=this,cam=stage.camera,u=Math.abs(c.u)
    if((c.x-this.x)**2+(c.z-this.z)**2>90)this.cut(c)
    this.x=c.x;this.z=c.z
    // On its side or in the air the car no longer says where up is.
    const wild=smooth(.35,.7,Math.abs(c.bank))+smooth(.5,.9,Math.abs(c.grade))>.3,grade=wild&&!view?0:clamp(c.grade,-.4,.4),bank=wild&&!view?0:c.bank
    // A hit changes the speed at once. The eye gets there a little later.
    const v=this.pace.to(u,dt)
    // At 60 km/h the picture is wide awake but still. From 120 on it opens,
    // sinks and begins to tremble, and at 200 it is a little frightening.
    const speed=smooth(6,66,v),fear=smooth(30,68,v),rear=look.rear,mode=rear?0:view
    const orbit=rear?Math.PI:look.orbit,tilt=rear?-.39:look.tilt
    const move=smooth(.008,.354,Math.abs(orbit)+Math.abs(tilt)*.48)
    const tall=clamp(1.37/Math.max(.45,cam.aspect)-1,0,1.51)
    // The pull a passenger feels. Downhill it always leans forward, and
    // braking there weighs more.
    const pull=motion*clamp(c.ax+9.81*grade,-13,9.5)
    const push=motion*this.lens.to(clamp(c.ax,-11,9),dt)
    cam.near=[.53,.205,.168][mode]
    cam.fov=[46.5,56,55.5][mode]+speed*(steady?.22:1)*(mode===0?14:mode===2?9:17)+clamp(push*.16,-1.3,1.5)+tall*10.2
    cam.updateProjectionMatrix()
    // The road comes through the wheels. Rough ground and speed add to it,
    // flow takes some away, and none of it depends on the clock.
    const jolt=c.jolt*.9+(c.seam||0)*.34+Math.min(1,c.impact*.09)*1.7
    const buzz=motion*((.00024+.0058*c.rough+.0005*c.skid+.0011*(c.abs||0)*smooth(3,14,u))*smooth(2,62,v)+.0008*(c.abs||0)*smooth(3,14,u))
    // Never faster than a head can shake: about 13 times a second.
    this.beat+=dt*Math.min(u*2.31,46)
    const d=this.beat,air=motion*fear*(1-.6*smooth(0,1,c.path?.tunnel?1:0))
    // Wind leans on the car in slow gusts and makes it tremble.
    const sway=air*(Math.sin(d*.121)+Math.sin(d*.203+2)+.6*Math.sin(d*.067+4))
    const shakeY=buzz*(Math.sin(d)+Math.sin(d*1.63+1))+motion*fear*.00105*(Math.sin(d*.83)+Math.sin(d*1.37+2)),shakeX=buzz*(Math.sin(d*.83+2)+Math.cos(d*1.35))+motion*fear*.0009*(Math.sin(d*.71+1)+Math.sin(d*1.21))+sway*.0021
    const axle=c.susp||[0,0,0,0]
    const pitch=c.pitch+c.bob*.28
    const roll=c.roll+(axle[0]-axle[1]-axle[2]+axle[3])*.16
    const kick=motion*clamp(pitch-this.pitchLag.to(pitch,dt),-.015,.015)
    const lateral=motion*clamp(roll-this.rollLag.to(roll,dt),-.012,.012)
    const crosswind=this.windLag.to(air*(v/65)**2*(Math.sin(c.s*.032)+.37*Math.cos(c.s*.14)),dt)
    const knock=motion*.0052*jolt*Math.cos(c.time*61)+kick*(mode===2?.35:.18)
    if(mode===0){
      // In a drift the camera looks where the car is going, not where it
      // points, so the driver sees the whole flank and the road.
      const swing=this.swing.to(clamp(c.slide*smooth(.03,.16,Math.abs(c.slide)),-.9,.9)*.70*(1-move),dt)
      // The tail comes round first and the picture after it: that is what
      // shows the car turning. A little slower the faster it goes.
      if(!wild){
        this.yaw+=angle(c.yaw+swing-this.yaw)*(1-Math.exp(-dt*mix(8.7,6.9,speed)))
        this.yaw=c.yaw+swing+clamp(angle(this.yaw-c.yaw-swing),-.36,.36)
      }
      this.aim+=angle(c.yaw+swing*.83-this.aim)*(1-Math.exp(-dt*12))
      const into=this.gaze.to(clamp(this.ahead(c,.63,5),-.75,.75)*(1-move)*smooth(1,7,u)*(c.away?0:1),dt)
      const back=this.gap.to(clamp(pull*.043,-.43,.39),dt)
      const len=(5.53-.15*speed+back)*(1+tall*.35),high=c.hop||0,loft=this.loft.to(high<4?high*.74:high-1.04,dt)
      const yaw=rear?c.yaw+Math.PI:this.yaw+orbit
      const l=this.road.locate(c.x-len*Math.cos(yaw),c.z-len*Math.sin(yaw),c.s,this.p)
      const kind=l.lateral>0?l.right:l.left
      const free=kind===0&&!l.tunnel?.855:kind===7?.21:-.387
      const world=stage.world,open=world&&!l.tunnel&&(kind===0||c.away||c.edges?.gone[l.lateral>0?1:-1][Math.round(l.s)]||Math.abs(c.lateral)>c.path.width+1)
      const adjust=open?0:l.lateral-clamp(l.lateral,-l.width-free,l.width+free)
      const m=Math.min(4,Math.abs(adjust)*move)
      const heave=this.rise.to(motion*c.bob,dt)
      const y=c.y-high+loft+1.65-.15*speed+heave*1.25+clamp(tilt,-.986,l.tunnel?1:3.58)
      const floor=open?Math.max(-1e3,world.height(c.x-len*Math.cos(yaw),c.z-len*Math.sin(yaw))):l.y
      const horizon=-len*(grade*Math.cos(orbit)+bank*Math.sin(orbit))
      cam.position.set(c.x-len*Math.cos(yaw)+l.sn*adjust,Math.max(floor+.722,y+horizon+Math.min(l.tunnel?.62:2.1,m*.49)),c.z-len*Math.sin(yaw)-l.c*adjust)
      let aim=this.aim+this.bend.to(clamp(c.r*.10,-.1,.1),dt)+into*(steady?.15:.31);const f=8*(1-move)
      // It looks past the car into the bend, never so far that the car leaves
      // the middle of the picture.
      if(!rear)aim=this.yaw+.27*Math.tanh(angle(aim-this.yaw)/.27)
      const dive=this.dive.to(pull*.00185,dt)
      cam.lookAt(c.x+f*Math.cos(aim),c.y-Math.min(4,high)*.22+mix(.76,.829,move)+f*grade,c.z+f*Math.sin(aim))
      cam.rotateZ(motion*(this.lean.to(clamp(c.ay,-14,14)*.0019+(wild?0:c.roll*.15),dt)+.23*bank)*(1-move)+shakeX+knock*.6)
      cam.rotateX(dive*(1-move)+shakeY+knock)
      cam.rotateY(crosswind*.0012*(1-move))
      cam.rotateZ(.16*lateral)
      return
    }
    const inside=mode===2
    const ax=pull,ay=motion*clamp(c.ay,-12,12)
    // A head on a neck: it moves late, overshoots a little and comes back.
    const fore=inside?this.head.to(-ax*.0026,dt):0
    const x=inside?-.345-this.side.to(ay*.0021,dt):0
    const lift=this.rise.to(motion*c.bob*(inside?1.6:1.35),dt)
    const forward=(inside?.0018:1.209)+fore,y=(inside?1.046:1.145)
    cam.position.set(c.x+Math.cos(c.yaw)*forward-Math.sin(c.yaw)*x,c.y+y+forward*c.grade+x*c.bank+lift+shakeY*.35,c.z+Math.sin(c.yaw)*forward+Math.cos(c.yaw)*x)
    const near=(steady?.42:1)*clamp(this.ahead(c,.5,4),-.9,.9)
    const gaze=this.gaze.to((inside?Math.sign(near)*Math.min(.27,near*near*.55+Math.abs(near)*.12)*smooth(1,7,u):near*.05)*(1-move),dt)
    const turn=inside?clamp(orbit*.46,-.934,.93):clamp(orbit*.145,-.31,.31)
    const nod=this.nod.to(ax*(inside?.0023:.0011),dt)
    // The driver's eyes partially level the horizon on banked bends.
    const tip=this.tip.to(inside&&!wild?ay*.0014+bank*(steady?.7:.35)+motion*c.roll*.18:0,dt)
    cam.rotation.set(c.grade+c.pitch*motion*.7+nod-(inside?.093:.092)+shakeY*(inside?.8:1)+knock*.8-.071*tilt,-Math.PI/2-c.yaw-gaze-turn,c.bank+motion*.8*c.roll-tip+shakeX*.5+knock*.4+.24*lateral+.00065*crosswind,'YXZ')
  }
}
/** The driver's hands. A key moves the rack faster than any arm could follow,
 * so the wheel in the cockpit turns at a human pace (720 degrees a second at
 * most) and comes to rest at exactly the true angle. */
export class Hands{
  constructor(){this.x=0;this.v=0}
  set(steer){this.v=0;return this.x=steer}
  to(steer,dt){
    const n=Math.max(1,Math.ceil(dt*240)),h=dt/n
    for(let i=0;i<n;i++){
      this.v=clamp(this.v+((steer-this.x)*18-2*this.v)*18*h,-.9,.9);this.x+=this.v*h
    }
    return this.x
  }
}
