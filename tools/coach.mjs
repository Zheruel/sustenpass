// Store local geometry in a cache that can be decoded in one pass. The
// runtime and this offline tool use the very same assembly and pivots.
import {collect} from './bodyshell.mjs'
import {uncrate} from '../src/coach/packed.js'
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'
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
   const variableUV=k===8||k===11||k===43
   const uvSet=variableUV||[6,7,12,13,15,18,20,21,22,23,29,31,33,39,41,42,44,46,47].includes(k)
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

