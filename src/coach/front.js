import {PAINT,BLACK,RUBBER,METAL,GRILL,LENS,ALLOY,blue,ink,black,sides,tau,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth} from '../route.js'
import {cubic,mirror,times,steel,deep,trim,bezier} from './curves.js'
import {frontJoint,frontAxle,arch,flank,point,spatTop} from './sections.js'
import {hoodLip} from './bonnet.js'

const SATIN=45,carbon=[.115,.118,.126]
// Vertical bumper sections between the bonnet shut line and the intake.
// The corner is rolled into the same first station as the front fender.
const top=a=>a<=4?hoodLip(a/4):flank(frontJoint,a-4)
const lipRows=[
 [0,[0,442,-2341],[0,338,-2317]],
 [1,[116,440,-2338],[113,337,-2314]],
 [2,[220,437,-2326],[220,336,-2304]],
 [3,[317,429,-2302],[320,336,-2283]],
 [4,[410,419,-2269],[407,337,-2254]],
 [5,[494,414,-2238],[506,341,-2208]],
 [6,[620,417,-2182],[629,348,-2154]],
 [6.68,[706,420,-2129],[713,353,-2111]],
 [7,[742,420,-2098],[753,354,-2082]],
 [7.6,[798,419,-2037]],
 [8.2,[842,420,-1964]],
 [9,[882,419,-1852]],
 [9.6,[895,426,-1777]],
 [10,flank(frontJoint,8)]
]
const ridge=cubic(lipRows.map(([a,p])=>[a,...p]))
const cut=cubic(lipRows.filter(row=>row[2]).map(([a,p,q])=>[a,...q]))
const bottom=cubic([[0,0,135,-2304],[2,244,135,-2279],[4,481,136,-2187],[5,601,137,-2129],[6,712,139,-2066],
 [7,799,141,-2000],[8,846,144,-1922],[9,870,147,-1828],[10,882,149,-1730]])
export const noseBelt=(a,t)=>{
 const c=top(a),d=ridge(a),wrap=smooth(7.5,10,a)
 let p=bezier(c,add(c,[21*smooth(0,5,a),-41,-93]),
    add(d,[-1,36,-6]),d,t)
 if(wrap){
    const l=top(10),r=ridge(10),f=flank(frontJoint,6+2*t)
    const b=bezier(l,add(l,[21,-41,-93]),add(r,[-1,36,-6]),r,t)
    p=add(p,add(f,b,-1),wrap)
 }
 return p
}
const bridge=(a,t,d=0)=>{
 const p=ridge(a),q=cut(a)
 const r=bezier(p,add(p,[0,-11,0]),add(q,[-2,11,-11+15*smooth(3.3,5,a)]),q,t)
 r[2]-=d
 return r
}
const cheek=cubic([[0,742,420,-2098],[.15,753,354,-2082],[.37,764,306,-2064],[.8,789,202,-2023],[1,799,141,-2000]])
const outer=(u,v)=>{
 const a=7+u*3
 const p=ridge(a),q=bottom(a)
 // Leave the belt with the same upright tangent at the painted corner.
 const v1=v-.12*Math.sin(v*Math.PI)*smooth(0,.27,u)*smooth(1,.75,u)
 const b=plus(p,q,v1)
 const front=add(v<.15?bridge(7,v/.15):cheek(v),plus(ridge(7),bottom(7),v),-1)
 const side=add(flank(frontJoint,8+4*v),plus(ridge(10),bottom(10),v),-1)
 b[0]+=Math.sin(Math.PI*u)*(6*Math.sin(Math.PI*v)+9*smooth(.76,1,v)*smooth(1,.933,v))
 b[2]+=Math.sin(Math.PI*u)*(.9+2.6*Math.sin(Math.PI*v))
 return add(add(b,front,1-u),side,u)
}
function face(body,glass,s){
 const m=p=>mirror(p,s)
 body.patch(PAINT,blue,96,12,(u,v)=>m(noseBelt(10*u,v)))
 indicator(body,glass,s)
 body.patch(PAINT,blue,34,40,(u,v)=>m(outer(u,v)))
 body.tube(BLACK,seamColor,times(36,u=>m(add(top(4+6*u),[0,.18,-.21]))),.94,5)
 // Front tow-hook cover. Its rim sits tangent to the apron.
 if(s>0)body.tube(BLACK,seamColor,times(42,u=>{
   const a=3.2+.242*Math.cos(u*tau),h=402+24.5*Math.sin(u*tau)
   let l=-.42,r=.98
   const at=t=>t<0?noseBelt(a,1+t):bridge(a,t,.12)
   for(let j=0;j<14;j++){
      const t=(l+r)*.5
      if(at(t)[1]>h)l=t
      else r=t
   }
   return m(add(at(l),[.16,0,-.64]))
 }),.87,5,true)
}
// The aperture follows the actual bumper, including its roll at the
// outer corner. The two sides of the dark bezel meet a return in the
// painted shell. There is no painted surface behind the transparent lens.
function indicator(body,glass,s){
 const m=p=>mirror(p,s)
 const ring=(u,v)=>{
   // The inner end leans away from the grille. Leave a small corner
   // radius above the lamp and a very short flat on its lower edge.
   const corner=Math.abs(2*v-1)**5
   const f=u+(.021*(1-u)**30-.021*u**32)*corner
   const h=v+(.17*(1-v)**6-.17*v**6)*((1-u)**31+u**30)
   const a=mix(4.766+.202*h,6.947-.128*h**1.8,f)
   const t=mix(.704+.124*f,.325-.106*f,h)
   return [a,t]
 }
 const lens=(u,v,d=0)=>{
   const [a,t]=ring(u,v)
   return m(add(bridge(a,t),[-.436,-.028,.88],d))
 }
 const panel=(fn,U,V)=>body.patch(PAINT,blue,U,V,(u,v)=>m(bridge(...fn(u,v))))
 panel((u,v)=>[u*4.5,v],48,12)
 const path=(u,v,edge)=>{
   const [a,t]=ring(u,edge)
   return [mix(4.5+u*2.5,a,v),mix(1-edge,t,v)]
 }
 const span=45,painted=32
 panel((u,v)=>path(u,v,1),span,6)
 // The strip of paint ends under the indicator. A black fillet carries
 // on around the outside to meet the side of the radiator opening.
 panel((u,v)=>path(u*painted/span,v,0),painted,5)
 body.patch(SATIN,ink,span-painted,5,(u,v)=>m(bridge(...path(mix(painted/span,1,u),v,0))))
 for(const edge of [0,1]){
    panel((u,v)=>{
      const [a,t]=ring(edge,v)
      return [mix(edge?7:4.5,a,u),mix(1-v,t,u)]
    },9,12)
 }
 // Radiused perimeter, gasket and smoked backing, seated inside the cut.
 const sides=[u=>[u,0],u=>[u,1],v=>[0,v],v=>[1,v]]
 for(const [i,uv] of sides.entries()){
   const n=i<2?span:12
   body.patch(SATIN,ink,n,4,(u,v)=>{
     const [a,b]=uv(u)
     const [inset,d]=[[0,0],[.32,.19],[.77,.76],[.91,2.4],[.86,17.1]][Math.round(v*4)]
     return lens(mix(a,.5,inset*.008),mix(b,.5,inset*.051),d)
   })
   body.tube(BLACK,deep,times(n,t=>lens(...uv(t),.1)),.67,6)
 }
 body.patch(SATIN,deep,span,6,(u,v)=>lens(u,v,16))
 body.patch(BLACK,[.046,.048,.052],44,4,(u,v)=>lens(.012+.976*u,.09+.315*v,12.4))
 const guide=(u,v,d)=>{
   const edge=1-.39*(1-u)**27-.16*u**31
   return lens(.159+.817*u,.649+.548*edge*(v-.5),d)
 }
 body.patch(ALLOY,[.132,.134,.142],40,5,(u,v)=>guide(u,v,10.36))
 body.patch(44,[.246,.258,.267],46,6,(u,v)=>guide(.035+.953*u,.106+.79*v,8.52-1.10*Math.sin(v*Math.PI)),(u,v)=>[u*.27,v])
 body.tube(ALLOY,trim,times(32,u=>guide(u,.059,10.06)),.76,6)
 glass.patch(LENS,[.069,.074,.082],span,8,(u,v)=>lens(.003+u*.994,.014+.972*v,3.8-.85*Math.sin(v*Math.PI)))
}
const seamColor=[.035,.04,.055]

function intake(body,s){
 // A continuous black funnel around the radiator. The two tight radii are
 // separate curves so the opening reads as a rounded trapezoid.
 const outside=(t)=>t<=1?cut(t*7):t<=2?cheek(mix(.15,1,t-1)):bottom((3-t)*7)
 // Set the depth from one smooth cross-section. Deriving it separately
 // from the two small corner radii avoids a kink in the side of the mouth.
 const outline=cubic([
   [0,0,307],[.38,204,306.7],[.72,387,304.8],[.89,462,303.2],[.955,485,300.2],
   [1,497,293.9],[1.047,504,283.6],[1.14,509.8,265.1],[1.51,521.5,219.6],
   [1.759,528.8,184.8],[1.85,529,174],[1.923,526.3,164.1],[1.99,517.3,156.1],
   [2.043,502.9,151.8],[2.13,471.3,148.8],[2.32,389,144.1],[2.65,205,140.7],[3,0,139]
 ])
 const throat=t=>{
    const [x,y]=outline(t)
    return [x,y,-2321+.000317*x*x+27*smooth(309,139,y)]
 }
 // The fascia folds under the running light and back around the blue
 // corner. A broad satin face rolls forward again at the radiator lip.
 const at=(t,v)=>{
   const a=outside(t),b=throat(t)
   const side=smooth(.68,1.08,t)*smooth(2.28,1.95,t)
   const brow=smooth(.43,.88,t)*smooth(1.41,1.,t)
   const c=add(plus(a,b,.045),[-12*side,-7*brow,3+88*side+24*brow])
   const d=add(plus(a,b,.92),[32*side,1.5*brow,-3-10*side])
   const p=bezier(a,c,d,b,v)
   // The top edge returns into shadow directly under the running lamp.
   // It broadens toward the corner and rolls back up at the splitter.
   p[2]+=side*(11*brow+7*smooth(1.63,2,t))*Math.sin(v*Math.PI)
   return mirror(p,s)
 }
 const back=(t,v)=>{
   const p=throat(t)
   const a=smooth(1.34,.9,t),b=smooth(1.76,2.08,t)
   const z=-2187+p[0]*p[0]*.000239
   const q=[p[0]*(.886+.016*b),p[1]-9*a+7*b,z]
   const r=add(p,[-7*(1-b-a),-6*a+5*b,3.4])
   const h=bezier(p,r,add(q,[11*(1-a-b),0,-51]),q,v)
   return mirror(h,s)
 }
 const screen=(u,v,d)=>{
   const x=(482-19*v)*u
   return [s*x,139+171*v,-2191+x*x*.00025+d]
 }
 body.patch(SATIN,(u,v)=>{
   const t=3*u
   const shadow=smooth(.52,.96,t)*smooth(2.23,1.88,t)*(1-smooth(.03,.46,v))
   const brow=smooth(.67,.92,t)*smooth(1.39,1,t)*smooth(.9,.2,v)
   return mult([.128,.131,.138],(1-.76*shadow)*(1-.4*brow))
 },168,24,(u,v)=>at(u*3,v))
 body.tube(BLACK,deep,times(156,u=>at(u*3,.004)),1.12,6)
 body.tube(SATIN,[.127,.131,.14],times(192,u=>at(u*3,1)),1.74,8)
 body.patch(SATIN,(u,v)=>mult(black,1-.66*v),168,12,(u,v)=>back(u*3,v))
 body.patch(GRILL,[.166,.171,.179],40,12,(u,v)=>screen(u,v,0),(u,v)=>[u*29,v*16.9])
 // A single vertical support sits just proud of the expanded metal.
 if(s>0)body.tube(SATIN,[.216,.223,.238],times(12,v=>screen(0,v,-2.5)),1.92,7)
 body.patch(BLACK,deep,30,3,(u,v)=>screen(u*1.14,v*1.19-.095,39))
 for(let i=0;i<36;i++){
   const k=i/36
   body.patch(ALLOY,[.32,.338,.351],16,1,(u,v)=>screen(u,k+.014*v,18+4*v))
 }
 for(const u of [.003,.654]){
   body.tube(ALLOY,trim,times(6,v=>screen(u,v,8)),2.9,6)
 }
}
function splitter(body,s){
 const table=cubic([[0,0,115,-2350],[2,252,116,-2324],[4,491,118,-2257],[5,607,119,-2200],
  [6,707,120,-2143],[7,797,120,-2063],[8,867,119,-1973],[9,903,117,-1850],[10,915,116,-1730],[10.5,914,115,-1678]])
 const section=[[.67,-4],[.03,-4],[0,-3],[-.018,0],[-.021,5],[-.014,9],[.025,12],[.27,14],[.71,18],[1,31],[1.44,34]]
 body.patch(SATIN,carbon,80,section.length-1,(u,v)=>{
   const a=u*10.5
   const p=table(a),q=bottom(Math.min(a,10))
   if(a>10)q[2]=p[2]
   const [f,h]=section[Math.round(v*(section.length-1))]
   const r=plus(p,q,f)
   r[1]=p[1]+h+Math.max(0,f)*(q[1]-p[1]-29)
   return mirror(r,s)
 })
 // Lip along the leading edge and the joint at the rubber arch spat.
 body.tube(SATIN,[.168,.171,.178],times(78,u=>mirror(add(table(u*10.48),[0,10,0]),s)),1.7,6)
 body.patch(SATIN,ink,48,1,(u,v)=>{
   const a=u*10.5,p=table(a)
   return mirror(plus([p[0],p[1]-2,p[2]],[(p[0]*.74),128,-1650],v),s)
 })
 for(let j=1;j<=7;j++){
   const [x,y,z]=table(j)
   const pos=[s*x*.962,y-1,z+46]
   body.shell(BLACK,ink,pos,add(pos,[0,-5,0]),8,7.4,10)
   body.shell(METAL,trim,add(pos,[0,-5,0]),add(pos,[0,-6,0]),3.2,3,6)
 }
 // Three runners and the recessed fasteners on the composite undertray.
 for(const x of [142,312,481]){
   const start=-2316+x*.255
   const bottom=(t,lift=0)=>[s*(x*(1-.09*t)),106+15*t+lift,mix(start,-1675,t)]
   body.tube(RUBBER,[.079,.083,.091],times(12,t=>bottom(t)),4,7)
   for(const t of [.22,.74]){
     body.shell(BLACK,ink,bottom(t),bottom(t,-5),11,9,14)
     body.shell(METAL,steel,bottom(t,-5),bottom(t,-6.5),4.3,4.2,6)
   }
 }
 body.patch(SATIN,[.07,.072,.078],28,5,(u,v)=>{
   const p=table(u*8.15)
   return [s*p[0]*(.976-.23*v),mix(p[1]-7,120,v),mix(p[2]+32,-1620,v)]
 })
 // Flexible spat ahead of the tyre, following the lower arch and the
 // return across the corner of the splitter.
 const [axle,centre,height,radius]=arch(frontAxle)
 const blade=(u,v,d=0,turn=0)=>{
   const y=mix(144,spatTop,v)-6.3*(1-u)**5*v**8
   const b=Math.max(0,(y-centre)/height)
   const z=axle-radius*Math.sqrt(1-b*b)
   const p=point(z-34*(1-u),Math.max(149,y))
   p[0]+=d+6.6-2.7*(1-u)**3
   p[2]+=turn
   p[1]=y
   return mirror(p,s)
 }
 const plastic=[.12,.122,.13]
 body.patch(SATIN,plastic,9,24,blade)
 const roll=[[0,0],[-.34,1.52],[-1.42,2.77],[-3.4,3.54],[-8,3.91],[-23,3.4],[-28,-1]]
 body.patch(SATIN,plastic,24,roll.length-1,(u,v)=>blade(1,u,...roll[Math.round(v*(roll.length-1))]))
 for(const end of [0,1])body.patch(SATIN,plastic,9,1,(u,v)=>blade(u,end,-9*v))
 body.patch(SATIN,plastic,24,1,(u,v)=>blade(0,u,-7*v))
 body.tube(BLACK,ink,times(22,v=>blade(0,v)),1.18,5)
 body.tube(BLACK,ink,times(10,u=>blade(u,.14)),.95,5)
}
export function bumper(body,glass){
 for(const s of sides){
   face(body,glass,s)
   intake(body,s)
   splitter(body,s)
 }
}
