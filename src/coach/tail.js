// The outer skin behind the rear wheels, as one surface. In plan every height
// is a superellipse that leaves the quarter panel with its own direction, so
// a reflected horizon runs round the corner without a break. The height
// profile was read from the side and rear photographs.
import {flank,rearJoint,section} from './sections.js'
import {spline} from '../model.js'
import {cubic} from './curves.js'
import {clamp,mix,smooth} from '../route.js'

// height, depth at the centre line, direction dx/dz at the joint, squareness
const profile=cubic([
 [130,2150,-.05,2.62],[240,2178,-.05,2.62],[380,2196,-.055,2.6],[470,2207,-.06,2.57],[540,2216,-.075,2.55],[585,2222,-.095,2.53],
 [612,2225,-.115,2.52],[630,2224,-.134,2.51],[638,2222,-.141,2.505],[644,2218,-.148,2.5],
 [652,2209,-.157,2.49],[670,2188,-.18,2.47],[700,2156,-.212,2.59],[725,2134,-.23,2.77],[745,2127,-.246,2.94],[775,2121,-.28,3.12],[800,2117,-.33,3.2]
])
const joint=cubic([120,170,240,310,380,450,520,580,620,660,700,745,775,800].map(y=>{
 // The quarter panel itself, sampled once and evened out.
 const p=flank(rearJoint,section(rearJoint,y));return [y,p[0]]
}))
const memo=new Map()
function plan(y){
 let r=memo.get(y);if(r)return r
 const [zc,s,n]=profile(y),x=joint(y)[0]
 let lo=700,hi=rearJoint-1
 const at=z0=>{const Z=zc-z0,w=(rearJoint-z0)/Z,X=(1-w**n)**(1/n),a=x/X;return {z0,Z,a,n,slope:-((w/X)**(n-1))*a/Z}}
 for(let i=0;i<40;i++){const m=(lo+hi)/2;if(at(m).slope<s)lo=m;else hi=m}
 r=at((lo+hi)/2)
 // Equal steps along the curve.
 const N=600,T=[0],P=[]
 const end=Math.acos(clamp(((rearJoint-r.z0)/r.Z)**(n/2),0,1))
 r.f=t=>{const h=t*end;return [r.a*Math.sin(h)**(2/n),r.z0+r.Z*Math.cos(h)**(2/n)]}
 for(let i=0;i<=N;i++){P.push(r.f((i/N)**1.25));if(i)T.push(T[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]))}
 r.T=T;r.P=P;r.length=T[N];r.N=N
 if(memo.size<4000)memo.set(y,r)
 return r
}
function on(r,d){
 let a=0,b=r.N;while(b-a>1){const m=a+b>>1;if(r.T[m]<=d)a=m;else b=m}
 const f=(d-r.T[a])/(r.T[b]-r.T[a]);return [mix(r.P[a][0],r.P[b][0],f),mix(r.P[a][1],r.P[b][1],f)]
}
// The surface once as a table, read back with cubic steps both ways: the
// same shape to a hundredth of a millimetre, sixty times faster.
const LOW=110,STEP=4,ROWS=178,SPAN=192,table=[],lengths=[]
for(let j=0;j<ROWS;j++){
 const r=plan(LOW+j*STEP),row=new Float64Array((SPAN+3)*2)
 for(let i=0;i<=SPAN;i++){const p=on(r,i/SPAN*r.length*.9999999);row[2*i+2]=p[0];row[2*i+3]=p[1]}
 // Mirrored before the centre line, carried on past the joint.
 row[0]=-row[4];row[1]=row[5];row[2*SPAN+4]=2*row[2*SPAN+2]-row[2*SPAN];row[2*SPAN+5]=2*row[2*SPAN+3]-row[2*SPAN+1]
 table.push(row);lengths.push(r.length)
}
const catmull=t=>[t*(-.5+t*(1-.5*t)),1+t*t*(1.5*t-2.5),t*(.5+t*(2-1.5*t)),t*t*(.5*t-.5)]
const slope=t=>[-.5+t*(2-1.5*t),t*(4.5*t-5),.5+t*(4-4.5*t),t*(1.5*t-1)]
function look(q,y,derive){
 const Y=clamp((y-LOW)/STEP,1,ROWS-2.001),j=Math.floor(Y),X=clamp(q,0,1)*SPAN,i=Math.min(SPAN-1,Math.floor(X)),b=catmull(Y-j),a=derive?slope(X-i):catmull(X-i)
 let x=0,z=0
 for(let m=0;m<4;m++){const row=table[j-1+m];let u=0,v=0;for(let n=0;n<4;n++){const k=2*(i+n);u+=a[n]*row[k];v+=a[n]*row[k+1]}x+=b[m]*u;z+=b[m]*v}
 return [x,z]
}
/** q 0 on the centre line, 1 at the joint with the quarter panel. depth in
 * millimetres into the body. Beyond 1 it follows the quarter panel. */
export function tail(q,y,depth=0){
 if(q>1){const j=Math.round((y-LOW)/STEP),z=rearJoint-(q-1)*lengths[clamp(j,0,ROWS-1)],p=flank(z,section(z,y));return [p[0]-depth,y,z]}
 const [x,z]=look(Math.max(0,q),y)
 if(!depth)return [x,y,z]
 const t=look(Math.max(0,q),y,true),l=Math.hypot(...t)
 return [x+depth*t[1]/l,y,z-depth*t[0]/l]
}
/** The q at which the surface at height y has this half width. */
export function across(x,y){
 let a=0,b=1;for(let i=0;i<20;i++){const m=(a+b)/2;if(tail(m,y)[0]<x)a=m;else b=m}
 return (a+b)/2
}

/** Direction out of the body, for a tilt a little to all sides. */
export function outward(q,y,of=tail){
 const a=of(q-.0015,y),b=of(q+.0015,y),c=of(q,y-1.2),d=of(q,y+1.2)
 const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]]
 const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)
 return n.map(x=>x/l)
}
// Lines on that surface, traced from the photographs: q or half width, height.
const rows1=[[0,780],[.3,778],[.5,775],[.7,771],[.85,765],[.97,758],[1,756],[1.05,755]]
export const lampTop=q=>[spline(rows1,q)]
// The lower shoulder is wider than the rail above it. Follow the return
// in plan as well as in elevation, keeping the outer lens edge nearly
// upright in rear view while the side tapers into the quarter panel.
const rows2=[[-.1,723],[0,723],[.2,723],[.366,722],[.384,720],[.394,710],[.405,701],[.422,696],
 [.458,694],[.56,693],[.735,692],[.794,693],[.827,696],[.845,703],[.868,716],[.899,729],
 [.928,738],[.963,747],[.988,753.3],[1,756],[1.05,756]]
export const lampBottom=q=>[spline(rows2,q)]
