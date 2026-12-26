// Spatial index for the existing compressed survey packs. Run after ortho_pack.py.
import {readFileSync,writeFileSync} from 'node:fs'
const ids=[]
for(let i=1;i<=5;i++){
 const b=readFileSync('public/data/survey'+i+'.bin'),list=[]
 for(let k=0;k<b.readUInt32LE(0);k++){
  const p=4+k*20
  list.push(b.readInt32LE(p)*1048576+(b.readInt32LE(p+4)+64)*256+b.readInt32LE(p+8)+64)
 }
 ids.push(list)
}
writeFileSync('src/world/survey-index.json',JSON.stringify(ids)+'\n')
