import * as T from 'three'
import {vapour,debris,SHAPES} from './particles.js'
import {Skids} from './skids.js'
import {Flame} from './flame.js'
import {Motes} from './motes.js'
import {clamp,mix,smooth} from '../route.js'
import {store} from '../play/store.js'

const R=Math.random,spread=()=>R()*2-1
// Where the tyres touch and the pipes end, forward and right of the car's
// reference point. Left front, right front, left rear, right rear.
const WHEELS=[[1.487,-.80],[1.487,.80],[-.970,-.7765],[-.970,.7765]]
const LAWN=[[.20,.30,.07],[.27,.36,.10],[.34,.38,.14]],PETALS=[[.95,.78,.08],[.96,.95,.90],[.93,.72,.12],[.72,.42,.78],[.98,.93,.55]]
const EARTH=[[.42,.38,.32],[.52,.49,.44],[.34,.31,.27]]
const any=a=>a[R()*a.length|0]

/** What one car needs to remember between two frames. */
class Trail{
 constructor(){this.due={};this.heat=[0,0];this.x=NaN}
 /** How many to make now, at this many per second. */
 count(name,rate,dt){const n=(this.due[name]||0)+rate*dt,k=Math.floor(n);this.due[name]=rate>0?n-k:0;return k}
}

/** stage.fx: everything a fast car leaves in the air and on the road. It
 * reads the state of the car and nothing else, so a film gets the same
 * as the player. */
export class Effects{
 constructor(stage,common){
  this.stage=stage;this.clock=0
  // How dirty the player's car is. Meadows and gravel add to it, meltwater
  // and snow wash it off again. 0 is polished.
  // wear are the chips of a longer life. Both outlast the page.
  this.grime=.05;this.wear=.02;this.kept=0
  this.u={clock:{value:0},wind:{value:new T.Vector3(1.25,.05,.62)},tailGlow:{value:0},guard:{value:0},zmap:{value:null},lens:{value:new T.Vector2()},halfPixel:{value:new T.Vector2()},shutter:{value:.012}}
  this.soft=vapour(stage,common,this.u,1400)
  this.hard=debris(stage,common,this.u,3000)
  this.skids=new Skids(stage,common,this.u)
  this.flame=new Flame(stage,this.u)
  this.motes=new Motes(stage,common,this.u.wind)
  // The soft ones are drawn on their own, after the scene.
  this.air=new T.Scene();this.air.matrixWorldAutoUpdate=false;this.air.add(this.soft.mesh)
  stage.scene.add(this.hard.mesh,this.skids.mesh,this.flame.mesh)
  this.trails=new Map();this.f=new T.Vector3();this.p={}
 }
 /** What the car carries from one visit to the next. */
 remember(kit){
  const d=kit.uniforms.patina.value,now=performance.now()
  if(!this.kept){
   const c=store.get('coat');this.kept=now
   if(c){this.grime=clamp(+c.grime||.05,.05,.85);this.wear=clamp(+c.wear||.02,.02,1);d.set(clamp(+c.dust||0,0,1),clamp(+c.scrub||0,0,1));kit.uniforms.soot.value=clamp(+c.soot||.25,.25,1);this.noted=true}
  }else if(now-this.kept>9000){
   this.kept=now
   // Somebody cleared the memory: a fresh car.
   if(this.noted&&!store.get('coat')){this.wear=.02;this.wash(kit);return}
   const r=v=>Math.round(v*1e4)/1e4;this.noted=true
   store.set('coat',{grime:r(this.grime),wear:r(this.wear),dust:r(d.x),scrub:r(d.y),soot:r(kit.uniforms.soot.value)})
  }
 }
 /** Bucket and sponge. Chips stay. */
 wash(kit=this.stage.kit){this.grime=.05;if(kit){kit.uniforms.patina.value.set(0,0);kit.uniforms.soot.value=.25;kit.uniforms.dirt.value=.05}this.kept=Math.min(this.kept,performance.now()-8800)||1}
 get active(){return this.soft.mesh.visible}
 /** One of everything in front of the camera, for the first picture. */
 rehearse(c){
  const {x,y,z}=c
  for(const k of ['smoke','gravel','petals','snow','spray','sparks','confetti'])this.burst(k,x,y+1,z,0,0,0,1)
  for(let i=0;i<4;i++)this.skids.touch(-1,x+i,y+.02,z,0,1,.15,.8)
  this.soft.flush(this.clock);this.hard.flush(this.clock);this.skids.flush()
  this.flame.u.level.value=.6
 }
 // What was made while warming up goes. Marks driven before stay.
 forget(){this.clear();this.skids.reset();this.skids.restore();this.flame.u.level.value=0}
 clear(){this.soft.clear();this.hard.clear();this.skids.lift();this.trails.clear()}

 smoke(x,y,z,vx,vy,vz,size,alpha,life=2.4,tint=[.96,.97,1],age=0){
  this.soft.put(x,y,z,this.clock-age,vx,vy,vz,life*(.75+.5*R()),size*.42,size*(1.5+.7*R()),1.7,.30,...tint,alpha)
 }
 dust(x,y,z,vx,vy,vz,size,alpha,tint=[.60,.53,.43],life=1.9,age=0){
  this.soft.put(x,y,z,this.clock-age,vx,vy,vz,life*(.7+.6*R()),size*.3,size*(1+.7*R()),1.9,.08,...tint,alpha)
 }
 bit(shape,x,y,z,vx,vy,vz,w,l,drag,life,tint,ground=y-.05){
  this.hard.put(x,y,z,this.clock,vx,vy,vz,life*(.7+.6*R()),w,l,drag,SHAPES[shape],...tint,ground)
 }

 /** Something breaks, lands or bursts here. Size 1 is about a metre.
  * smoke dust gravel grass petals snow spray sparks flame wood straw
  * plastic confetti */
 burst(kind,x,y,z,vx=0,vy=0,vz=0,size=1){
  const n=k=>Math.max(1,Math.round(k*Math.min(3,size))),at=r=>[x+spread()*r*size,y+R()*r*size,z+spread()*r*size]
  const fly=(k,up)=>[vx*(.4+.6*R())+spread()*k,vy+R()*up,vz*(.4+.6*R())+spread()*k],floor=y-.6*size
  if(kind==='smoke')for(let i=n(12);i--;)this.smoke(...at(.3),...fly(1.6,1.6),1.7*size,.5)
  else if(kind==='dust')for(let i=n(12);i--;)this.dust(...at(.4),...fly(2,1.6),1.9*size,.42)
  else if(kind==='gravel'){for(let i=n(34);i--;)this.bit('grit',...at(.3),...fly(3,4),.012+.018*R(),.014+.016*R(),.25,1.6,any(EARTH),floor);for(let i=n(5);i--;)this.dust(...at(.3),...fly(1.4,1),1.3*size,.3)}
  else if(kind==='grass')for(let i=n(40);i--;)this.bit('blade',...at(.4),...fly(2.4,3.6),.006,.05+.05*R(),1.6,2.4,any(LAWN),floor)
  else if(kind==='petals')for(let i=n(36);i--;)this.bit('petal',...at(.5),...fly(2.2,3),.013,.017,2,3.4,any(PETALS),floor)
  else if(kind==='snow'){for(let i=n(60);i--;)this.bit('flake',...at(.4),...fly(3,4),.009+.02*R(),.012+.018*R(),.9,1.7,[.93,.96,1],floor);for(let i=n(10);i--;)this.dust(...at(.4),...fly(2,2),1.9*size,.5,[.93,.96,1.02])}
  else if(kind==='spray'){for(let i=n(50);i--;)this.bit('drop',...at(.3),...fly(2.6,4),.006,.02,.5,.9,[.8,.88,.95],floor);for(let i=n(6);i--;)this.dust(...at(.3),...fly(1.8,1.6),1.4*size,.25,[.86,.92,.98],1)}
  else if(kind==='sparks')for(let i=n(46);i--;)this.bit('spark',...at(.06),...fly(4.4,4),.005,.02,.8,.62,[1,1,1],floor)
  else if(kind==='flame')for(let i=n(14);i--;)this.bit('spark',...at(.05),...fly(1,1),.012,.05,3,.16,[1,.8,.6],floor)
  else if(kind==='wood')for(let i=n(30);i--;)this.bit('chip',...at(.5),...fly(2.8,3.4),.006+.016*R()*R(),.03+.13*R()*R(),.35,2.6,any([[.30,.23,.16],[.38,.30,.21],[.24,.18,.13]]),floor)
  else if(kind==='straw'){for(let i=n(90);i--;)this.bit('blade',...at(.7),...fly(3,4),.006,.07+.08*R(),1.5,3.2,any([[.82,.68,.36],[.72,.57,.28],[.88,.77,.48]]),floor);for(let i=n(6);i--;)this.dust(...at(.5),...fly(2,1.4),2*size,.32,[.78,.67,.45])}
  else if(kind==='plastic')for(let i=n(20);i--;)this.bit('chip',...at(.4),...fly(3.6,4),.008+.018*R(),.012+.03*R(),.5,2.4,any([[.62,.63,.61],[.10,.11,.11],[.70,.70,.68]]),floor)
  else if(kind==='confetti')for(let i=n(80);i--;)this.bit('paper',...at(.5),...fly(3.6,7),.022,.03,1.7,5,any([[.95,.16,.2],[.1,.55,.95],[.98,.8,.1],[.2,.78,.4],[.96,.96,.96],[.93,.35,.72]]),floor)
 }

 /** One car, one frame. id 0 is the player. detail 0 to 1 thins it out. */
 trail(id,c,dt,detail=1){
  let t=this.trails.get(id);if(!t)this.trails.set(id,t=new Trail())
  const jump=!(Math.hypot(c.x-t.x,c.z-t.z)<9);t.x=c.x;t.z=c.z
  if(jump){t.carry=null;this.skids.lift();t.due={};t.impact=0;t.heat=[0,0];return t}
  if(!(dt>0))return t
  const u=Math.abs(c.u),cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),p=c.path||{},dir=c.direction||1,bank=c.bank||0,grade=c.grade||0
  const vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v
  const at=(f,r,h=0)=>[c.x+cs*f-sn*r,c.y+grade*f+bank*r+h,c.z+sn*f+cs*r]
  const pen=c.playback?null:this.skids,width=p.width||3.2,snowy=c.y>2050,tunnel=!!p.tunnel
  // Off the road every wheel is in it. In the air none is.
  const wild=!!c.away,ground=c.under||'grass',fly=(c.hop||0)>.07
  const slideR=Math.max(clamp((Math.abs(c.slipR||0)-.085)*5.5,0,1),(c.drift||0)*smooth(.05,.3,Math.abs(c.slide||0)))*smooth(4,12,u)
  const slideF=clamp((Math.abs(c.slipF||0)-.12)*4.5,0,1)*smooth(5,13,u)
  const spin=clamp((c.wheelSpin||0)*.42,0,1)*(1-.5*smooth(25,45,u)),lock=(c.hand||0)*smooth(1.5,8,u),stand=c.brake>.93&&c.assist===0?smooth(3,10,u):0
  const rear=clamp(Math.max(slideR,spin,lock,stand*.7)+.25*Math.min(slideR,spin),0,1),front=clamp(Math.max(slideF*.8,stand,(c.abs||0)*.16*smooth(9,20,u)),0,1)
  // A slide throws its smoke to the outside of the bend.
  const outward=-clamp((c.ay||0)*.16,-1,1)*smooth(.06,.3,Math.abs(c.slide||0))
  for(let w=0;w<4;w++){
   const [f,side]=WHEELS[w],back=w>1,l=(c.lateral||0)+dir*side,out=Math.abs(l)-width
   const edge=l<0?p.left:p.right,load=clamp(1+(side>0?-1:1)*(c.ay||0)*.055,.35,1.6)
   const soil=wild?+(ground!=='road'):!tunnel&&out>.10?smooth(.1,.55,out):0,k=(back?rear:front)*load
   const [x,y,z]=at(f,side)
   // Marks: rubber on tarmac, a furrow beside it.
   const white=wild?ground==='snow':edge===5&&soil>0
   if(fly){pen?.touch(id*4+w,x,y,z,-sn,cs,.1,0);continue}
   const depth=wild?this.stage.world.waterDepth(x,z,c.y):0
   if(depth>.026){
    pen?.touch(id*4+w,x,y,z,-sn,cs,.1,0)
    const throwOut=side>0?1:-1,flow=smooth(1.7,14,u)*smooth(.02,.21,depth)
    const top=this.stage.world.land(x,z)+depth
    if(id===0)this.grime=Math.max(.05,this.grime-flow*.23*dt)
    for(let i=t.count('ford'+w,241*flow*detail,dt);i--;){
     const fling=throwOut*(.61+3.1*R()),a=R()*dt
     this.bit('drop',x-vx*a,top+.018,z-vz*a,vx*.31-sn*fling,.8+3.45*R(),vz*.31+cs*fling,.008,.023,.55,.73,[.76,.856,.912],top)
    }
    for(let i=t.count('mist'+w,52*flow*detail,dt);i--;){
     const fling=throwOut*(1.16+1.21*R())
     this.dust(x,top+.02,z,vx*.13-sn*fling,.63+R(),vz*.13+cs*fling,.92,.19,[.813,.876,.919],.72)
    }
    continue
   }
   pen?.touch(id*4+w,x,y,z,-sn,cs,back?.152:.124,soil>.3?.55*soil*smooth(1,5,u):clamp((k-.16)*1.25,0,.92),white?2:soil>.3?1:0)
   // Stones lodged in the tread drop out over the next few metres.
   // Their spacing follows distance, independent of display refresh.
   if(pen&&u>1){
    const carry=t.carry??=new Float32Array(4)
    if(soil>.3&&!white)carry[w]=5
    else if(carry[w]>0){
     const left=Math.max(0,carry[w]-u*dt)
     if(Math.ceil(left)<Math.ceil(carry[w]))pen.grit(x,y,z,-sn,cs,id===0)
     carry[w]=left
    }
   }
   const throwX=vx*.22,throwZ=vz*.22,turn=(side>0?1:-1)
   if(soil<.5&&k>.26){
    // A quick start only scuffs the rubber; smoke takes a real slide or spin.
    // Close behind the tyre small and thick, then a cloud that grows,
    // thins out and goes with the wind.
    const n=t.count('s'+w,(k-.2)*mix(46,82,smooth(4,22,u))*detail,dt)
    for(let i=0;i<n;i++){const a=R()*dt,s=.62+.62*k,big=R()
     this.smoke(x-vx*a+spread()*.10,y+.12,z-vz*a+spread()*.10,vx*(.05+.24*R())+spread()*.7-sn*(turn*.4+outward*(1+2.2*R())),.2+.6*R(),vz*(.05+.24*R())+spread()*.7+cs*(turn*.4+outward*(1+2.2*R())),s*(.8+1.1*big),(.20+.36*k)*(1.1-.35*big)*Math.sqrt(Math.max(.4,detail)),1.5+2.6*k*big+.6*k,undefined,a)}
   }
   if(id===0&&soil>.05)this.grime=clamp(this.grime+soil*smooth(2,18,u)*(ground==='snow'?-.10:.035)*dt,.05,.85)
   if(soil>.05&&u>3){
    const churn=soil*(smooth(3,24,u)+.7*(back?rear:front)),lots=wild?1.9:1,lawn=wild?ground==='grass':edge===0&&c.y<1950&&out>.35
    if(white){
     for(let i=t.count('w'+w,130*churn*detail,dt);i--;)this.bit('flake',x,y+.05,z,vx*.4+spread()*2,1+3.4*R(),vz*.4+spread()*2,.008+.016*R(),.012,.9,1.3,[.93,.96,1],y)
     for(let i=t.count('v'+w,26*churn*detail,dt);i--;)this.dust(x,y+.1,z,throwX+spread(),.7+R(),throwZ+spread(),1.7,.34,[.93,.96,1.02])
    }else{
     for(let i=t.count('g'+w,95*lots*churn*detail,dt);i--;)this.bit('grit',x+spread()*.1,y+.03,z+spread()*.1,vx*(.30+.3*R())+spread()*1.6,.8+3.4*R(),vz*(.30+.3*R())+spread()*1.6,.007+.013*R(),.008+.013*R(),.22,1.3,any(EARTH),y-.02)
     for(let i=t.count('d'+w,(lawn?17:30)*lots*churn*detail,dt);i--;){const a=R()*dt;this.dust(x-vx*a,y+.10,z-vz*a,throwX+spread()*.9,.45+.8*R(),throwZ+spread()*.9,1.5+1.1*R(),.30,undefined,2.1,a)}
     if(lawn)for(let i=t.count('l'+w,85*lots*churn*detail,dt);i--;)R()<.75?this.bit('blade',x+spread()*.2,y+.05,z+spread()*.2,vx*.32+spread()*1.8,1+3.2*R(),vz*.32+spread()*1.8,.005,.035+.05*R(),1.5,1.9,any(LAWN),y-.02):this.bit('petal',x+spread()*.3,y+.1,z+spread()*.3,vx*.3+spread()*1.6,1+2.6*R(),vz*.3+spread()*1.6,.011,.014,2,2.6,any(PETALS),y-.02)
    }
   }
   // Meltwater runs along the edge below snow and out of the cuttings.
   const wet=tunnel||soil>.2?0:this.wet(c.s+dir*f,l,width,p,c.y)
   if(id===0&&wet>.05)this.grime=Math.max(.05,this.grime-wet*smooth(3,20,u)*.05*dt)
   if(wet>.05&&u>6){
    const fast=smooth(6,34,u)*wet
    for(let i=t.count('m'+w,110*fast*detail,dt);i--;)this.bit('drop',x-cs*.2,y+.04,z-sn*.2,vx*.28+spread()*1.3-sn*turn*R()*2,.7+2.7*R(),vz*.28+spread()*1.3+cs*turn*R()*2,.0045,.012,.6,.7,[.82,.9,.96],y)
    if(back)for(let i=t.count('n'+w,34*fast*detail,dt);i--;){const a=R()*dt;this.dust(x-vx*a-cs*.4,y+.15,z-vz*a-sn*.4,vx*.35+spread()*.6,.5+.6*R(),vz*.35+spread()*.6,1.3+R(),.17,[.84,.9,.97],.9,a)}
   }
  }
  // The slipstream picks up what lies along the verge.
  if(!tunnel&&u>13){
   for(const side of [-1,1]){
    const edge=side*dir<0?p.left:p.right,gap=width-side*dir*(c.lateral||0)
    if(gap>4.6)continue
    const pull=smooth(13,44,u)*smooth(4.6,1.4,gap)
    const [x,y,z]=at(-2+spread()*1.2,side*(gap+.35+R()*.7),.12+.25*R())
    if(edge===5){
     for(let i=t.count('y'+side,120*pull*detail,dt);i--;)this.bit('flake',x+spread()*.6,y+.3+R()*.9,z+spread()*.6,vx*.3+sn*side*(.5+2*R()),.2+1.4*R(),vz*.3-cs*side*(.5+2*R()),.005+.009*R(),.009,1.6,1.5,[.94,.97,1],y-.1)
     for(let i=t.count('z'+side,26*pull*detail,dt);i--;)this.dust(x,y+.5*R(),z,vx*.36+sn*side,.3+.5*R(),vz*.36-cs*side,2.0,.17,[.93,.96,1.02],1.4)
    }else if(c.y<1950&&(edge===0||edge===1||edge===6||edge===8)){
     for(let i=t.count('p'+side,(edge===0?40:20)*pull*detail,dt);i--;){const leaf=R()<.45
      this.bit(leaf?'blade':'petal',x+spread()*.8,y,z+spread()*.8,vx*.42+sn*side*(.4+1.8*R()),1+2.4*R(),vz*.42-cs*side*(.4+1.8*R()),leaf?.005:.011,leaf?.03+.03*R():.014,1.3,2.6,any(leaf?LAWN:PETALS),y-.2)}
    }
   }
  }
  // Along a barrier.
  if((c.contact&&u>2||c.impact>t.impact+1.2)&&!(c.struck&&/post|snow|picket|mail|bin/.test(c.struck))&&!c.air){
   const side=(c.contact||Math.sign(c.lateral))*dir,kind=wild&&Math.abs(c.lateral)>width+2.5?0:side*dir<0?p.left:p.right,k=Math.max(smooth(2,20,u)*(c.contact?.3+.7*Math.sqrt(c.scrape||0):0),smooth(1,9,c.impact||0))
   const f=(c.slide||0)*side>0?-1.7:1.75,[x,y,z]=at(f,side*.94,.28+.35*R())
   if(kind===5&&!tunnel){
    for(let i=t.count('a',240*k,dt);i--;)this.bit('flake',x,y+R()*.4,z,vx*.45+sn*side*3*R()+spread(),1+3*R(),vz*.45-cs*side*3*R()+spread(),.01+.03*R(),.015+.02*R(),.7,1.5,[.94,.97,1],c.y)
    for(let i=t.count('b',80*k,dt);i--;)this.dust(x,y,z,vx*.4+sn*side,.8+R(),vz*.4-cs*side,1.9,.42,[.94,.97,1.02])
   }else if(kind!==0||tunnel){
    for(let i=t.count('a',(kind===1&&!tunnel?340:190)*k*detail,dt);i--;)this.bit('spark',x+spread()*.05,y+spread()*.08,z+spread()*.05,vx*(.45+.5*R())+sn*side*(1+3*R())+spread()*1.2,spread()*1.4+1.9*R(),vz*(.45+.5*R())-cs*side*(1+3*R())+spread()*1.2,.0032+.003*R(),.018,.7,.34+.4*R(),[1,1,1],c.y)
    for(let i=t.count('b',(kind===1?5:18)*k*detail,dt);i--;)this.dust(x,y,z,vx*.3+sn*side,.3+.5*R(),vz*.3-cs*side,1.1,.2,[.62,.62,.61],1)
   }
  }
  t.impact=c.impact||0
  // The engine sits in the tail. Hit hard there, it smokes.
  const hot=c.playback?0:smooth(.22,.6,c.damage?.rear||0);if(hot&&id===0)for(let i=t.count('e',16*hot*detail,dt);i--;){const a=R()*dt,[x,y,z]=at(-1.95,spread()*.4,.95);this.smoke(x-vx*a,y,z-vz*a,vx*.55+spread()*.3,.7+.5*R(),vz*.55+spread()*.3,.8+.6*R(),.10+.18*hot,2.2,[.62,.63,.66],a)}
  // Coming down again after a jump.
  const down=c.landing?.serial||0
  if(t.down!==undefined&&down!==t.down&&down){
   const hard=clamp((c.landing.hard||2)*.17,.2,1.5)
   for(let w=0;w<4;w++){const [x,y,z]=at(...WHEELS[w]);for(let i=0;i<4+7*hard;i++)this.dust(x+spread()*.3,y+.1,z+spread()*.3,vx*.3+spread()*2.6,.3+.8*R(),vz*.3+spread()*2.6,1.5+R(),.2+.14*hard,ground==='snow'?[.93,.96,1.02]:wild?undefined:[.78,.77,.75],1.5)
    if(wild&&ground==='grass')for(let i=0;i<14*hard;i++)this.bit('blade',x,y+.05,z,vx*.5+spread()*3,1+3*R(),vz*.5+spread()*3,.005,.05,1.5,2,any(LAWN),y)}
   if(!wild&&hard>.55){const [x,y,z]=at(-1.9,0,.1);this.burst('sparks',x,y,z,vx*.8,1,vz*.8,.8*hard)}
  }
  t.down=down
  // Really hot brakes smoke when the wind stops.
  if(t.heat[0]>.72&&u<9)for(let i=t.count('q',9*(t.heat[0]-.6)*(1-u/9)*detail,dt);i--;){const s=R()<.5?-1:1,[x,y,z]=at(1.49,s*.86,.42+.2*R());this.smoke(x,y,z,vx*.4+spread()*.1,.35+.3*R(),vz*.4+spread()*.1,.34,.10,1.5,[.80,.82,.86])}
  // Brake discs take in the speed they lose, and give it to the wind.
  for(let a=0;a<2;a++){
   const take=(c.brake||0)*u*u*(a?.00017:.00033)
   t.heat[a]=clamp(t.heat[a]+(take-(t.heat[a])*(.10+.0045*u))*dt,0,1)
  }
  return t
 }
 /** Whether this place is wet, much as the road shader paints it. */
 wet(s,l,width,p,y){
  const side=l<0?p.left:p.right,edge=width-Math.abs(l)
  if(edge<0||edge>1.5||side!==5&&!((side===4||side===3)&&y>1300))return 0
  const a=Math.sin(s*.153+(l<0?0:4))*.5+Math.sin(s*.061+1.7)*.5
  return smooth(-.25,.55,a)*smooth(1.5,.5,edge)*(side===5?1:.55)
 }

 /** Film and photo. The air belongs to the moment that is shown: after every
  * jump on the tape the seconds before it are driven again, unseen, so that
  * a cloud is there as large as it was. Returns how far time moved. */
 relive(c,dt){
  const t=c.time,tape=c.tape
  if(!tape||!Number.isFinite(t))return clamp(dt,0,.1)
  let p=this.past
  if(!p){
   p=this.past={clock:this.clock,shift:this.clock-tape.end,t,moved:false}
   if(tape.end-t>.1)p.t=NaN;else this.trails.delete(0)
  }
  const gone=t-p.t
  // A photo opens and shuts its lens around one moment.
  if(gone<0&&gone>-.15){this.clock=t+p.shift;return 0}
  p.t=t
  if(gone>=0&&gone<.6){if(gone>0)p.moved=true;this.clock=t+p.shift;return gone}
  p.moved=true;this.clear()
  const a=this.double||=tape.actor(tape.road),h=1/40,grime=this.grime
  for(let k=Math.floor(Math.min(4.2,t-tape.start)/h);k>0;k--){tape.read(t-k*h,a);this.clock=t-k*h+p.shift;this.trail(0,a,h)}
  this.grime=grime;this.clock=t+p.shift;this.flame.level=0
  return h
 }

 /** Before the scene is drawn. dt is how long the car's world moved on. */
 update(c,dt){
  this.skids.moment.value=c.playback?c.time:1e9
  if(c.playback)dt=this.relive(c,dt)
  else if(this.past){
   // Back to now. What hung in the air then still does, if nobody looked
   // at another time since.
   if(this.past.moved)this.clear()
   this.clock=this.past.clock;this.past=null
  }
  if(!c.playback&&this.seen&&(c.x-this.sx)**2+(c.z-this.sz)**2>900&&c!==this.guest)this.clear()
  this.seen=true;this.sx=c.x;this.sz=c.z
  if(!c.playback){dt=clamp(dt,0,.1);this.clock+=dt}
  const grime=this.grime,t=this.trail(0,c,dt)
  if(c.playback)this.grime=grime
  this.heat=t.heat
  const {kit}=this.stage
  if(kit&&!c.playback&&dt>0&&this.stage.shown){
   const deposits=kit.uniforms.patina.value,metres=Math.abs(c.u)*dt
   const slip=Math.min(1,Math.abs(c.slipR||0)+Math.abs(c.slipF||0)+Math.abs(c.skid||0))
   this.remember(kit)
   deposits.x=Math.min(1,deposits.x+metres*(c.brake||0)*(.00024+.00033*t.heat[0]))
   deposits.y=Math.min(1,deposits.y+metres*(.000009+.00024*slip))
   // An hour of clean asphalt shows on the sills, a day of it everywhere.
   this.grime=Math.min(.85,this.grime+metres*(.000009*(1-this.grime)+.000024*slip))
   this.wear=Math.min(1,this.wear+(1-this.wear)*metres*smooth(8,40,Math.abs(c.u))*(c.away?6:1)/260000)
  }
  if(kit){this.u.tailGlow.value=kit.uniforms.braking.value;kit.uniforms.discHeat.value.set(t.heat[0],t.heat[1]);kit.uniforms.dirt.value=this.grime;kit.uniforms.wear.value=this.wear}
  this.flame.update(c,dt,this)
  this.motes.update(c,dt)
  this.u.clock.value=this.clock
  const {camera,view}=this.stage,chase=!c.playback&&view===0&&(camera.position.x-c.x)**2+(camera.position.z-c.z)**2<100?1:0
  this.u.guard.value=c.playback?0:this.u.guard.value+(chase-this.u.guard.value)*(1-Math.exp(-dt*6))
  this.soft.flush(this.clock);this.hard.flush(this.clock);this.skids.flush()
 }
}
