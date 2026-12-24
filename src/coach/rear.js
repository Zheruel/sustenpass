// Lamps, bumper and lower valance. Everything lies on the surface in tail.js
// and is placed by q (along the car's plan) and height, with a depth into
// the body. Edges are rolled like pressed metal, and gaps are gaps.
import {PAINT,BLACK,GRILL,ALLOY,STOP,TAIL,blue,ink,black,sides,tau,normalize,spline} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {mirror,times,deep,cubic} from './curves.js'
import {flank} from './sections.js'
import {tail,across,outward,lampTop,lampBottom} from './tail.js'

const OPTIC=44,SATIN=45
const satin=[.163,.169,.178],L=1240
const flip=(n,s)=>[n[0]*s,n[1],n[2]]
/** A patch of a surface of(q,y). Normals come from the surface, not from the
 * triangles, so neighbours never show where they meet. */
export function skin(dst,k,c,U,V,at,s,of=tail,uv=null){
 const id=dst.p.length/3
 dst.patch(k,c,U,V,(u,v)=>mirror(of(...at(u,v)),s),uv)
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const [q,y]=at(i/U,j/V),n=flip(outward(q,y,of),s),h=3*(id+j*(U+1)+i)
  dst.n[h]=n[0];dst.n[h+1]=n[1];dst.n[h+2]=n[2]
 }
}
// A line on the surface with even steps, given as half width and height.
export function trace(points){
 let d=0;const p=points.map(([x,y])=>[x<=1.2&&x>0?x:across(x,y),y])
 const f=cubic(p.map(([q,y],i)=>{if(i)d+=Math.max(1,Math.hypot((q-p[i-1][0])*L,y-p[i-1][1]));return [d,q,y]}))
 const at=t=>f(t*d);at.length_=d;return at
}
/** Unit step in (q,y) at right angles to a line, to its left. */
const aside=(line,t)=>{
 const a=line(clamp(t-.004,0,1)),b=line(clamp(t+.004,0,1)),x=(b[0]-a[0])*L,y=b[1]-a[1],l=Math.hypot(x,y)
 return [-y/l/L,x/l]
}
/** A pressed edge along a line: it starts flush r beside it and rolls in. */
function roll(dst,k,c,line,n,r,depth,s,side=1,from=0,to=1,of=tail){
 const steps=5,rows=[]
 for(let i=0;i<=steps;i++){const f=i/steps*Math.PI/2;rows.push([r*(1-Math.sin(f)),r*(1-Math.cos(f)),f])}
 rows.push([0,depth,Math.PI/2])
 const id=dst.p.length/3
 const place=(u,j)=>{const t=mix(from,to,u),[q,y]=line(t),a=aside(line,t),[e,d]=rows[j],N=outward(q+a[0]*side*e,y+a[1]*side*e,of);return add(of(q+a[0]*side*e,y+a[1]*side*e),N,-d)}
 dst.patch(k,c,n,rows.length-1,(u,v)=>mirror(place(u,Math.round(v*(rows.length-1))),s))
 for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
  const t=mix(from,to,i/n),[q,y]=line(t),a=aside(line,t),N=outward(q,y,of)
  const P=of(q,y),Q=of(q-a[0]*side*2,y-a[1]*side*2),o=normalize(add(Q,P,-1)),f=rows[j][2]
  const m=flip(normalize(add(N.map(x=>x*Math.cos(f)),o,Math.sin(f))),s),h=3*(id+j*(n+1)+i)
  dst.n[h]=m[0];dst.n[h+1]=m[1];dst.n[h+2]=m[2]
 }
}
// ---------------------------------------------------------------- lines
// The crease under the shelf, round the corner and down beside the gill.
export const rim=trace([[0,574],[180,574],[350,573],[500,571],[600,569],[667,566],[712,563],[743,556],[764,540],[776,515],[789,475],[800,430],[808,378],[818,315],[825,260]])
const rimAt=x=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;if(tail(...rim(m))[0]<x)a=m;else b=m}return (a+b)/2}
const turn=rimAt(776),EDGE=3.7
// How deep the number plate field lies, in the middle and beside it.
const middle=[[370,3],[385,6],[400,15],[430,37],[464,44],[510,47],[552,52],[575,53]]
const beside=[[370,2],[385,2],[412,3],[419,4],[425,10],[430,29],[438,50],[470,57],[552,64],[575,65]]
// Narrow stamped recess around the number plate, with a rolled shoulder.
const well=(q,y)=>{
 // A pressed shelf runs from the gill to a fine point inboard of the
 // reflector. Form it in the stamping itself so the highlight stays
 // continuous and a second skin cannot poke through at the corner.
 const rise=smooth(.404,.565,q)*smooth(.704,.666,q)
 const lip=y-mix(426,415,smooth(.452,.676,q))
 // At the end of the stamping the shoulder turns into the gill, hiding
 // most of its mesh when viewed along the side of the car.
 const throat=smooth(418,448,y)*smooth(.50,.683,q)
 return mix(spline(middle,y),spline(beside,y),smooth(.395,.53,q))
   +29*throat
   +10*(1-smooth(.216,.242,q))*smooth(385,425,y)
   -13*rise*smooth(-4.5,0,lip)*smooth(12,1,lip)
}
export const field=(q,y)=>tail(q,y,well(q,y))
// Its outer end: the inner edge of the gill, then the reflector's ledge.
const gillEdge=[[362,.721],[404,.698],[414,.692],[421,.688],[428,.691],[440,.7],[480,.685],[520,.673],[552,.657],[575,.634]]
const fieldEnd=y=>spline(gillEdge,y)
export const valanceTop=q=>spline([[0,386],[.28,385],[.45,382.5],[.6,376],[.72,366],[.8,360]],q)

function paint(body,s){
 const top=q=>lampBottom(q)[0]-2.5
 const low=t=>{const [q,y]=rim(t),a=aside(rim,t);return [q+a[0]*EDGE,y+a[1]*EDGE]}
 const mid=rimAt(560),qm=low(mid)[0]
 skin(body,PAINT,blue,114,26,(u,v)=>{const t=mix(0,mid,u),[q,y]=low(t),f=q/qm,Q=qm*f;return [Q,mix(top(Q),y,v)]},s)
 skin(body,PAINT,blue,56,30,(u,v)=>{
  const [q,y]=low(mix(mid,turn,u)),a=mix(qm,1,u)
  return [mix(a,q,v),mix(top(a),y,v)]
 },s)
 skin(body,PAINT,blue,38,30,(u,v)=>{
  const [q,y]=low(mix(turn,1,u)),h=mix(top(1),212,u)
  return [mix(1,q,v),mix(h,y,v)]
 },s)
 roll(body,PAINT,blue,rim,150,EDGE,56,s)
 // The lower edge of the flank, and the cut along the lamp.
 const hem=t=>[mix(.752,1,t),mix(260,212,t)],lip=t=>[t,lampBottom(t)[0]]
 roll(body,PAINT,blue,hem,14,3,14,s)
 roll(body,PAINT,blue,lip,240,2.5,17,s,-1)
}
function plateField(body,glass,s){
 // Rows stand close where the ledge over the reflector comes out.
 const rows=[...times(11,u=>mix(571,452,u)),...times(22,u=>mix(449,411,u))]
 const n=rows.length-1+9,at=(u,v)=>{
  const j=Math.round(v*n)
  const y=rows[j]??mix(411,valanceTop(Math.min(.72,u*fieldEnd(380)))-3,(j-rows.length+1)/9)
  return [u*fieldEnd(y),y]
 }
 skin(body,PAINT,blue,94,n,at,s,field)
 // Return into the gill, its black inside and the slats.
 body.patch(BLACK,deep,24,1,(u,v)=>{const y=mix(571,404,u);return mirror(tail(fieldEnd(y),y,mix(well(fieldEnd(y),y),124,v)),s)})
 const gill=(u,v,d)=>{
   const y=mix(566,408,v),a=fieldEnd(y)-.015
   let lo=.55,hi=1
   for(let i=0;i<20;i++){const m=(lo+hi)/2;if(rim(m)[1]>y)lo=m;else hi=m}
   // Follow the return of the bumper. The back of the channel joins
   // the back of the lip rather than looking through to the tyre.
   return mirror(tail(mix(a,rim(lo)[0]+.049,u),y,mix(99,60,u)+d),s)
 }
 body.patch(BLACK,deep,9,24,(u,v)=>gill(u,v,18))
 body.patch(GRILL,ink,9,24,(u,v)=>gill(u,v,0),(u,v)=>[u*10,v*20])
 // Inner reveal, including the small shadow lip above the reflector.
 body.patch(BLACK,ink,36,3,(u,v)=>{const y=mix(553,428,u);return mirror(tail(fieldEnd(y),y,well(fieldEnd(y),y)-2+25*v),s)})
 body.tube(BLACK,black,times(26,t=>gill(.93,.09+.77*t,-4)),2.2,6)
 // Reflector, let into the band under the ledge.
 const refl=(u,v,d=0)=>{
  const f=Math.pow(Math.abs(2*u-1),12)*.10,w=mix(f,1-f,v)
  const x=mix(mix(587,608,w),mix(780,792,w),u),y=mix(mix(417,409,u),mix(387,380.5,u),w)
  const q=across(x,y)
  return mirror(add(field(q,y),outward(q,y),d),s)
 }
 body.patch(BLACK,ink,42,10,(u,v)=>refl(mix(-.012,1.012,u),mix(-.07,1.09,v),1.2))
 body.patch(STOP,[.394,.006,.013],42,8,(u,v)=>refl(u,v,1.94+1.2*Math.sin(Math.PI*v)))
 glass.patch(20,[.34,.012,.021],42,8,(u,v)=>refl(u,v,3.35+1.8*Math.sin(Math.PI*v)))
 for(const [x,y,r] of [[317,479,8],[617,472,8],...(s>0?[[400,459,21]]:[])]){
  const q=across(x,y)
  body.tube(BLACK,black,times(32,u=>{const a=u*tau;return mirror(add(field(q+Math.cos(a)*r/L*1.02,y+Math.sin(a)*r),outward(q,y),.1),s)}),.7,5,true)
 }
}
// ------------------------------------------------------------------ lamps
function lamps(body,glass,s){
 const END=.989
 const on=(q,y,d)=>mirror(tail(q,y,d),s)
 const top=q=>lampTop(q)[0]-1.5,bottom=q=>lampBottom(q)[0]+1.2
 body.patch(BLACK,deep,120,8,(u,v)=>{const q=END*u;return on(q,mix(top(q),bottom(q),v),20)})
 for(const [edge,o] of [[top,3],[bottom,-3]])
  body.patch(BLACK,ink,140,2,(u,v)=>{const q=END*u;return on(q,edge(q)+o*(1-v),v*20)})
 // The light guide. It bulges, and it ends in a rounded lens.
 const guide=(u,v,h,d)=>{
  const q=.783*u,y=spline([[0,760.5],[.4,758],[.65,755],[.8,751.5]],q),r=1-Math.pow(clamp((u-.987)/.013,0,1),2)
  return on(q,y+h*(1-2*v)*Math.sqrt(Math.max(.02,r)),d-3.2*Math.sin(Math.PI*v))
 }
 body.patch(ALLOY,[.081,.09,.099],132,6,(u,v)=>guide(u,v,10.4,8.4))
 body.patch(TAIL,[1,1,1],132,8,(u,v)=>guide(u,v,5.6,5.4))
 body.patch(STOP,[.214,.007,.012],110,3,(u,v)=>{const q=.77*u;return on(q,mix(750,746.5,v)-6*smooth(.4,.8,q),13)})
 body.patch(BLACK,ink,60,2,(u,v)=>on(.394*u,mix(746,724.2,v),7))
 body.patch(BLACK,deep,1,6,(u,v)=>on(.394,mix(746,724,v),7+13*u))
 // Upper clear bar: reversing light.
 body.patch(OPTIC,[.543,.569,.59],40,6,(u,v)=>{
  const q=mix(.399,.787,u),h=6.9*Math.sqrt(1-Math.pow(Math.abs(2*u-1),14)),y=mix(733,730,smooth(.42,.8,q))
  return on(q,y+h*(1-2*v),10-1.8*Math.sin(Math.PI*v))
 },(u,v)=>[u*.28,v])
 // The clear guide below runs outwards and turns up round the corner.
 const path=cubic([[0,.398,719],[1,.434,709],[2,.55,707],[3,.678,706],[4,.752,706],[5,.798,712],[6,.842,729],[7,.892,755]])
 const width=cubic([[0,2.5],[1,8.5],[2,8.6],[3,8.7],[4,9.3],[5,14],[6,25],[7,29]])
 const optic=(u,v,d)=>{
  const t=7*u,p=path(t),a=path(Math.max(0,t-.02)),b=path(Math.min(7,t+.02)),x=(b[0]-a[0])*L,y=b[1]-a[1],l=Math.hypot(x,y)
  const e=Math.pow(clamp(1-u/.05,0,1),2),w=width(t)[0]*Math.sqrt(1-.96*e)*(1-2*v)
  let q=p[0]-y/l*w/L,h=p[1]+x/l*w
  const lower=bottom(q)+3,upper=top(q)-3
  h=clamp(h,lower,upper)
  return on(q,h,d-3*Math.sin(Math.PI*v))
 }
 body.patch(OPTIC,[.644,.666,.688],96,10,(u,v)=>optic(u,v,9.5))
 body.patch(BLACK,ink,84,2,(u,v)=>optic(u,mix(-.21,1.18,v),13))
 // Two rectangular stops in each upper bar. Leave the inboard part
 // clear for the reversing lamp and the lower guide uninterrupted.
 for(const [a,b] of [[.506,.59],[.609,.714]]){
   body.patch(STOP,[.122,.132,.146],16,5,(u,v)=>{
     const q=mix(a,b,u),h=5.8*Math.sqrt(1-.91*Math.abs(2*u-1)**18)
     return on(q,mix(733,730,smooth(.42,.8,q))+h*(2*v-1),5.4-.94*Math.sin(Math.PI*v))
   })
 }
 // Tiny vertical separators break the reflector into individual prisms
 // at the wraparound corner. The centre of the lamp stays a clear strip.
 for(let i=0;i<23;i++){
   const k=.598+.0168*i
   body.patch(ALLOY,[.164,.176,.19],2,5,(u,v)=>optic(k+.002*u,v,8.4))
 }
 // One clear cover over all of it, flush with the paint.
 const cover=(u,v)=>{const q=END*u;return [q,mix(top(q),bottom(q),v)]}
 skin(glass,20,[.05,.055,.065],120,8,cover,s,tail,(u,v)=>[u,v])
}
// ---------------------------------------------------------------- valance
const mouth=trace([[0,346],[117,346],[136,341],[148,328],[169,326],[400,325],[520,324],[560,323],[590,315],[612,300],[640,240],[656,205],[672,190],[720,183],[790,172],[860,159],[1,150],[1.018,148]])
const crown=trace([[0,386],[200,385.5],[400,383.5],[560,379],[680,372],[780,365.5],[796,362]])
function valance(body,s){
 const at=(q,y,d)=>mirror(tail(q,y,d),s)
 const m1=.56,m2=.70
 const outer=t=>{
  if(t<m1)return crown(t/m1)
  // Down along the painted corner, then forward under it.
  if(t<m2){const f=(t-m1)/(m2-m1);let lo=.6,hi=1;const y=mix(362,260,f);for(let i=0;i<22;i++){const m=(lo+hi)/2;if(rim(m)[1]>y)lo=m;else hi=m}return [rim(lo)[0]-.002,y]}
  const f=(t-m2)/(1-m2);return [mix(rim(1)[0],1.018,f),mix(258.5,208,f)]
 }
 const inner=t=>mouth(t<m1?mix(0,.655,t/m1):t<m2?mix(.655,.745,(t-m1)/(m2-m1)):mix(.745,1,(t-m2)/(1-m2)))
 const face=(t,v)=>{
  const a=outer(t),b=inner(t),q=mix(a[0],b[0],v),y=mix(a[1],b[1],v),k=smooth(m1-.16,m1+.05,t)
  // A lip proud of the paint above the mouth, a flat cheek at the corner.
  const d=mix(spline([[0,9],[.12,-1],[.38,-2],[.49,1],[.56,0],[.66,-10],[.746,-12],[.91,1],[1,7]],v),
    spline([[0,4],[.1,2],[.5,1],[1,4]],v),k)
  return at(q,y,d)
 }
 body.patch(SATIN,satin,128,26,(u,v)=>face(u,v))
 // Mould parting line around the rolled top edge and at the start of
 // the diffuser throat. Both follow the bumper including its plan curve.
 body.tube(BLACK,ink,times(70,u=>face(u*m1,.024)),1.6,6)
 body.tube(SATIN,[.208,.216,.224],times(78,u=>face(u*m1,.695)),1.14,6)
 body.patch(BLACK,ink,110,1,(u,v)=>{const a=outer(u);return at(a[0],a[1],mix(3,22,v)-(v?0:.0))})
 // Rolled edge into the mouth and its black throat.
 body.patch(SATIN,satin,110,4,(u,v)=>{const b=inner(u),a=outer(u),f=v*Math.PI/2,x=(b[0]-a[0])*L,y=b[1]-a[1],l=Math.hypot(x,y);return at(b[0]+x/l*7*Math.sin(f)/L,b[1]+y/l*7*Math.sin(f),mix(7,4,smooth(m1-.16,m1+.05,u))+7*(1-Math.cos(f)))})
 body.patch(BLACK,deep,90,3,(u,v)=>{const t=u*.8,b=inner(t),a=outer(t),x=(b[0]-a[0])*L,y=b[1]-a[1],l=Math.hypot(x,y);return at(b[0]+x/l*7/L,b[1]+y/l*7+v*6,14+v*130)})
 // Blade on the cheek that parts the air of the wheel. Concave on top.
 const blade=(u,v,k)=>{
  const q=mix(.6,.971,u),y=mix(256,242,u)+5*Math.sin(Math.PI*u),h=Math.pow(Math.sin(Math.PI*Math.pow(u,.82)),.62)
  const p=tail(q,y,3),o=outward(q,y),r=v*(3+23*h)
  return mirror([p[0]+o[0]*r,p[1]+h*k*(17-17*v+4*v*v)+v*v*3*h,p[2]+o[2]*r],s)
 }
 for(const k of sides)body.patch(SATIN,satin,44,8,(u,v)=>blade(u,v,k))
 body.patch(SATIN,[.216,.223,.238],44,1,(u,v)=>blade(u,1,2*v-1))
 body.tube(SATIN,[.209,.218,.232],times(44,u=>blade(u,1,1)),1.42,6)
}
export function rearEnd(body,glass){
 for(const s of sides){lamps(body,glass,s);paint(body,s);plateField(body,glass,s);valance(body,s)}
}
