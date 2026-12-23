import {PAINT,BLACK,RUBBER,METAL,MIRROR,FOG,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,hermite,linePatch} from './curves.js'

const crossSection=[
 // Ring along the glass opening, from outer edge across the cap to the inboard seam.
 [1009,906,-286],[1007,929,-286],[992,946,-289],[964,957,-293],
 [927,965,-299],[889,971,-303],[861,972,-307],[842,965,-309],
 [833,951,-310],[832,929,-311],[832,904,-312],
 [833,880,-313],[842,857,-312],[857,846,-310],[885,842,-306],
 [916,843,-302],[949,849,-297],[977,859,-292],[997,871,-289],[1007,886,-286]
]
const n=crossSection.length
const perimeter=cubic(Array.from({length:n+7},(_,i)=>[i-3,...crossSection[(i-3+n)%n]]))
const pivot=[915,904,-298]
export function mirrors(body){
 for(const s of sides){
    const m=p=>mirror(p,s)
    const at=(u,depth)=>{
      const p=perimeter(u*n)
      const t=depth,dx=p[0]-915,dy=p[1]-904
      const strength=1-smooth(.015,.99,t)
      const z=(.44*dx)+17*dy/67
      const k=1-t*t*(.81+.19*t)
      const x=915+dx*k-64*t**2+3.8*Math.sin(t*Math.PI)*dx/90
      const y=904+dy*k-8*t*t+5.1*Math.sin(t*Math.PI)*dy/58
      return m([x,y,p[2]*(1-t)+(-533+z*(1-t)*1.32)*t-14*Math.sin(Math.PI*t)*strength])
    }
    const edge=(u,r,h=0)=>{
       const q=perimeter(u*n),p=plus(pivot,q,r)
       return m(add(p,[0,0,h]))
    }
    body.patch(PAINT,blue,28,12,(u,v)=>at(u*.5,v))
    body.patch(BLACK,black,28,12,(u,v)=>at(.5+u*.5,v))
    for(const [a,b,x,y,k,c] of [[1.001,1,0,2,PAINT,blue],[1,.949,2,4,PAINT,blue],
      [.949,.902,4,3.8,PAINT,blue],[.902,.886,3.8,-1,PAINT,blue],
      [.886,.862,-1,-13,PAINT,blue],[.862,.844,-13,-15,BLACK,deep],
      [.845,.812,-15,-15.5,RUBBER,ink]]){
      body.patch(k,c,58,1,(u,v)=>edge(u,mix(a,b,v),mix(x,y,v)))
    }
    body.patch(MIRROR,silver,54,10,(u,v)=>edge(u,v*.822,-7.2-v*v*8.15))
    // Thin repeater buried in the dark lower lip.
    const wrap=v=>at(.999,v)
    body.tube(BLACK,ink,times(26,u=>wrap(.1+.86*u)),5.4,6)
    body.tube(FOG,[.39,.405,.416],times(24,u=>add(wrap(.32+.65*u),[s*3.1,-.2,-2.5])),2.1,6)
    const foot=linePatch([
      [0,[738,791,-498],[754,801,-536],[793,803,-564],[824,796,-552],[829,780,-486],
       [812,778,-425],[777,789,-417],[748,796,-438],[738,791,-498]],
      [1,[751,819,-486],[763,821,-528],[793,820,-548],[823,813,-532],[836,809,-482],
       [830,803,-432],[795,808,-424],[763,813,-438],[751,819,-486]],
      [2,[794,852,-460],[805,851,-495],[830,848,-522],[861,850,-497],[877,854,-452],
       [861,844,-420],[835,841,-404],[801,847,-419],[794,852,-460]],
      [3,[828,897,-429],[833,895,-460],[847,893,-477],[883,889,-460],[903,882,-439],
       [891,884,-414],[860,885,-387],[840,889,-401],[828,897,-429]]
    ])
    body.patch(BLACK,black,28,10,(u,v)=>m(foot(3*v,8*u)))
    body.patch(RUBBER,ink,28,2,(u,v)=>m(foot(.08+.27*v,8*u)))
    body.patch(BLACK,ink,28,1,(u,v)=>m(plus([836,876,-434],foot(3,u*8),v)))
 }
}
