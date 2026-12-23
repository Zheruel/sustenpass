import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,hermite,linePatch} from './curves.js'
import {frontJoint,frontAxle,cowl,belt,flank,point} from './sections.js'
import {hoodLip} from './bonnet.js'

const SATIN=45,carbon=[.115,.118,.126]
// Vertical bumper sections between the bonnet shut line and the intake.
// The corner is rolled into the same first station as the front fender.
const top=a=>a<=4?hoodLip(a/4):flank(frontJoint,a-4)
const lipRows=[
 [0,[0,442,-2341],[0,338,-2304]],
 [1,[116,440,-2338],[113,337,-2301]],
 [2,[220,437,-2326],[220,336,-2291]],
 [3,[317,429,-2302],[320,336,-2271]],
 [4,[410,419,-2269],[407,337,-2242]],
 [5,[494,410,-2232],[502,343,-2203]],
 [6,[601,413,-2174],[609,356,-2146]],
 [6.68,[670,413,-2124],[676,367,-2107]],
 [7,[712,411,-2094],[720,374,-2084]],
 [7.6,[784,410,-2012]],
 [8.2,[843,411,-1932]],
 [9,[883,419,-1844]],
 [9.6,[895,426,-1777]],
 [10,flank(frontJoint,8)]
]
const ridge=cubic(lipRows.map(([a,p])=>[a,...p]))
const cut=cubic(lipRows.filter(row=>row[2]).map(([a,p,q])=>[a,...q]))
const bottom=cubic([[0,0,141,-2304],[2,244,142,-2279],[4,481,145,-2212],[5,583,147,-2160],[6,680,148,-2103],
 [7,777,149,-2025],[8,836,149,-1949],[9,869,149,-1860],[10,882,149,-1730]])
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
 const r=bezier(p,add(p,[0,-11,0]),add(q,[-2,11,-11]),q,t)
 r[2]-=d
 return r
}
const cheek=cubic([[0,712,411,-2094],[.15,720,374,-2084],[.37,737,313,-2068],[.8,766,202,-2041],[1,777,149,-2025]])
const outer=(u,v)=>{
 const a=7+u*3
 const p=ridge(a),q=bottom(a)
 const b=plus(p,q,v)
 const front=add(v<.15?bridge(7,v/.15):cheek(v),plus(ridge(7),bottom(7),v),-1)
 const side=add(flank(frontJoint,8+4*v),plus(ridge(10),bottom(10),v),-1)
 b[0]+=Math.sin(Math.PI*u)*(6*Math.sin(Math.PI*v)+9*smooth(.76,1,v)*smooth(1,.933,v))
 b[2]+=Math.sin(Math.PI*u)*(.9+2.6*Math.sin(Math.PI*v))
 return add(add(b,front,1-u),side,u)
}
function face(body,glass,s){
 const m=p=>mirror(p,s)
 body.patch(PAINT,blue,96,12,(u,v)=>m(noseBelt(10*u,v)))
 body.patch(PAINT,blue,56,8,(u,v)=>m(bridge(7*u,v)))
 body.patch(PAINT,blue,34,22,(u,v)=>m(outer(u,v)))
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
 // Light strip, following the lower edge of the painted belt. Seal, reflector
 // and clear protective cover each have their own rolled edge.
 const light=(u,v,d)=>{
   const a=mix(4.79+.237*v+.08*v**6,7.043-.095*v,u)
   const f=mix(.76-.027*u,.103+.015*u,v)
   const p=m(bridge(Math.min(7,a),f,d))
   return add(p,[.47*s,.2,-.12],d)
 }
 body.patch(BLACK,deep,28,5,(u,v)=>light(u,v,3.8))
 body.patch(ALLOY,black,25,5,(u,v)=>light(.027+.945*u,.09+.802*v,5))
 body.patch(METAL,silver,25,2,(u,v)=>light(.158+.785*u,.33+.504*v,6.1))
 body.patch(LED,white,25,2,(u,v)=>light(.188+.755*u,.498+.31*v,6.9))
 glass.patch(LENS,trim,27,5,(u,v)=>light(u,v,7.4+1.25*Math.sin(v*Math.PI)))
 }
const seamColor=[.035,.04,.055]

function intake(body,s){
 // A continuous black funnel around the radiator. The two tight radii are
 // separate curves so the opening reads as a rounded trapezoid.
 const outside=(t)=>t<=1?cut(t*7):t<=2?cheek(mix(.15,1,t-1)):bottom((3-t)*7)
 const throat=cubic([
   [0,0,315,-2307],[.38,193,315,-2293],[.75,378,312,-2258],[.88,444,310,-2240],
   [.955,472,305,-2231],[1,485,294,-2225],[1.14,493,281,-2223],[1.54,507,226,-2221],
   [1.83,515,187,-2223],[1.94,513,171,-2227],[2,504,162,-2231],[2.06,485,155,-2242],
   [2.2,426,149,-2259],[2.46,293,145,-2294],[2.72,150,144,-2316],[3,0,144,-2325]
 ])
 const at=(t,v)=>{
   const a=outside(t),b=throat(t)
   const side=smooth(.3,1,t)*smooth(2.55,1.97,t)
   const slope=(1-smooth(.21,.98,t))+smooth(2.33,2.94,t)
   const swell=21*side
   const c=add(plus(a,b,.12),[-15*side,0,18-5*slope])
   const d=add(plus(a,b,.75),[0,0,-swell-2])
   const p=bezier(a,c,d,b,v)
   p[1]+=Math.sin(v*Math.PI)*smooth(.99,1.41,t)*smooth(2.04,1.82,t)*3
   return mirror(p,s)
 }
 const back=(t,v)=>{
   const p=throat(t)
   const a=smooth(1.34,.9,t),b=smooth(1.76,2.08,t)
   const z=-2146+p[0]*p[0]*.00018
   const q=[p[0]*(.89+.065*b),p[1]-11*a+11*b,z]
   const r=add(p,[-5*(1-b-a),-5*a+5*b,1.7])
   const h=bezier(p,r,add(q,[0,0,-82]),q,v)
   return mirror(h,s)
 }
 const screen=(u,v,d)=>{
   const x=(459-21*v)*u
   return [s*x,142+164*v,-2155+x*x*.00018+d]
 }
 for(const i of [0,1,2]){
   body.patch(SATIN,carbon,34,12,(u,v)=>at(u+i,v))
   body.patch(BLACK,(u,v)=>mult(black,1-.75*v),34,11,(u,v)=>back(u+i,v))
 }
 body.patch(GRILL,[.091,.102,.107],38,10,(u,v)=>screen(u,v,0),(u,v)=>[u*54,v*23])
 body.patch(BLACK,deep,30,3,(u,v)=>screen(u*1.14,v*1.19-.095,39))
 for(let i=0;i<19;i++){
   const k=i/19
   body.patch(ALLOY,[.135,.149,.153],13,1,(u,v)=>screen(u,k+.014*v,22))
 }
 for(const u of [.003,.654]){
   body.tube(ALLOY,trim,times(6,v=>screen(u,v,8)),2.9,6)
 }
}
function splitter(body,s){
 const table=cubic([[0,0,115,-2350],[2,252,116,-2324],[4,491,118,-2257],[5,607,119,-2200],
  [6,707,120,-2143],[7,797,120,-2063],[8,867,119,-1973],[9,903,117,-1850],[10,915,116,-1730],[10.5,914,115,-1678]])
 const section=[[.67,-4],[.03,-4],[0,-3],[-.045,0],[-.049,7],[-.04,13],[.01,16],[.27,19],[.71,23],[1,31],[1.44,34]]
 body.patch(SATIN,carbon,80,section.length-1,(u,v)=>{
   const a=u*10.5
   const p=table(a),q=bottom(Math.min(a,10))
   if(a>10)q[2]=p[2]
   const [f,h]=section[Math.round(v*(section.length-1))]
   const r=plus(p,q,f)
   r[1]=p[1]+h
   return mirror(r,s)
 })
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
 const blade=(u,v,d=0)=>{
   const y=148+314*v-6.3*(1-u)**5
   const b=Math.max(0,(y-331)/362)
   const z=-1296-380*Math.sqrt(1-b*b)
   const p=point(z-mix(34,1,u),Math.max(149,y))
   p[0]+=d+6.6-2.7*(1-u)**3
   p[1]=y
   return mirror(p,s)
 }
 body.patch(SATIN,[.12,.122,.13],9,18,blade)
 body.patch(RUBBER,ink,18,1,(u,v)=>blade(1,u,-v*23))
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
