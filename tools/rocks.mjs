// Simplify the scanned Poly Haven rock surfaces offline, preserving the original UVs.
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
await simplifier.ready
const rocks=[['rock_moss_set_01',3],['rock_moss_set_02',3],['boulder_01',0],['rock_07',0]]
function source(id){
 const g=JSON.parse(readFileSync('raw/poly/'+id+'.gltf','utf8')),blob=readFileSync('raw/poly/'+id+'.bin')
 function read(ix){
  const a=g.accessors[ix],b=g.bufferViews[a.bufferView]
  const T={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  return new T(blob.buffer,blob.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type]))
 }
 return function extract(i){
  const p=g.meshes[i].primitives[0],att=p.attributes,a=g.accessors[att.POSITION]
  const pos=read(att.POSITION),d=Math.max(...a.max.map((x,j)=>x-a.min[j]))
  const normalized=pos.map((x,k)=>(x-(a.min[k%3]+a.max[k%3])*.5)/d)
  return [read(p.indices),normalized,read(att.NORMAL),read(att.TEXCOORD_0)]
 }
}
const q=x=>Math.round(x*1e4)/1e4
function reduce([index,pts,n,uv],goal,slot){
 const [ids,e]=simplifier.simplifyWithAttributes(index,pts,3,uv,2,[.116,.116],null,goal*3,.32,['Permissive','RegularizeLight'])
 const vs=[],out=[],known=new Map()
 for(const i of ids){
  if(!known.has(i)){
    known.set(i,vs.length/8)
    vs.push(q(pts[i*3]),q(pts[i*3+1]),q(pts[i*3+2]),q(n[i*3]),q(n[i*3+1]),q(n[i*3+2]),q((uv[i*2]+slot%2)*.5),q((uv[i*2+1]+(slot>>1))*.5))
  }
  out.push(known.get(i))
 }
 console.log(slot,goal,ids.length/3,vs.length/8,q(e))
 return [vs,out]
}
const out=rocks.map(([id,i],slot)=>{
 const mesh=source(id)(i)
 return [reduce(mesh,224,slot),reduce(mesh,52,slot),reduce(mesh,18,slot)]
})
writeFileSync('public/data/stones.json',JSON.stringify(out))

