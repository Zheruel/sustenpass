// Preserve shared edges exactly. Coarser index buffers serve the car paint,
// mirrors and very distant terrain using the same quantized position data.
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
await simplifier.ready
const output=[]
let metrics={}
for(const name of ['land0','land1']){
 const raw=readFileSync('public/data/'+name+'.bin')
 for(let pos=0;pos<raw.length;){
  const n=raw.readUInt32LE(pos),nt=raw.readUInt32LE(pos+4),size=raw.readUInt32LE(pos+8),step=raw.readFloatLE(pos+24)
  const points=new Float32Array(n*3),lock=new Uint8Array(n),distance=new Float32Array(n)
  pos+=28
  const p=new Uint16Array(raw.buffer,raw.byteOffset+pos,n*5)
  for(let i=0;i<n;++i){
   const edge=raw[pos+i*10+9]
   lock[i]=edge>=20&&edge<33?1:0
   distance[i]=Math.min(1,edge/86)
   points[3*i]=p[5*i]*step
   points[3*i+1]=p[5*i+1]*step
   points[3*i+2]=p[5*i+2]*step
  }
  pos+=n*10
  const tris=new Uint16Array(raw.buffer,raw.byteOffset+pos,nt*3)
  pos+=nt*6
  const count=Math.floor(nt*(size===256?.076:size===768?.105:.171))
  const [ids,error]=simplifier.simplifyWithAttributes(tris,points,3,distance,1,[.19],lock,Math.max(3,3*count),.063,['LockBorder','RegularizeLight'])
  const bytes=Buffer.alloc(8+ids.byteLength)
  bytes.writeUInt32LE(ids.length/3,0)
  bytes.writeFloatLE(error*simplifier.getScale(points,3),4)
  bytes.set(new Uint8Array(ids.buffer,ids.byteOffset,ids.byteLength),8)
  output.push(bytes)
  const m=metrics[size]??={source:0,result:0,error:0,tiles:0}
  m.source+=nt;m.result+=ids.length/3;m.error+=bytes.readFloatLE(4);m.tiles++
 }
}
for(const m of Object.values(metrics))m.meanError=m.error/m.tiles
console.log(metrics)
writeFileSync('public/data/levels.bin',Buffer.concat(output))

