import * as T from 'three'
import {sweep} from './rotation.js'
import {part} from './packed.js'
import {Kit,PAINT,BLACK,RUBBER,METAL,ALLOY,ROTOR,FOG,TREAD,CARBON,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross,canvasTexture} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,fillets,mould,mount} from './curves.js'
import {word,gt3} from './identity.js'

const SIDEWALL=21,CENTRE=22,LETTERING=23
const satin=[.158,.165,.188],graphite=[.293,.299,.324],bronze=[.341,.335,.326]
const sideRubber=[.099,.103,.119],sticky=[.122,.126,.138]
const yellow=[.95,.735,.06],blackSteel=[.224,.225,.233]
function radial(body,s,k,c,profile,steps=64,uv){
 body.patch(k,c,steps,profile.length-1,(u,v)=>{
   const [x,r]=profile[Math.round(v*(profile.length-1))]
   return [s*x,r*Math.cos(u*tau),r*Math.sin(u*tau)]
 },uv)
}
function tyre(body,s,front,w,R,r){
 const ax=(u,v)=>[u,Math.max(0,Math.min(1,v))]
 // Thin bead seats, rim protector, embossed panels and rounded shoulder.
 const wall=[
  [w-8,r+3],[w-4,r+12],[w-1.6,r+16.8],[w+.15,r+19.2],[w+.35,r+21.5],
  [w-.17,r+26],[w-.03,r+37],[w+.65,R-38],[w+.23,R-31],[w-1.28,R-22],
  [w-3.72,R-16],[w-7.9,R-10.1],[w-13,R-5.3],[w-19.4,R-2.2],[w-24,R-1.3]
 ]
 radial(body,s,SIDEWALL,sideRubber,wall,80,(u,v)=>{
   const radius=wall[Math.round(v*(wall.length-1))][1]
   return [-s*u,(radius-r-11)/(R-r-10)]
 })
 radial(body,s,TREAD,sticky,wall.slice(0,1).concat(wall.slice(3).filter((_,j)=>j%2===0),wall.slice(-1)).map(([x,y])=>[-x,y]),56,(u,v)=>[u,0])
 const W=w-24,cut=[]
 for(const t of [.135,.45,.785]){
   const x=mix(-W,W,t),h=front?4.6:5.7
   cut.push([x-h-1,0],[x-h,-.53],[x-h+1.6,-5.7],[x+h-1.6,-5.7],[x+h,-.5],[x+h+1,0])
 }
 const section=[[-W,0],...cut,[W,0]].map(([x,h])=>[x,R-1.33*(x/W)**2+h])
 radial(body,s,TREAD,sticky,section,68,(u,v)=>[u,.5+.5*section[Math.round(v*(section.length-1))][0]/W])
}
function barrel(body,s,w,r){
 const d=w-4
 const run=(k,c,p,n=64)=>radial(body,s,k,c,p,n)
 run(45,[.078,.08,.086],[[-d+1,r-2],[-d,r-7],[-d+5,r-12],[-d+15,r-14],[d-22,r-14]])
 run(ALLOY,satin,[[d-22,r-14],[d-9,r-10],[d-4,r-7],[d,r]])
 run(ALLOY,blackSteel,[[d,r],[d+1.76,r+2.7],[d+2.1,r+5.9],[d+.66,r+10.92],[d-.63,r+12.1],[d-6,r+13.8]])
 run(ALLOY,[.038,.536,.993],[[d+1.9,r+3.0],[d+2.5,r+3.6],[d+2.75,r+6],[d+1.9,r+8.6],[d+1.2,r+9.4]],72)
 run(BLACK,ink,[[-w+2,r-9],[-w+2,1]],44)
 run(METAL,graphite,[[d+1.6,r+1],[d+1.3,r+.04]],72)
 const stem=[s*(d-31),r-15,0],cap=[s*(d-15),r-29,0]
 body.shell(ALLOY,blackSteel,stem,cap,4.2,3.8,8)
}
const forkSize=cubic([[0,40,32],[.18,54,25],[.31,64,20.5],[.56,87,17.4],[.79,113,17.8],[1,133,20.5]])
const legSize=cubic([[0,0,11.6],[.083,.075,12.6],[.23,.223,11.4],[.55,.552,10.1],[.82,.81,9.6],[.947,.938,10.6],[1,1,16]])
function forging(body,s,w,r,cap,front){
 const halfAngle=Math.PI/10
 const crown=w-7.6,hub=cap-19
 // Five forged Y spokes. The central pocket and both legs have different
 // wall sections. Offset along X specifies the wheel's dish.
 const height=r1=>{
   const f=clamp((r1-44)/(r-44),0,1)
   return mix(hub,crown,f*(1.85-.85*f))+7*Math.sin(Math.PI*f)
 }
 for(let i=0;i<5;i++){
   const a=tau*i/5
   const frame=(rad,lat,h)=>[s*h,rad*Math.cos(a)-lat*Math.sin(a),rad*Math.sin(a)+lat*Math.cos(a)]
   const bridge=(u,v,d=0)=>{
     const [rad,width]=forkSize(u),c=width*v
     const h=height(rad)+d-3.4*Math.abs(v)**4
     return frame(rad,c,h)
   }
   for(const direction of sides){
     const root=[[.0,-6.8],[.49,-6.5],[.595,-1],[.696,0],[.85,-.37],[1,-1.23],[1.08,-5.3],[1.14,-31],[.82,-37],[0,-39]]
     body.patch(ALLOY,(u,v)=>v<.18?black:satin,9,root.length-1,(u,v)=>{
       const [p,d]=root[Math.round(v*(root.length-1))]
       const h=d<0&&v<.19?d*smooth(.031,.28,u)*smooth(.94,.813,u):d
       return bridge(u,p*direction,h)
     })
     const endY=(r+.46)*Math.cos(halfAngle),endZ=(r+.46)*Math.sin(halfAngle)
     const leg=(u,y,h)=>{
        const [k,size]=legSize(u)
        const rad=mix(127,endY,k),lat=mix(9.2,endZ,k)+1.85*Math.sin(k*Math.PI)
        const H=height(Math.hypot(rad,lat))-1.1*(1-k)+h
        const fy=rad-y*size*.43,fz=(lat+y*size*.895)*direction
        return frame(fy,fz,H)
     }
     const section=[[0,.38],[.69,.06],[.928,-1],[1.03,-3.6],[1.137,-21],[.87,-28],[0,-30],[-.81,-28],[-1.12,-23],[-1,-3.7],[-.791,-1],[-.64,.06],[0,.38]]
     body.patch(ALLOY,satin,9,section.length-1,(u,v)=>{
       const [p,d]=section[Math.round(v*(section.length-1))]
       return leg(u,p,d)
     })
     body.tube(ALLOY,graphite,times(10,u=>leg(u,.704,.05)),.62,4)
     body.tube(ALLOY,graphite,times(10,u=>leg(u,-.68,.04)),.48,4)
   }
   body.patch(ALLOY,black,4,1,(u,v)=>bridge(.998,(u-.5)*2,-v*24))
 }
}
function centre(body,s,cap){
 const run=(k,c,profile,n=50)=>radial(body,s,k,c,profile.map(([x,r])=>[x+cap,r]),n)
 run(ALLOY,satin,[[-55,66],[-39,66],[-23,63],[-15,60],[-12,56],[-12,49]])
 run(METAL,graphite,[[-12,55.8],[-11,54.1],[-10,52.1],[-10,51]])
 run(BLACK,deep,[[-11,52],[-9,50],[-9,32]])
 // Serrated anodised nut. The torque legend and marking rotate with it.
 body.patch(ALLOY,blackSteel,88,5,(u,v)=>{
   const q=u*tau,t=Math.round(v*5),tooth=Math.round(88*u)%4
   const a=tooth===1||tooth===2?3.7:0
   const [r,x]=[[40,-9],[40+a,-7],[39+a,.4],[36+a,2.4],[31,2.7],[28.3,1.3]][t]
   return [s*(cap+x),Math.cos(q)*r,Math.sin(q)*r]
 })
 for(const [a,b,x]of [[41.1,51.4,-8.6],[.1,29,1.65]]){
    body.patch(CENTRE,blackSteel,52,1,(u,v)=>{
      const r=mix(a,b,v),q=u*tau
      return [s*(cap+x),r*Math.cos(q),r*Math.sin(q)]
    },(u,v)=>{
      const k=mix(a,b,v)/103,q=u*tau
      return [.5-s*k*Math.sin(q),.5+k*Math.cos(q)]
    })
 }
 run(METAL,steel,[[2.1,27.7],[2.5,28.35]])
}
function brakeRotor(body,s,front){
 // Carbon ceramic: 410 and 390 mm, on a black bell with ten sprung bolts.
 const r=front?205:195,face=front?40:43,bell=front?137:140,bolts=front?123:127
 const run=(k,c,p,n=72)=>radial(body,s,k,c,p,n)
 run(ROTOR,[.575,.565,.555],[[face,bell-6],[face,(bell+r)/2],[face,r-1.5],[face-1.2,r]])
 // Two plates with the cooling channels between them.
 run(ROTOR,[.33,.325,.32],[[face-1.2,r],[face-13,r]])
 run(BLACK,deep,[[face-13,r],[face-13.4,r-9],[face-24.6,r-9],[face-25,r]],56)
 run(ROTOR,[.33,.325,.32],[[face-25,r],[face-38,r]])
 run(ROTOR,[.3,.29,.285],[[face-38,r],[face-38,bell-10]],48)
 const bellInk=[.135,.135,.137]
 run(45,bellInk,[[face+.1,bell+.6],[face+3.2,bell-.6],[face+4,bell-3],[face+4,bolts-13],[face+5.5,bolts-19],[face+14,bolts-27],[face+15,56]])
 for(let j=0;j<30;j++){
   const a=tau*j/30
   body.patch(ALLOY,trim,1,1,(u,v)=>{const q=a+.010*(2*u-1),h=r-.4-8*(1-v);return [s*(face-13-12*u),Math.cos(q)*h,Math.sin(q)*h]})
 }
 const endOfDisc=body.index.length
 // Drilling: slanting rows of small holes, every other one shifted.
 for(let i=0;i<30;i++)for(let j=0;j<4;j++){
    const h=bell+9+(r-bell-19)*(j+(i%2)*.5)/3.5,a=tau*i/30+.050*j+(i%2?.02:0)
    const c=[s*(face+.45),h*Math.cos(a),h*Math.sin(a)]
    body.oval(BLACK,deep,c,[0,2.35,0],[0,0,2.35],[s,0,0],0,1,()=>0,8,1)
 }
 for(let i=0;i<10;i++){
   const t=(i+.5)*tau/10,c=d=>[s*(face+4+d),Math.cos(t)*bolts,Math.sin(t)*bolts]
   body.shell(45,[.66,.655,.645],c(0),c(1.4),8.8,8.3,16)
   body.shell(ALLOY,[.55,.55,.56],c(1.4),c(4),4.9,4.2,12)
   body.shell(BLACK,ink,c(4),c(4.2),2,1.9,6)
 }
 return endOfDisc
}
function caliper(body,s,front){
 // Monobloc, six pistons in front, four behind, as measured on the straight
 // side photograph: the ends lie at 24 and -70 degrees in front, 20 and -63
 // behind, the name at a radius of 167 and 171 mm. t runs along the caliper
 // from the lower end to the upper, r is the distance from the hub.
 const sign=front?1:-1,middle=front?-.39:-.374,half=front?.82:.727,pistons=front?3:2
 const inner=front?136:143,outer=front?217:219,back=front?40:43
 const pt=(t,r,x)=>{const a=middle+t*half;return [s*x,Math.sin(a)*r,sign*Math.cos(a)*r]}
 const stripe=front?[150,188]:[155,192],reach=front?.36:.46
 const lobe=t=>{let m=0;for(let i=0;i<pistons;i++){const c=(i-(pistons-1)/2)*reach;m=Math.max(m,1-Math.pow(clamp(Math.abs(t-c)/(reach*.5),0,1),2.4))}return m}
 // The edge towards the hub swells over each piston, is waisted before the
 // bolts, and runs out to a point at the outer radius.
 const low=t=>{const a=Math.abs(t);return inner+10*(1-lobe(t))*smooth(.70,.55,a)+12*smooth(.56,.62,a)*smooth(.80,.66,a)-7*Math.exp(-(((a-.69)/.06)**2))+(outer-inner-9)*Math.pow(clamp((a-.76)/.24,0,1),1.12)}
 const high=t=>{const a=Math.abs(t);return outer-9*Math.exp(-(((a-.60)/.07)**2))+5*smooth(.72,.95,a)-3*smooth(.96,1,a)}
 const mid=(inner+outer)/2,FACE=front?77:80
 const height=(t,r)=>{
   const a=Math.abs(t),lo=low(t),hi=high(t),e=Math.min(r-lo,hi-r,(1-a)*half*mid)
   const scallop=2.2*lobe(t),b0=stripe[0]-scallop,b1=stripe[1]+scallop*.8
   // The flat face with the name stands a little proud, with crisp edges.
   const band=smooth(b0-1.6,b0+.6,r)*smooth(b1+1.6,b1-.6,r)*smooth(.63,.612,a)
   // Towards the hub it falls away in one round lobe per piston.
   let x=FACE-4-24*Math.pow(clamp((b0-r)/(b0-inner+6),0,1),1.7)*(1.25-.75*lobe(t))
   // Outwards it bends over the rim of the disc.
   x-=40*Math.pow(clamp((r-b1+3)/(outer-b1+4),0,1),1.55)*(1-.18*lobe(t))
   // The ends lie lower, a lug stands round each bolt.
   x-=13*smooth(.60,.74,a)
   const bolt=Math.hypot((a-.69)*half*(inner+20),r-(inner+20));x=Math.max(x,FACE-8-14*smooth(13,19,bolt)-20*smooth(19,30,bolt))
   x=mix(x,FACE,band)
   return x-15*Math.pow(1-clamp(e/8,0,1),2.2)
 }
 const U=84,V=34,surf=(u,v)=>{const t=u*2-1,r=mix(low(t),high(t),v);return pt(t,r,height(t,r))}
 body.patch(19,yellow,U,V,surf)
 for(const v of [0,1])body.patch(19,yellow,U,3,(u,w)=>{const t=u*2-1,r=v?high(t):low(t),p=height(t,r),end=v?-34:back+2;return pt(t,r-(v?0:0),mix(p,end,w))})
 for(const u of [0,1])body.patch(19,yellow,2,V,(w,v)=>{const t=u*2-1,r=mix(low(t),high(t),v);return pt(t,r,mix(height(t,r),-30,w))})
 // The far half and the bridges across the disc.
 body.patch(19,yellow,40,6,(u,v)=>{const t=(u*2-1)*.97;return pt(t,mix(high(t)-2,low(t),v),-36-4*Math.sin(v*Math.PI))})
 // Windows at both ends show pad and pin.
 for(const e of sides){
   const hole=(u,k)=>{const a=u*tau,t=e*(.845+.05*k*Math.cos(a)),lo=low(t),r=mix(lo,high(t),.52)+Math.min(9,(high(t)-lo)*.24)*k*Math.sin(a);return [t,r]}
   body.patch(BLACK,deep,24,2,(u,v)=>{const [t,r]=hole(u,Math.max(.02,v));return pt(t,r,height(t,r)+.55)})
   const pin=hole(0,0),x=height(...pin)
   body.shell(METAL,steel,pt(pin[0],pin[1]-9,x+1.5),pt(pin[0],pin[1]+9,x+1.5),2.1,2.1,8)
   // Twelve-point bolts, and the bleeder with its cap at the tip.
   const q=e*.69,R=inner+20,top=height(q,R)
   body.shell(METAL,steel,pt(q,R,top-2),pt(q,R,top+1.8),9.4,9.1,20)
   body.shell(ALLOY,silver,pt(q,R,top+2),pt(q,R,top+6.5),6.4,5.9,12)
   body.shell(BLACK,ink,pt(q,R,top+6.4),pt(q,R,top+6.8),2.4,2.4,8)
   const tip=e*.90,h=high(tip)
   body.shell(METAL,steel,pt(tip,h-3,42),pt(tip,h+7,42),4.6,3.9,8)
   body.shell(BLACK,ink,pt(tip,h+7,42),pt(tip,h+13,42),4.4,3.6,10)
 }
 // The name, as outlines: 112 mm long in front, 80 behind, a tenth as high.
 // The photographs show the tops of the letters away from the hub at both
 // ends: in front it climbs, behind it runs down, seen on the right side.
 const pitch=56,w=(front?112:80)/(6*pitch+45),tall=front?.58:.43,R=front?168:172.5
 word.forEach(([ring,holes],i)=>{
   const at=(x,y,d)=>pt(s*sign*((i-3)*pitch-22.5+x)*w/(R*half),R+(y-10)*tall,FACE+.35+d)
   mould(body,BLACK,ink,ring,at,.5,holes)
 })
}
export function wheel(parent,mat,front,s){
 const w=front?127.5:157.5,R=front?343.25:361.2,r=front?264:281
 const track=front?800.5:776.5,h=front?329:347
 const cap=front?92.5:105.5
 const group=new T.Group()
 parent.add(group)
 group.position.set(s*track*.001,h*.001,front?-1.296:1.161)
 const build=kit=>{const out=new Kit();mount(out,kit);return out.geom()}
 const spinning=part(group,front?'front rim':'rear rim',mat,()=>{
   const a=new Kit()
   tyre(a,s,front,w,R,r)
   barrel(a,s,w,r)
   centre(a,s,cap)
   const count=brakeRotor(a,s,front)
   forging(a,s,w,r,cap,front)
   const geometry=build(a)
   geometry.userData.continuous=count
   return geometry
 })
 const continuous=spinning.geometry.userData.continuous
 const exposure=mat.uniforms?sweep(spinning,mat,s,w,r,cap):null
 const turn0=(front?.264:-.234)*s,slot=(s<0?0:2)+(front?0:1)
 part(group,front?'front brake':'rear brake',mat,()=>{
    const b=new Kit()
    caliper(b,s,front)
    return build(b)
 })
 group.rotation.order='YZX'
 group.rotation.z=s*(front?.022:.027)
 return (c)=>{
   group.rotation.y=front?-Math.atan2(2.457*Math.tan(c.steer),2.457-s*.74*Math.tan(c.steer)):-c.steerRear
   const motion=c.axleMotion?.[slot]??c.spinAngle*.351/(front?.336:.351)
   spinning.rotation.x=turn0-motion
   if(exposure){
     const velocity=Math.abs(c.axleSpeeds[slot]),rate=velocity/(front?.336:.351)/mix(332,122,smooth(5,26,velocity))
     spinning.geometry.setDrawRange(0,velocity>1.8?continuous:Infinity)
     exposure(rate,velocity)
   }
 }
}

// Original type masks on moulded surfaces. No photographic wheel or badge
// textures. The tyre map is in circumferential, radial coordinates.
function sidewall(front){
 const t=canvasTexture(4096,160,(c,w,h)=>{
   c.fillStyle='#777';c.fillRect(0,0,w,h)
   c.fillStyle='#606060';c.fillRect(0,50,w,65)
   for(const y of [6,12,22,25,33,41,49,114,116,132,137,147]){
     c.fillStyle='#979797';c.fillRect(0,y,w,1.14)
     c.fillStyle='#656565';c.fillRect(0,y+1,w,1.2)
   }
   for(let i=0;i<296;i++){
      c.fillStyle='#838383';c.fillRect(i*w/296+6,21,1.5,25)
   }
   for(let i=0;i<2;i++){
      c.save();c.translate(i*2048,0);c.fillStyle='#dedede'
      c.font='900 italic 53px Arial';c.fillText('MICHELIN',116,98,386)
      c.font='700 italic 28px Arial';c.fillText(front?'255/35 ZR 20':'315/30 ZR 21',431,92,191)
      c.font='italic 29px Arial';c.fillText('PILOT SPORT',1125,94,200)
      c.font='900 italic 39px Arial';c.fillText('CUP 2',1323,96,113)
      for(let j=0;j<12;j++)for(let k=0;k<3;k++){
        const d=23.5+k*1.25
        const x=737+j*d-1.6*k
        c.fillStyle=(j+k)%2?'#aaa':'#393939';c.fillRect(x,50+k*19.4,d,19.5)
      }
      c.fillStyle='#aaa';c.font='bold 14px Arial'
      c.fillText('RADIAL   ·   TUBELESS    101Y        OUTSIDE    N0',1520,77,386)
      c.font='bold 12px Arial';c.fillText('HIGH PERFORMANCE     MADE IN FRANCE      DOT     2121',1540,99,375)
      c.restore()
   }
 })
 t.wrapS=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.anisotropy=8
 return t
}
function lockMap(){
 const map=canvasTexture(512,512,(c,w,h)=>{
   c.fillStyle='black';c.fillRect(0,0,w,h)
   c.translate(256,256);c.fillStyle='#dadfe4';c.strokeStyle='#e3e7ec'
   c.font='bold 16px Arial';c.textAlign='center'
   const legend='CENTERLOCK      < < <   LÖSEN / REMOVE          ▪ STOP   ı ı ı ı ı   600 Nm          ANZIEHEN / TIGHTEN   > > >      '
   Array.from(legend).forEach((ch,i)=>{
     c.save();c.rotate((i-6)*tau/legend.length);c.fillText(ch,0,-218);c.restore()
   })
   // The script from the tail, not a typeface.
   c.scale(1.18,-1.32)
   for(const g of gt3){c.beginPath();g.forEach(([x,y],i)=>{const X=x-61+.43*(y-12.5),Y=y-12.5;i?c.lineTo(X,Y):c.moveTo(X,Y)});c.closePath();c.fill()}
 })
 map.anisotropy=8
 return map
}
function brakeMap(){
 const t=canvasTexture(512,80,(c,w,h)=>{
   c.fillStyle='#000';c.fillRect(0,0,w,h)
   c.font='700 63px Helvetica Neue, Arial';c.textAlign='center'
   c.fillStyle='#fff'
   for(let i=0;i<7;i++)c.fillText('PORSCHE'[i],37+i*73,63,64)
 })
 return t
}
export function wheelUniforms(){
 return {
   axleMotion:{value:new T.Vector2()},frontSidewall:{value:sidewall(true)},rearSidewall:{value:sidewall(false)},
   hubMap:{value:lockMap()},brakePrint:{value:brakeMap()},roadUp:{value:new T.Vector3(0,1,0)}
 }
}
