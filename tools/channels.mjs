// node tools/channels.mjs — bake near-field currents after the land survey.
// The terrain and the player use the same quantised ground triangles.
import {readFileSync,writeFileSync} from 'node:fs'
import {Road,clamp,smooth,mix} from '../src/route.js'
import {rand} from '../src/graphics.js'
import {yardGround} from './yardGround.mjs'
import {runoff} from './runoff.mjs'

const read=k=>readFileSync('public/data/'+k)
const line=read('line.bin')
const road=new Road(new Float32Array(line.buffer,line.byteOffset,line.length/4),JSON.parse(read('spans.json')))
const world=yardGround(road)
const [rivers]=JSON.parse(read('water.json'))
// Bankfull half widths agree with the catchments in details.py.
const halfWidth=name=>1.14*(name==='Gadmerwasser'?3.35:name==='Wendenwasser'||name==='Steiwasser'?2.85:name==='Wysse Bach'?1.68:name?1.21:.492)
const point=(p,l)=>[p.x-p.sn*l,p.z+p.cs*l]
function sections(path,dx,width){
 // Smooth the direction before drawing the cross sections. On tight
 // bends a sudden change of bearing folds the outside bank over itself.
 let points=[]
 for(let i=0;i<path.length;i++){
   let x=0,z=0,total=0
   const span=Math.min(i,path.length-1-i,Math.ceil(width*.76+.9))
   for(let j=-span;j<=span;j++){
     const w=span+1-Math.abs(j)
     x+=w*path[i+j][0];z+=w*path[i+j][2];total+=w
   }
   points.push([x/total,z/total])
 }
 const rows=[]
 let next=0
 for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i]
   const length=Math.hypot(u-x,v-z)
   while(next<length){
     rows.push({x:mix(x,u,next/length),z:mix(z,v,next/length)})
     next+=dx
   }
   next-=length
 }
 const reach=Math.ceil((width+.47)/dx)
 for(let i=0;i<rows.length;i++){
   const p=rows[i],a=rows[Math.max(0,i-reach)],b=rows[Math.min(rows.length-1,i+reach)]
   const d=Math.hypot(b.x-a.x,b.z-a.z)
   if(d<.02)throw Error('Repeated section')
   p.cs=(b.x-a.x)/d;p.sn=(b.z-a.z)/d
   p.y=world.land(p.x,p.z)
 }
 return rows
}

function channel(name,path,seed){
 const width=halfWidth(name),random=rand(seed)
 const dx=.18+.035*Math.max(0,width-1),half=Math.ceil((width*1.48+.38)/dx),cols=2*half+1
 const points=sections(path,dx,width),rows=points.length,n=rows*cols
 if(rows<36)return
 const bed=new Float64Array(n),land=new Float64Array(n),supply=new Float32Array(n)
 const depth=.11+.06*width
 const free=(x,z,pad)=>{
   const p=world.beside(x,z)
   return !p||p.tunnel||p.bridge||Math.abs(p.lateral)>p.width+.94+pad
 }
 for(let i=0;i<rows;i++){
   const p=points[i],shape=.93+.122*Math.sin(seed+i*dx*.67)+.13*Math.sin(.82*seed-i*dx*.373)
   const centre=.13*width*Math.sin(i*dx*.54)
   for(let j=-half;j<=half;j++){
     const k=i*cols+j+half,[x,z]=point(p,j*dx)
     const r=Math.abs((j*dx-centre)/(shape*width+.14))
     const y=land[k]=world.land(x,z)
     if(y<1000||Math.abs(y-p.y)>28)throw Error('No ground under section '+[p.x,p.z,x,z])
     // Sub-grid gravel on the margins limits water that would otherwise
     // leak sideways into the next survey cell of a V-shaped ravine.
     const edge=smooth(.82,1.49,r)
     bed[k]=y+edge*(.23+.065*width)+random()*.026
     if(!free(x,z,0))bed[k]=y+2
     supply[k]=Math.max(0,depth*(1-.53*r*r))*(1-smooth(.83,1.14,r))*clamp(1+(p.y-y)*1.13,.14,1.34)
   }
 }
 const stones=[]
 function stone(i,offset,size){
   if(i<0||i>=rows)return
   const p=points[i],[x,z]=point(p,offset),y=world.land(x,z)
   if(!free(x,z,size*.59)||Math.abs(y-p.y)>20)return
   const above=world.beside(x,z)
   if(above?.bridge&&Math.abs(above.lateral)<above.width+size&&above.y-y<.62+.6*size)return
   const type=Math.floor(4*random()),height=size*(.81+.42*random())
   const top=[.33,.506,.26,.446][type]*height
   stones.push({i,offset,size,type,y,height})
   // A footprint in the flow solve, in exactly the same place as the
   // scanned stone in the scene. The wet line is recovered after solving.
   const radius=size*.442
   if(size<dx*.77)return
   const span=Math.ceil(radius/dx)
   for(let s=Math.max(i-span,0);s<=Math.min(i+span,rows-1);s++)
     for(let j=Math.max(-half,Math.ceil((offset-radius)/dx));j<=Math.min(half,Math.floor((offset+radius)/dx));j++){
       const q=((s-i)*dx)**2+(j*dx-offset)**2
       if(q>=radius*radius)continue
       const k=s*cols+j+half
       bed[k]=Math.max(bed[k],y+top*Math.sqrt(1-q/(radius*radius)))
     }
 }
 // Angular blocks below the falls, with fans of smaller stones on the
 // lee side. The distribution is deliberately sparse through the pools.
 for(let i=0;i<rows;){
   const side=random()<.5?1:-1
   const mid=random()<.18
   const offset=side*(mid?.79*width*random():width*(.72+.66*random())+random()**3*1.4)
   const size=(.32+Math.min(width*.098,.296)+1.51*random()**3)*(mid?.88:1)
   stone(i,offset,size)
   const count=3+Math.floor(random()*8)
   for(let j=0;j<count;j++){
     const f=j/count
     stone(i+Math.round((random()-.32+f)*size/dx),offset+(random()-.5)*size*1.91,(.14+.59*random())*size*(1-.55*f))
   }
   i+=Math.max(1,Math.floor((.177+random()*.846)/dx))
 }
 // Wave-washed shingle lies farther up the bank than the largest
 // standing waves. Place it after positioning the larger blocks.
 for(let i=0;i<rows;i+=3){
   const side=random()<.5?1:-1
   const x=side*(width+.23+random()*2.9)
   const size=.27+random()**3*1.52
   stone(i,x,size)
   for(let j=0;j<4;j++)stone(i+Math.round(9*(random()-.5)),x+random()*1.34-.72,.082+random()**2*.35)
 }
 const {h,east,south,air}=runoff(cols,rows,dx,bed,supply)
 let wet=0,foam=0
 // Compact profile, water and stone records. Offsets and depths are local
 // to each cross section so the waterline can meet individual pebbles.
 const output=Buffer.alloc(16+rows*16+n*6+stones.length*12)
 let at=0
 const f=v=>{at=output.writeFloatLE(v,at)}
 const u=v=>{at=output.writeUInt16LE(Math.round(v),at)}
 const s=v=>{at=output.writeInt16LE(Math.round(v),at)}
 const byte=v=>{if(!Number.isFinite(v))throw Error('Invalid velocity');output[at++]=clamp(Math.round(v),0,255)}
 u(rows);u(cols);f(dx);f(width);at=output.writeUInt32LE(stones.length,at)
 for(const p of points){f(p.x);f(p.y);f(p.z);s(p.cs*32767);s(p.sn*32767)}
 const surface=new Float64Array(n)
 for(let k=0;k<n;k++){
   const i=Math.floor(k/cols),j=k%cols-half,p=points[i]
   // At a solid interpolate the level of water lapping its sides; never
   // drape a triangle of foam over the crown of the stone.
   let height=bed[k]+h[k],weight=0,level=0
   if(h[k]<.024||bed[k]-land[k]>.043){
     for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
       const m=k+a*cols+b
       if(m<0||m>=n||Math.abs(j+b)>half||h[m]<.025)continue
       weight++;level+=bed[m]+h[m]
     }
     if(weight)height=mix(level/weight,height,smooth(0,.034,h[k]))
     else if(h[k]<.008)height=land[k]-.025
   }
   const inside=smooth(half,half-2,Math.abs(j))
   const amount=smooth(.004,.038,h[k])*inside
   const water=Math.max(0,Math.min(height-land[k],h[k]+.053))*amount
   // The artificial margin is a pressure boundary, not a physical
   // ledge. Return the last few centimetres to the triangle surface.
   const top=surface[k]=Math.min(land[k]+.016+water,mix(Math.min(height,land[k]-.014),height,inside))
   if(water>.01){wet++;foam+=air[k]}
   s(1000*(top-p.y));byte(water*353)
   byte(128+east[k]*22);byte(128+south[k]*22);byte(255*air[k])
 }
 for(const {i,offset,type,y,size,height} of stones){
   let level=-1
   for(let j=-1;j<=1;j++){
     const k=i*cols+half+Math.round(offset/dx)+j
     if(k>=i*cols&&k<(i+1)*cols&&h[k]>.014)level=Math.max(level,surface[k]-y)
   }
   u(i);s(1000*offset);s(1000*(y-points[i].y));u(size*1000);u(height*1000)
   byte(type);byte(128+clamp(level,-1,1)*126)
 }
 if(at!==output.length)throw Error('Section byte count')
 return {output,wet,n,foam,length:rows*dx,stones:stones.length}
}

const result=[]
let serial=0
for(const [name,path] of rivers){
 const clips=[]
 for(let i=0;i<path.length;i++)if(path[i][7]<54){
   if(!clips.length||i>clips.at(-1)[1]+12)clips.push([i,i])
   else clips.at(-1)[1]=i
 }
 for(const [a,b] of clips){
   const q=path.slice(Math.max(0,a-6),b+7)
   if(q.length<9)continue
   const data=channel(name,q,372+serial++*5881)
   if(data)result.push(data)
 }
}
const sum=key=>Math.round(result.reduce((total,row)=>total+row[key],0))
const pack=Buffer.concat(result.map(row=>row.output))
console.log({sections:result.length,length:sum('length'),vertices:sum('n'),wet:sum('wet'),foam:sum('foam'),stones:sum('stones'),bytes:pack.length})
writeFileSync('public/data/streams.bin',pack)
