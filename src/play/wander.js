import {clamp,smooth,mix,angle} from '../route.js'
import {Spring} from './camera.js'

const DEG=180/Math.PI,lens=mm=>2*Math.atan(12/mm)*DEG
/** Angle around the car (0 in front, + on its right), distance, height, lens,
 * and how far the lens looks up. The first of `gadmen` is the poster: most
 * people see little more. The sun is on the nose, the snow behind. */
const PATHS={
  gadmen:[[-.42,7.6,.42,36,.04],[-.62,7.2,.46,38,.03],[-1.25,6.9,.6,40,.01],[-2,7.8,.6,44,.01],[-2.5,9,.85,48,.01],[-2.9,13.5,3.3,36,.02]],
  pass:[[.62,12.5,3.4,29],[.66,10.2,1.7,34],[.85,8.2,.95,38],[.3,9.4,1.1,42],[-.55,8.6,1,38],[-1.4,7.6,.8,38]],
  home:[[-.12,18,4.4,31],[-.42,9.8,1.4,36],[-.75,8,.8,40],[-1.5,7.3,.75,40],[-2.3,8.6,1.2,38]]
}
/** A slow walk around the parked car: the opening, the arrival, and what the
 * camera does when nobody has touched anything for a while. */
export class Wander{
  constructor(game){
    this.g=game;this.road=game.road;this.p={};this.active=false;this.blend=0
    this.x=new Spring(.32,1);this.z=new Spring(.32,1);this.y=new Spring(.4,1)
  }
  /** shift: how far the car sits to the right, in half frames. */
  start(name,shift=0){
    const {g}=this,{c}=g,cam=g.stage.camera
    this.active=true;this.t=0;this.blend=0;this.shift=shift;this.keys=PATHS[name];this.long=name?78:64
    if(!this.keys){
      // Leave from wherever the player's camera is, towards the open side.
      const a=angle(Math.atan2(cam.position.z-c.z,cam.position.x-c.x)-c.yaw),r=Math.max(4.5,Math.hypot(cam.position.x-c.x,cam.position.z-c.z))
      const k=c.lateral*c.direction>0?-1:1
      this.keys=[[k*Math.abs(a),r,cam.position.y-c.y,12/Math.tan(cam.fov/2/DEG)],[k*2.45,7.6,1.15,36],[k*1.6,7,.8,40],[k*.65,7.8,.85,42],[k*.12,9.5,1.4,45]]
      if(g.mode)this.keys[0]=[k*2.9,6.5,1.9,34]
    }
    // From the chase camera it is one movement: same place, same aim, then away.
    this.fresh=!!name||g.mode>0||Math.hypot(cam.position.x-c.x,cam.position.z-c.z)>30
    this.aim=this.fresh?null:cam.quaternion.clone()
    if(!this.fresh){this.x.set(cam.position.x);this.y.set(cam.position.y);this.z.set(cam.position.z)}
  }
  pose(){
    // There and back, always slowest at the ends.
    const {keys}=this,n=keys.length-1,u=(.5-.5*Math.cos(Math.PI*this.t/this.long))*n,i=Math.min(n-1,u|0),f=u-i
    const at=k=>keys[clamp(k,0,n)],a=at(i-1),b=at(i),c=at(i+1),d=at(i+2)
    const v=(q,k)=>q[k]||0
    return [0,1,2,3,4].map(k=>.5*(2*v(b,k)+(v(c,k)-v(a,k))*f+(2*v(a,k)-5*v(b,k)+4*v(c,k)-v(d,k))*f*f+(3*v(b,k)-v(a,k)-3*v(c,k)+v(d,k))*f**3))
  }
  frame(c,dt){
    const {g,road,p}=this,cam=g.stage.camera
    this.t+=dt
    const [az,r,h,mm,up]=this.pose(),a=c.yaw+az
    let x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r
    const l=road.locate(x,z,c.s,p),kind=l.lateral<0?l.left:l.right
    const room=l.tunnel?l.width+.1:l.width+(kind===0||kind===7?1.5:-.1),over=l.lateral-clamp(l.lateral,-room,room)
    x+=l.sn*over;z-=l.c*over
    const y=Math.max(c.y+h,l.y+l.bank*(l.lateral-over)+.5)
    if(this.fresh){this.x.set(x);this.y.set(y);this.z.set(z)}
    const X=this.x.to(x,dt),Y=this.y.to(y,dt),Z=this.z.to(z,dt)
    if(this.fresh)g.stage.optics.clock=Infinity
    this.fresh=false
    const tall=cam.aspect<1.3?1.3/cam.aspect:1
    cam.near=.3;cam.fov=Math.min(75,lens(mm)*tall);cam.updateProjectionMatrix()
    cam.position.set(X,Y,Z);cam.lookAt(c.x,c.y+.62+r*.02,c.z)
    if(this.shift&&cam.aspect>1.2)cam.rotateY(Math.atan(Math.tan(cam.fov/2/DEG)*cam.aspect*this.shift))
    cam.rotateX(up||.03*smooth(8,16,r))
    if(this.aim){const k=smooth(0,5,this.t);if(k<1){const q=cam.quaternion.clone();cam.quaternion.copy(this.aim).slerp(q,k)}else this.aim=null}
  }
  /** Back to the driver's camera. A short way round is a glide, a long one a cut. */
  stop(){
    if(!this.active)return
    this.active=false
    const {g}=this,{c}=g,cam=g.stage.camera,dx=cam.position.x-c.x,dz=cam.position.z-c.z
    const az=angle(Math.atan2(dz,dx)-c.yaw-Math.PI)
    this.from={az,r:Math.hypot(dx,dz),h:cam.position.y-c.y,fov:cam.fov}
    this.cut=Math.abs(az)>1.75||g.mode>0;this.blend=1
    if(this.cut)g.stage.optics.clock=Infinity
  }
  /** Called after the driver's camera has been placed. */
  settle(c,dt){
    if(this.blend<=0)return
    const {from}=this,cam=this.g.stage.camera
    this.blend=Math.max(0,this.blend-dt/(this.cut?1.5:1.25))
    const k=this.blend*this.blend*(3-2*this.blend)
    if(this.g.mode||this.g.inputs.rear){this.blend=0;return}
    const dx=cam.position.x-c.x,dz=cam.position.z-c.z,az=Math.atan2(dz,dx),r=Math.hypot(dx,dz),h=cam.position.y-c.y
    const w=this.cut?0:k,A=az+angle(from.az-angle(az-c.yaw-Math.PI))*w,R=this.cut?r+1.6*k:mix(r,from.r,k),H=this.cut?h+.5*k:mix(h,from.h,k)
    const q=cam.quaternion.clone()
    cam.position.set(c.x+Math.cos(A)*R,Math.max(c.y+H,c.y+.45),c.z+Math.sin(A)*R)
    if(!this.cut){
      cam.lookAt(c.x,c.y+.8,c.z);cam.quaternion.slerp(q,1-smooth(0,.55,k))
      cam.fov=mix(cam.fov,from.fov,k);cam.updateProjectionMatrix()
    }
  }
}
