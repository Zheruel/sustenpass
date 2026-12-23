import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded} from './curves.js'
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
const graphite=[.185,.177,.196]
const clear=[.165,.228,.296],chrome=[.72,.775,.812]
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
 ring(BLACK,ink,.985,.925,1.2,1.0)
 ring(BLACK,black,.925,.915,1.0,-2.5)
 ring(BLACK,ink,.915,.835,-2.5,-3.5)
 ring(ALLOY,black,.835,.82,-3.5,1)
 // Deep optical bucket, matt baffles, perimeter knurling and reflector.
 const axis=(u,r,h,z=0)=>[s*(705+r*Math.cos(u*tau)),674+h*Math.sin(u*tau),-1588+z]
 const casing=(u,v)=>{
   const p=at(u,.828,1.3)
   const d=axis(u,88,89)
   const q=plus(p,d,v)
   q[2]+=Math.sin(v*Math.PI)*6
   return q
 }
 body.patch(BLACK,[.047,.063,.078],72,15,casing)
 // Diamond-moulded lower reflector and the small chrome internal name.
 body.patch(43,[.304,.329,.368],34,7,(u,v)=>add(casing(.75+(u-.5)*.216,.024+v*.345),[0,1.68,-.58]),(u,v)=>[u*54,v*45])
 for(const i of [-1,1]){
    const q=.75+i*.108
    body.tube(ALLOY,steel,times(19,v=>add(casing(q,.017+.422*v),[0,1.69,-.74])),1.08,5)
 }
 opticalMark(body,s)
 body.patch(METAL,trim,64,5,(u,v)=>axis(u,91*v,93*v,8*v-5))
 for(const [r1,r2,z0,z1,col,k]of [[84,82,-1,-58,ink,BLACK],[76,82,-67,-58,trim,METAL],[74,77,-66,-69,black,ALLOY],[65,74,-49,-68,deep,BLACK],[0,65,-48,-48,ink,BLACK]]){
   body.patch(k,col,56,1,(u,v)=>axis(u,mix(r1,r2,v),mix(r1,r2,v),mix(z0,z1,v)))
 }
 const c=[s*705,674,-1705]
 // Aspheric projector and its flat-topped machined bezel.
 const project=(u,r,h=0)=>{
   const [x,y]=rounded(u,2.9)
   return add(c,[x*37*r,y*29*r,h])
 }
 for(const [a,b,z0,z1,col,kind]of [[1.38,1.38,49,7,deep,BLACK],[1.38,1.14,7,-4,steel,ALLOY],
   [1.14,1.029,-4,-7,silver,METAL],[1.029,1,-7,-4,ink,BLACK]]){
   body.patch(kind,col,44,1,(u,v)=>project(u,mix(a,b,v),mix(z0,z1,v)))
 }
 body.patch(METAL,[.361,.421,.466],44,10,(u,v)=>project(u,v,-4-19*(1-v*v)))
 body.patch(42,[.86,.91,.98],48,11,(u,v)=>project(u,v*.968,-6-20*(1-v*v*.75)))
 body.tube(METAL,chrome,times(49,u=>project(u,1.015,-8.2)),.97,6,true)
 for(const i of [-1,1]){
    const a=add(c,[0,44*i,41])
    body.patch(ALLOY,[.161,.163,.184],28,6,(u,v)=>{
       const t=2*u-1
       return add(a,[56*t,i*(3+30*v-7*t*t),8-27*v-3*t*t])
    })
    body.tube(ALLOY,graphite,times(17,u=>add(a,[86*(u-.5),i*2.7,-8*Math.sin(u*Math.PI)])),2.1,5)
 }
 // Four daytime lights on polished wings that reach out from the projector.
 for(const left of sides)for(const up of sides){
   const wing=(u,v,d=0)=>{
      const x=mix(37,85,u),mid=mix(21,49,Math.pow(u,1.15)),half=mix(6.5,17.5,Math.pow(u,.8))*(1-.25*smooth(.86,1,u))
      return [s*705+left*(x-6*u*(2*v-1)*(2*v-1)),674+up*(mid+half*(2*v-1)),-1702+20*u*u+d-4*Math.sin(Math.PI*v)]
   }
   body.patch(ALLOY,[.40,.415,.44],16,8,(u,v)=>wing(u,v))
   for(const v of [0,1])body.patch(ALLOY,trim,16,1,(u,w)=>wing(u,v,w*26))
   body.patch(ALLOY,trim,1,8,(u,v)=>wing(1,v,u*26))
   const cell=(u,v,d)=>{
      const f=1-Math.pow(Math.abs(2*u-1),5)*.18
      return wing(mix(.34,.95,u),.5+(v-.5)*.60*f,d)
   }
   body.patch(BLACK,deep,14,6,(u,v)=>cell(mix(-.06,1.05,u),mix(-.13,1.13,v),-1.2))
   body.patch(LED,[.80,.83,.88],14,6,(u,v)=>cell(u,v,-2.4-2.6*Math.sin(Math.PI*v)))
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
