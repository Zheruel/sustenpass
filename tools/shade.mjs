// The lighter body that throws the car's shadow: public/data/shade.bin, in the
// format of vehicle.bin with nothing but positions. Run after tools/coach.mjs.
import {uncrate} from '../src/coach/packed.js'
import {MeshoptSimplifier as M} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
await M.ready
const slice=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
const body=uncrate(slice(readFileSync('public/data/vehicle.bin')))('body'),P=body.attributes.position.array
// A shadow has no colours or creases: one point where the panels had several.
const seen=new Map(),points=[],weld=Uint32Array.from({length:P.length/3},(_,i)=>{
 const q=[0,1,2].map(j=>Math.round(P[i*3+j]*13600)),key=q.join();let k=seen.get(key)
 if(k===undefined){seen.set(key,k=points.length);points.push(q)}return k
})
const all=[];for(let i=0;i<body.index.count;i+=3){const t=[0,1,2].map(j=>weld[body.index.array[i+j]]);if(new Set(t).size===3)all.push(...t)}
const [few,error]=M.simplify(Uint32Array.from(all),Float32Array.from(points.flat(),x=>x/13600),3,40000*3,.0012,['Prune'])
const map=new Map(),keep=[],index=Array.from(few,i=>{let k=map.get(i);if(k===undefined){map.set(i,k=keep.length);keep.push(points[i])}return k})
const n=keep.length,name='body',head=Buffer.alloc(8),meta=Buffer.alloc(13+name.length),data=Buffer.alloc(n*20),ids=[]
head.writeUInt32LE(0x33544753);head.writeUInt32LE(1,4)
meta.writeUInt32LE(n,0);meta.writeUInt32LE(index.length,4);meta.writeUInt32LE(index.length,8);meta[12]=name.length;meta.write(name,13)
for(let j=0;j<3;j++)keep.reduce((old,p,i)=>{const d=p[j]-old;data[2*n*j+i]=d;data[2*n*j+n+i]=d>>8;return p[j]},0)
index.reduce((old,x)=>{const f=x-old;let d=(f<<1)^(f>>31);while(d>127){ids.push((d&127)|128);d>>>=7}ids.push(d);return x},0)
const out=Buffer.concat([head,meta,data,Buffer.from(ids)]),back=uncrate(slice(out))('body')
if(back.index.array.some((x,i)=>x!==index[i])||keep.some((p,i)=>Math.abs(back.attributes.position.array[i*3]*13600-p[0])>.5))throw Error('Does not read back')
writeFileSync('public/data/shade.bin',out)
console.log(body.index.count/3,'->',index.length/3,'triangles,',n,'points, error',(error*4600).toFixed(1),'mm,',out.length,'bytes, gzip',gzipSync(out).length)
