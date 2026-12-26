// Poly Haven CC0. Supply the unpacked 1k glTF downloads and forest_floor JPEG.
// node tools/outcrops.mjs path/to/folder
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
await simplify.ready
const root=process.argv[2]||'raw/poly',source=name=>join(root,name)
const chunks=[]
for(const name of ['rock_face_02','pine_roots']){
 const gltf=JSON.parse(readFileSync(source(name+'_1k.gltf')))
 const bin=readFileSync(source(name+'.bin'))
 function attr(i){
  const a=gltf.accessors[i],b=gltf.bufferViews[a.bufferView]
  const T=a.componentType===5123?Uint16Array:Float32Array
  return new T(bin.buffer,bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type]))
 }
 for(const mesh of gltf.meshes){
  const p=mesh.primitives[0],a=p.attributes,points=attr(a.POSITION),uv=attr(a.TEXCOORD_0),norm=attr(a.NORMAL)
  const [ids]=simplify.simplifyWithAttributes(attr(p.indices),points,3,uv,2,[.12,.12],null,(name==='pine_roots'?920:2080)*3,.22,['Permissive','RegularizeLight'])
  const indices=[],lookup=new Map(),vertices=[]
  const {min,max}=gltf.accessors[a.POSITION]
  for(const id of ids){
   if(!lookup.has(id)){
    lookup.set(id,vertices.length/8)
    for(let k=0;k<3;k++)vertices.push(Math.round(4096*(points[id*3+k]-(k===1?0:(min[k]+max[k])*.5))))
    for(let k=0;k<3;k++)vertices.push(Math.round(32767*norm[id*3+k]))
    vertices.push(Math.round(30000*uv[id*2]),Math.round(30000*uv[id*2+1]))
   }
   indices.push(lookup.get(id))
  }
  chunks.push(new Uint16Array([lookup.size,indices.length]),new Int16Array(vertices),new Uint16Array(indices))
  console.log(name,lookup.size,ids.length/3)
 }
}
writeFileSync('public/data/outcrops.bin',Buffer.concat(chunks.map(a=>Buffer.from(a.buffer))))
const tiles=['rock_face_02','pine_roots_a','pine_roots_b','forest_floor']
const inputs=await Promise.all(tiles.map(async(name,i)=>({
 input:await sharp(source(name+'_diff_1k.jpg')).resize(512,512).png().toBuffer(),left:i%2*512,top:(i>>1)*512
})))
await sharp({create:{width:1024,height:1024,channels:3,background:'black'}}).composite(inputs).jpeg({quality:87}).toFile('public/art/outcrops.jpg')
