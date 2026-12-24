import {Batch,add,mult,obox,rand} from './graphics.js'
import {elevation,plan} from './elevation.js'
import {beam,encode,roofs} from './joinery.js'
import {shopFittings} from './dairyShop.js'
import {dairyBanners} from './dairyFlags.js'

// The workshop is on the other side of the Steinwasser from the hotel.
// Work in the north elevation, with the uphill end on the left.
const old=[.326,.24,.164],dark=[.183,.138,.101],timber=[.238,.155,.095]
const slate=[.328,.329,.333],iron=encode(18,[.204,.206,.212])
const granite=[.443,.442,.398],mortar=[.267,.257,.231]
export const floorLevel=.962
const edge=-4.156,corner=20.53,landing=10.947

function sign(b,at){
 // Raised, sawn letters. The ridge runs slightly obliquely to the wall.
 const A=[[0,0,.5,1,1,0],[.205,.412,.795,.412]]
 const letters={
  A,L:[[0,1,0,0,1,0]],
  P:[[0,0,0,1,.764,1,1,.86,1,.628,.764,.495,0,.495]],
  K:[[0,1,0,0],[1,1,0,.426],[.374,.641,1,0]],
  Ä:[...A,[.234,1.108,.234,1.166],[.766,1.108,.766,1.166]],
  S:[[.95,.918,.773,1,.197,1,0,.866,0,.606,.943,.399,1,.298,1,.125,.819,0,.186,0,0,.088]],
  E:[[1,1,0,1,0,0,1,0],[0,.51,.813,.51]],
  R:[[0,0,0,1,.764,1,1,.86,1,.628,.764,.495,0,.495],[.49,.495,1,0]],
  I:[[.5,1,.5,0],[.219,1,.781,1],[.219,0,.781,0]]
 }
 const gold=[.953,.735,.224]
 for(const [i,ch] of [...'ALPKÄSEREI'].entries()){
  const pt=(x,y)=>{
   const u=3.128+i*1.487+1.064*x,h=1.778+y*2.424
   return at(u,6.854-(5.052-h)*.473+.087,h+.0157*u)
  }
  for(const path of letters[ch])for(let j=2;j<path.length;j+=2){
    const a=pt(path[j-2],path[j-1]),end=pt(path[j],path[j+1])
    const axis=add(end,a,-1),offset=mult(axis,.061/Math.hypot(...axis))
    beam(b,add(a,offset,-1),add(end,offset),.14,.108,gold)
  }
 }
}

function apron(stage,b,f,frame,block,trim){
 const {at}=frame,y=floorLevel,rng=rand(29213)
 const land=(x,v)=>{
  const [u,h,z]=at(x,0,v)
  return stage.world.land(u,z)-h
 }
 const slab=encode(16,[.531,.521,.49]),footprint=new Batch()
 function border(x0,z0,x1,z1){
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.374)
  for(let j=0;j<=n;j++){
   const u=x0+(x1-x0)*j/n,v=z0+(z1-z0)*j/n
   const [x,,z]=at(u,0,v)
   stage.world.mark(x,z,.221,'house',Math.max(.5,y-land(u,v)+.336))
  }
 }
 function paving(x0,z0,x1,z1){
  const nx=Math.ceil((x1-x0)/1.467),nz=Math.ceil((z1-z0)/1.159)
  const dx=(x1-x0)/nx,dz=(z1-z0)/nz
  footprint.quad(at(x0,y,z0),at(x1,y,z0),at(x1,y,z1),at(x0,y,z1))
  block(mortar,(x0+x1)*.5,y-1.487,(z0+z1)*.5,x1-x0,2.911,z1-z0)
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   block(encode(16,mult(granite,.981+rng()*.148)),x0+(i+.5)*dx,y-.038,z0+(j+.5)*dz,dx-.006,.076,dz-.006)
  }
 }
 paving(4.752,-1.681,corner,.012)
 paving(landing,edge,corner,-1.681)
 stage.meadow.exclude(footprint.geom())
 border(4.842,-1.602,landing,-1.602)
 border(landing+.052,-1.602,landing+.052,edge)
 border(landing,edge,corner,edge)
 border(corner,edge,corner,-1.773)
 function blocks(x0,z0,x1,z1){
  const length=Math.hypot(x1-x0,z1-z0),du=(x1-x0)/length,dv=(z1-z0)/length
  for(let row=0;row<8;row++){
   const h=.271
   for(let u=0;u<length;){
    let end=u+.288+rng()*.539
    if(end>length-.165)end=length
    const m=(u+end)*.5
    const c=encode(16,mult(granite,.688+rng()*.557))
    const height=y-.113-row*h
    const x=x0+m*du,z=z0+m*dv,off=.042+rng()*.063
    if(height>land(x,z)-.151){
     const d=end-u-.015
     block(c,x+dv*off,height-h*.5,z-du*off,du?d:.206,h-.013,dv?d:.206)
    }
    u=end
   }
  }
 }
 blocks(landing-.061,edge,corner+.084,edge)
 blocks(4.752,-1.681,landing,-1.681)
 blocks(corner,edge,corner,-1.69)
 blocks(landing,-1.681,landing,edge)
 block(slab,(corner+landing)*.5,y-.063,edge-.036,corner-landing+.16,.118,.414)
 for(const x of [landing+.094,corner-.072]){
  block(slab,x,y-.078,-2.899,.31,.141,2.529)
  for(const z of [-3.771,-2.768,-1.785]){
   block(old,x,y+.424,z,.107,.846,.112)
   for(const h of [.142,.66])trim(iron,x+.051,y+h,z,.021,.042,.062)
  }
  for(const h of [.385,.732])block(old,x,y+h,-2.758,.061,.118,2.248)
 }
 // On the low side a stair drops to the path from the bridge.
 const n=13,tread=.291,start=corner
 const end=start+tread*n,foot=land(end,-.997),rise=(y-foot)/n
 for(let j=0;j<n;j++){
  const u=start+(j+.5)*tread,top=y-j*rise
  block(encode(16,mult(granite,.942+.12*rng())),u,top-.666,-.847,tread,1.332,1.665)
  trim(slab,u+.017,top-.026,-.846,tread+.021,.056,1.712)
 }
 border(corner,-1.478,end,-1.478);border(end,-1.478,end,-.072)
 for(const j of [0,4,8,12]){
  const u=start+(j+.416)*tread
  block(old,u,y-j*rise+.437,-1.629,.104,.96,.106)
 }
 for(const d of [.429,.96])beam(b,at(start,y+d,-1.624),at(end,foot+d,-1.624),.119,.09,old)
}

function workroom(side){
 const east=side(3)
 for(const m of [1.971,4.632,7.597])east.sash(m,2.448,1.353,1.023,2,3,false,old)
 east.sash(5.031,4.456,1.277,1.179,2,3,true,old)
 for(const j of [11,12]){
  const e=side(j)
  const x=j===11?1.438:3.71
  e.sash(j===11?3.645:1.425,1.161,1.345,1.126,2,3,false,old)
  e.sash(x,3.994,1.05,1.153,1,3,true,old)
  if(j===12)e.door(3.616,-.167,1.243,2.216,true,old)
 }
 const rear=side(9)
 for(const u of [1.637,4.876,8.068])rear.sash(u,1.437,1.418,1.045,2,3)
 for(const u of [.25,rear.w-.218])rear.spout(u,.046,3.475,1.52)
 const wing=side(2)
 wing.sash(1.385,1.804,1.211,.881,2,3)
 wing.sash(3.427,1.977,.854,.712)
 const utility=side(10)
 utility.door(2.461,.636,1.857,2.01)
 utility.sash(5.56,1.447,1.031,.714)
 side(0).door(3.576,-.172,1.313,2.14,true)
 side(1).sash(3.471,1.038,1.861,.947,3,3)
}

export function dairy(stage,b,f,p,sections,shade,verts,roof){
 const rng=rand(10992)
 const frame=plan(p[1],sections[4])
 const {at,across,inward}=frame
 const side=i=>elevation(b,f,p,sections[i],shade,rng)
 const solid=batch=>(c,x,y,z,w,h,d)=>obox(batch,at(x,y,z),mult(across,w/2),[0,h/2,0],mult(inward,d/2),c)
 const block=solid(b),trim=solid(f)
 const e=side(4)
 const level=floorLevel
 for(const x of [.21,3.012,6.923,10.718,14.392,18.149,19.86]){
  e.post(x,Math.max(1.013,1.542-x*.103),4.085,.168,.143,timber)
  beam(b,e.point(x,3.231,.099),e.point(x,3.8,1.163),.134,.14,dark)
 }
 e.door(2.016,1.401,1.136,1.983,false,old)
 e.door(12.752,level+.017,1.137,2.142,true,timber)
 for(const m of [5.127,8.486,10.01,15.371,17.031])e.sash(m,1.913,m<6?1.558:1.205,1.029,2,1,false,old,false)
 e.box(timber,10.232,3.608,1.166,20.984,.183,.182)
 e.box(dark,10.232,3.247,.079,20.712,.136,.178)
 e.spout(11.286,.925,3.462,1.631)
 e.spout(19.757,.927,3.478,1.558)
 workroom(side)
 roofs(b,p,verts,roof,slate)
 block(iron,15.672,6.639,6.038,.737,.931,.826)
 block(timber,15.672,7.131,6.038,1.062,.137,1.124)
 block(iron,15.672,7.212,6.038,1.093,.055,1.146)
 sign(b,at)
 apron(stage,b,f,frame,block,trim)
 shopFittings(b,f,frame,block,trim,level)
 dairyBanners(stage,b,f,frame,block,trim,level)
 const cladding=encode(10,[.286,.192,.136])
 return {roof:encode(3,slate),wall:()=>cladding,offset:-.58}
}
