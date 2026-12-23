// Land for the distance. Tiles far outside the valley are thinned for good in
// land1.bin (kept below a pixel from the road). Tiles along the road get a
// second index, used from a few hundred metres on, in mids.bin.
// Run once on a fresh land1.bin, then tools/levels.mjs.
import {MeshoptSimplifier as S} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
await S.ready
const CAP={256:.3,768:1.1,2048:3,4096:9},mids=[],stats={}
for(const name of ['land0','land1']){
 const raw=readFileSync('public/data/'+name+'.bin'),out=[]
 for(let pos=0;pos<raw.length;){
  const start=pos,n=raw.readUInt32LE(pos),nt=raw.readUInt32LE(pos+4),size=raw.readUInt32LE(pos+8),step=raw.readFloatLE(pos+24);pos+=28
  const verts=Buffer.from(raw.subarray(pos,pos+n*10)),p=new Float32Array(n*3);for(let i=0;i<n;i++)for(let j=0;j<3;j++)p[i*3+j]=verts.readUInt16LE(i*10+j*2)*step
  pos+=n*10;const idx=new Uint32Array(nt*3);for(let i=0;i<idx.length;i++)idx[i]=raw.readUInt16LE(pos+i*2);pos+=nt*6
  const [ids,err]=S.simplify(idx,p,3,3,CAP[size],['LockBorder','ErrorAbsolute'])
  const st=stats[size]??={before:0,after:0,err:0};st.before+=nt;st.after+=ids.length/3;st.err=Math.max(st.err,err)
  if(size<2000){const b=Buffer.alloc(4+ids.length*2);b.writeUInt32LE(ids.length/3,0);for(let i=0;i<ids.length;i++)b.writeUInt16LE(ids[i],4+i*2);mids.push(b);out.push(raw.subarray(start,pos));continue}
  const map=new Int32Array(n).fill(-1),keep=[];for(let i=0;i<ids.length;i++){const v=ids[i];if(map[v]<0){map[v]=keep.length;keep.push(v)}ids[i]=map[v]}
  const b=Buffer.alloc(28+keep.length*10+ids.length*2);raw.copy(b,0,start,start+28);b.writeUInt32LE(keep.length,0);b.writeUInt32LE(ids.length/3,4)
  keep.forEach((v,i)=>verts.copy(b,28+i*10,v*10,v*10+10));const o=28+keep.length*10;for(let i=0;i<ids.length;i++)b.writeUInt16LE(ids[i],o+i*2);out.push(b)
 }
 if(name==='land1')writeFileSync('public/data/land1.bin',Buffer.concat(out))
}
writeFileSync('public/data/mids.bin',Buffer.concat(mids));console.log(stats)
