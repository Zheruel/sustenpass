// Store local geometry in a cache that can be decoded in one pass. The
// runtime and this offline tool use the very same assembly and pivots.
import {collect} from './bodyshell.mjs'
import {uncrate,cloth} from '../src/coach/packed.js'
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
const {meshes}=collect()
const ao=readFileSync('public/data/coach.bin')
const header=Buffer.alloc(8)
header.writeUint32LE(0x33544753)
header.writeUint32LE(meshes.length,4)
let bytes=[header],pos=4
function save({geometry:g,name}){
 const {position,kind,color,normal,uv}=g.attributes,n=kind.count
 const ni=g.index.count
 const meta=Buffer.alloc(13+name.length)
 const data=Buffer.alloc(n*20)
 const ids=Buffer.alloc(ni*3)
 meta.writeUInt32LE(n,0);meta.writeUInt32LE(ni,4)
 meta.writeUInt32LE(g.userData.continuous||ni,8)
 meta[12]=name.length;meta.write(name,13)
 const old=new Int32Array(7)
 const delta=(i,j,value)=>{
   const d=value-old[j]
   data[2*n*j+i]=d
   data[2*n*j+n+i]=d>>8
   old[j]=value
 }
 for(let i=0;i<n;++i){
   const k=kind.getX(i)
   const variableUV=k===8||k===11||k===43||cloth(k)
   const uvSet=variableUV||[1,6,7,12,13,15,18,20,21,22,23,29,31,33,39,41,42,44,46,47].includes(k)
   for(let j=0;j<3;j++){
     const v=Math.round(position.array[3*i+j]*13600)
     if(Math.abs(v)>32767)throw Error('Axis out of range '+name)
     delta(i,j,v)
   }
   const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i)
   const s=1/(Math.abs(x)+Math.abs(y)+Math.abs(z)||1)
   const a=z<0?(1-Math.abs(y)*s)*(x<0?-1:1):x*s
   const b=z<0?(1-Math.abs(x)*s)*(y<0?-1:1):y*s
   delta(i,3,Math.round(a*32767));delta(i,4,Math.round(b*32767))
   let u=uvSet?uv.getX(i):0,v=uvSet?uv.getY(i):0
   if(k===21){
     if(position.getX(i)>0)u+=1
     v=Math.min(1,Math.max(0,v))
   }
   const scale=variableUV?256:65535
   const ox=Math.round(u*scale),oy=Math.round(v*(k===29||k===39?64:scale))
   if(variableUV&&(Math.abs(ox)>32767||Math.abs(oy)>32767))throw Error('UV too large '+k+' '+u+' '+v)
   if(!variableUV&&(ox>65535||oy>65535||ox<0||oy<0))throw Error('Out of range '+k+' '+u+' '+v)
   delta(i,5,ox);delta(i,6,oy)
   data[n*14+i]=k
   for(let j=0;j<3;j++)data[n*(15+j)+i]=Math.min(255,Math.round(color.array[3*i+j]*255))
   data[n*18+i]=ao[pos++];data[n*19+i]=ao[pos++]
 }
 let h=0,p=0
 for(const x of g.index.array){
   const diff=x-h
   let d=(diff<<1)^(diff>>31)
   h=x
   while(d>127){ids[p++]=(d&127)|128;d>>>=7}
   ids[p++]=d
 }
 bytes.push(meta,data,ids.subarray(0,p))
}
// Panels of the front corner that touch without a joint were shaped apart, and
// their normals meet at up to twelve degrees. Lead both sides to the direction
// halfway, or a reflection breaks in a hard line. Real joints have a lip and
// larger angles: they stay.
function blend(g,where,reach=.05,touch=.004,most=16){
 const P=g.attributes.position.array,N=g.attributes.normal.array,K=g.attributes.kind.array,I=g.index.array,up=new Map()
 const root=i=>{let r=up.get(i);if(r===undefined){up.set(i,i);return i}if(r!==i){r=root(r);up.set(i,r)}return r}
 const inside=i=>K[i]===1&&where(Math.abs(P[3*i]),P[3*i+1],P[3*i+2]),edges=new Map()
 for(let t=0;t<I.length;t+=3){
  const v=[I[t],I[t+1],I[t+2]];if(!v.every(inside))continue
  up.set(root(v[0]),root(v[1]));up.set(root(v[1]),root(v[2]))
  for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=a<b?a+'_'+b:b+'_'+a;edges.set(k,(edges.get(k)||0)+1)}
 }
 const rim=new Set();for(const [k,n] of edges)if(n===1)for(const i of k.split('_'))rim.add(+i)
 const rims=[...rim],at=(A,i)=>[A[3*i],A[3*i+1],A[3*i+2]],gap=(i,j)=>Math.hypot(P[3*i]-P[3*j],P[3*i+1]-P[3*j+1],P[3*i+2]-P[3*j+2])
 const moves=new Map()
 for(const i of rims){
  const own=root(i),n=at(N,i),sum=[0,0,0];let w=0
  for(const j of rims){
   if(root(j)===own)continue;const d=gap(i,j);if(d>touch)continue
   let m=at(N,j),c=n[0]*m[0]+n[1]*m[1]+n[2]*m[2];if(c<0){c=-c;m=m.map(x=>-x)}
   if(c<Math.cos(most*Math.PI/180))continue
   const q=1/(d*d+1e-8);w+=q;m.forEach((x,k)=>sum[k]+=x*q)
  }
  if(w)moves.set(i,sum.map((x,k)=>.5*(x/w-n[k])))
 }
 const parts=new Map();for(const i of moves.keys()){const r=root(i);parts.has(r)?parts.get(r).push(i):parts.set(r,[i])}
 const out=[]
 for(const i of up.keys()){
  const list=parts.get(root(i));if(!list)continue
  let far=reach,w=0;const d=[0,0,0]
  for(const j of list){const q=gap(i,j);if(q>=reach)continue;far=Math.min(far,q);const s=1/(q*q+1e-7)**1.5,m=moves.get(j);w+=s;m.forEach((x,k)=>d[k]+=x*s)}
  if(!w)continue
  const t=1-far/reach,e=t*t*(3-2*t),n=at(N,i).map((x,k)=>x+d[k]/w*e),s=1/Math.hypot(...n)
  out.push([i,n.map(x=>x*s)])
 }
 for(const [i,n] of out)n.forEach((x,k)=>N[3*i+k]=x)
 console.log('Panels blended:',moves.size,'points on',parts.size,'edges')
}
// The gap between two panels is 3 mm wide with a rolled lip on either side:
// less than a pixel from a few metres. Give every point of the paint its
// distance to the middle of the nearest gap or of the thin black cord that is
// laid in some of them, so that the shader can draw an
// even line where the geometry can only offer dots. Paint has no other use
// for its UV.
function joints(g,near=.0012,wide=.007){
 const P=g.attributes.position.array,K=g.attributes.kind.array,I=g.index.array,U=g.attributes.uv,n=K.length
 const up=Int32Array.from({length:n},(_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},edges=new Map()
 for(let t=0;t<I.length;t+=3){
  if(K[I[t]]!==1||K[I[t+1]]!==1||K[I[t+2]]!==1)continue
  up[root(I[t])]=root(I[t+1]);up[root(I[t+1])]=root(I[t+2])
  for(let j=0;j<3;j++){const a=I[t+j],b=I[t+(j+1)%3],k=a<b?a*n+b:b*n+a;edges.has(k)?edges.set(k,-1):edges.set(k,I[t+(j+2)%3])}
 }
 const grid=(list,s)=>{const m=new Map();list.forEach((p,i)=>{const k=cell(p,s);m.has(k)?m.get(k).push(i):m.set(k,[i])});return m}
 const key=(x,y,z)=>((x+4096)*8192+y+4096)*8192+z+4096,cell=(p,s)=>key(...[0,1,2].map(k=>Math.floor(p[k]/s)))
 const nearest=(list,m,s,p,rings,skip)=>{
  const c=[0,1,2].map(k=>Math.floor(p[k]/s));let best=1e9,who=-1
  for(let r=0;r<=rings;r++){
   if(best<((r-1)*s)**2)break
   for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z+=Math.max(Math.abs(x),Math.abs(y))===r?1:Math.max(1,2*r))
    for(const i of m.get(key(c[0]+x,c[1]+y,c[2]+z))||[]){const q=list[i];if(q[3]===skip)continue
     const d=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(d<best){best=d;who=i}}
  }
  return [Math.sqrt(best),who]
 }
 const at=i=>[P[3*i],P[3*i+1],P[3*i+2]],less=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.sqrt(dot(a,a))||1;return a.map(x=>x/l)}
 const rim=[]
 for(const [k,c] of edges)if(c>=0){
  const a=Math.floor(k/n),b=k%n,e=unit(less(at(b),at(a))),w=less(at(c),at(a)),t=dot(w,e),inward=unit(w.map((x,j)=>x-t*e[j])),L=Math.hypot(...[0,1,2].map(j=>P[3*a+j]-P[3*b+j])),m=Math.max(1,Math.ceil(L/.0015))
  for(let s=0;s<=m;s++)rim.push([...[0,1,2].map(j=>P[3*a+j]+(P[3*b+j]-P[3*a+j])*s/m),root(a),inward])
 }
 // An edge that touches its neighbour is joined to it and borders no gap.
 const every=grid(rim,.004),free=rim.filter(p=>nearest(rim,every,.004,p,1,p[3])[0]>near);rim.length=0;for(const p of free)rim.push(p)
 const rims=grid(rim,.004),middle=[]
 for(const p of rim){
  const [d,i]=nearest(rim,rims,.004,p,2,p[3])
  if(d>=wide)continue
  // Panels that overlap show no gap: across a real one both lead away.
  const to=unit(less(rim[i],p.slice(0,3)));if(dot(p[4],to)>.4||dot(rim[i][4],to)<-.4)continue
  middle.push([0,1,2].map(k=>.5*(p[k]+rim[i][k])))
 }
 // A real gap is long. Specks at the corners of an opening are not one.
 const spots=grid(middle,.005),group=new Int32Array(middle.length).fill(-1),spans=[]
 for(let i=0;i<middle.length;i++)if(group[i]<0){
  const id=spans.length,todo=[i],lo=[9,9,9],hi=[-9,-9,-9];group[i]=id
  while(todo.length){const p=middle[todo.pop()],q=p.map(x=>Math.floor(x/.005));p.forEach((x,k)=>{lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)})
   for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)for(const j of spots.get(key(q[0]+x,q[1]+y,q[2]+z))||[])if(group[j]<0){group[j]=id;todo.push(j)}}
  spans.push(Math.hypot(...less(hi,lo)))
 }
 const long=middle.filter((_,i)=>spans[group[i]]>.06);middle.length=0;for(const p of long)middle.push(p)
 // Cords: tubes of black or rubber no thicker than 3.3 mm. Follow their axis.
 const cords=new Map()
 for(let t=0;t<I.length;t+=3)if(K[I[t]]===2||K[I[t]]===3){up[root(I[t])]=root(I[t+1]);up[root(I[t+1])]=root(I[t+2])}
 for(let t=0;t<I.length;t+=3)if(K[I[t]]===2||K[I[t]]===3){
  const v=[I[t],I[t+1],I[t+2]],r=root(v[0]),c=cords.get(r)||{thin:0,ids:new Set(),links:new Set()};cords.set(r,c)
  const e=[0,1,2].map(j=>Math.hypot(...less(at(v[j]),at(v[(j+1)%3]))));c.thin=Math.max(c.thin,Math.min(...e))
  v.forEach((i,j)=>{c.ids.add(i);if(e[j]>.0035)c.links.add(Math.min(i,v[(j+1)%3])*n+Math.max(i,v[(j+1)%3]))})
 }
 let laid=0
 for(const c of cords.values()){
  if(c.thin>.0017||!c.links.size)continue
  const list=[...c.ids].map(at),lo=[0,1,2].map(k=>Math.min(...list.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...list.map(p=>p[k])))
  if(Math.hypot(...less(hi,lo))<.1)continue
  const m=grid(list,.0034),axis=new Map()
  const core=i=>{
   if(axis.has(i))return axis.get(i)
   const p=at(i),q=p.map(x=>Math.floor(x/.0034)),s=[0,0,0];let w=0
   for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)for(const j of m.get(key(q[0]+x,q[1]+y,q[2]+z))||[])if(Math.hypot(...less(list[j],p))<.0034){w++;list[j].forEach((v,k)=>s[k]+=v)}
   const o=s.map(x=>x/w);axis.set(i,o);return o
  }
  laid++
  for(const l of c.links){const a=core(Math.floor(l/n)),b=core(l%n),L=Math.hypot(...less(a,b)),q=Math.ceil(L/.002);for(let s=0;s<=q;s++)middle.push(a.map((x,k)=>x+(b[k]-x)*s/q))}
 }
 // One point per half millimetre is enough.
 const seen=new Set(),kept=middle.filter(p=>{const k=cell(p,.0005);return !seen.has(k)&&seen.add(k)});middle.length=0;for(const p of kept)middle.push(p)
 const middles=grid(middle,.02);let lined=0
 for(let i=0;i<n;i++)if(K[i]===1){
  const d=Math.min(.5,nearest(middle,middles,.02,[P[3*i],P[3*i+1],P[3*i+2]],25,-1)[0])
  if(d<.006)lined++
  U.setXY(i,d<.04?d:Math.round(d*255)/255,0)
 }
 console.log('Panel gaps:',middle.length,'points,',laid,'cords,',lined,'vertices beside them')
}
// The search takes over a minute and depends on nothing but the body and the
// two functions above, so its result is kept under the hash of both.
{
 const g=meshes.find(m=>m.name==='body').geometry,{normal,uv}=g.attributes,where=(x,y,z)=>x>.70&&y>.17&&y<.68&&z<-1.66&&z>-2.02
 const bytesOf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),hash=createHash('sha256')
 for(const a of [g.attributes.position,normal,g.attributes.kind,uv,g.index])hash.update(bytesOf(a.array))
 const file='.tmp/joints-'+hash.update(blend+''+joints+where).digest('hex').slice(0,20)+'.bin',size=normal.array.byteLength
 if(existsSync(file)){const b=readFileSync(file);bytesOf(normal.array).set(b.subarray(0,size));bytesOf(uv.array).set(b.subarray(size));console.log('Panel gaps from',file)}
 else{blend(g,where);joints(g);mkdirSync('.tmp',{recursive:true});writeFileSync(file,Buffer.concat([bytesOf(normal.array),bytesOf(uv.array)]))}
}
for(const m of meshes)save(m)
if(pos!==ao.length)throw Error('Recompute the visibility cache with tools/bodyshell.mjs and tools/visibility.cpp')
const result=Buffer.concat(bytes)
const parts=uncrate(result.buffer.slice(result.byteOffset,result.byteOffset+result.length))
let error=0,normalError=0
for(const m of meshes){
 const g=parts(m.name),source=m.geometry
 const p=g.attributes.position
 if(source.index.array.some((x,i)=>x!==g.index.array[i]))throw Error('Index mismatch')
 for(let j=0;j<p.count;j++){
   let x=0,y=0,len=0
   for(let i=0;i<3;i++){
     const a=source.attributes.normal.array[j*3+i]
     x+=(p.array[j*3+i]-source.attributes.position.array[j*3+i])**2
     y+=(g.attributes.normal.array[j*3+i]/32767-a)**2
     len+=a*a
   }
   error=Math.max(error,Math.sqrt(x)*1000)
   if(len>.999)normalError=Math.max(normalError,Math.sqrt(y))
 }
}
console.log(meshes.length,'meshes,',result.length,'bytes, gzip',gzipSync(result,{level:7}).length,'bytes. Max position error',error.toFixed(5),'mm. Max unit normal error',normalError.toExponential(3))
mkdirSync('.tmp',{recursive:true})
writeFileSync('.tmp/vehicle.bin',result)
renameSync('.tmp/vehicle.bin','public/data/vehicle.bin')

