import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,LEATHER,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,hermite,linePatch} from './curves.js'
import {cowl,belt,flank,rearJoint} from './sections.js'
import {hoodBack} from './bonnet.js'

const frontHeader=-204,rearHeader=829,hatch=1517,doorStart=-605,windowTip=1135
// Outer station, half width, roof height above centreline, edge height and
// station at centreline. The whole windscreen sweeps back around the cowl.
const section=cubic([
 [-690,717,882,854,-965],[-565,674,988,936,-741],[-415,623,1094,1035,-532],
 [-280,576,1173,1128,-361],[-204,549,1218,1179,-262],[-100,532,1253,1218,-136],
 [8,524,1270,1237,-5],[155,514,1279,1245,155],[280,504,1277,1242,284],
 [455,493,1263,1226,471],[619,484,1243,1205,639],[829,475,1203,1170,852],
 [1010,470,1154,1120,1032],[1200,468,1094,1064,1222],[1388,466,1028,1008,1402],
 [1517,466,982,970,1524],[1580,470,961,949,1585]
])
export function canopy(u,q){
 const [w,h,b,z]=section(q)
 const a=u*u
 return [u*w,mix(h,b,a*(.77+.23*a)),mix(z,q,a*(.71+.29*a))]
}
const lacquer=[.035,.069,.077]
const reveal=[.047,.048,.052]
function roof(body,glass){
 const lo=frontHeader,hi=rearHeader
 body.patch(PAINT,blue,42,60,(u,v)=>canopy(2*u-1,mix(lo,hi,v)))
 body.patch(LEATHER,ink,22,12,(u,v)=>add(canopy(2*u-1,mix(lo,hi,v)),[0,-31,0]))
 for(const s of sides){
    body.tube(BLACK,deep,times(56,u=>canopy(s,mix(lo,hi,u))),2.05,6)
    body.tube(PAINT,blue,times(56,u=>add(canopy(s*.986,mix(lo,hi,u)),[0,-1.7,0])),3.6,6)
 }
 for(const [a,b,rear]of [[cowl,lo,false],[hi,hatch,true]]){
   const f=(u,v)=>canopy(u,mix(a,b,v))
   const m=rear?27:34
   glass.patch(GLASS,lacquer,52,m,(u,v)=>f(2*u-1,v))
   // Laminated edges and the deep ceramic mask behind the glass. The
   // corner radius is part of the border rather than a stack of boxes.
   for(const s of sides){
     const boundary=(t)=>.934-.044*(1-t)**14-.062*t**16
     const strip=(u,v,d=0)=>add(f(u,v),[0,-3.6-d,rear?-2:1])
     body.patch(BLACK,deep,4,34,(u,v)=>strip(s*mix(boundary(v),1.01,u),v))
     body.patch(BLACK,reveal,29,4,(u,v)=>strip(u*s,v*(.056+.029*u**7),.4))
     body.patch(BLACK,deep,29,4,(u,v)=>strip(u*s,1-(.072+.019*u**7)*v,.4))
     body.patch(RUBBER,black,1,m,(u,v)=>add(f(s,v),[-s*6,-12,0],u))
     body.tube(BLACK,ink,times(48,u=>f(s,u)),3.1,7)
   }
   for(const v of [0,1]){
     body.tube(BLACK,deep,times(48,u=>f(2*u-1,v)),3,7)
     body.patch(RUBBER,ink,42,2,(u,w)=>add(f(2*u-1,v),[0,-15,0],w))
   }
   if(rear){
     // Fine demister traces on the inside of the rear glass.
     for(let i=0;i<15;i++){
       const t=.092+i*.057
       body.patch(ALLOY,[.136,.122,.115],25,1,(u,v)=>stripBack(f,u,t+v*.00062))
     }
   }
 }
}
function stripBack(f,u,v){return add(f((u-.5)*1.84,v),[0,-3,0])}

const railFront=cubic([[-605,0,0],[-489,12,70],[-434,17,101],[-259,25,206],[-95,31,286],
 [8,32,313],[158,38,317],[295,42,305],[519,46,263],[723,51,211],[939,58,136],[1030,65,99]])
const railWidth=cubic([[-605,731],[-434,695],[-259,660],[-95,624],[8,608],[158,596],
 [295,587],[519,580],[723,573],[939,576],[1030,584],[1135,596]])
// Final 105 mm of the quarter light close in an ellipse. Its end tangent
// is vertical in profile and stays smooth when viewed from above.
// The rear pillar has a single continuous face. Both radii of the
// quarter-light are clipped to that face. A contour following the end
// of the glass itself pinches the reflection as the aperture closes.
function haunch(q,p){
 if(q<778)return p
 const a=canopy(1,q),b=belt(q)
 const h=a[1]-b[1],w=b[0]-a[0]
 if(h<=.1)return p
 const t=clamp((a[1]-p[1])/h,0,1)
 const d=t*(1-t)
 const bow=1.1*(1-t)*d-1.08*t*d
 const u=t+bow
 p[0]=mix(p[0],a[0]+u*w,smooth(778,1010,q))
 return p
}
function upper(q){
 if(q<doorStart)return belt(q)
 if(q<=1030)return haunch(q,[railWidth(q)[0],belt(q)[1]+railFront(q)[1],q])
 const a=(q-1030)/105,k=Math.sqrt(Math.max(0,1-a*a))
 const h=railFront(1030)[1]+belt(1030)[1]
 return haunch(q,[railWidth(q)[0],956+(h-956)*k-29*a*k,q])
}
function lower(q){
 const p=belt(q)
 if(q>1010){
   const a=(q-1010)/125
   const f=1-Math.sqrt(Math.max(0,1-a*a))
   p[1]+=(956-belt(1135)[1])*f
   p[0]+=(596-belt(1135)[0])*f
 }
 return haunch(q,p)
}
export function sidePane(q,t,d=0){
 q=clamp(q,doorStart,windowTip)
 const a=lower(q),b=upper(q)
 const p=plus(a,b,t)
 const v=Math.sin(Math.PI*t)*smooth(0,275,b[1]-a[1])
 p[0]+=13*v+d
 return p
}
export function roofStrip(q,v){
 const a=canopy(1,q)
 const end=upper(Math.min(q,windowTip))
 const back=q>windowTip?(q-windowTip)/(rearJoint-windowTip):0
 if(q>windowTip){
    const p=belt(q)
    end[0]=p[0]-5*(1-back)
    end[1]=p[1]+(956-belt(windowTip)[1])*(1-back)**2
    end[2]=q
 }
 const w=end[0]-a[0],h=a[1]-end[1]
 const r=smooth(-510,0,q)*smooth(1550,1000,q)
 const x1=mix(.43,.64,r),x2=mix(.21,.105,r)
 const y1=mix(.23,.115,r),y2=mix(.23,.465,r)
 const p=bezier(a,add(a,[w*x1,-h*y1,0]),add(end,[-w*x2,h*y2,0]),end,v)
 return haunch(q,p)
}
const rearQ=u=>windowTip-(windowTip-1030)*(1-u)**2
function upperSides(body,glass,s){
 const m=p=>mirror(p,s)
 // Incorporate the A-pillar and the sculpted return at the C-pillar into
 // the upper door surround, following the top edge of the side window.
 for(const [N,q]of [[6,u=>mix(cowl,doorStart,u)],[90,u=>mix(doorStart,1030,u)],
   [16,rearQ],[26,u=>mix(windowTip,rearJoint,u)]]){
    body.patch(PAINT,blue,N,11,(u,v)=>m(roofStrip(q(u),v)))
 }
 for(const [n,q]of [[22,u=>mix(1010,windowTip,1-(1-u)**2)],[22,u=>mix(windowTip,rearJoint,u)]]){
   body.patch(PAINT,blue,n,5,(u,v)=>{
     const x=q(u),p=belt(x)
     const end=x<windowTip?lower(x):roofStrip(x,1)
     return m(haunch(x,plus(p,end,v)))
   })
 }
 const shape=(q,t,d=0)=>m(sidePane(q,t,d))
 const full=(u)=>u<.84?mix(doorStart,1030,u/.84):rearQ((u-.84)/.16)
 const path=(v,d=0)=>times(120,u=>shape(full(u),v,d))
 // Seal thickness varies with the available glass height at each end.
 const tWidth=(q)=>smooth(0,64,upper(q)[1]-lower(q)[1])
 for(const b of [0,1]){
   body.tube(RUBBER,deep,path(b),u=>(b?6.6:4.7)*(.26+.74*tWidth(full(u))),8)
   body.patch(BLACK,ink,112,3,(u,v)=>{
     const q=full(u),h=Math.max(59,upper(q)[1]-lower(q)[1])
     const w=(b?15:9.5)/h
     return shape(q,b?1-v*w:w*v,1.3+2*Math.sin(Math.PI*v))
   })
   body.tube(ALLOY,black,path(b,1.55),2.1,6)
   body.patch(LEATHER,ink,88,2,(u,v)=>add(shape(full(u),b),[-s*31,-6,0],v))
 }
 const divider=t=>mix(435,519,t)
 glass.patch(GLASS,lacquer,55,14,(u,v)=>shape(mix(doorStart,divider(v),u),v))
 const quarter=(u,v,d=0)=>{
   const q=mix(divider(v),windowTip,1-(1-u)**1.68)
   return shape(q,v,d)
 }
 glass.patch(GLASS,[.019,.034,.038],39,11,(u,v)=>quarter(u,v))
 body.patch(BLACK,deep,8,15,(u,v)=>shape(divider(v)+mix(-14,84,u),v,-3.6))
 body.patch(RUBBER,black,3,14,(u,v)=>shape(divider(v)-2+u*12,v,2.4))
 body.tube(ALLOY,trim,times(16,t=>shape(divider(t),t,4.7)),1.9,5)
 // Enamelled quarter window surround. The inner clear area closes in a
 // second round, recessed tip in front of the painted C-pillar.
 for(const b of sides){
   body.patch(BLACK,deep,40,4,(u,v)=>{
     const k=1-(1-u)**1.36
     const mid=.473+.02*u,f=.285*Math.sqrt(Math.max(0,1-Math.min(1,k/.853)**12))
     const t=mix(b>0?1:0,mid+b*f,v)
     const q=mix(divider(t),windowTip,k)
     return shape(q,t,-3.6)
   })
 }
 // The return visible through the opposite window.
 body.patch(LEATHER,ink,64,9,(u,v)=>add(m(roofStrip(mix(cowl,rearJoint,u),v)),[-s*16,-18,0]))
}
function wipers(body){
 // Plenum and louvres. Both arms are modelled separately from the blades.
 body.patch(RUBBER,black,58,7,(u,v)=>{
   const a=u*2-1,p=plus(hoodBack(a),canopy(a,cowl),v)
   p[1]-=Math.sin(v*Math.PI)*9
   return p
 })
 for(let i=0;i<36;i++){
   const k=i/35
   const p=(u,v)=>{
      const x=-.788+(k-.5)*.49+.32+1.02*k+.003*u
      const a=plus(hoodBack(x),canopy(x,cowl),v)
      a[1]-=Math.sin(v*Math.PI)*8.55
      return a
   }
   body.patch(BLACK,deep,1,3,(u,v)=>p(u,.31+v*.32))
 }
 for(const [x0,x1,y0,x2]of [[-.887,-.027,-667,-.266],[-.094,.758,-675,.357]]){
   const pt=u=>add(canopy(mix(x0,x1,u),y0-6*Math.sin(Math.PI*u)),[0,4.6,-4.6])
   const a=pt(.54),b=plus(hoodBack(x2),canopy(x2,cowl),.43)
   body.tube(RUBBER,deep,times(26,pt),4.6,6)
   body.tube(ALLOY,black,times(25,u=>add(pt(u),[0,4.2,-4.7])),3.9,6)
   const arm=[add(b,[0,-6,0]),add(b,[0,14,0]),add(plus(b,a,.22),[0,15,0]),add(a,[0,9,-4])]
   body.tube(BLACK,ink,edgePath(arm,17),u=>mix(8,4.6,u),6)
   body.solid(BLACK,ink,add(a,[0,5,-4]),[57,14,18],[0,0,.03],3,1)
   body.shell(ALLOY,steel,b,add(b,[0,15,0]),10,8,12)
 }
}
export function greenhouse(body,glass){
 roof(body,glass)
 wipers(body)
 for(const s of sides)upperSides(body,glass,s)
}
