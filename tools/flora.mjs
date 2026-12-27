// The belt of shrubby trees where the forest gives up: green alder in wet
// gullies and on northern slopes, mountain pine on dry and sunny ones. The
// survey lists only trees that stand out, so these are grown from the land.
// node tools/flora.mjs        writes public/data/krummholz.bin (as forest.bin)
// Aerial colour © swisstopo.
import {writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {tiles,road,read,json} from './lib/survey.mjs'

const R=road(),CELL=40,near=new Map(),p={}
for(let s=0;s<R.end;s+=4){R.at(s,p);const key=Math.floor(p.x/CELL)+','+Math.floor(p.z/CELL);(near.get(key)||near.set(key,[]).get(key)).push([p.x,p.z,p.width])}
// Stamped once on an 8 m grid; close to the road it is measured exactly.
const REACH=520,G=8,far=new Map()
for(const list of near.values())for(const [x,z,w] of list.filter((_,i)=>!(i%4))){
 for(let i=Math.floor((x-REACH)/G);i<=(x+REACH)/G;i++)for(let j=Math.floor((z-REACH)/G);j<=(z+REACH)/G;j++){
  const d=Math.hypot((i+.5)*G-x,(j+.5)*G-z)-w,key=i*100000+j
  if(d<REACH&&!(far.get(key)<=d))far.set(key,d)
 }
}
function search(x,z){
 let best=80
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const q of near.get((Math.floor(x/CELL)+i)+','+(Math.floor(z/CELL)+j))||[])best=Math.min(best,Math.hypot(q[0]-x,q[1]-z)-q[2])
 return best
}
/** Flat distance from the edge of the road, up to REACH. */
function off(x,z){const d=far.get(Math.floor(x/G)*100000+Math.floor(z/G))??REACH;return d<40?search(x,z):d}
const houses=json('buildings').map(b=>b[0])
const geology=new Uint8Array(read('geology'))
const at=(x,z,layer,c)=>geology[(layer*1048576+Math.max(0,Math.min(1023,Math.floor((z+7000)/16000*1024)))*1024+Math.max(0,Math.min(1023,Math.floor((x+10000)/20000*1024))))*4+c]/255
const aerial=await sharp('public/data/valley.jpg',{limitInputPixels:false}).resize(4000,3200).removeAlpha().raw().toBuffer()
const photo=(x,z)=>{const k=3*(Math.max(0,Math.min(3199,(z+7000)/5|0))*4000+Math.max(0,Math.min(3999,(x+10000)/5|0)));return [aerial[k]/255,aerial[k+1]/255,aerial[k+2]/255]}
let seed=4211
const rnd=()=>(seed=seed*16807%2147483647)/2147483647
// Value noise: thickets, not an even sprinkle.
const grid=(i,j)=>{const h=Math.imul(i*73856093^j*19349663,83492791)>>>0;return h/4294967296}
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (grid(i,j)*(1-u)+grid(i+1,j)*u)*(1-v)+(grid(i,j+1)*(1-u)+grid(i+1,j+1)*u)*v}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const taken=new Set(),out=[]
for(const {position:P,index:I,size} of tiles()){
 if(size>2048)continue
 for(let t=0;t<I.length;t+=3){
  const [a,b,c]=[I[t]*3,I[t+1]*3,I[t+2]*3]
  const cy=(P[a+1]+P[b+1]+P[c+1])/3
  if(cy<1560||cy>2200)continue
  const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]
  const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],len=Math.hypot(...n),area=len/2
  const flat=Math.abs(n[1])/len
  if(flat<.6||flat>.985||area<1)continue
  if(off((P[a]+P[b]+P[c])/3,(P[a+2]+P[b+2]+P[c+2])/3)>=REACH+40)continue
  let count=Math.floor(area/26+rnd())
  while(count-->0){
   let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}
   const x=P[a]+u*ux+v*vx,y=P[a+1]+u*uy+v*vy,z=P[a+2]+u*uz+v*vz
   const d=off(x,z);if(d>=REACH||d<7.5)continue
   if(at(x,z,0,2)>.05||at(x,z,1,0)>.45&&y>1900)continue
   const colour=photo(x,z),lum=colour[0]*.31+colour[1]*.52+colour[2]*.17
   // Where the photo shows bare rock, scree or gravel, nothing stands.
   if(lum>.46||colour[1]-colour[2]<-.012)continue
   const north=at(x,z,1,1),wet=at(x,z,0,3)
   // Which of the two this ground suits, if either.
   const alder=smooth(1570,1680,y)*(1-smooth(1920,2070,y+90*(noise(x/130,z/130)-.5)))*Math.max(smooth(.55,.72,north),smooth(.18,.42,wet))
   const pine=smooth(1620,1760,y)*(1-smooth(2000,2180,y+110*(noise(x/170+9,z/170)-.5)))*(1-smooth(.42,.60,north))*smooth(.02,.12,1-flat)
   // Where both would grow they stand mixed, in patches.
   const kind=rnd()*(alder+pine)<alder*(.4+1.2*noise(x/23+5,z/23))?'alder':'pine',suits=Math.max(alder,pine)
   const thicket=smooth(.50,.72,.65*noise(x/31+(kind==='pine'?40:0),z/31)+.35*noise(x/9,z/9))
   // Fewer and fewer of them are worth drawing further from the road.
   if(rnd()>suits*thicket*(1-.5*smooth(60,170,d))*(1-.5*smooth(250,500,d))*.92)continue
   const key=Math.floor(x/2.6)+','+Math.floor(z/2.6);if(taken.has(key))continue
   if(houses.some(h=>Math.hypot(h[0]-x,h[2]-z)<16))continue
   taken.add(key)
   const top=smooth(1850,2150,y),h=(kind==='alder'?1.1+2.6*rnd()**1.5:.9+2.4*rnd()**1.5)*(1-.4*top)*(d>260?1.2:1)
   const w=h*(kind==='alder'?.62:.7)*(.85+.3*rnd())
   const grade=Math.hypot(n[0],n[2])/Math.abs(n[1])
   out.push(x,y,z,h,w,kind==='alder'?1:0,d,grade)
  }
 }
}
writeFileSync('public/data/krummholz.bin',Buffer.from(new Float32Array(out).buffer))
const kinds=[0,1].map(k=>out.filter((v,i)=>i%8===5&&v===k).length)
console.log(out.length/8,'shrubby trees: pine',kinds[0],'alder',kinds[1],'within 105 m',out.filter((v,i)=>i%8===6&&v<105).length)
