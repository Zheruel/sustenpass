import {PAINT,BLACK,RUBBER,GRILL,STOP,blue,ink,black,sides,plus,normalize,cross} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth} from '../route.js'
import {symmetric,cubic,mirror,times,deep,linePatch} from './curves.js'
import {rearJoint,flank} from './sections.js'
import {canopy} from './roof.js'
import {tail,across,lampTop} from './tail.js'
import {fair} from './fair.js'

export const lampRail=cubic([0,116,230,340,439,524,599,667,725,774,0].map((x,a)=>{
 let q=1;if(a<10)for(let i=0;i<4;i++)q=across(x,lampTop(i?q:.4)[0])
 return [a,...tail(q,lampTop(q)[0])]
}))
// Replaceable rear grille and central high-level stop lamp.
export function engineDeck(u,v,h=0){
 const a=canopy(u,rearJoint)
 const q=[491*u,907-11*u*u,1849-50*u*u]
 const p=plus(a,q,v)
 p[1]+=h-3*Math.sin(Math.PI*v)
 return p
}
const SATIN=45,plastic=[.118,.123,.131]
function vents(body,glass){
 // Moulded black cover: a raised plinth with the brake light in its brow,
 // and on either side a tray with slim upright fins.
 body.patch(BLACK,black,44,5,(u,v)=>canopy(u*2-1,mix(1517,rearJoint,v)))
 body.patch(BLACK,deep,28,2,(u,v)=>engineDeck(u*2-1,v,-25))
 const step=x=>smooth(.505,.468,Math.abs(x))
 const plinth=(x,v)=>9*step(x-.03*(v-.5)*Math.sign(x))*smooth(0,.10,v)*smooth(1,.94,v)
 body.patch(SATIN,plastic,132,30,(u,v)=>{const x=2*u-1;return engineDeck(x,v,-2+plinth(x,v)+3*smooth(.965,.99,Math.abs(x)))})
 for(const s of sides){
    for(let i=0;i<4;i++){
      const n=.569+i*.108
      body.patch(SATIN,plastic,26,8,(u,v)=>{
         // A fin: steep on the outside, a soft slope towards the middle.
         const w=2*v-1,k=Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(u,.8))),.45)
         const h=22.5*k*Math.pow(1-Math.abs(w),.7)
         return engineDeck(s*(n+.025*w+.012*(1-Math.abs(w))),.10+.84*u,-3+h)
      })
    }
    body.tube(BLACK,deep,times(22,u=>engineDeck(s,u)),2.2,8)
 }
 // The brow over the third brake light. The lamp sits back in its shade.
 const brow=(u,v)=>{
   const x=(2*u-1)*.455,e=smooth(1,.86,Math.abs(2*u-1))
   const p=engineDeck(x,.40-.40*v,5);p[1]+=(15*Math.sin(v*Math.PI*.62))*e;return p
 }
 body.patch(SATIN,plastic,48,12,brow)
 body.patch(BLACK,deep,48,2,(u,v)=>{const p=brow(u,0);return [p[0],p[1]+8*v*smooth(1,.86,Math.abs(2*u-1))-1,p[2]-2-10*v]})
 const lens=(u,v)=>{const x=2*u-1,p=engineDeck(x*.41,.372,5);return [p[0],p[1]+2.5+9*v,p[2]-3-3*v]}
 body.patch(SATIN,plastic,40,3,(u,v)=>{const x=(2*u-1)*.43,p=engineDeck(x,.355,5);return [p[0],p[1]+17-1.5*v+1.5*Math.sin(Math.PI*v),p[2]-6+13*v]})
 body.patch(STOP,[.23,.006,.016],40,3,lens)
}

// Stations of the small ducktail and the return underneath. The opening
// below the overhang has a live screen, a recessed duct and a rolled edge.
const contours=[
 // a, overhang crown, outer tip, down lip, under, vent top, vent bottom, ledge, lip
 [0,[0,884,2004],[0,902,2132],[0,894,2140],[0,881,2126],
  [0,853,2059],[0,813,2050],[0,806,2096],[0,795,2116]],
 [2,[189,884,1998],[201,902,2126],[201,894,2135],[201,881,2121],
  [190,853,2051],[196,813,2043],[204,806,2088],[211,795,2106]],
 [3,[278,885,1991],[294,902,2117],[294,894,2126],[294,881,2112],
  [277,853,2046],[290,813,2037],[294,806,2084],[309,795,2100]],
 [4,[365,885,1978],[387,903,2105],[387,895,2113],[387,882,2097],
  [355,852,2040],[382,814,2027],[387,805,2068],[401,794,2085]],
 [4.6,[413,885,1968],[447,903,2096],[450,895,2102],[451,881,2086],
  [444,849,2050],[447,816,2043],[453,804,2052],[470,792,2054]],
 [5.26,[471,884,1945],[513,899,2067],[516,891,2073],[518,878,2059],
  [523,845,2020],[529,813,1994],[531,803,2011],[537,790,2016]],
 [5.69,[500,888,1913],[538,880,2009],[546,873,2025],[553,862,2023],
  [565,836,1988],[571,813,1974],[576,800,1985],[578,787,1988]],
 [6,[515,883,1886],[548,856,1954],[562,847,1962],[576,839,1966],
  [588,829,1968],[596,813,1966],[598,799,1963],[599,784,1964]]
]
const returnProfile=linePatch(symmetric(contours.map(([a,...p])=>[a,engineDeck(a/6,1),...p,lampRail(a)])),true)
export function duck(a,t){
 // Stop the rolled lip at the lamp rail. At the ends of the lid the
 // final station is much shorter than the overhang above it.
 if(t>8){
   const b=returnProfile(a,8),c=lampRail(a),v=t-8
   const p=plus(b,c,v)
   p[2]+=3.4*v*(1-v)
   return p
 }
 const p=returnProfile(a,t)
 const q=add(engineDeck(a/6,1),returnProfile(a,0),-1)
 return add(p,q,1-smooth(0,1.4,t))
}
function spoilerLip(body,s){
 const m=p=>mirror(p,s)
 const at=(a,t)=>m(duck(a,t))
 for(const [a,b,n]of [[0,4,34],[4,6,26]]){
   for(const [i,j,nn]of [[0,1,6],[1,2,7],[2,3,6],[3,4,4],[4,5,7],[5,6,6],[6,7,5],[7,8,4],[8,9,3]]){
    if(a===0&&i===5)continue
    body.patch(PAINT,blue,n,nn,(u,v)=>at(mix(a,b,u),mix(i,j,v)))
   }
 }
 // The screen stops at the rolled return under the ducktail. A radius
 // across the outer corner keeps the wire out of the paint.
 const aperture=(u,v,d=0,round=false)=>{
    const r=round?.125*(1-Math.sqrt(Math.max(0,1-smooth(.70,1,v)**2))):0
    const a=(4-r)*u
    const p=plus(duck(a,5),duck(a,6),v)
    p[2]+=d
    return m(p)
 }
 for(const v of [0,1]){
    body.patch(BLACK,deep,32,1,(u,t)=>aperture(u,v,-23*t))
    body.tube(BLACK,ink,times(32,u=>aperture(u,v,-4)),2.21,6)
 }
 body.patch(GRILL,[.257,.271,.283],42,12,(u,v)=>aperture(u,v,-6,true),(u,v)=>[u*28,v*5.2])
 body.patch(BLACK,deep,25,4,(u,v)=>aperture(u,v,-39))
 body.patch(RUBBER,ink,12,1,(u,v)=>aperture(1,u,-v*36))
 body.tube(RUBBER,ink,times(32,v=>aperture(1,v,-3,true)),2.3,6)
 // Recessed shut line between the engine cover and the quarter pressing.
 body.tube(BLACK,deep,times(52,u=>at(6,u*9)),1.95,6)
 body.patch(BLACK,deep,42,1,(u,v)=>add(at(6,u*9),[-12*s,0,-13],v))
}
const NU=44,NV=40
function haunch(){
 // The corner between engine cover, rear window and lamp, as one pressing
 // with the quarter panel.
 const q0=across(599,lampTop(.55)[0])
 const edge=u=>engineDeck(1,1-u)
 const end=u=>{const q=mix(q0,1,u);return tail(q,lampTop(q)[0])}
 const grid=times(NV,t=>times(NU,u=>{
    const inner=duck(6,t*9),side=flank(rearJoint,4*t)
    const p=plus(edge(u),end(u),t),l=add(inner,plus(edge(0),end(0),t),-1),r=add(side,plus(edge(1),end(1),t),-1)
    return add(add(p,l,1-u),r,u)
 }))
 return fair(grid,(j,k)=>flank(rearJoint-7*k,4*j/NV))
}
let panel=null
function quarter(body,s){
 panel||=haunch()
 const id=body.p.length/3,at=(i,j)=>panel[j][i]
 body.patch(PAINT,blue,NU,NV,(u,v)=>mirror(at(Math.round(u*NU),Math.round(v*NV)),s))
 // At the joint both panels share the normal of the flank.
 for(let j=0;j<=NV;j++){
    const t=4*j/NV,a=flank(rearJoint-1.6,t),b=flank(rearJoint,t),c=flank(rearJoint,t+.004),d=flank(rearJoint,Math.max(0,t-.004))
    const n=normalize(cross(add(c,d,-1),add(b,a,-1)))
    for(let i=NU-3;i<=NU;i++){const h=3*(id+j*(NU+1)+i),w=(i-NU+4)/4,m=[body.n[h],body.n[h+1],body.n[h+2]],f=Math.sign(m[0]*n[0]*s+m[1]*n[1]+m[2]*n[2])||1
      const x=normalize([mix(m[0],n[0]*s*f,w),mix(m[1],n[1]*f,w),mix(m[2],n[2]*f,w)]);body.n[h]=x[0];body.n[h+1]=x[1];body.n[h+2]=x[2]}
 }
}
export function engineLid(body,glass){
 vents(body,glass)
 for(const s of sides){
   spoilerLip(body,s);quarter(body,s)
 }
}
