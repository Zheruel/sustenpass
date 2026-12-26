// Bake a conservative low terrain surface for the visibility pass and
// directional indirect light along the surveyed road. No original scans needed.
import {readFileSync,writeFileSync} from 'node:fs'
import {Road} from '../src/route.js'
const read=name=>new Uint8Array(readFileSync('public/data/'+name+'.bin')).buffer
const road=new Road(new Float32Array(read('line')),[])
const size=384,step=32,low=new Int16Array(size*size).fill(32767)
const cell=x=>Math.floor(x/step)+size/2
for(const name of ['land0','land1']){
 const raw=read(name),v=new DataView(raw)
 for(let p=0;p<raw.byteLength;){
  const n=v.getUint32(p,true),count=v.getUint32(p+4,true)
  const x=v.getFloat32(p+12,true),y=v.getFloat32(p+16,true),z=v.getFloat32(p+20,true),k=v.getFloat32(p+24,true)
  p+=28
  const verts=new Uint16Array(raw,p,n*5);p+=10*n
  const ids=new Uint16Array(raw,p,count*3);p+=6*count
  for(let i=0;i<ids.length;i+=3){
   const a=ids[i]*5,b=ids[i+1]*5,c=ids[i+2]*5
   const x0=cell(x+k*Math.min(verts[a],verts[b],verts[c])),x1=cell(x+k*Math.max(verts[a],verts[b],verts[c]))
   const z0=cell(z+k*Math.min(verts[a+2],verts[b+2],verts[c+2])),z1=cell(z+k*Math.max(verts[a+2],verts[b+2],verts[c+2]))
   const h=Math.floor(y+k*Math.min(verts[a+1],verts[b+1],verts[c+1]))-8
   for(let j=Math.max(0,z0);j<=Math.min(size-1,z1);j++)for(let l=Math.max(0,x0);l<=Math.min(size-1,x1);l++){
    const idx=j*size+l;low[idx]=Math.min(low[idx],h)
   }
  }
 }
}
for(let i=0;i<low.length;i++)if(low[i]===32767)low[i]=0
writeFileSync('public/data/horizon.bin',new Uint8Array(low.buffer))

import {bake} from './irradiance.mjs'
writeFileSync('public/data/indirect.bin',bake(road,read))
