// Match the Poly Haven trunk positions to the two planes of the canopy bake.
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
await simplifier.ready
const output=[]
for(const id of ['fir_tree_01','tree_small_02']){
 const g=JSON.parse(readFileSync('raw/poly/'+id+'.gltf','utf8')),blob=readFileSync('raw/poly/'+id+'.bin')
 function read(ix){
  const a=g.accessors[ix],b=g.bufferViews[a.bufferView]
  const T={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  return new T(blob.buffer,blob.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type]))
 }
 for(const mesh of g.meshes.slice(0,id.startsWith('fir')?3:1)){
  const parts=mesh.primitives
  const p=parts.find(v=>g.materials[v.material].name.includes('trunk'))
  const bounds=parts.map(part=>g.accessors[part.attributes.POSITION])
  const low=Math.min(...bounds.map(a=>a.min[1])),high=Math.max(...bounds.map(a=>a.max[1]))*1.008
  const r=Math.max(...bounds.flatMap(a=>[a.max[0],a.max[2],-a.min[0],-a.min[2]]))*1.07
  const tr=g.materials[p.material].pbrMetallicRoughness.baseColorTexture.extensions?.KHR_texture_transform
  const idx=read(p.indices),pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=p.attributes.TEXCOORD_0===undefined?Float32Array.from({length:pos.length/3*2},(_,j)=>{
    const i=Math.floor(j/2)*3
    return j%2===0?Math.atan2(pos[i+2],pos[i])/(2*Math.PI)+.5:pos[i+1]*.25
  }):read(p.attributes.TEXCOORD_0)
  const [tri,e]=simplifier.simplifyWithAttributes(idx,pos,3,uv,2,[.013,.013],null,(id.startsWith('fir')?234:470)*3,.17,['Permissive','RegularizeLight'])
  const vs=[],out=[],known=new Map()
  for(const i of tri){
   if(!known.has(i)){
    known.set(i,vs.length/8)
    vs.push(pos[i*3]/r,(pos[i*3+1]-low)/(high-low),pos[i*3+2]/r,norm[i*3],norm[i*3+1],norm[i*3+2],
     uv[i*2]*(tr?.scale[0]??1)+(tr?.offset[0]??0),uv[i*2+1]*(tr?.scale[1]??1)+(tr?.offset[1]??0))
   }
   out.push(known.get(i))
  }
  console.log(id,vs.length/8,tri.length/3,low,high,r,e)
  output.push([vs.map(v=>Math.round(v*1e5)/1e5),out])
 }
}
writeFileSync('public/data/trunks.json',JSON.stringify(output))
