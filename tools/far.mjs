// The car as the chase camera sees it: public/data/far.bin. The same points
// as vehicle.bin, with shorter lists of triangles for a picture in which one
// pixel covers more than three millimetres. Run after tools/coach.mjs.
import {uncrate,cloth} from '../src/coach/packed.js'
import {capIndices} from '../src/coach/ceramic.js'
import {MeshoptSimplifier as M} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
await M.ready
const slice=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
const read=uncrate(slice(readFileSync('public/data/vehicle.bin')))
// Name and largest departure from the true surface in millimetres.
export const FAR={body:.7,glass:.9,dashboard:4,seats:4,wheel:4,'front brake':1.6,'rear brake':1.6,'front rim':.7,'rear rim':.7}
const parts=[]
for(const [name,mm] of Object.entries(FAR))for(let copy=0;copy<(/ rim| brake/.test(name)?2:1);copy++){
 const g=read(name),P=g.attributes.position.array,N=g.attributes.normal,K=g.attributes.kind,C=g.attributes.color,U=g.attributes.uv,A=g.attributes.ambient
 const W=9,at=new Float32Array(K.count*W)
 for(let i=0;i<K.count;i++){
  const k=K.getX(i)
  // The distance to a panel gap counts near the gap only.
  const u=k===1?Math.min(1,U.getX(i)*40):cloth(k)?0:U.getX(i),v=cloth(k)?0:U.getY(i)
  at.set([N.getX(i),N.getY(i),N.getZ(i),C.getX(i),C.getY(i),C.getZ(i),u,v,A.getX(i)],i*W)
 }
 // How much a full step of the attribute counts, in lengths of the part.
 const near=name==='body'||name==='glass',n=near?.15:.05,weights=[n,n,n,.2,.2,.2,.1,.1,.1]
 const ends=/rim/.test(name)?[0,capIndices(name==='front rim'),g.userData.continuous,g.index.count]:[0,g.index.count]
 const lists=[]
 for(let i=1;i<ends.length;i++){
  const part=Uint32Array.from(g.index.array.subarray(ends[i-1],ends[i]))
  lists.push(part.length?M.simplifyWithAttributes(part,P,3,at,W,weights,null,0,mm/1000,['ErrorAbsolute','Prune','Sparse'])[0]:part)
 }
 parts.push({name,lists})
 console.log(name.padEnd(12),(g.index.count/3e3).toFixed(1).padStart(6)+'k ->',(lists.reduce((s,l)=>s+l.length,0)/3e3).toFixed(1).padStart(6)+'k')
}
const text=JSON.stringify(parts.map(({name,lists})=>[name,lists.map((s=>l=>s+=l.length)(0))])),head=Buffer.alloc(4),ids=[]
head.writeUInt32LE(Buffer.byteLength(text))
for(const {lists} of parts){let old=0;for(const l of lists)for(const x of l){const f=x-old;let d=(f<<1)^(f>>31);while(d>127){ids.push((d&127)|128);d>>>=7}ids.push(d);old=x}}
const out=Buffer.concat([head,Buffer.from(text),Buffer.from(ids)])
writeFileSync('public/data/far.bin',out)
console.log(out.length,'bytes, gzip',gzipSync(out).length)
