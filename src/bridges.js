import {Batch,face,mult,pos,shader} from './graphics.js'
import {hash} from './margin.js'
import {mix} from './route.js'

// Sustenstrasse BE 15.8, figs. 7–8. The major crossings on the west
// ramp have three concrete vaults faced in cut stone. Fit the openings
// to the watercourses in the survey, not the midpoint of the road deck.
// Each tuple is centre station, half-span and rise, in metres.
export const vaults=new Map([
 [81,[[86.6,1.42,.83]]],
 [1467,[[1475.2,4.52,3.54]]],
 [1557,[[1560.6,2.4,1.43]]],
 [2321,[[2331.6,5.77,5.2],[2347.3,7.88,7.1],[2366.3,8.64,7.32]]],
 [3589,[[3594,3.82,3.61]]],
 [3860,[[3869.1,4.43,4.11],[3881.3,5.95,5.5],[3894.7,5.55,5.25]]],
 [4575,[[4583.3,3.23,2.72],[4592,3.98,3.58],[4600.65,3.31,2.91]]],
 [4901,[[4909,3.43,3.42],[4918.4,4.45,4.17],[4928.5,4,3.73]]],
 [5717,[[5728.4,5.7,4.6],[5743.6,7.49,6.94],[5760.4,7.15,5.4]]],
 [8240,[[8243,2.44,1.62]]],
 [10612,[[10627.7,4.69,2.77]]],
 [11337,[[11345.4,4.88,2.62]]],
 [13864,[[13877.1,6.76,5.82]]],
 [13911,[[13917.8,5.24,4.7]]]
])

// The form boards run across the vault. Mineral deposits follow the
// curve from a leaking deck joint, submerging parts of the old grain.
const soffit=`
 uniform sampler2D concrete,concreteN,rock;
 void main(){
   vec3 n=normalize(vN);
   if(dot(cameraPosition-vP,n)<0.)n=-n;
   float away=distance(vP,cameraPosition),d=distance(vP,cameraPosition+lodShift);
   vec2 arc=vUV*vec2(2.63,2.24);
   float stone=texture2D(rock,arc*.81).g;
   float speck=texture2D(concrete,arc*.513).g;
   vec2 bump=texture2D(concreteN,arc*.51).xy*2.-1.;
   float seam=abs(fract(arc.x*6.86+.028*(stone-.5))-.5);
   float board=smoothstep(.016,.095,seam);
   float form=fb(vec2(arc.x*21.,arc.y*.749))*.261+.739;
   // Long runs of water with narrow, brighter calcium-rich borders.
   float warp=fb(vP.xz*.281+vec2(.187,.644)*vP.y);
   float track=arc.y+.21*(fb(arc*.452)-.5)+.074*(stone-.34)+.24*(warp-.5);
   float lime=.57*fb(vec2(track*1.03,arc.x*.156))+.23*fb(vec2(track*3.84,arc.x*.26));
   lime+=.17*fb(vec2(track*11.1,arc.x*.41))+.42*(speck-.41)+.23*(stone-.4)+.213*(warp-.59);
   float rainwash=.73*smoothstep(.17,.61,lime),calcium=smoothstep(.49,.855,lime);
   vec3 dry=vec3(.336,.333,.301)*form*(.73+.63*speck+.51*(stone-.33));
   vec3 stained=mix(vec3(.118,.118,.089),vec3(.463,.479,.433),calcium)*(.491+.956*stone);
   vec3 base=mix(dry,stained,rainwash)*(1.-.135*(1.-board)*(1.-smoothstep(8.,39.,d)));
   vec3 b=normalize(n+vec3(bump.x,.14,bump.y)*.354);
   float visible=shadeAt(vP,n);
   vec3 ambient=skyTint*vec3(.48,.518,.532)+.15*sunTint;
   vec3 finish=base*vC*(ambient+sunTone()*visible*sqrt(max(0.,dot(b,sun))));
   gl_FragColor=vec4(fogged(finish,vP,away),1.);
 }`

const ashlar=[.872,.883,.856],rim=[1.06,1.063,1.053],concrete=[1.01,1.02,1.04]
const width=.751,top=-.056
const project=(p,h,side,z=0)=>pos(p,side*(p.width+width+z),h)
const damp=h=>Math.max(.45,1.03+.043*h)

// UVs for the courses run through the spandrels, the pier and the next
// spandrel. Following every metre of the bend keeps the deck watertight.
function faceStrip(batch,p,q,h,k,side){
 const a=project(p,h,side),b=project(q,k,side),c=project(q,top,side),d=project(p,top,side)
 const n=face(a,b,d)
 const i=batch.vertex(a,n,p.s*.81,18+h*.82,mult(ashlar,damp(h)))
 batch.vertex(b,n,q.s*.81,18+k*.82,mult(ashlar,damp(k)))
 batch.vertex(c,n,q.s*.81,18+top*.82,ashlar)
 batch.vertex(d,n,p.s*.81,18+top*.82,ashlar)
 batch.indices.push(i,i+1,i+2,i,i+2,i+3)
}

// A cast soffit stretches from one arch ring to the other. The daylight
// reaching it falls away on both sides of the centre of the passage.
function intrados(batch,p,q,h,k,u,v){
 const along=[-1,-.93,-.72,0,.72,.93,1]
 for(let j=0;j<along.length;j++){
   const r=along[j],a=project(p,h,r),b=project(q,k,r)
   const n=face(a,b,project(p,h,r-.1))
   const t=.627+.408*Math.abs(r)**3
   const i=batch.vertex(a,n,u,r*2,mult(concrete,t*damp(h)))
   batch.vertex(b,n,v,r*2,mult(concrete,t*damp(k)))
   if(j)batch.join(i-2,2)
 }
}

// Each voussoir has its own radial joints, a worn arris, a dark bed
// and a slightly proud split face. Increase the central keystone.
function voussoir(batch,road,side,point,from,to,thick,seed,key){
 const depth=.031+.035*hash(seed+8)+(key?.024:0)
 const hue=hash(seed+2),colour=mult([1.051,.998+.084*hue,.935+.141*hue],.773+.312*hash(seed))
 const first=batch.p.length/3
 for(const [shift,inset,out] of [[0,0,-.013],[.017,.009,depth-.012],[.051,.023,depth]]){
   for(const [a,r] of [[shift,inset],[1-shift,inset],[1-shift,thick-inset],[shift,thick-inset]]){
     const height=r+(r>.1&&key?.077:0)
     const [s,y]=point(mix(from,to,a),height)
     const p=road.at(s)
     const id=batch.vertex(project(p,y,side,out),[0,1,0],s,17+y,out<0?mult(colour,.48):colour)
     if(id>=first+4){
       const end=(id-first)%4===3?id-3:id+1
       batch.indices.push(id-4,end-4,id,id,end-4,end)
     }
   }
 }
 batch.indices.push(first+8,first+9,first+10,first+8,first+10,first+11)
}

function arch(parts,road,[s,w,rise],bottom){
 const {body,frame,barrel}=parts
 const thick=.216+Math.min(.368,.047*w)
 const crown=-thick-.313,spring=crown-rise
 const arc=(angle,r)=>{
   const x=-Math.cos(angle),y=Math.sin(angle)
   const d=r/Math.hypot(x/w,y/rise)
   return [s+w*x+d*x/w,spring+rise*y+d*y/rise]
 }
 const length=.5*Math.PI*(w+rise)
 const blocks=2*Math.ceil(length/(.52+.012*w))+1
 let before=0,p=road.at(s-w),h=spring,u=0
 for(let j=0;j<blocks;j++){
   const offset=(j===blocks-1||j===(blocks>>1))?0:.38*(hash(Math.round(s*114)+j)-.5)
   const t=(j+1+offset)*Math.PI/blocks
   const [station,k]=arc(t,0),q=road.at(station),v=u+Math.hypot(p.s-q.s,h-k)*.38
   for(const side of [-1,1]){
     faceStrip(body,p,q,h,k,side)
     voussoir(frame,road,side,arc,before,t,thick,Math.floor(s*33)+j+side*781,j===(blocks-1)/2)
   }
   intrados(barrel,p,q,h,k,u,v)
   p=q;h=k;u=v;before=t
 }
 for(const dir of [-1,1]){
   const at=road.at(s+w*dir)
   intrados(barrel,at,at,bottom,spring,bottom*.4,spring*.4)
   const upright=(height,r)=>[at.s+dir*r,height]
   for(let j=0;spring-j*.413>bottom;j++)for(const side of [-1,1]){
     const y=spring-j*.413
     voussoir(frame,road,side,upright,y-.413,y,thick,Math.round(s*71)+j+side*719,false)
   }
 }
}

function pier(batch,road,a,b,bottom){
 let p=road.at(a)
 while(p.s<b-.0001){
   const q=road.at(Math.min(b,Math.floor(p.s)+1))
   for(const side of [-1,1])faceStrip(batch,p,q,bottom,bottom,side)
   p=q
 }
}

// Granite spouts just below the kerb, backed by recessed weep holes.
function spout(batch,road,s,side,y){
 const p=road.at(s)
 const plane=(w,h,depth)=>[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,z])=>
   pos(p,side*(p.width+width+depth),y+z,x))
 const lip=plane(.111,.087,.135),outer=plane(.131,.102,-.017)
 const mouth=plane(.068,.043,.135),inside=plane(.065,.04,.031)
 const shade=[.43,.451,.469],dark=[.054,.058,.068]
 for(let j=0;j<4;j++){
   const k=(j+1)%4
   batch.quad(outer[j],outer[k],lip[k],lip[j],j===2?ashlar:shade)
   batch.quad(lip[j],lip[k],mouth[k],mouth[j],rim)
   batch.quad(mouth[j],mouth[k],inside[k],inside[j],shade)
 }
 batch.quad(...inside,dark)
}

export function crossing(road,start,end){
 const parts={body:new Batch(),barrel:new Batch(),frame:new Batch()}
 // The foundation must stay buried even beneath a steep stream bed.
 const spans=vaults.get(start),bottom=-Math.max(...spans.map(a=>a[2]))-10
 let s=start-1
 for(const opening of spans){
   const [centre,w]=opening
   pier(parts.body,road,s,centre-w,bottom)
   arch(parts,road,opening,bottom)
   s=centre+w
 }
 pier(parts.body,road,s,end+1,bottom)
 // Only bore the broad spandrels, leaving the rings and keys intact.
 for(let s=start+2.2;s<end-1.6;s+=3.8){
   if(spans.some(([m,w,r])=>Math.abs(s-m)<w+.3&&(Math.abs(s-m)<w*.78||r<1.6)))continue
   for(const side of [-1,1])spout(parts.frame,road,s,side,-.447)
 }
 // A closed return on each bank and a narrow drip below the kerb.
 for(const s of [start-1,end+1]){
   const p=road.at(s)
   parts.body.quad(project(p,bottom,-1),project(p,bottom,1),project(p,top,1),project(p,top,-1),ashlar,6,13)
 }
 for(let s=start-1;s<=end;s++){
   const p=road.at(s),q=road.at(s+1)
   for(const side of [-1,1]){
     const point=(p,x,h)=>pos(p,side*(p.width+x),h)
     const band=[[.274,-.173],[.274,.053],[.292,.075],[.793,.075],[.822,.05],[.822,-.109],[.74,-.139]]
     for(let i=1;i<band.length;i++){
       const a=band[i-1],b=band[i]
       parts.frame.quad(point(p,...a),point(q,...a),point(q,...b),point(p,...b),rim,1,.29,s,1.)
     }
   }
 }
 return parts
}

export function bridges(stage){
 const vault=shader(stage.u,soffit)
 for(const [a,b,type] of stage.road.spans){
   if(type!=='Bruecke')continue
   const {body,frame,barrel}=crossing(stage.road,a,b)
   for(const [batch,mat] of [[body,stage.solids[10]],[barrel,vault],[frame,stage.solids[9]]]){
     const mesh=batch.mesh(mat,stage.scene)
     const {center,radius}=mesh.geometry.boundingSphere
     stage.chunk(mesh,center,radius,1480)
   }
 }
}
