import {Batch,rand,mult} from './graphics.js'
import {beam,encode,firewood} from './joinery.js'
import {furniture} from './cafe.js'

const timber=[.281,.181,.116],stain=[.192,.134,.097],oak=[.38,.256,.139]
const zinc=encode(18,[.353,.371,.366]),iron=encode(18,[.123,.133,.137])
const limestone=[.531,.512,.458],grout=encode(16,[.326,.297,.258])
const slate=encode(3,[.368,.289,.269])
const x0=11.941,x1=16.391,x2=20.218,front=-2.119,back=4.36
const lower=.209,upper=.546,stepLeft=9.365,stepRight=11.699,first=-1.52,last=2.536,top=1.204

function stepsAndPorch(b,f,at,solid,trim,ground,dab){
 const count=13,tread=(last-first)/count
 const bottom=Math.min(ground(stepLeft,first),ground(stepRight,first))-.016
 const mid=(stepLeft+stepRight)*.5,width=stepRight-stepLeft
 const rise=(top-bottom)/count,y=i=>bottom+rise*i
 const z=i=>first+tread*i
 const rng=rand(110911)
 for(let i=0;i<count;i++){
  const h=y(i+1),m=z(i+.5)
  solid(grout,mid,(h-1.42)*.5,m,width,h+1.231,tread+.006)
  solid(encode(16,mult(limestone,.911+rng()*.16)),mid,h-.096,m-.015,width+.092,.192,tread+.029)
  trim(grout,mid,h-.066,z(i)-.03,width+.084,.018,.018)
 }
 solid(grout,mid,(top-1.027)*.5,(last+back)*.5,width,top+.95,back-last)
 solid(encode(16,limestone),mid,top-.046,(last+back)*.5,width+.013,.092,back-last)
 // Posts are dowelled through the granite treads into the cheek wall.
 const rail=stepRight-.129
 const hand=(i,h)=>at(rail,y(i+.5)+h,z(i))
 for(const i of [.5,3.5,6.5,9.5,12.5]){
  solid(iron,rail,y(i+.5)+.478,z(i),.031,.991,.031)
  trim(zinc,rail,y(i+.5)+.031,z(i),.083,.062,.083)
 }
 for(const h of [.499,.948]){
  beam(b,hand(-.31,h),hand(12.5,h),.042,.045,iron)
  beam(b,hand(12.5,h),at(rail,top+h,4.234),.042,.045,iron)
 }
 solid(iron,rail,top+.471,3.979,.033,.966,.033)
 const right=13.628,left=7.277,low=-1.108,high=4.289
 const height=v=>2.124+(v-low)*.386
 const roof=(x,v,h=0)=>at(x,height(v)+h,v)
 const w=right-left,d=Math.hypot(high-low,height(high)-height(low)),center=(right+left)*.5
 b.quad(roof(left,high),roof(right,high),roof(right,low),roof(left,low),slate,w,d)
 for(let i=0;i<=9;i++){
  const x=left+.051+(w-.102)*i/9
  beam(b,roof(x,low,-.089),roof(x,high,-.089),.114,.193,timber)
 }
 for(const [x,start] of [[left,-.037],[right,high]]){
  beam(b,roof(x,low,-.086),roof(x,start,-.086),.064,.207,oak)
  beam(f,roof(x,low,.003),roof(x,start,.003),.07,.041,zinc)
 }
 solid(stain,center,height(low)-.105,low,w+.18,.224,.103)
 solid(zinc,center,height(low)-.036,low-.097,w+.277,.129,.135)
 for(let x=left+.126;x<=right;x+=.683)trim(iron,x,height(low)-.074,low-.118,.026,.137,.137)
 const post=-.527,bearing=height(post)-.271
 solid(timber,center,bearing,post,w+.153,.219,.249)
 for(const x of [7.39,11.816,13.338]){
  const y0=x>=x0?lower:ground(x,post)
  solid(stain,x,(bearing+y0)*.5,post,.165,bearing-y0+.083,.176)
  solid(iron,x,y0+.096,post,.203,.219,.216)
  for(const s of [-1,1])if(x+s*.696>left&&x+s*.696<right)
   beam(b,at(x,bearing-.695,post),at(x+.693*s,bearing-.085,post),.103,.122,timber)
  if(x>9)beam(b,at(x,bearing-.554,post),roof(x,post+.881,-.17),.099,.129,timber)
  dab(x,post,.361,.346,.75)
 }
 const spout=13.47
 beam(b,at(spout,height(low),low-.095),at(spout,1.638,post-.115),.086,.092,zinc)
 solid(zinc,spout,(1.646+lower)*.5,post-.115,.086,1.646-lower,.094)
 for(const h of [.573,1.525])trim(iron,spout-.043,h,post-.113,.206,.039,.116)
 // Enclosed storage beneath the higher dining room, next to the stairs.
 solid(stain,12.639,1.401,3.623,1.871,2.411,1.329)
 for(let i=0;i<2;i++){
  const x=12.19+i*.821
  solid([.382,.098,.064],x,1.286,2.924,.794,2.13,.098)
  for(let j=0;j<7;j++)trim([.471,.139,.086],x-.337+j*.111,1.293,2.851,.011,2.092,.047)
  trim(zinc,x+(i?-.33:.33),1.197,2.814,.028,.206,.041)
 }
 solid(timber,12.621,2.429,2.909,1.884,.147,.187)
 for(let x=11.901;x<13.576;x+=.159)trim(oak,x,2.758,2.934,.103,.525,.117)
}

// A broken stone face over a solid mortar core. Neighbouring courses share
// the same uneven bed, and the light coping stones extend past both edges.
function wall(b,at,block,rng,ground,start,end,z,top){
 const width=end-start
 block(grout,(end+start)*.5,top-.965,z,width,1.714,.318)
 const level=(u,i)=>top-.121-i*.254+(i===0?0:.056*Math.sin(3.41*u+4.18*i)+.023*Math.cos(8.21*u-2.81*i))
 for(let i=0;i<7;i++){
  for(let u=start;u<end;){
   let v=u+.298+rng()*.451
   if(v>end-.223)v=end
   const m=(u+v)*.5
   if(level(m,i)>ground(m,z-.264)-.178){
    const c=encode(16,mult(limestone,.684+rng()*.48))
    const outline=[[u,level(u,i+1)],[v,level(v,i+1)],[v,level(v,i)],[u,level(u,i)]]
    const center=(level(m,i)+level(m,i+1))*.5
    const radius=.206+rng()*.043
    const rim=[],face=[]
    for(let k=0;k<4;k++){
     const [a,y]=outline[k]
     for(const j of [3,1]){
      const [x,h]=outline[(k+j)%4],t=.093+.139*rng()
      const px=a+(x-a)*t,py=y+(h-y)*t
      rim.push(at(px,py,z-.149))
      face.push(at(px+(m-px)*.107,py+(center-py)*.158,z-radius-.022*rng()))
     }
    }
    const p=at(m,center,z-radius-.021)
    for(let k=0;k<8;k++){
     const j=(k+1)%8
     b.quad(rim[k],rim[j],face[j],face[k],c)
     b.tri(face[k],face[j],p,c,[[.27,.28],[.52,.23],[.5,.5]])
    }
   }
   u=v
  }
 }
 for(let u=start-.028;u<end;){
  let v=u+.716+rng()*.49
  if(v>end-.244)v=end+.027
  block(encode(16,mult(limestone,1.006+.23*rng())),(v+u)*.5,top-.069,z-.016,v-u-.006,.138,.495)
  u=v
 }
}

function garden(b,f,frame,block,trim,ground,dab){
 const {at}=frame,rng=rand(11015)
 for(const [x,y,u] of [[x0,lower,x1],[x1,upper,x2]]){
  const w=u-x
  block(grout,x+w*.5,y-.961,(back+front)*.5,w,1.916,back-front)
  const corners=[at(x,y,front),at(u,y,front),at(u,y,back),at(x,y,back)]
  b.quad(...corners,encode(33,[.497,.479,.433]),w/(x2-x0),1,(x-x0)/(x2-x0),0)
  wall(b,at,block,rng,ground,x,u,front,y+.234)
  for(let i=x;i<u;i+=.186){
   dab(i,front+.16,.32,.443,.37)
   dab(i,back-.08,.287,.713,.42)
  }
  const furnitureSet=furniture(b,f,frame,y,dab,x===x0?1538:21598)
  const mid=x===x0?14.839:18.367
  furnitureSet.table(mid,.078,0)
  // The umbrellas stand in heavy bases closer to the stone wall.
  const pole=mid-1.155
  block(iron,pole,y+.044,-1.276,.502,.087,.518)
  block(zinc,pole,y+.426,-1.276,.047,.728,.047)
  dab(pole,-1.276,.46,.484,.644)
  furnitureSet.parasol(pole,-1.276,false,1,[.943,.692,.028])
  // Slatted bench facing the road. Loose chairs can be tucked in
  // under the paired narrow tables, leaving a lane down the steps.
  const red=[.417,.076,.059],wood=[.563,.204,.149]
  for(const s of [-1,0,1]){
   block(red,mid,y+.467,3.221+.154*s,2.573,.054,.145)
   block(wood,mid,y+.774+.141*s,3.439+.024*s,2.593,.121,.043)
   const u=mid+s*1.117
   beam(b,at(u,y,3.291),at(u,y+.854,3.426),.052,.049,iron)
   block(iron,u,y+.211,3.076,.049,.432,.051)
   block(iron,u,y+.412,3.231,.059,.067,.519)
   dab(u,3.23,.233,.563,.61)
  }
  for(const s of [-1,1]){
   const u=mid+.641*s
   block([.347,.312,.262],u,y+.757,2.419,1.214,.073,.782)
   block(iron,u,y+.354,2.419,.085,.723,.085)
   for(const v of [-1,1])block(iron,u+.189*v,y+.064,2.419,.054,.113,.624)
   furnitureSet.chair(u+.05*s,1.745,Math.PI+s*.173)
   dab(u,2.43,.715,.882,.379)
  }
 }
 for(let z=front;z<back;z+=.22){
  dab(x0,z,.389,.325,.381)
  dab(x1-.035,z,.314,.273,.227)
 }
 block(encode(16,limestone),x1-.136,lower+.071,(back+front)*.5,.272,.194,back-front-.073)
 // Firewood for the inn is stacked behind the garden lamps on a low
 // extension of the wall, above the approach to the upper side door.
 const end=24.837,wallTop=1.176
 wall(b,at,block,rng,ground,x2,end,front,wallTop)
 for(const m of [21.431,23.635]){
  const y=wallTop-.012,v=front+.267
  const point=(x,h,t)=>at(x,y+h*.519,v-.721*t)
  const box=(c,x,h,t,w,size,d)=>block(c,x,y+h*.519,v-.721*t,w,size*.519,d*.721)
  firewood(b,point,box,m,0,rng)
 }
 for(const x of [21.025,23.648]){
  block(iron,x,wallTop+.693,front,.066,.213,.066)
  block(iron,x,wallTop+.819,front,.222,.056,.221)
  block(encode(13,[.824,.773,.579]),x,wallTop+.958,front,.184,.236,.184)
  block(iron,x,wallTop+1.106,front,.273,.071,.271)
  block(iron,x,wallTop+1.177,front,.216,.072,.227)
  trim(iron,x,wallTop+1.263,front,.069,.112,.071)
  for(const s of [-1,1])for(const v of [-1,1])
   trim(iron,x+.097*s,wallTop+.959,front+.098*v,.017,.26,.017)
 }
}

export function innTerrace(stage,b,f,frame,block,trim,patio){
 const {at}=frame
 const ground=(x,v)=>{
  const [u,h,z]=at(x,0,v)
  return stage.world.land(u,z)-h
 }
 const dab=patio?.brush(1,x0,front,x2,back)??(()=>{})
 stepsAndPorch(b,f,at,block,trim,ground,dab)
 garden(b,f,frame,block,trim,ground,dab)
 const footprint=new Batch()
 for(const [x,z,u,v] of [[stepLeft,first,x0,back],[x0,front-.197,x2,back],[x2,front-.21,24.9,front+.216]]){
  footprint.quad(at(x,top,z),at(u,top,z),at(u,top,v),at(x,top,v))
 }
 stage.meadow.exclude(footprint.geom())
 function edge(x,z,u,v,h){
  const n=Math.ceil(Math.hypot(u-x,v-z)/.362)
  for(let j=0;j<=n;j++){
   const [px,py,pz]=at(x+(u-x)*j/n,h,z+(v-z)*j/n)
   stage.world.mark(px,pz,.235,'house',Math.max(.25,py-stage.world.land(px,pz)))
  }
 }
 edge(stepLeft,0,stepLeft,first,.21)
 edge(stepLeft,first,stepRight,first,.21)
 edge(stepRight,first,x0,front,lower+.234)
 edge(x0,front,x1,front,lower+.234)
 edge(x1,front,x2,front,upper+.234)
 edge(x2,front,24.837,front,1.817)
 edge(x2-.164,front,x2-.164,back,upper+.284)
}
