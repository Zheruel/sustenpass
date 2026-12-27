import {pos,face,add,mult} from './graphics.js'
import {hash,ridge,clearance,run,boundary} from './margin.js'
import {smooth} from './route.js'

// A rock seam is an oblique, clipped polyhedron built into the cut.
// The outer face recedes at the corners, leaving the neighbouring blocks
// visible through the fractures. Its back extends into the parent rock.
export function shard(batch,p,side,x,y,w,h,depth,id,tilt,shade=1){
 const n=depth>1?10:6
 const slope=(hash(id+1)-.5)*.32
 const start=batch.p.length/3
 for(let i=0;i<n;i++){
   const a=(i+.75*hash(id+28+i))*Math.PI*2/n
   const z=Math.cos(a)*w*(.58+.55*hash(id+6+i))
   const rise=h*Math.sin(a)*(.6+.5*hash(id+12+i))+tilt*z
   const bevel=.074+.155*hash(id+21+i)
   for(let j=0;j<3;j++){
     const inset=j===0?.60+.27*hash(id+43+i):j===1?1.:.88
     const lateral=x+depth*(j===0?.012+.052*hash(id+i+561):j===1?bevel:1)+slope*z*.3
     const v=pos(p,lateral*side,y+rise*inset,z*inset)
     batch.vertex(v,[-p.sn*-side,0,-p.c*side],p.s+z,v[1]-p.y,[shade,j===0?1:j===1?.966:.88,0])
   }
 }
 for(let i=0;i<n;i++){
   const a=start+i*3,b=start+((i+1)%n)*3
   if(i>0&&i<n-1)batch.indices.push(start,a,b)
   for(let j=0;j<2;j++)batch.indices.push(a+j,b+j,b+j+1,a+j,b+j+1,a+j+1)
 }
}
function tufts(batch,p,side,x,y,id){
 const blades=6+(id%5)
 for(let i=0;i<blades;i++){
   const t=id*59+i,f=(hash(t)-.5)*.37,l=(x-hash(t+28)*.075)*side
   const h=.053+hash(t+23)*.173
   const a=pos(p,l,y-.048,f),b=pos(p,l,y-.048,f+.015+hash(t+7)*.026)
   const tip=pos(p,l-side*hash(t+16)*h,y+h,f+(hash(t+12)-.5)*h)
   const g=.71+.44*hash(t+63)
   batch.tri(a,b,tip,[.31*g,.389*g,.118*g])
 }
}

// Gneiss breaks along its joints. Which block stands and which has fallen out
// comes from one map, 24 by 12 m (tools/crag.py), and the shader paints cracks,
// edges and stains from the same one: `where` tells both the place on it.
let map=null
export const quarry=bytes=>{map=new Uint8Array(bytes)}
const at_=(i,j)=>map[((j%120)+120)%120*240+((i%240)+240)%240]
function block(u,v){
 const x=u*10-.5,y=v*10-.5,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j
 return ((at_(i,j)*(1-f)+at_(i+1,j)*f)*(1-g)+(at_(i,j+1)*(1-f)+at_(i+1,j+1)*f)*g)/255*1.6-.8
}
// The joints lean one way here and another way there; now and then a new body
// of rock begins, so the tile never shows.
const wave=x=>{const i=Math.floor(x),w=x-i;return hash(i)+(hash(i+1)-hash(i))*w*w*(3-2*w)}
const where=(s,h,side)=>[s*(side<0?1:-1)+(wave(s*.021+side*7)-.35)*.55*h,h+30*wave(s*.0063+side*31)+5*wave(s*.037+side*3)]

// Heights of the face from the toe up, then over the shoulder into the slope.
const FACE=27,face0=Array.from({length:FACE},(_,j)=>j===0?-.12:Math.pow(j/(FACE-1),1.08)*.97),shoulder=[[1.02,.55],[1.01,1.3],[.9,2.7],[.52,4.3],[-.54,5.3]]
const plough=[[-.095,.055],[.0,.03],[.05,0],[.12,.012],[.2,.03],[.29,.04],[.38,.055],[.47,.05],[.56,.062],[.65,.07],[.74,.09],[.82,.11],[.89,.15],[.95,.22],[1,.36],[.985,.68],[.92,1.12],[.68,1.72],[.28,2.15],[-.62,2.6]]
const outline={true:plough,false:[...face0.map(u=>[u,0]),...shoulder]}
// How far the land stands behind the toe, by height, once per metre of road.
const rooms=new Map()
let behind=null
export const against=world=>{behind=world;rooms.clear();calmed.clear()}
const STEP=.2,DEEP=17
function roomAt(road,i,side){
 const k=i*2+(side<0?0:1);let a=rooms.get(k);if(a)return a
 const p=road.at(i,{}),e=p.width+clearance(i,side,false);a=new Float32Array(DEEP);let top=-1e3
 for(let j=0;j<DEEP;j++){const l=(e+j*STEP)*side;a[j]=top=Math.max(top,behind.land(p.x-p.sn*l,p.z+p.c*l)-p.y)}
 rooms.set(k,a);return a
}
// Averaged over five metres: a wall follows the slope, not every bump in it.
const calmed=new Map()
function calmRoom(road,i,side){
 const k=i*2+(side<0?0:1);let a=calmed.get(k);if(a)return a
 a=new Float32Array(DEEP);const own=roomAt(road,i,side),n=[-2,-1,0,1,2].map(d=>roomAt(road,Math.max(0,Math.min(road.end-1,i+d)),side))
 for(let j=0;j<DEEP;j++)a[j]=Math.max(own[j],n.reduce((v,b)=>v+b[j],0)/5)
 calmed.set(k,a);return a
}
function gapBehind(road,s,side,y){
 if(!behind)return 9
 const i=Math.floor(s),w=s-i,g=[9,9]
 for(let n=0;n<2;n++){const a=calmRoom(road,Math.min(i+n,road.end-1),side);let j=0;while(j<DEEP&&a[j]<y)j++;if(j<DEEP)g[n]=j?(j-1+(y-a[j-1])/(a[j]-a[j-1]))*STEP:0}
 return g[0]+(g[1]-g[0])*w
}
// A cut never stands higher than the hill it was blasted from: where the land
// falls away behind it, at the ends most of all, its crest comes down too.
function hill(road,s,side){
 if(!behind)return 99
 const i=Math.floor(s),w=s-i,top=j=>calmRoom(road,Math.max(0,Math.min(j,road.end-1)),side)[DEEP-1]
 return Math.max(.9,top(i)+(top(i+1)-top(i))*w+.35)
}
// Where masonry takes over, the rock comes down (or up) to its coping.
function meets(road,s,side){
 const i=Math.floor(s);let near=5,high=0
 for(let j=Math.max(0,i-5);j<=Math.min(road.end-1,i+5);j++)if(boundary(road,j,side)===3){const d=j<s?s-j-1:j-s;if(d<near){near=Math.max(0,d);high=road.data[14*j+(side<0?11:13)]}}
 return [smooth(0,5,near),high]
}
export function profile(road,p,side,snow,back=false){
 const s=p.s,i=Math.floor(s),key=side<0?'lh':'rh'
 const k=snow?5:4
 const end=boundary(road,i,side)!==k
 const station=end?i-.0001:s
 const v=back?1:run(road,station,side,k,snow?4:3)
 const edge=clearance(s,side,snow)
 const [free,coping]=snow||back?[1,0]:meets(road,s,side)
 const own=back?backHeight(road,s,side):(snow?Math.max(.12,p[key]):Math.min(Math.max(.12,p[key]),hill(road,s,side)))*v,ht=free<1?coping+.1+(own-coping-.1)*free:own
 const id=s+275*side,list=outline[snow]
 const crestBreak=(ridge(id*.33+4)-.5)*.81+(ridge(id*1.14)-.5)*.36
 // Long waves: a buttress here, a gully there, a fallen corner.
 const swell=ridge(id*.047+3)*.8+ridge(id*.09)*.2,peak=ridge(id*.071+9)
 const soft=[],uv=[];let far=0,hx=0,hy=0
 const pts=list.map(([u,x],j)=>{
   let calm=0
   const top=Math.max(0,u),scale=smooth(.08,.58,u)
   const grain=ridge(id*(snow?3.9:1.75)+j*83.12)-.5
   let y=u<0?Math.min(-.24,ht*u):ht*u,dx=x
   if(snow){
     // The blower bites in scoops, passes leave steps, the wind hangs a lip
     // over the top and warm days let whole pieces lean and slump.
     const bite=Math.abs(Math.sin(id*1.9+Math.sin(id*.31)*2.2)),pass=smooth(.42,.5,u)*(.05+.16*hash(Math.floor(id/19)))*smooth(.3,.7,ridge(id*.09))
     const slump=smooth(.68,.86,ridge(id*.083+41)),lip=smooth(.55,.85,ridge(id*.19+17))*(1-slump)
     const crest=(ridge(id*.23)-.5)*.5+(ridge(id*.619)-.5)*.32+(ridge(id*2.9)-.5)*.16
     dx+=.05*grain+scale*(.1*bite+pass+.34*ridge(id*.31))+slump*top*top*(1.25+.5*grain)-lip*.3*smooth(.72,.96,u)*(1-smooth(.985,1.0,u)*.2)*Math.max(0,1-x)
     dx+=.05*(ridge(id*.9+y*5.1)-.5)*scale+.092*(1-smooth(.01,.058,u))
     if(u<.75)dx=Math.max(.006,dx)
     y+=v*(top*(crest-slump*.62*Math.min(1,ht*.55)+.18*lip)+grain*.035)
   }else{
     // How far along the surface, not how high: nothing stretches over the shoulder.
     const lx=x+swell*.7*(.25+.75*top);far+=j?Math.hypot(lx-hx,y-hy):y;hx=lx;hy=y
     const m=where(s,far,side),rock=-.88*block(m[0],m[1]);uv.push([m[0]/24,-m[1]/12,far])
     // From the foot, which physics knows, the wall leans back in a straight
     // line. A curve there bends every crack that runs down to the road.
     // Continuous, oblique planes, tied into the existing row of rock.
     // Keep the toe on the collision line and let the upper face break back.
     const along=id+y*(.33-.58*peak)+1.4*(swell-.5)
     const joint=ridge(along*.54-y*.28)+.53*ridge(along*.27+y*.72+3)
     // Oblique slabs terminate at a shared fault. Only displace
     // above the toe, within the measured clearance behind this cut.
     const fault=smooth(.41,.59,ridge(id*.17+y*.052+5))
     const bedding=ridge(id*.116-y*.85+fault*.5)
     const shoulder=ridge(along*.142-y*.103+2.17)-.5
     const ledge=smooth(.15,.83,y)*(.46-joint*.56+.39*(bedding-.5)+.78*shoulder)
     const lean=Math.max(0,.24*y),face=u<.004?0:1
     y+=v*(.12+.88*free)*(top*((peak-.35)*1.15*Math.min(1,ht*.3)+(ridge(id*.51)-.5)*.5)+grain*.05*top+(1.04*crestBreak+.68*(fault-.5)+.89*shoulder)*smooth(.4,1,top)*Math.min(1,ht*.31))
     // The land stands close behind (tools/room.mjs): bend towards that limit.
     const form=.22+swell*.7*(.25+.75*top)+top*top*.2*Math.min(1.6,ht*.3),room=back?.2+.8*top:.4+1.25*top
     const bend=set=>v*Math.sign(set)*room*(1-Math.exp(-Math.abs(set)/room))
     const mass=bend(face*(form+ledge))
     dx+=bend(face*(form+rock+ledge))
     calm=mass-(dx-x)
     if(u>=1)dx+=.18+.2*grain
     else if(u>.02)dx=Math.min(dx,Math.max(.004,gapBehind(road,s,side,y)-.1-(back?.6:0)))
     if(u<1)dx=Math.max(.004,Math.min(dx,lean+.004))
   }
   if(u<0)y=Math.min(-.38,y)
   const l=p.width+edge+dx+(1-v)*.37+(back?.6:0)
   if(!snow)soft.push(pos(p,(l+calm)*side,y-.161*(1-v)))
   return pos(p,l*side,y-.161*(1-v))
 })
 // The large shape alone: the shader adds the blocks to its normals.
 pts.soft=snow?pts:soft;pts.uv=uv;return pts
}
function backHeight(road,s,side){
 const j=side<0?0:1,i=Math.floor(s)*2+j
 const h=(road.shoulder[i]+(road.shoulder[i+2]-road.shoulder[i])*(s%1))/16
 return smooth(2.84,4.41,h)*Math.min(11.9,h+.18)
}
const ICE=false // it is July
/** A spike of ice, hanging. */
function icicle(batch,at,len,r,id){
 const n=5,a0=hash(id)*6,start=batch.p.length/3,bend=(hash(id+2)-.5)*.05
 for(const [t,k] of [[0,1.25],[.22,.7],[.6,.38]])for(let i=0;i<n;i++){const a=a0+i*6.283/n;batch.vertex([at[0]+Math.cos(a)*r*k+bend*t,at[1]-len*t,at[2]+Math.sin(a)*r*k],[Math.cos(a),.1,Math.sin(a)],at[0],2,[1,1,1])}
 const tip=batch.vertex([at[0]+bend,at[1]-len,at[2]],[0,-1,0],at[0],2,[1,1,1])
 for(let j=0;j<2;j++)for(let i=0;i<n;i++){const a=start+j*n+i,b=start+j*n+(i+1)%n;batch.indices.push(a,b,b+n,a,b+n,a+n)}
 for(let i=0;i<n;i++)batch.indices.push(start+2*n+i,start+2*n+(i+1)%n,tip)
}
export function escarpment(bs,side,p,q,road,snow,back=false){
 const batch=bs[snow?4:3],list=outline[!!snow]
 const tag=(side===1?'rightRow':'leftRow')+(back?'back':'')
 const count=snow?6:5,k=list.length
 let cache=batch[tag]
 for(let step=0;step<=count;step++){
   const r=step===0?p:step===count?q:road.at(p.s+step/count)
   if(cache?.s===r.s)continue
   const pts=cache?.next&&Math.abs(cache.next.s-r.s)<1e-4?cache.next.pts:profile(road,r,side,snow,back),start=batch.p.length/3
   const prev=cache&&Math.abs(cache.s-r.s+1/count)<1e-4?cache:null
   const to=road.at(r.s+1/count),ahead=profile(road,to,side,snow,back)
   for(let j=0;j<k;j++){
     const w=snow?1:3,a=(prev?.pts||pts).soft[j],n=face(a,ahead.soft[j],add(a,add(pts.soft[Math.min(j+w,k-1)],pts.soft[Math.max(0,j-w)],-1)))
     if(snow)batch.vertex(pts[j],mult(n,-side),r.s,list[j][0],[1,1,1])
     else batch.vertex(pts[j],mult(n,-side),pts.uv[j][0],pts.uv[j][1],[j<FACE?1:1+list[j][1],pts.uv[j][2],side])
     if(j&&prev){
       const a=prev.start+j,b=start+j
       batch.indices.push(a-1,a,b,b,b-1,a-1)
     }
   }
   // Far away one column a metre and every third row will do.
   const whole=!snow&&Math.abs(r.s-Math.round(r.s))<1e-4,last=whole?null:cache?.metre
   if(whole&&prev?.metre!==undefined){
     let lo=0
     for(let j=1;j<k;j++)if(j%3===0||j>=FACE-1){const A=prev.metre;(batch.coarse||=[]).push(A+lo,start+lo,start+j,start+j,A+j,A+lo);lo=j}
   }
   cache={start,s:r.s,pts,next:{s:to.s,pts:ahead},metre:whole?start:prev?last:undefined}
 }
 batch[tag]=cache
 const id=side*41141+p.s*159
 const level=run(road,p.s+.5,side,snow?5:4,snow?4:3)
 const h=back?Math.min(backHeight(road,p.s,side),backHeight(road,q.s,side)):(side<0?p.lh:p.rh)*level
 if(h<.24)return
 if(!snow){
   // Grass holds on where a ledge is deep enough.
   const at=road.at(p.s+.5),pts=profile(road,at,side,false,back)
   for(let j=5;j<k-3;j++){
     const seed=id+j*31,a=pts[j-1],b=pts[j],deep=Math.hypot(b[0]-a[0],b[2]-a[2]),rise=b[1]-a[1]
     if(deep<.12||rise>deep*1.6||p.y>1830||hash(seed)<.4)continue
     const offset=Math.hypot(b[0]-at.x,b[2]-at.z)
     tufts(bs[0],at,side,offset,b[1]-at.y-at.bank*side*offset,seed)
   }
 }
 // Meltwater freezes under the ledges at night, high up and out of the sun.
 if(ICE&&!snow&&!back&&p.y>1560&&h>1.7){
  const cold=smooth(1560,1900,p.y)*smooth(.52,.8,ridge(p.s*.061+side*7+5))
  if(cold>.05){
   // They hang from the mesh itself, between two of its columns, and only
   // where the row below stands further back.
   const cols=Array.from({length:6},(_,i)=>{const r=road.at(p.s+i/5),pts=profile(road,r,side,false);return {pts,out:pts.map(v=>side*(-r.sn*(v[0]-r.x)+r.c*(v[2]-r.z)))}})
   for(let j=8;j<FACE+1;j++){
    const seed=id+j*77;if(hash(seed+3)>cold*.7)continue
    for(let i=0;i<9;i++){
     const x=hash(seed+i*5)*4.999,c=Math.floor(x),g=x-c,A=cols[c],B=cols[c+1],mid=(u,v)=>u+(v-u)*g
     if(mid(A.out[j-1],B.out[j-1])-mid(A.out[j],B.out[j])<.045)continue
     const q=A.pts[j].map((v,n)=>mid(v,B.pts[j][n])),len=(.12+Math.pow(hash(seed+i*3),2)*.95)*(.5+.5*cold);if(q[1]-p.y<1.2)continue
     icicle(bs[4],[q[0]-side*p.sn*.02,q[1]+.03,q[2]+side*p.c*.02],Math.min(len,q[1]-p.y-.5),.012+len*.021,seed+i)
    }
   }
  }
 }
 if(back)return
 // What falls gathers below a loose spot; most of the foot is swept clean.
 const heap=smooth(.52,.86,ridge(p.s*.105+side*7)),countLoose=snow?9:Math.floor(1+9*heap)
 for(let j=0;j<countLoose;j++){
   const seed=id+11*j
   if(hash(seed+14)<(snow?.32:.84-.79*heap))continue
   const a=road.at(p.s+hash(seed+35)),size=.017+Math.pow(hash(seed+13),2)*(snow?.14:.144)
   const x=a.width+clearance(a.s,side,snow)-.034-hash(seed+12)*.187
   if(snow&&j<2&&level>.75&&hash(seed+18)>.69){
     const point=profile(road,a,side,true)[13]
     const peak=Math.hypot(point[0]-a.x,point[2]-a.z)-.018
     const top=point[1]-a.y-peak*side*a.bank
     shard(bs[4],a,side,peak,top-.073,.11+size,.069+size*.37,.156,seed,.165,1)
   }
   if(snow){
     const melt=hash(seed+777)
     if(melt<.55||ridge(p.s*.39+side*12)<.31)continue
     const f=(melt-.55)*2.22
     shard(bs[4],a,side,x-.18*hash(seed+188),-.019,size*(1.04+f),size*(.19+.54*f*f),size*1.57,seed,.038,.87)
     continue
   }
   const chip=size*(j<3?1:.45)
   shard(bs[8],a,side,x,-.026+chip*.19,chip*1.26,chip*.78,chip*1.57,seed,.132,.66+hash(seed+19)*.346)
 }
}

