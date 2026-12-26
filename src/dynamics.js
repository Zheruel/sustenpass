import {angle,clamp,damp,mix,smooth,STATIONS,heaveAt} from './route.js'
import {grip,PEAK,SURFACE} from './physics/tyre.js'
import {Edges} from './physics/edges.js'
import {Damage} from './physics/damage.js'
import {gearbox} from './physics/gearbox.js'
import {updateInstruments} from './physics/instruments.js'
import {boundary,kerbLevel} from './margin.js'

// A car as a body in space on four springs. World: x east, y up, z south.
// The body knows three directions: F forward, R right, U up. Positive yaw,
// rack and sideways speed all point to the driver's right. SI units, shaft
// speed in rpm. Inputs at 120 Hz, forces at 480.
export const DT=1/120
const SUB=4,H=DT/SUB
export const G=9.80665,MASS=1510,WHEELBASE=2.457,A=1.487,B=.970,CG=.455
const FRONT=B/WHEELBASE
// Turning it over, pitching it, and swinging the tail.
const IF=590,IR=1980,IU=2080
export const RF=.336,RR=.351
// Left front, right front, left rear, right rear.
const WX=[A,A,-B,-B],WZ=[-.8005,.8005,-.7765,.7765],WR=[RF,RF,RR,RR],WI=[1.25,1.25,1.65,1.65]
const LOAD=[0,1,2,3].map(i=>MASS*G*(i<2?FRONT:1-FRONT)/2)
// Springs per wheel, dampers in and out, roll bars. Soft enough to see the
// weight move, firm enough that it arrives at once.
const K=[43500,43500,71000,71000],CB=[3300,3300,5000,5000],CR=[4700,4700,7300,7300],BAR=[21000,12500]
const BUMP=.062,DROOP=.085
const DRAG=.47,LIFT=[.13,.34]
// The outline as points: forward, right, up from the road. The first ones
// meet walls, the others the ground when the car is not on its wheels.
const RING=[[2.40,-.50],[2.40,.50],[2.23,-.80],[2.23,.80],[1.75,-.925],[1.75,.925],[.9,-.93],[.9,.93],[0,-.93],[0,.93],[-.9,-.94],[-.9,.94],[-1.6,-.92],[-1.6,.92],[-1.98,-.80],[-1.98,.80],[-2.10,-.50],[-2.10,.50]].map(([f,r])=>[f,r,.42])
const SHELL=[[2.30,-.62,.17],[2.30,.62,.17],[-1.95,-.62,.20],[-1.95,.62,.20],[.25,-.80,.12],[.25,.80,.12],[1.6,-.68,.80],[1.6,.68,.80],[.35,-.56,1.24],[.35,.56,1.24],[-.75,-.53,1.24],[-.75,.53,1.24],[-1.95,-.72,1.12],[-1.95,.72,1.12],[.0,-.94,.55],[.0,.94,.55]]
const fract=x=>x-Math.floor(x)
const move=(x,y,v)=>x+clamp(y-x,-v,v)

export class Vehicle{
 constructor(road,s=STATIONS[0]){
  this.road=road;this.auto=true;this.odometer=0;this.runtime=0
  // 2 helps, 1 lets the tail out and catches a spin, 0 is up to you.
  this.assist=2
  this.field=null;this.folk=null
  this.damage=new Damage(this);this.edges=new Edges(road)
  this.joints=(road.spans||[]).filter(x=>x[2]!=='Tunnel').flatMap(([a,b])=>[a,b])
  this.F=[1,0,0];this.R=[0,0,1];this.U=[0,1,0];this.P=[0,0,0];this.V=[0,0,0];this.W=[0,0,0]
  this.q=[0,0,0,1]
  this.wheels=[0,1,2,3].map(i=>({i,w:0,s:0,sv:0,fz:LOAD[i],kx:0,sy:0,rho:0,on:true,y:0,nx:0,ny:1,nz:0,surface:SURFACE.road,abs:0,fx:0,fy:0,hold:1}))
  this.shells=SHELL.map(p=>({p,y:0,nx:0,ny:1,nz:0,use:false}));this.probeP={};this.hits=[]
  this.reset(s)
 }
 reset(s=this.s,dir=1,velocity=0,lateral=dir*1.48){
  const p=this.road.position(s,lateral)
  Object.assign(this,{s,x:p.x,y:p.y,z:p.z,lateral,yaw:p.h+(dir===1?0:Math.PI),direction:dir,
   u:velocity,v:0,r:0,ax:0,ay:0,pitch:0,roll:0,bob:0,grade:p.grade*dir,bank:p.bank*dir,
   oil:91,coolant:86,range:485,
   gear:1,rpm:950,shiftLeft:0,shiftTime:0,shiftSerial:this.shiftSerial||0,shiftKind:0,shiftCooldown:0,paddle:0,queued:0,queuedFor:0,pulled:0,high:0,settling:0,redline:0,blip:0,pop:0,crackle:0,lastGas:0,
   shift:{serial:this.shiftSerial||0,from:1,to:1,manual:false,down:false,rpmFrom:950,rpmTo:950,age:9},limiter:0,limitRest:0,throttle:0,brake:0,footGas:0,footBrake:0,
   steer:0,steerInput:0,steerV:0,analog:false,steerRear:0,wheelSpin:0,slip:0,skid:0,slide:0,tc:0,tcCut:0,abs:0,esc:0,
   wheelSpeed:velocity,spinAngle:0,axleSpeeds:new Float64Array(4).fill(velocity),axleMotion:new Float64Array(4),susp:new Float64Array(4),travel:0,impact:0,scrape:0,rough:0,snow:0,reverseHold:0,
   sport:0,press:0,launch:velocity<2,launchRpm:950,contact:0,drift:0,hop:0,vy:0,air:0,airFrom:null,landing:this.landing||{serial:0,time:0,metres:0,hard:0},
   away:false,past:0,under:'road',lookFor:0,backing:0,backWay:1,blocked:0,struck:null,over:0,
   time:0,gasLoad:0,thud:0,jolt:0,seam:0,hand:0,clutchOpen:false,scrubF:0,scrubR:0,tyrePan:0,slipF:0,slipR:0,loadF:0,loadR:0,held:velocity===0,calmEsc:0,surge:0,shelter:this.road.shelter(s)})
  this.path=this.road.at(s);this.path.lateral=lateral
  const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw)
  // Lie on the road: forward and right along its slopes.
  this.lay([cy,this.grade,sy],[-sy,this.bank,cy])
  for(let i=0;i<3;i++){this.P[i]=[p.x,p.y,p.z][i]+this.U[i]*CG;this.V[i]=this.F[i]*velocity;this.W[i]=0}
  for(const w of this.wheels)Object.assign(w,{w:velocity/WR[w.i],s:0,sv:0,fz:LOAD[w.i],kx:0,sy:0,rho:0,on:true,abs:0,fx:0,fy:0,hold:1})
  while(this.gear<7&&this.rpmFor(this.gear)>7900)this.gear++
  this.rpm=Math.max(950,this.rpmFor(this.gear));this.publish(0)
 }
 /** Turn the body so that it looks along f with r to the right. */
 lay(f,r){
  let l=Math.hypot(...f);f=f.map(x=>x/l);const d=f[0]*r[0]+f[1]*r[1]+f[2]*r[2];r=r.map((x,i)=>x-f[i]*d);l=Math.hypot(...r);r=r.map(x=>x/l)
  const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]]
  // Columns of the rotation: x is right, y is up, z is back.
  const [a,b,c]=[r,u,f.map(x=>-x)],t=a[0]+b[1]+c[2],q=this.q
  if(t>0){const k=Math.sqrt(t+1)*2;q[3]=k/4;q[0]=(b[2]-c[1])/k;q[1]=(c[0]-a[2])/k;q[2]=(a[1]-b[0])/k}
  else if(a[0]>b[1]&&a[0]>c[2]){const k=Math.sqrt(1+a[0]-b[1]-c[2])*2;q[3]=(b[2]-c[1])/k;q[0]=k/4;q[1]=(b[0]+a[1])/k;q[2]=(c[0]+a[2])/k}
  else if(b[1]>c[2]){const k=Math.sqrt(1+b[1]-a[0]-c[2])*2;q[3]=(c[0]-a[2])/k;q[0]=(b[0]+a[1])/k;q[1]=k/4;q[2]=(c[1]+b[2])/k}
  else{const k=Math.sqrt(1+c[2]-a[0]-b[1])*2;q[3]=(a[1]-b[0])/k;q[0]=(c[0]+a[2])/k;q[1]=(c[1]+b[2])/k;q[2]=k/4}
  this.axes()
 }
 axes(){
  const [x,y,z,w]=this.q,{F,R,U}=this
  R[0]=1-2*(y*y+z*z);R[1]=2*(x*y+z*w);R[2]=2*(x*z-y*w)
  U[0]=2*(x*y-z*w);U[1]=1-2*(x*x+z*z);U[2]=2*(y*z+x*w)
  F[0]=-2*(x*z+y*w);F[1]=-2*(y*z-x*w);F[2]=-(1-2*(x*x+y*y))
 }
 turnBy(ax,ay,az,t){
  const q=this.q,h=t*.5,[x,y,z,w]=q
  q[0]+=h*(ax*w+ay*z-az*y);q[1]+=h*(ay*w+az*x-ax*z);q[2]+=h*(az*w+ax*y-ay*x);q[3]-=h*(ax*x+ay*y+az*z)
  const l=1/Math.hypot(q[0],q[1],q[2],q[3]);q[0]*=l;q[1]*=l;q[2]*=l;q[3]*=l
 }
 /** Pick up a moment from the tape and drive on from there. */
 restore(a){
  this.reset(a.s,a.direction,a.u,a.lateral)
  for(const k of ['x','y','z','yaw','u','v','r','ax','ay','pitch','roll','bob','grade','bank','gear','rpm','steer','steerInput','throttle','brake','travel','hop','vy','away'])this[k]=a[k]
  for(const k of ['odometer','runtime','coolant','oil','range'])this[k]=a[k]
  this.P[0]=a.cx;this.P[1]=a.cy;this.P[2]=a.cz;this.q[0]=a.q0;this.q[1]=a.q1;this.q[2]=a.q2;this.q[3]=a.q3;const l=Math.hypot(...this.q)||1;for(let i=0;i<4;i++)this.q[i]/=l
  this.V[0]=a.v0;this.V[1]=a.v1;this.V[2]=a.v2;this.W[0]=a.w0;this.W[1]=a.w1;this.W[2]=a.w2;this.axes()
  for(let i=0;i<4;i++){this.axleMotion[i]=a.axleMotion[i];this.wheels[i].w=a.axleSpeeds[i]/WR[i]}
  this.held=false;this.launch=Math.abs(a.u)<3;this.publish(0)
 }
 get flipped(){return this.U[1]<.35}

 // ---- What the driver does -------------------------------------------------
 /** Keys are on or off, a foot is not. */
 feet(gas,stop,dt){
  this.footGas=gas>this.footGas?Math.min(gas,Math.max(this.footGas,.24)+dt*(6.4-1.6*smooth(.04,.17,Math.abs(this.slide)))):Math.max(gas,this.footGas-dt*12)
  this.footBrake=stop>this.footBrake?Math.min(stop,Math.max(this.footBrake,.25)+dt*7.1):Math.max(stop,this.footBrake-dt*(gas?12:mix(7,12,smooth(.05,.7,this.footBrake))))
  return [this.footGas,this.footBrake]
 }
 steering(input,dt){
  const speed=Math.hypot(this.u,this.v),val=clamp(input.steer||0,-1,1),pilot=!!input.pilot
  this.analog=!!input.analog||pilot
  const fast=smooth(12,48,speed)
  const was=this.steerInput
  const recovery=smooth(.04,.17,Math.abs(this.slide))*smooth(5,13,speed)
  const reversing=val*was<0||Math.abs(val)<Math.abs(was)
  if(this.analog){
   this.steerInput=damp(was,val,(reversing?31:26-fast*4)+7*recovery,dt)
   this.steerV=0
  }else{
   // Short presses need a small angle immediately, and no further
   // wind-up after release. Move through centre faster on reversals.
   const back=val===0||val*was<0
   const rate=(back?30:mix(19,13,fast))+(back?5:3)*recovery
   if(this.steerV*(val-was)<0)this.steerV=0
   this.steerV+=((val-was)*rate*rate-2*rate*this.steerV)*dt
   this.steerInput=clamp(was+this.steerV*dt,-1,1)
  }
  let rack
  if(pilot)rack=input.rack
  else{
   // The wheelbase sets lock for hairpins. At speed the extra angle
   // works the front tyres up to their peak without scrubbing past it.
   const most=Math.min(.60,Math.atan(WHEELBASE*12.6/(speed*speed+13))+.059)
   const hand=this.steerInput
   const request=this.analog?hand*(1-.09*fast*(1-hand*hand)):hand*mix(.83+.17*hand*hand,.61+.39*hand*hand,fast)
   rack=request*most
   if(this.u>4){
    const course=Math.atan2(this.v+A*this.r,this.u),beta=Math.atan2(this.v,this.u)
    const loose=smooth(.046,.145,Math.abs(beta))*smooth(4,9,this.u)
    // Let caster carry the rack into a slide. When the driver already
    // countersteers, blend the two corrections instead of adding both.
    const counter=smooth(0,.85,request*Math.sign(beta))
    if(this.assist)rack*=1-loose*counter*.54
    rack+=course*loose*(this.assist?.91:.85)
    if(this.assist){
     const lim=PEAK.front*(this.assist===2?1.07:1.19)
     rack=mix(rack,clamp(rack,course-lim,course+lim),smooth(7,14,this.u))
    }
   }
  }
  rack+=this.damage.pull*smooth(1,8,speed)
  this.steer=move(this.steer,clamp(rack,-.62,.62),dt*(pilot?2.6:4.2))
  // The rear wheels turn against the front when parking, with it when fast.
  this.steerRear=clamp(this.steer*mix(-.10,.045,smooth(12,25,speed)),-.035,.035)
 }

 // ---- What is under the wheels ----------------------------------------------
 /** Height, slope and kind of the ground at a point. */
 ground(x,z,o,guess=this.s){
  const p=this.road.locate(x,z,guess,this.probeP),l=Math.abs(p.lateral),f=this.field
  const end=(p.s<.01||p.s>this.road.end-.02)&&Math.abs((x-p.x)*p.c+(z-p.z)*p.sn)>.3
  const beyond=l-p.width,side=Math.sign(p.lateral)
  const walk=!end&&!p.tunnel&&beyond>=0&&beyond<1.48&&boundary(this.road,p.s,side)===7
  if(!f||p.tunnel||l<p.width&&!end||walk){
   let rise=this.texture(p.s,p.lateral,!!p.tunnel),grade=p.grade
   if(walk){
     const i=Math.floor(p.s),a=kerbLevel(this.road,i,side),b=kerbLevel(this.road,i+1,side)
     // A tyre rolls up the eased arris, then settles on the paving behind.
     const up=smooth(.018,.169,beyond)
     rise=mix(rise,mix(a,b,p.s-i)-.015*smooth(.25,.292,beyond),up)
     grade+=(b-a)*up
   }
   o.y=p.y+p.bank*p.lateral+rise
   const nx=p.bank*p.sn-grade*p.c,nz=-grade*p.sn-p.bank*p.c,k=1/Math.hypot(nx,1,nz);o.nx=nx*k;o.ny=k;o.nz=nz*k
   o.surface=SURFACE.road;o.lat=p.lateral;return o
  }
  let y=f.height(x,z,this.y);if(y<-1e3)y=p.y
  const e=.45;let a=f.height(x+e,z,this.y),b=f.height(x,z+e,this.y);if(a<-1e3)a=y;if(b<-1e3)b=y
  const margin=l<p.width+.85&&!end
  const wet=!margin&&f.waterDepth?.(x,z,this.y)>.026
  const paving=f.paving?.(x,z,this.y)
  const kind=wet?'water':paving||(margin||this.under==='road'||this.under==='water'?'gravel':this.under)
  const sf=SURFACE[kind]||SURFACE.grass
  const rough=sf.bump*(Math.sin(x*2.1+Math.sin(z*1.3))*.6+Math.sin(z*2.7+x*.9)*.4+.5*Math.sin(x*5.3-z*4.1))
  const nx=(y-a)/e,nz=(y-b)/e,k=1/Math.hypot(nx,1,nz)
  o.y=y+rough;o.nx=nx*k;o.ny=k;o.nz=nz*k;o.surface=sf;o.lat=p.lateral
  return o
 }
 /** The tarmac itself: waves, patches, frost heave. It belongs to the place,
  * so every drive meets the same bumps. Millimetres. */
 texture(s,l,tunnel){
  const old=tunnel?.3:.5+.5*Math.sin(s*.0113+2*Math.sin(s*.0031))
  const cell=Math.floor(s/23),mark=cell*23+3+17*fract(cell*.61803),d=s-mark
  const patch=!tunnel&&fract(cell*.7549)<.62&&d>0&&d<3?.0045*(.3+.7*fract(cell*.3819))*smooth(0,.25,d)*smooth(3,2.7,d):0
  // Shallow, offset heave under the two tyre tracks, in metres.
  const heave=heaveAt(s,l,tunnel)
  return heave+old*(.0050*Math.sin(s*.31+1.9*Math.sin(s*.047))+.0024*Math.sin(s*.83+1.3*Math.sin(s*.11)+l*.4)+.0011*Math.sin(s*2.3+l*1.7)+.0007*Math.sin(s*5.1-l*2.9))+patch
 }
 probe(){
  const {F,R,U,P}=this
  for(const w of this.wheels){
   const i=w.i,f=WX[i],r=WZ[i],h=WR[i]-CG
   this.ground(P[0]+F[0]*f+R[0]*r+U[0]*h,P[2]+F[2]*f+R[2]*r+U[2]*h,w,clamp(this.s+f*Math.cos(this.yaw-this.path.h),0,this.road.end))
   w.gx=P[0]+F[0]*f+R[0]*r+U[0]*h;w.gz=P[2]+F[2]*f+R[2]*r+U[2]*h
  }
  // The body itself only when it may touch something.
  const low=U[1]<.86||this.air>0||this.wheels.some(w=>w.s>.045)||this.away;this.low=low
  if(low)for(const q of this.shells){
   const [f,r,h]=q.p,x=P[0]+F[0]*f+R[0]*r+U[0]*(h-CG),z=P[2]+F[2]*f+R[2]*r+U[2]*(h-CG)
   this.ground(x,z,q);q.gx=x;q.gz=z
  }
 }

 // ---- Forces ---------------------------------------------------------------
 push(rx,ry,rz,jx,jy,jz){
  const {V,W,F,R,U}=this;V[0]+=jx/MASS;V[1]+=jy/MASS;V[2]+=jz/MASS
  const tx=ry*jz-rz*jy,ty=rz*jx-rx*jz,tz=rx*jy-ry*jx
  const a=(tx*F[0]+ty*F[1]+tz*F[2])/IF,b=(tx*R[0]+ty*R[1]+tz*R[2])/IR,c=(tx*U[0]+ty*U[1]+tz*U[2])/IU
  W[0]+=a*F[0]+b*R[0]+c*U[0];W[1]+=a*F[1]+b*R[1]+c*U[1];W[2]+=a*F[2]+b*R[2]+c*U[2]
 }
 /** How easily a point moves along n: one over the mass it feels like. */
 ease(rx,ry,rz,nx,ny,nz){
  const {F,R,U}=this,tx=ry*nz-rz*ny,ty=rz*nx-rx*nz,tz=rx*ny-ry*nx
  return 1/MASS+(tx*F[0]+ty*F[1]+tz*F[2])**2/IF+(tx*R[0]+ty*R[1]+tz*R[2])**2/IR+(tx*U[0]+ty*U[1]+tz*U[2])**2/IU
 }
 /** Something solid at r pushes along n. Never more than `most` newtons:
  * what is weaker than the car gives way. Returns the impulse. */
 strike(rx,ry,rz,nx,ny,nz,pen,{e=.12,mu=.35,most=1e9}={}){
  const {V,W}=this,vx=V[0]+W[1]*rz-W[2]*ry,vy=V[1]+W[2]*rx-W[0]*rz,vz=V[2]+W[0]*ry-W[1]*rx,vn=vx*nx+vy*ny+vz*nz
  const want=(vn<-1.2?-e*vn:0)+Math.min(1.6,Math.max(0,pen-.004)*9)
  if(vn>=want)return 0
  const k=this.ease(rx,ry,rz,nx,ny,nz),j=Math.min((want-vn)/k,most*H)
  this.push(rx,ry,rz,nx*j,ny*j,nz*j)
  let tx=vx-nx*vn,ty=vy-ny*vn,tz=vz-nz*vn;const t=Math.hypot(tx,ty,tz)
  if(t>.01){tx/=t;ty/=t;tz/=t;const f=Math.min(mu*j,t/this.ease(rx,ry,rz,tx,ty,tz));this.push(rx,ry,rz,-tx*f,-ty*f,-tz*f)}
  return j
 }
 sub(torque,brakeT,lockT){
  const {F,R,U,V,W,P,wheels}=this
  V[1]-=G*H
  // Air.
  const speed=Math.hypot(V[0],V[1],V[2]),fwd=V[0]*F[0]+V[1]*F[1]+V[2]*F[2]
  if(speed>1){const d=DRAG*(1+.5*this.damage.level)*speed*H/MASS;V[0]-=V[0]*d;V[1]-=V[1]*d;V[2]-=V[2]*d}
  // Springs first, all four, because the bars join left and right.
  for(const w of wheels){
   const i=w.i,f=WX[i],r=WZ[i],h=WR[i]-CG,hx=F[0]*f+R[0]*r+U[0]*h,hy=F[1]*f+R[1]*r+U[1]*h,hz=F[2]*f+R[2]*r+U[2]*h
   const up=U[0]*w.nx+U[1]*w.ny+U[2]*w.nz
   const gap=(P[0]+hx-w.gx)*w.nx+(P[1]+hy-w.y)*w.ny+(P[2]+hz-w.gz)*w.nz-WR[i]
   const s=up>.35?-gap/up:-9
   if(s<=-DROOP||gap<-.9){w.on=false;w.fz=0;w.s=Math.max(-DROOP,w.s-H*1.1);w.sv=0;continue}
   // Arm to the contact patch.
   w.on=true;w.rx=hx-w.nx*WR[i];w.ry=hy-w.ny*WR[i];w.rz=hz-w.nz*WR[i]
   const vx=V[0]+W[1]*w.rz-W[2]*w.ry,vy=V[1]+W[2]*w.rx-W[0]*w.rz,vz=V[2]+W[0]*w.ry-W[1]*w.rx
   w.vx=vx;w.vy=vy;w.vz=vz;w.sv=clamp(-(vx*w.nx+vy*w.ny+vz*w.nz)/up,-4,4);w.s=Math.min(s,.12)
  }
  const down=fwd*fwd
  for(const w of wheels)if(w.on){
   const i=w.i,o=wheels[i^1],bar=BAR[i>>1]*(w.s-(o.on?o.s:-DROOP))
   let n=LOAD[i]+K[i]*w.s+(w.sv>0?CB[i]:CR[i])*w.sv+bar+LIFT[i>>1]*down*.5
   if(w.s>BUMP)n+=(w.s-BUMP)*420000
   w.fz=clamp(n,0,LOAD[i]*9)
   if(!w.fz)continue
   this.push(w.rx,w.ry,w.rz,w.nx*w.fz*H,w.ny*w.fz*H,w.nz*w.fz*H)
  }
  // The air presses the body down by as much as the springs now carry.
  if(down>20){const f=LIFT[0]*down*H,r=LIFT[1]*down*H;this.push(F[0]*A,F[1]*A,F[2]*A,-U[0]*f,-U[1]*f,-U[2]*f);this.push(-F[0]*B,-F[1]*B,-F[2]*B,-U[0]*r,-U[1]*r,-U[2]*r)}
  // Tyres.
  for(const w of wheels){
   const i=w.i,back=i>1,R0=WR[i],steer=back?this.steerRear:this.steer
   let T=back?torque*.5:0
   if(back){const d=w.w-wheels[i^1].w;T-=clamp(d*85,-lockT,lockT)}
   const stop=(back?brakeT[1]:brakeT[0])*w.hold+(back?this.hand*(this.assist?mix(500,3300,clamp((w.kx+2.6)/1.4,0,1)):3400):0),inertia=WI[i]+(back?this.gearInertia:0)
   if(!w.on||w.fz<1){
    w.w+=H*T/inertia;const b=H*(stop+1)/inertia;w.w=Math.abs(w.w)<b?0:w.w-Math.sign(w.w)*b
    w.kx=w.sy=w.rho=w.fx=w.fy=0;continue
   }
   const cs=Math.cos(steer),sn=Math.sin(steer)
   let tx=F[0]*cs+R[0]*sn,ty=F[1]*cs+R[1]*sn,tz=F[2]*cs+R[2]*sn;const d=tx*w.nx+ty*w.ny+tz*w.nz
   tx-=w.nx*d;ty-=w.ny*d;tz-=w.nz*d;const l=1/Math.hypot(tx,ty,tz);tx*=l;ty*=l;tz*=l
   const bx=ty*w.nz-tz*w.ny,by=tz*w.nx-tx*w.nz,bz=tx*w.ny-ty*w.nx
   const vx=w.vx*tx+w.vy*ty+w.vz*tz,vy=w.vx*bx+w.vy*by+w.vz*bz
   const den=Math.max(Math.abs(vx),Math.abs(vy)*.35,2.6),peak=back?PEAK.rear:PEAK.front
   const kx=(w.w*R0-vx)/den/PEAK.x
   // The carcass needs some road to build up its side force.
   const sy0=-vy/den/peak;w.sy+=(sy0-w.sy)*Math.min(1,H*Math.max(70,Math.abs(vx)/.28))
   const sy=w.sy,rho=Math.hypot(kx,sy)+1e-6,load=w.fz/LOAD[i]
   const mu=w.surface.mu*(back?1.035:1)*(1-.085*(load-1))*this.damage.grip,most=mu*w.fz
   const g=grip(rho)/rho,g2=grip(rho*1.02)/(rho*1.02),slope=(g2-g)/(rho*.02)
   let fx=most*g*kx,fy=most*g*sy
   // Solve the spin of the wheel together with the force it causes.
   const dF=Math.max(0,most*(g+slope*kx*kx/rho))/PEAK.x*R0/den,I=inertia+H*R0*dF
   let ww=w.w+H*(T-R0*fx)/I;const b=H*(stop+w.surface.roll*w.fz*R0)/I
   ww=Math.abs(ww)<=b?0:ww-Math.sign(ww)*b
   fx=clamp(fx+dF*(ww-w.w),-most,most);const all=Math.hypot(fx,fy);if(all>most){fx*=most/all;fy*=most/all}
   w.w=ww;w.kx=kx;w.rho=rho;w.fx=fx;w.fy=fy
   this.push(w.rx,w.ry,w.rz,(tx*fx+bx*fy)*H,(ty*fx+by*fy)*H,(tz*fx+bz*fy)*H)
  }
  if(this.moment){const m=this.moment*H/IU;W[0]-=U[0]*m;W[1]-=U[1]*m;W[2]-=U[2]*m}
  // Walls, posts, and the ground under the body.
  for(const c of this.hits){
   const rx=F[0]*c.f+R[0]*c.r+U[0]*c.h,ry=F[1]*c.f+R[1]*c.r+U[1]*c.h,rz=F[2]*c.f+R[2]*c.r+U[2]*c.h
   const pen=c.d-((P[0]+rx)*c.nx+(P[2]+rz)*c.nz);c.pen=pen;if(pen<=0)continue
   const v0=(V[0]+W[1]*rz-W[2]*ry)*c.nx+(V[2]+W[0]*ry-W[1]*rx)*c.nz
   c.vn=Math.max(c.vn,-v0);c.j+=this.strike(rx,ry,rz,c.nx,0,c.nz,pen,c)
  }
  if(this.low)for(const q of this.shells){
   const [f,r,h0]=q.p,h=h0-CG,rx=F[0]*f+R[0]*r+U[0]*h,ry=F[1]*f+R[1]*r+U[1]*h,rz=F[2]*f+R[2]*r+U[2]*h
   const pen=-((P[0]+rx-q.gx)*q.nx+(P[1]+ry-q.y)*q.ny+(P[2]+rz-q.gz)*q.nz);if(pen<=0||pen>3)continue
   const vn=-((V[0]+W[1]*rz-W[2]*ry)*q.nx+(V[1]+W[2]*rx-W[0]*rz)*q.ny+(V[2]+W[0]*ry-W[1]*rx)*q.nz)
   q.vn=Math.max(q.vn||0,vn);q.j=(q.j||0)+this.strike(rx,ry,rz,q.nx,q.ny,q.nz,pen,{e:.10,mu:.42})
  }
  if(this.held&&this.wheels.filter(w=>w.on).length>2){
   // Standing. The brakes hold it, the springs still settle.
   const n=this.wheels.find(w=>w.on),d=V[0]*n.nx+V[1]*n.ny+V[2]*n.nz;V[0]=n.nx*d;V[1]=n.ny*d;V[2]=n.nz*d
   const y=W[0]*U[0]+W[1]*U[1]+W[2]*U[2];W[0]-=U[0]*y;W[1]-=U[1]*y;W[2]-=U[2]*y
  }
  // Turning, with the gyroscopic part of an uneven body.
  const a=W[0]*F[0]+W[1]*F[1]+W[2]*F[2],b=W[0]*R[0]+W[1]*R[1]+W[2]*R[2],c=W[0]*U[0]+W[1]*U[1]+W[2]*U[2]
  if(Math.abs(a)+Math.abs(b)>1){
   const x=(IU-IF)*c*-a/IR,y=(IF-IR)*-a*b/IU,z=(IR-IU)*b*c/IF
   for(let i=0;i<3;i++)W[i]+=H*(x*R[i]+y*U[i]-z*F[i])
  }
  const w=Math.hypot(W[0],W[1],W[2]);if(w>9){const k=9/w;W[0]*=k;W[1]*=k;W[2]*=k}
  this.turnBy(W[0],W[1],W[2],H);this.axes()
  P[0]+=V[0]*H;P[1]+=V[1]*H;P[2]+=V[2]*H
 }
 /** Slip control and stability, the way the real car does it: brake
  * pressure per wheel, less engine, one wheel dragged. */
 helpers(dt){
  const {wheels:w,assist}=this,speed=Math.hypot(this.u,this.v);let busy=0
  for(const q of w){
   if(!assist||speed<2.2||!q.on){q.hold=Math.min(1,q.hold+dt*12);continue}
   const over=-q.kx-1.12
   q.hold=clamp(q.hold+(over>0?-Math.min(38,14+over*30):9)*dt,.06,1);if(this.brake>.1&&q.hold<.97)busy=1
  }
  this.abs=damp(this.abs,busy,busy?30:9,dt)
  const loose=this.calmEsc>.1,spin=Math.max(w[2].on?Math.abs(w[2].kx):0,w[3].on?Math.abs(w[3].kx):0),wide=Math.max(w[2].rho,w[3].rho),lim=loose?2.45:assist===2?1.25:assist?1.68:99
  const over=assist&&this.throttle>.05?Math.max(spin-lim,assist===2&&!loose?(wide-1.12)*smooth(.25,.6,spin):-1):-1
  this.tcCut=clamp(this.tcCut+(over>0?Math.min(16,over*22):-3.2)*dt,0,.94);this.tc=damp(this.tc,smooth(.04,.3,this.tcCut),14,dt)
  // Stability. The handbrake says that the slide is wanted.
  const beta=Math.atan2(this.v,Math.max(2,this.u))
  const holding=Math.abs(beta)>.16&&this.throttle>.35&&this.steerInput*beta<-.1
  this.calmEsc=this.hand>.3?1:Math.max(0,this.calmEsc-dt*(holding?.46:1.9))
  this.moment=0;this.esc=0
  if(assist&&this.u>5&&this.hop===0){
   const road=assist===2,play=smooth(0,.68,this.calmEsc)
   const free=mix(road?.071:.134,road?.31:.42,play)
   // Sideslip grows when the chassis turns faster than its velocity.
   // Damping this difference also arrests the swing as the tyres regrip.
   const rate=clamp(this.ay/this.u-this.r,-2,2)
   const predicted=beta+.105*rate
   const beyond=predicted-clamp(predicted,-free,free)
   const active=smooth(.025,free,Math.abs(beta))
   const catchRate=rate*active*mix(road?5900:4600,2500,play)
   const m=clamp(beyond*(road?57000:46000)+catchRate,-9000,9000)*smooth(5,11,this.u)
   this.moment=m;this.esc=smooth(900,4200,Math.abs(m))
   if(play<.1&&this.esc>.3)this.tcCut=Math.max(this.tcCut,(road?.56:.35)*this.esc)
  }
 }
 // ---- One step -------------------------------------------------------------
 step(input,dt=DT){
  this.absorb();this.time+=dt
  this.impact*=Math.exp(-dt*8);this.scrape*=Math.exp(-dt*10);this.thud*=Math.exp(-dt*22);this.jolt*=Math.exp(-dt*13);this.seam*=Math.exp(-dt*17)
  this.steering(input,dt)
  const drive=this.transmission(input,dt)
  this.helpers(dt)
  const speed=Math.hypot(this.V[0],this.V[1],this.V[2]),stop=this.brake,idle=this.throttle<.03
  // At rest it stays where it is.
  const rest=speed<.32&&idle&&(stop>.02||input.handbrake||Math.abs(this.grade)<.2)&&this.hop===0||this.clutchOpen&&speed<.4
  this.held=rest&&!this.flipped
  // All four wheels together could stop with 1.45 g. The load decides who gets it.
  const squeeze=stop*MASS*G*1.5,share=clamp((LOAD[0]*2+MASS*CG*Math.max(0,-this.ax)/WHEELBASE*1.05)/(MASS*G),.4,.68)
  const brakes=[squeeze*share*RF/2,squeeze*(1-share)*RR/2],lock=90+Math.abs(drive)*(drive>0?.36:.28)
  this.probe();this.hits=this.edges.near(this,RING);for(const q of this.shells){q.j=0;q.vn=0}
  const {V}=this,v0=V[0],v1=V[1],v2=V[2]
  for(let k=0;k<SUB;k++)this.sub(drive,brakes,lock)
  this.felt=[(V[0]-v0)/dt,(V[1]-v1)/dt,(V[2]-v2)/dt]
  this.aftermath(dt);this.publish(dt)
  if(this.folk){this.folk.guard(this,dt);this.folk.keep(this);this.absorb()}
  if(!Number.isFinite(this.x+this.y+this.z+this.u))this.reset(Number.isFinite(this.s)?this.s:STATIONS[0],this.direction)
 }
 /** Others may move the car or change its speed: people it must not touch. */
 absorb(){
  const o=this.out;if(!o)return
  const {P,V,W}=this
  if(this.backing>0){this.backing-=DT;const c=Math.cos(this.yaw),s=Math.sin(this.yaw),k=-2.2*Math.min(1,this.backing*4);this.u=k;this.v=0;this.r=this.backWay*.9}
  if(this.x!==o.x||this.z!==o.z){P[0]+=this.x-o.x;P[2]+=this.z-o.z}
  if(this.yaw!==o.yaw){this.turnBy(0,-1,0,angle(this.yaw-o.yaw));this.axes()}
  if(this.u!==o.u||this.v!==o.v||this.yaw!==o.yaw){const c=Math.cos(this.yaw),s=Math.sin(this.yaw);V[0]=c*this.u-s*this.v;V[2]=s*this.u+c*this.v}
  if(this.r!==o.r)W[1]-=this.r-o.r
  Object.assign(o,{x:this.x,z:this.z,yaw:this.yaw,u:this.u,v:this.v,r:this.r})
 }
 /** What the hits did: to the wall, to the car, to the ears. */
 aftermath(dt){
  this.contact=0;this.struck=null
  const sp=Math.hypot(this.u,this.v)
  for(const c of this.hits)if(c.j>0){
   this.contact=c.side||1;if(c.kind)this.struck=c.kind
   this.impact=Math.max(this.impact,c.vn);this.thud=Math.max(this.thud,Math.min(1,c.vn*.09));this.scrape=Math.max(this.scrape,Math.min(1,sp/14))
   if(c.kind!=='post'&&c.kind!=='snow')this.damage.rub(c.f,c.r,sp*dt)
   this.damage.hit(c.f,c.r,c.h+CG,-(c.nx*this.F[0]+c.nz*this.F[2]),-(c.nx*this.R[0]+c.nz*this.R[2]),0,c.j/MASS,c.kind)
  }
  this.edges.settle(this,this.hits,dt)
  if(this.low)for(const q of this.shells)if(q.j>0){
   const [f,r,h]=q.p,d=v=>-(q.nx*v[0]+q.ny*v[1]+q.nz*v[2]);this.scraping=this.time
   this.impact=Math.max(this.impact,q.vn*.8);this.thud=Math.max(this.thud,Math.min(1,q.vn*.1));this.scrape=Math.max(this.scrape,Math.min(1,sp/18))
   if(q.vn>1.5)this.damage.hit(f,r,h,d(this.F),d(this.R),d(this.U),q.j/MASS*.8,'ground')
  }
 }
 /** Everything the rest of the game reads. */
 publish(dt){
  const {F,R,U,P,V,W,road,wheels}=this,f=this.felt||[0,0,0]
  const yaw=Math.atan2(F[2],F[0]);this.yaw+=angle(yaw-this.yaw)
  const cs=Math.cos(this.yaw),sn=Math.sin(this.yaw)
  // The plane the wheels stand on, or hang in.
  const at=[0,1,2,3].map(i=>{const h=wheels[i].s-CG;return [F[0]*WX[i]+R[0]*WZ[i]+U[0]*h,F[1]*WX[i]+R[1]*WZ[i]+U[1]*h,F[2]*WX[i]+R[2]*WZ[i]+U[2]*h]})
  const along=[0,1,2].map(k=>(at[0][k]+at[1][k]-at[2][k]-at[3][k])/2),across=[0,1,2].map(k=>(at[1][k]+at[3][k]-at[0][k]-at[2][k])/2)
  const l=Math.hypot(...along),gp=Math.asin(clamp(along[1]/l,-1,1)),ux=across[2]*along[1]-across[1]*along[2]
  // Up of that plane: right x forward.
  const upY=across[2]*along[0]-across[0]*along[2],lu=Math.hypot(across[1]*along[2]-across[2]*along[1],upY,across[0]*along[1]-across[1]*along[0]),w=Math.hypot(...across)
  const gb=Math.atan2(across[1]/w,upY/lu)
  const bp=Math.asin(clamp(F[1],-1,1)),br=Math.atan2(R[1],U[1]),k=A/WHEELBASE*0+B/WHEELBASE
  const base=[0,1,2].map(i=>P[i]+(at[0][i]+at[1][i])/2*k+(at[2][i]+at[3][i])/2*(1-k))
  this.x=base[0];this.y=base[1];this.z=base[2]
  this.grade=gp;this.bank=gb;this.pitch=angle(bp-gp);this.roll=angle(br-gb)
  this.bob=(P[0]-U[0]*CG-base[0])*U[0]+(P[1]-U[1]*CG-base[1])*U[1]+(P[2]-U[2]*CG-base[2])*U[2]
  // Each wheel against that plane.
  const mean=(wheels[0].s-wheels[1].s-wheels[2].s+wheels[3].s)/4;this.susp[0]=mean;this.susp[1]=-mean;this.susp[2]=-mean;this.susp[3]=mean
  this.u=cs*V[0]+sn*V[2];this.v=-sn*V[0]+cs*V[2];this.vy=V[1];this.r=-(W[0]*U[0]+W[1]*U[1]+W[2]*U[2])
  const speed=Math.hypot(this.u,this.v)
  if(dt){
   this.ax=damp(this.ax,clamp(f[0]*cs+f[2]*sn,-30,16),16,dt);this.ay=damp(this.ay,clamp(-f[0]*sn+f[2]*cs,-24,24),18,dt)
   for(const q of wheels){this.axleSpeeds[q.i]=q.w*WR[q.i];this.axleMotion[q.i]+=dt*q.w}
   this.wheelSpeed=(this.axleSpeeds[2]+this.axleSpeeds[3])/2;this.spinAngle+=this.wheelSpeed*dt/RR;this.travel+=speed*dt
   updateInstruments(this,speed,dt)
  }
  // Where on the road.
  let p=road.locate(this.x,this.z,this.s,this.path)
  if(Math.abs(p.lateral)>13&&++this.lookFor>14){this.lookFor=0;p=this.nearest(p)}
  this.s=p.s;this.lateral=p.lateral;this.shelter=road.shelter(p.s)
  const c=Math.cos(angle(this.yaw-p.h));if(Math.abs(c)>.4)this.direction=Math.sign(c)
  this.past=this.field&&(p.s<.01||p.s>road.end-.02)?Math.max(0,((this.x-p.x)*p.c+(this.z-p.z)*p.sn)*(p.s<1?-1:1)):0
  const side=Math.abs(p.lateral)
  this.away=this.past>1||!p.tunnel&&(this.away?side>p.width+.1:side>p.width+1.3)
  if(side<p.width+.2&&!(this.past>.3)||p.tunnel)this.under='road'
  else if(this.field&&(this.lookAt=(this.lookAt||0)+1)%6===0){this.under=this.field.surface(this.x,this.z,this.y);if(this.under==='snow')this.under='grass';if(this.past&&this.under==='road')this.under='gravel'}
  if(dt){
   const on=wheels.filter(q=>q.on).length,rough=wheels.reduce((s,q)=>s+(q.on?q.surface.soft:0),0)/4
   this.rough=damp(this.rough,rough,14,dt)
   if(!on){
    if(this.air===0)this.airFrom={x:this.x,z:this.z};this.air+=dt
    if(this.air>.05)this.hop=Math.max(0,Math.min(...wheels.map(q=>this.y-q.y)))
   }else{
    if(this.air>.22){const hard=clamp(Math.max(...wheels.map(q=>q.sv))*1.6,0,14);this.landing={serial:this.landing.serial+1,time:this.air,metres:Math.hypot(this.x-this.airFrom.x,this.z-this.airFrom.z),hard};this.jolt=Math.max(this.jolt,smooth(1,9,hard));this.thud=Math.max(this.thud,hard*.05)}
    this.air=0;this.hop=0
   }
   const knock=Math.max(...wheels.map(q=>Math.abs(q.sv)));if(knock>.34)this.seam=Math.max(this.seam,Math.min(1,(knock-.34)*1.8))
   const s=wheels,fast=smooth(3,12,speed)
   this.slipF=(s[0].sy+s[1].sy)*.5*PEAK.front;this.slipR=(s[2].sy+s[3].sy)*.5*PEAK.rear;this.loadF=s[0].fz+s[1].fz;this.loadR=s[2].fz+s[3].fz
   this.slide=this.u>3||speed>4&&this.u>-3?Math.atan2(this.v,Math.max(.5,Math.abs(this.u))):0
   // Fraction of the combined-slip peak, weighted by contact load.
   const fl=tread(s[0]),fr=tread(s[1]),rl=tread(s[2]),rr=tread(s[3])
   this.scrubF=damp(this.scrubF,fast*(fl+fr)/Math.max(1,this.loadF),24,dt)
   this.scrubR=damp(this.scrubR,fast*(rl+rr)/Math.max(1,this.loadR),24,dt)
   this.tyrePan=damp(this.tyrePan,(fr+rr-fl-rl)/(500+fl+fr+rl+rr),16,dt)
   this.slip=Math.max(Math.abs(this.slipF),Math.abs(this.slipR))*fast
   this.wheelSpin=damp(this.wheelSpin,clamp((Math.max(s[2].kx,s[3].kx)*PEAK.x-.11)*7,0,3)*(on?1:0),18,dt)
   // A tyre starts to talk before the top of the curve and cries after it.
   const talk=Math.max(...s.map(q=>q.on&&q.surface===SURFACE.road?smooth(.82,2.7,q.rho)*Math.min(1.2,q.fz/LOAD[q.i]):0))
   this.skid=damp(this.skid,clamp(talk*smooth(1.5,7,Math.max(speed,Math.abs(this.wheelSpeed))),0,1),16,dt)
   this.drift=damp(this.drift,smooth(.13,.32,Math.abs(this.slide))*smooth(5,9,speed)*(this.hop?0:1),10,dt)
   if(this.joints.length){for(const j of this.joints)if((this.s-j)*((this.lastS??this.s)-j)<0)this.jolt=Math.max(this.jolt,smooth(1,24,speed)*.8);this.lastS=this.s}
  }
  this.out||={};const o=this.out;o.x=this.x;o.z=this.z;o.yaw=this.yaw;o.u=this.u;o.v=this.v;o.r=this.r
 }
 /** The closest piece of road, for someone out in the meadows. */
 nearest(p){
  let best=p.lateral**2,at=0
  for(let d=-800;d<=800;d+=8){
   const s=this.s+d;if(s<2||s>this.road.end-2)continue
   const q=(this.road.val(s,0)-this.x)**2+(this.road.val(s,2)-this.z)**2;if(q<best*.8){best=q;at=s}
  }
  return at?this.road.locate(this.x,this.z,at,this.path):p
 }
 get pose(){const {P,q,V,W}=this;return {cx:P[0],cy:P[1],cz:P[2],q0:q[0],q1:q[1],q2:q[2],q3:q[3],v0:V[0],v1:V[1],v2:V[2],w0:W[0],w1:W[1],w2:W[2]}}
}
Object.defineProperties(Vehicle.prototype,Object.getOwnPropertyDescriptors(gearbox))
export {torque} from './physics/gearbox.js'

function tread(w){
 return w.on&&w.surface===SURFACE.road?w.fz*smooth(.36,1.21,w.rho):0
}
