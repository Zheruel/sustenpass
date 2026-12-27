import {PAINT,BLACK,METAL,LED,ALLOY,blue,white,ink,black,silver,sides,tau,plus,normalize} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth} from '../route.js'
import {cubic,mirror,times,steel,deep,trim,rounded} from './curves.js'
import {frontJoint,frontAxle,flank} from './sections.js'
import {opticalMark} from './identity.js'

// Projected lamp surround. The 3D contour is canted both in elevation
// and in plan. These are points on the pressed edge, before the seal.
const bezel=[
 [817,674,-1740],[807,735,-1665],[774,777,-1625],[720,795,-1625],
 [658,779,-1682],[607,735,-1769],[583,674,-1852],[591,619,-1918],
 [630,576,-1952],[690,559,-1950],[751,574,-1902],[795,615,-1827]
]
const repeat=rows=>{
 const n=rows.length
 const f=cubic(Array.from({length:n+7},(_,i)=>[i-3,...rows[(i+n-3)%n]]))
 return u=>f((u-Math.floor(u))*n)
}
export const surround=repeat(bezel.map(([x,y,z])=>[700+(x-700)*1.088,677+(y-677)*1.049,z]))
const uvRim=repeat([[-1875,3.94],[-1755,3.68],[-1681,3.18],[-1659,2.46],[-1707,1.86],[-1793,1.50],
 [-1893,1.44],[-1989,1.72],[-2063,2.2],[-2103,2.8],[-2085,3.42],[-2001,3.84]])
const toAngle=(q,t)=>Math.atan2((q+1886)/222,(t-2.67)/1.27)/tau
const uvLoop=cubic(times(48,u=>{
 const [q,t]=uvRim(u-.25),a=toAngle(q,t)
 return [u<.21&&a>.5?a-1:u>.7&&a<0?a+1:a,u-.25]
}))
function mapped(q,t){
 let a=toAngle(q,t)
 if(a<toAngle(...uvRim(-.25)))a++
 return uvLoop(a)[0]
}
const pad=normalize([.263,.77,-.584])
const hub=[700,676,-1789]
const graphite=[.096,.101,.108]
const clear=[.165,.228,.296],chrome=[.72,.775,.812]
// Lens stations, in millimetres. Keep the four scatter centres on the
// actual faces of the running lights when the lamp is viewed obliquely.
export const PDLS={x:704,y:683,dx:48.5,dy:43,top:-1705,lower:-1765,core:-1733}
export function frontWing(body,glass,s){
 const nx=32,nz=40
 // The hole is part of the fender triangulation. Stretch a ring of the
 // underlying B-surface to the pressed surround, losing the correction and
 // its derivative before we reach an adjacent bonnet or bumper section.
 for(const [n,boundary] of [
  [nx,u=>[frontJoint,u*6]],[nz,u=>[mix(frontJoint,frontAxle,u),6]],
  [nx,u=>[frontAxle,(1-u)*6]],[nz,u=>[mix(frontAxle,frontJoint,u),0]]
 ]){
   const lines=times(n,u=>{
    const f=boundary(u),a=mapped(...f),r=uvRim(a),p=flank(...r),d=add(surround(a),p,-1)
    return {f,r,d}
   })
   body.patch(PAINT,blue,n,16,(u,v)=>{
     const {f,r,d}=lines[Math.round(u*n)]
     const k=1-(1-v)**1.39
     const p=flank(mix(f[0],r[0],k),mix(f[1],r[1],k))
     return mirror(add(p,d,smooth(.08,1.12,k)),s)
   })
 }
 const at=(u,r,h=0)=>mirror(add(plus(hub,surround(u),r),pad,h),s)
 const ring=(k,c,r0,r1,h0,h1)=>body.patch(k,c,72,1,(u,v)=>at(u,mix(r0,r1,v),mix(h0,h1,v)))
 ring(PAINT,blue,1.012,.999,-1.7,-.6)
 ring(PAINT,blue,1.001,.991,-.6,-2.5)
 ring(BLACK,deep,.995,.991,-1,-11)
 // A broad black bezel in two steps, then the bucket.
 ring(BLACK,ink,.995,.985,-3.6,1.2)
 ring(BLACK,ink,.985,.963,1.2,1.0)
 ring(METAL,trim,.963,.955,1.0,-.8)
 ring(BLACK,black,.955,.934,-.8,-2.5)
 ring(BLACK,ink,.934,.913,-2.5,-5.7)
 ring(METAL,silver,.913,.903,-5.7,-4.1)
 ring(ALLOY,steel,.903,.891,-4.1,-4.1)
 ring(BLACK,graphite,.891,.881,-4.1,-7)
 const {x:X,y:Y,dx,dy,top,lower,core}=PDLS
 // The four lamps sit on a common, steeply raked black insert. The
 // shoulders of the reflector wrap back into it on both sides.
 const seat=(u,r,d=0)=>{
   const [x,y]=rounded(u,2.52)
   return [s*(X+78*x*r),Y+71*y*r,-1674+25*y*r-36*Math.max(-y*r,0)**1.37+10*x*r-d]
 }
 const casing=(u,v,d=0)=>{
   const p=plus(at(u,.883,-7),seat(u,1.051),v)
   return add(p,[-s*Math.cos(tau*u),-Math.sin(tau*u),-.49],d+1.7*Math.sin(Math.PI*v))
 }
 body.patch(BLACK,graphite,88,17,(u,v)=>casing(u,v))
 // Bright side facets and the diamond-moulded lower reflector. The
 // polished return rounds the two corners and runs along the rear edge.
 for(const i of sides){
   // The polished foot fades into the black shell under the top lip.
   const facet=(u,v)=>steel.map(q=>q*(.05+.06*(1-smooth(.10,.82,u))*(1-.64*v)))
   body.patch(METAL,facet,19,16,(u,v)=>casing(.75+i*(.099+.18*u),.031+.954*v,.86))
 }
 const lip=(u,v,d=0)=>{
   const t=2*u-1,a=.75+t*(.103-.022*v)
   return casing(a,.025+v*(.756-.24*t*t-.137*t**6),d)
 }
 body.patch(43,[.246,.258,.278],36,12,(u,v)=>lip(u,v,1.3),(u,v)=>[u*66,v*60])
 for(const edge of [0,1]){
   body.patch(METAL,steel,3,14,(u,v)=>lip(edge+(edge-.5)*.077*u,v,1.7+1.6*Math.sin(u*Math.PI)))
   body.tube(BLACK,ink,times(18,v=>lip(edge,v,1.48)),.95,6)
   // Thin chrome band continues up the wall to the lower running light.
   const strip=(u,v)=>casing(.75+(edge-.5)*(.188-.017*v+.013*u),.09+.864*v,2.4+.9*Math.sin(u*Math.PI))
   body.patch(METAL,chrome,4,16,strip)
   body.tube(BLACK,ink,times(17,v=>strip(0,v)),1.54,6)
 }
 body.patch(METAL,silver,36,6,(u,v)=>lip(u,1+.18*v,2.2+2.7*Math.sin(v*Math.PI)))
 body.patch(BLACK,ink,36,3,(u,v)=>plus(lip(u,1.18,2.2),seat(.75+(u-.5)*.155,.96,2),v))
 body.tube(BLACK,ink,times(34,u=>lip(u,1,1.9)),1.28,6)
 opticalMark(body,(x,y,d)=>casing(.541-.00157*y-s*x*.00098,.397-s*x*.016,1.08+d))
 body.patch(BLACK,ink,64,9,(u,v)=>seat(u,v*1.053))
 for(const [r1,r2,d1,d2,k,col] of [[1.05,1.034,0,9,BLACK,black],[1.034,1.006,9,11,METAL,steel],
   [1.006,.977,11,8,METAL,graphite],[.977,.95,8,2,BLACK,ink],[.815,.808,1,3,METAL,trim],[.808,.794,3,0,BLACK,black]]){
   body.patch(k,col,72,1,(u,v)=>seat(u,mix(r1,r2,v),mix(d1,d2,v)))
 }
 const c=[s*X,Y,core+24]
 // Aspheric projector and its flat-topped machined bezel.
 const project=(u,r,h=0)=>{
   const [x,y]=rounded(u,3.8)
   return add(c,[x*(38.8-7.5*y*y)*r,y*27.3*r,h])
 }
 for(const [a,b,z0,z1,col,kind]of [[1.25,1.23,63,4,deep,BLACK],[1.23,1.14,4,-2,graphite,BLACK],
   [1.14,1.098,-2,-6,deep,BLACK],[1.098,1.042,-6,-8,graphite,METAL],[1.042,1,-8,-4,ink,BLACK]]){
   body.patch(kind,col,56,1,(u,v)=>project(u,mix(a,b,v),mix(z0,z1,v)))
 }
 body.patch(42,[.86,.91,.98],56,12,(u,v)=>project(u,v,-24+19*v*v))
 body.tube(METAL,chrome,times(56,u=>project(u,1.015,-8.2)),.97,6,true)
 // Perforated visor and bright lower shield between the LED pods.
 const visor=(u,v)=>add(c,[(u-.5)*65,34+v*12-1.6*(2*u-1)**4,-.8+v*29])
 body.patch(43,graphite,18,4,visor,(u,v)=>[23*u,12*v])
 body.tube(ALLOY,steel,times(20,u=>visor(u,1)),2.2,7)
 body.patch(BLACK,black,18,3,(u,v)=>add(c,[(u-.5)*65,-37-24*v,-5-34*v]))
 body.patch(METAL,[.142,.146,.152],8,3,(u,v)=>add(c,[(u-.5)*(21-14*v),-38-16*v,-8-27*v+3*(2*u-1)**2]))
 // Four circular DRL modules in the dark surround. Each light has
 // a bright lens, a stepped reflector and an annular isolation gap.
 for(const left of sides)for(const up of sides){
   const x=s*X+left*dx,y=Y+up*dy
   // The lower pair sits forward, following the rake of the cover.
   const z=up<0?lower:top
   const lamp=(u,r,h)=>[x+r*Math.cos(u*tau),y+r*Math.sin(u*tau),z+2+h]
   const rings=[
     [19.9,-1632-z,19.1,3,BLACK,deep],[19.1,3,17.1,-.4,BLACK,graphite],
     [17.1,-.4,15.9,-1.3,METAL,silver],[15.9,-1.3,15.1,1.3,BLACK,ink],
     [15.1,1.3,13.7,-.5,METAL,chrome],[13.7,-.5,13.2,0,LED,white]
   ]
   for(const [a,b,d,e,k,col] of rings)
     body.patch(k,col,40,1,(u,v)=>lamp(u,mix(a,d,v),mix(b,e,v)))
   body.patch(LED,[.976,.978,.966],40,5,(u,v)=>lamp(u,v*13.23,-2*(1-v*v)))
 }
 glass.patch(41,clear,88,24,(u,v)=>{
   const k=Math.max(.0001,v)
   const p=surround(u),basis=plus(hub,p,k)
   const q=add(basis,pad,1.6+37*(1-k*k))
   // Smooth out the azimuthal variation toward the apex.
   const dir=[124*Math.cos(u*tau)+15*Math.sin(u*tau),125*Math.sin(u*tau),56*Math.cos(u*tau)+156*Math.sin(u*tau)]
   return mirror(add(q,add(add(hub,dir),p,-1),k*(1-smooth(.2,.94,k))),s)
 })
}
