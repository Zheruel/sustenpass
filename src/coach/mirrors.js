import {PAINT,BLACK,RUBBER,MIRROR,blue,ink,black,silver,sides,plus,normalize} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth} from '../route.js'
import {cubic,mirror,times,deep,linePatch} from './curves.js'
import {flank} from './sections.js'

const crossSection=[
 // Ring along the glass opening, from outer edge across the cap to the inboard seam.
 [1009,907,-286],[1005,925,-286],[990,943,-289],[963,957,-293],
 [927,968,-299],[889,973,-303],[861,972,-307],[842,965,-309],
 [833,951,-310],[832,929,-311],[832,904,-312],
 [833,880,-313],[842,857,-312],[857,846,-310],[885,842,-306],
 [916,843,-302],[949,849,-297],[977,859,-292],[997,871,-289],[1007,886,-286]
]
const n=crossSection.length
const perimeter=cubic(Array.from({length:n+7},(_,i)=>[i-3,...crossSection[(i-3+n)%n]]))
const pivot=[915,904,-298]
const satin=45,polymer=[.155,.162,.178]
// Continuous roll from the outside skin to the rubber glass seal.
const bead=cubic([[0,1,0],[1,.994,1.9],[2,.974,3.8],[3,.95,4.2],
 [4,.926,3.7],[5,.908,2.4],[6,.895,.5],[7,.884,-3],[8,.862,-12.5]])

function ledge(body,at,s){
 // The support runs into a tapered rib below the cap. A narrow shadow
 // separates the painted shell from the black moulding.
 const ridge=(u,v)=>{
   const t=.18+.82*(1-u*u),a=at(1,t)
   const a0=at(1,t-.001),a1=at(1,Math.min(1,t+.001))
   const n=normalize([s*(a0[2]-a1[2]),0,s*(a1[0]-a0[0])])
   const tip=Math.sqrt(smooth(.18,.252,t))
   const lip=tip*(6.5+3*smooth(.44,.94,t))*(1-.83*smooth(.88,1,t))
   const depth=tip*(14.5+12*smooth(.67,.97,t))
   const low=at(1-.024*tip,t)
   const b=plus(a,low,v)
   b[1]=a[1]-1.7-depth*v
   return add(b,n,lip*(Math.sin(Math.PI*v)**.59*.84-.11-1.11*v**5))
 }
 body.patch(satin,polymer,42,12,ridge)
 body.tube(BLACK,deep,times(44,u=>at(1,u)),1.28,7)
}

export function mirrors(body){
 for(const s of sides){
    const m=p=>mirror(p,s)
    const at=(u,depth)=>{
      const p=perimeter(u*n)
      const t=depth,dx=p[0]-915,dy=p[1]-904
      const strength=1-smooth(.015,.99,t)
      const z=(.44*dx)+17*dy/67
      const k=Math.cos(t*Math.PI*.5)
      const x=915+dx*k-75*t**2+7.4*Math.sin(t*Math.PI)*dx/90
      const y=904+dy*k-16*t*t+6.9*Math.sin(t*Math.PI)*dy/58+8.7*t*(1-t)
      const approach=Math.sin(t*Math.PI*.5)
      return m([x,y,mix(p[2],-526+z*k*.9,approach)-6*Math.sin(Math.PI*t)*strength])
    }
    const edge=(u,r,h=0)=>{
       const q=perimeter(u*n),p=plus(pivot,q,r)
       return m(add(p,[0,0,h]))
    }
    body.patch(PAINT,blue,40,22,(u,v)=>at(u*.5,v))
    body.patch(satin,polymer,40,22,(u,v)=>at(.5+u*.5,v))
    body.patch(PAINT,blue,80,11,(u,v)=>edge(u,...bead(v*8)))
    body.patch(BLACK,deep,80,1,(u,v)=>edge(u,mix(.862,.839,v),-12.5-2*v))
    // Fit one tangent plane to the tilted rim, then bow the pane by
    // distance in millimetres. Interpolating z from a single hub to an
    // asymmetric boundary made a cone with a pinch in the reflection.
    // The pane is adjusted up and in relative to the moulded opening.
    const radius=1080,inward=.203,lift=.076
    const pane=(u,v)=>{
      const [x,y]=plus(pivot,perimeter(n*u),v*.834),a=x-915,b=y-904
      return [s*x,y,-319.14+inward*a-lift*b-(a*a+b*b)/(2*radius)]
    }
    const first=body.p.length
    body.patch(MIRROR,silver,80,8,pane)
    for(let i=first;i<body.p.length;i+=3){
      const a=s*body.p[i]-915,b=body.p[i+1]-904
      // Analytic normal also at the pole, shared by every radial strip.
      const normal=normalize([s*(a/radius-inward),b/radius+lift,1])
      for(let j=0;j<3;j++)body.n[i+j]=normal[j]
    }
    body.patch(RUBBER,ink,80,2,(u,v)=>plus(edge(u,.839,-14.5),pane(u,.979),v))
    body.tube(BLACK,black,times(80,u=>pane(u,.983)),1.14,6)
    ledge(body,at,s)
    // Trace the gasket directly on the door. Bring the support up
    // through the folding joint and bury its top under the outer cap.
    const pad=(u,h=0)=>{
      const t=2*u*Math.PI
      return add(flank(-485-59*Math.sin(t),3.12-.99*Math.cos(t)),[.785,.62,0],h)
    }
    const foot=linePatch([
      [0,...times(8,u=>pad(u))],
      [1,[812,853,-482],[816,851,-515],[832,842,-541],[851,831,-520],[864,823,-477],
       [850,828,-437],[831,839,-423],[817,848,-442],[812,853,-482]],
      [2,[826,871,-468],[825,868,-507],[838,868,-533],[861,865,-515],[881,857,-457],
       [870,854,-419],[843,862,-410],[832,868,-427],[826,871,-468]],
      [3,[834,889,-447],[832,887,-492],[840,886,-524],[857,885,-511],[893,877,-453],
       [889,880,-421],[850,881,-399],[837,883,-408],[834,889,-447]]
    ])
    const support=(u,v)=>m(plus(pad(u,-1.7),foot(3*v,8*u),smooth(-.03,.22,v)))
    body.patch(satin,polymer,48,18,support)
    body.tube(RUBBER,ink,times(48,u=>support(u,.374)),1.12,8)
    body.tube(RUBBER,deep,times(48,u=>m(pad(u,.51))),1.83,8)
    body.patch(satin,polymer,48,1,(u,v)=>m(plus([844,882,-451],foot(3,u*8),v)))
 }
}
