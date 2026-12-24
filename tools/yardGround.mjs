// Read the same quantised ground triangles used in the running game.
import {readFileSync} from 'node:fs'
import {fitApproaches} from '../src/world/approaches.js'
import {Ground} from '../src/world/ground.js'

export function yardGround(road){
 const world=new Ground(road)
 for(const key of ['land0','land1']){
   const raw=readFileSync('public/data/'+key+'.bin')
   for(let pos=0;pos<raw.length;){
     const n=raw.readUInt32LE(pos),tri=raw.readUInt32LE(pos+4),size=raw.readUInt32LE(pos+8)
     const base=[12,16,20].map(j=>raw.readFloatLE(pos+j)),scale=raw.readFloatLE(pos+24)
     pos+=28
     if(size<=768){
       const pts=new Float32Array(n*3)
       for(let i=0;i<n;i++)for(let j=0;j<3;j++)pts[i*3+j]=base[j]+scale*raw.readUInt16LE(pos+i*10+j*2)
       const faces=new Uint16Array(raw.buffer,raw.byteOffset+pos+10*n,tri*3)
       fitApproaches(road,base[0],base[2],size,pts)
       world.add({geometry:{attributes:{position:{array:pts}},index:{array:faces}}},base[0],base[2],size)
     }
     pos+=n*10+tri*6
   }
 }
 return world
}
