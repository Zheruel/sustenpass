// Lighter copies of the car for other drivers: public/data/rival.bin, in the
// format of vehicle.bin. Run after tools/coach.mjs. Node only.
import * as T from 'three'
import {makeCar} from '../src/car.js'
import {uncrate} from '../src/coach/packed.js'
import {MeshoptSimplifier as M} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
await M.ready;M.useExperimentalFeatures=true
const file=readFileSync('public/data/vehicle.bin')
const {scaffold,interior,wheels}=makeCar(null,null,file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
scaffold.position.set(0,0,0)
const c={u:0,rpm:950,steer:0,steerRear:0,gear:1,time:0,roll:0,spinAngle:0,pitch:0,yaw:0,ay:0,ax:0,r:0,rough:0,axleSpeeds:[0,0,0,0]}
interior(c,0);wheels.forEach(f=>f(c));scaffold.updateMatrixWorld(true)
const found={}
scaffold.traverse(o=>{if(o.isMesh&&o.geometry.attributes.kind)(found[o.name||o.parent.name]||=[]).push(o)})
/** Everything as one list of vertices, moved by its own matrix if asked. */
function gather(names,place=true){
 const v={p:[],n:[],c:[],k:[],uv:[],ao:[]},ix=[]
 for(const m of names.flatMap(n=>found[n]||[])){
  const {position:p,normal:n,color:c,kind:k,uv,ambient:a}=m.geometry.attributes,at=v.k.length,x=new T.Vector3(),N=new T.Matrix3().getNormalMatrix(m.matrixWorld)
  for(let i=0;i<k.count;i++){
   x.fromBufferAttribute(p,i);if(place)x.applyMatrix4(m.matrixWorld);v.p.push(x.x,x.y,x.z)
   x.fromBufferAttribute(n,i);if(place)x.applyMatrix3(N);x.normalize();v.n.push(x.x,x.y,x.z)
   v.c.push(c.getX(i),c.getY(i),c.getZ(i));v.k.push(k.getX(i));v.uv.push(uv.getX(i),uv.getY(i));v.ao.push(a?a.getX(i):1,a?a.getY(i):1)
  }
  for(const i of m.geometry.index.array)ix.push(i+at)
 }
 return {v,ix:new Uint32Array(ix)}
}
function reduce({v,ix},triangles,error){
 const n=v.k.length,extra=new Float32Array(n*7)
 for(let i=0;i<n;i++){extra.set([v.n[i*3],v.n[i*3+1],v.n[i*3+2],v.c[i*3],v.c[i*3+1],v.c[i*3+2],v.k[i]/8],i*7)}
 const [out,e]=M.simplifyWithAttributes(ix,new Float32Array(v.p),3,extra,7,[.35,.35,.35,.5,.5,.5,1],null,Math.min(ix.length,triangles*3),error,['Prune'])
 return out
}
function pack(name,{v},ix,continuous){
 const map=new Map(),keep=[],index=ix.map?Array.from(ix,i=>{let k=map.get(i);if(k===undefined){map.set(i,k=keep.length);keep.push(i)}return k}):[]
 const n=keep.length,meta=Buffer.alloc(13+name.length),data=Buffer.alloc(n*20),ids=Buffer.alloc(index.length*3)
 meta.writeUInt32LE(n,0);meta.writeUInt32LE(index.length,4);meta.writeUInt32LE(continuous??index.length,8);meta[12]=name.length;meta.write(name,13)
 const old=new Int32Array(7),delta=(i,j,x)=>{const d=x-old[j];data[2*n*j+i]=d;data[2*n*j+n+i]=d>>8;old[j]=x}
 keep.forEach((s,i)=>{
  const k=v.k[s],[x,y,z]=[v.n[s*3],v.n[s*3+1],v.n[s*3+2]],q=1/(Math.abs(x)+Math.abs(y)+Math.abs(z)||1)
  for(let j=0;j<3;j++)delta(i,j,Math.round(v.p[s*3+j]*13600))
  delta(i,3,Math.round((z<0?(1-Math.abs(y)*q)*(x<0?-1:1):x*q)*32767));delta(i,4,Math.round((z<0?(1-Math.abs(x)*q)*(y<0?-1:1):y*q)*32767))
  const free=k===8||k===11||k===43,scale=free?256:65535
  delta(i,5,Math.round(v.uv[s*2]*scale));delta(i,6,Math.round(v.uv[s*2+1]*(k===29||k===39?64:scale)))
  data[n*14+i]=k
  for(let j=0;j<3;j++)data[n*(15+j)+i]=Math.min(255,Math.round(v.c[s*3+j]*255))
  for(let j=0;j<2;j++)data[n*(18+j)+i]=Math.round(v.ao[s*2+j]*255)
 })
 let h=0,p=0
 for(const x of index){const f=x-h;let d=(f<<1)^(f>>31);h=x;while(d>127){ids[p++]=(d&127)|128;d>>>=7}ids[p++]=d}
 console.log(name.padEnd(14),n,'vertices',index.length/3,'triangles')
 return [meta,data,ids.subarray(0,p)]
}
const parts=[]
const inside=gather(['dashboard','seats','wheel','suit','helmet','glove','upper','forearm','elbow'])
const body=gather(['body']),glass=gather(['glass']),left=n=>({v:gather([n],false).v,mesh:found[n][0]})
/** Join two already reduced index lists over one vertex pool. */
const join=(a,ai,b,bi)=>{const at=a.v.k.length,v={};for(const k in a.v){v[k]=new Array(a.v[k].length+b.v[k].length);let i=0;for(const x of a.v[k])v[k][i++]=x;for(const x of b.v[k])v[k][i++]=x}return [{v},[...ai,...Array.from(bi,i=>i+at)]]}
for(const [lod,shell,cabin,pane,tyre,spoke,brake,error] of [[1,52000,9000,5000,4200,3600,900,.0025],[2,9000,1500,1100,700,500,0,.012],[3,2200,300,300,170,90,0,.06]]){
 const [all,ix]=join(body,reduce(body,shell,error),inside,reduce(inside,cabin,error*4))
 parts.push(pack('body'+lod,all,Uint32Array.from(ix)));parts.push(pack('glass'+lod,glass,reduce(glass,pane,error*2)))
 for(const end of ['front','rear']){
  found.one=[found[end+' rim'][0]];const g=found.one[0].geometry,cut=g.userData.continuous,pool=gather(['one'],false)
  const a=reduce({v:pool.v,ix:pool.ix.slice(0,cut)},tyre,error*2),b=reduce({v:pool.v,ix:pool.ix.slice(cut)},spoke,error*2)
  parts.push(pack(end+' rim'+lod,pool,Uint32Array.from([...a,...b]),a.length))
  if(brake){found.one=[found[end+' brake'][0]];const q=gather(['one'],false);parts.push(pack(end+' brake'+lod,q,reduce(q,brake,error)))}
 }
}
const head=Buffer.alloc(8);head.writeUInt32LE(0x33544753);head.writeUInt32LE(parts.length,4)
const out=Buffer.concat([head,...parts.flat()])
uncrate(out.buffer.slice(out.byteOffset,out.byteOffset+out.length))
writeFileSync('public/data/rival.bin',out)
console.log(out.length,'bytes, gzip',gzipSync(out).length)
