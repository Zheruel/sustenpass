import {groups} from '../verge.js'
import {railOnBridge} from '../margin.js'
import {DairyBridge} from './dairyBridge.js'
import {hardstanding} from './hardstanding.js'

// The land as physics needs it. Built from the triangles on screen, so there
// is only one truth. Tiles are sorted the first time something comes near.
const CELL=4,ROAD=4,BLOCK=64
const LIP=.44,FOOT=.831
export const SURFACE=['road','gravel','grass','snow','rock','water']
export class Ground{
 constructor(road){
  this.road=road;this.tiles=[];this.map=new Map();this.p={};this.q={};this.last=null;this.marks=new Map()
  this.spur=new DairyBridge()
  this.aprons=hardstanding(road)
  this.spur.rails((x,z,y,r)=>{this.mark(x,z,r,'bridge',1.112).y=y})
  // Which part of the road is near, by four-metre squares.
  const at=this.near=new Map(),best=new Map()
  for(let s=0;s<road.end;s+=2){
   const x=road.val(s,0),z=road.val(s,2)
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const u=Math.floor(x/ROAD)+i,v=Math.floor(z/ROAD)+j,k=u*65536+v,d=((u+.5)*ROAD-x)**2+((v+.5)*ROAD-z)**2
    if(d<(best.get(k)??196)){best.set(k,d);at.set(k,s)}
   }
  }
 }
 add(mesh,x,z,size){
  if(size>2000)return
  const g=mesh.geometry,p=g.attributes.position.array;let x1=-1e9,z1=-1e9
  for(let i=0;i<p.length;i+=3){if(p[i]>x1)x1=p[i];if(p[i+2]>z1)z1=p[i+2]}
  const tile={x,z,x1,z1,size,p,i:g.index.array,bins:null}
  this.tiles.push(tile)
  for(let u=Math.floor(x/BLOCK);u<=Math.floor(x1/BLOCK);u++)for(let v=Math.floor(z/BLOCK);v<=Math.floor(z1/BLOCK);v++){
   const k=u*4096+v;let a=this.map.get(k);if(!a)this.map.set(k,a=[]);if(size===256)a.unshift(tile);else a.push(tile)
  }
 }
 sort(tile){
  const {p,i,x,z,size}=tile,n=tile.n1=Math.ceil(size/CELL)+1,count=new Uint32Array(n*n+1),at=v=>Math.max(0,Math.min(n-1,Math.floor(v/CELL)))
  const span=(k,f)=>{
   const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3
   const u0=at(Math.min(p[a],p[b],p[c])-x),u1=at(Math.max(p[a],p[b],p[c])-x),v0=at(Math.min(p[a+2],p[b+2],p[c+2])-z),v1=at(Math.max(p[a+2],p[b+2],p[c+2])-z)
   for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++)f(v*n+u)
  }
  for(let k=0;k<i.length;k+=3)span(k,c=>count[c+1]++)
  for(let c=0;c<n*n;c++)count[c+1]+=count[c]
  const list=new Uint32Array(count[n*n]),fill=count.slice()
  for(let k=0;k<i.length;k+=3)span(k,c=>{list[fill[c]++]=k})
  tile.bins=count;tile.list=list
 }
 find(t,x,z){
  if(!t.bins)this.sort(t)
  const {p,i}=t,n=t.n1,c=Math.min(n-1,Math.max(0,(z-t.z)/CELL|0))*n+Math.min(n-1,Math.max(0,(x-t.x)/CELL|0))
  for(let j=t.bins[c];j<t.bins[c+1];j++){
   const k=t.list[j],a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3
   const bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2],ux=x-p[a],uz=z-p[a+2],det=bx*cz-bz*cx
   if(Math.abs(det)<1e-9)continue
   const u=(ux*cz-uz*cx)/det,w=(uz*bx-ux*bz)/det
   if(u<-1e-4||w<-1e-4||u+w>1.0002)continue
   this.u=u;this.w=w;return k
  }
  return -1
 }
 /** Bare land, without the road deck. */
 land(x,z){
  let t=this.last,k=t&&x>=t.x&&z>=t.z&&x<=t.x1&&z<=t.z1?this.find(t,x,z):-1
  if(k<0){
   for(const q of this.map.get(Math.floor(x/BLOCK)*4096+Math.floor(z/BLOCK))||[])if(x>=q.x&&z>=q.z&&x<=q.x1&&z<=q.z1&&(k=this.find(q,x,z))>=0){t=this.last=q;break}
   if(k<0)return -1e4
  }
  const {p,i}=t,a=p[i[k]*3+1],b=p[i[k+1]*3+1],c=p[i[k+2]*3+1]
  return a+(b-a)*this.u+(c-a)*this.w
 }
 /** Nearest road, or null when further than about 14 m. */
 beside(x,z,out=this.p){
  const s=this.near.get(Math.floor(x/ROAD)*65536+Math.floor(z/ROAD))
  return s===undefined?null:this.road.locate(x,z,s,out)
 }
 deck(p){
  const e=Math.abs(p.lateral)-p.width
  if(e>FOOT)return -1e4
  if(e>.274&&(railOnBridge(this.road,p.s)||railOnBridge(this.road,p.s+1)))
   return p.y+p.bank*p.lateral+Math.min(.075,.053+1.222*(e-.274))
  return p.y+p.bank*p.lateral-(e<0?0:e<LIP?.048*e/LIP:.048+.167*(e-LIP)/(FOOT-LIP))
 }
 /** What a wheel stands on: road or land, whichever is on top. */
 height(x,z,at=Infinity){
  const y=Math.max(this.land(x,z),this.spur.height(x,z,at)),p=this.beside(x,z)
  if(!p||p.tunnel)return y
  const d=this.deck(p)
  return d>y||Math.abs(p.lateral)<p.width&&y-d<.6?d:y
 }
 normal(x,z,out,r=.6){
  const a=this.height(x-r,z),b=this.height(x+r,z),c=this.height(x,z-r),d=this.height(x,z+r),nx=a-b,nz=c-d,l=Math.hypot(nx,2*r,nz)
  out.x=nx/l;out.y=2*r/l;out.z=nz/l;return out
 }
 /** What a car cannot drive through: {x,z,r,kind,h} as upright posts. */
 mark(x,z,r,kind,h=2){
  const k=Math.floor(x/8)*65536+Math.floor(z/8);let a=this.marks.get(k);if(!a)this.marks.set(k,a=[]);const m={x,z,r,kind,h};a.push(m);return m
 }
 /** The obstacle that a circle of radius r overlaps most, or null. */
 hit(x,z,r=.9){
  let deep=0,found=null
  const u=Math.floor(x/8),v=Math.floor(z/8)
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const m of this.marks.get((u+i)*65536+v+j)||[]){
   const d=m.r+r-Math.hypot(m.x-x,m.z-z);if(d>deep){deep=d;found=m}
  }
  if(found){this.deep=deep}
  return found
 }
 /** Everything solid within r metres. */
 around(x,z,r){
  const out=[],u=Math.floor(x/8),v=Math.floor(z/8)
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const m of this.marks.get((u+i)*65536+v+j)||[])if((m.x-x)**2+(m.z-z)**2<(r+m.r)**2)out.push(m)
  return out
 }
 waterDepth(x,z,at=Infinity){
  if(this.spur.height(x,z,at)>-1e3)return 0
  const p=this.beside(x,z)
  if(p&&(p.tunnel||Math.abs(p.lateral)<p.width+FOOT))return 0
  return this.streams?.depth(x,z)||0
 }
 paving(x,z,at=Infinity){
  if(this.spur.height(x,z,at)>-1e3)return 'road'
  return this.aprons.surface(x,z)
 }
 surface(x,z,at=Infinity){
  const p=this.beside(x,z)
  if(p&&!p.tunnel&&Math.abs(p.lateral)<p.width)return 'road'
  const paving=this.paving(x,z,at)
  if(paving)return paving
  if(p&&!p.tunnel&&Math.abs(p.lateral)<p.width+FOOT)return 'gravel'
  if(!p?.tunnel&&this.streams?.depth(x,z)>.026)return 'water'
  const n=this.normal(x,z,this.q)
  if(n.y<.72)return 'rock'
  return 'grass'
 }
 /** Trees, boulders, houses and fences from the survey. */
 obstacles(data){
  const trees=new Float32Array(data.forest)
  for(let i=0;i<trees.length;i+=8)if(trees[i+6]<150)this.mark(trees[i],trees[i+2],trees[i+5]?.17:Math.min(.34,.11+trees[i+3]*.011),'tree',trees[i+3])
  groups(data.boulders,(q,x,y,z)=>{for(let i=0;i<q.length;i+=4){const size=(q[i+3]&255)/51;if(size>.55)this.mark(x+q[i]/256,z+q[i+2]/256,size*.72,'rock',size*.8)}})
  for(const b of data.buildings)for(const [x,z,a,w] of b[7]||[])for(let u=0;u<=w;u+=.8)this.mark(x+u*Math.cos(a),z+u*Math.sin(a),.5,'house',5)
  const size={car:1.35,trailer:1.3,terrace:1.2,fountain:1.6,garden:.9,logs:1.1,bench:.7,bike:.5,mail:.4,bin:.5,laundry:.4}
  for(const [kind,,,x,y,z,yaw] of data.yards[1]){
   const long=kind==='car'||kind==='trailer'||kind==='logs'
   for(const f of long?[-1.3,0,1.3]:[0])this.mark(x+f*Math.cos(yaw),z+f*Math.sin(yaw),size[kind]||.8,kind,1.5)
  }
 }
 /** Sort the tiles a car is about to reach, a little at a time. */
 prepare(x,z){
  for(const t of this.tiles)if(!t.bins&&t.size===256&&x>t.x-60&&z>t.z-60&&x<t.x1+60&&z<t.z1+60){this.sort(t);return}
 }
}
