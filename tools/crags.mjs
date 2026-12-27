// Scanned rock set into the steep faces and ridges near the road: overhangs,
// ledges and broken outlines that a height field cannot have.
// OUT=.tmp/scan python3 tools/poly_get.py 1k mountainside rock_face_01 rock_moss_set_01
// node tools/crags.mjs [.tmp/scan]     writes public/data/crags.bin, public/art/crags.jpg
// Scans: Poly Haven, CC0. Aerial colour © swisstopo.
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'
import {Vector3,Matrix4,Quaternion} from 'three'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {tiles,road,read,json} from './lib/survey.mjs'
await simplify.ready
const root=process.argv[2]||'.tmp/scan'
// File, mesh inside it, triangles of the two fine levels and the far one.
const KINDS=[['mountainside',0,[2600,700,170]],['rock_face_01',0,[2000,520,130]],['rock_moss_set_01',3,[1400,420,110]]]

const shapes=[],tilesets=[]
for(const [name,pick,budgets] of KINDS){
 const gltf=JSON.parse(readFileSync(`${root}/${name}/${name}.gltf`)),bin=readFileSync(`${root}/${name}/${name}.bin`)
 const attr=i=>{const a=gltf.accessors[i],b=gltf.bufferViews[a.bufferView],T={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  return new T(bin.buffer.slice(bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0)+a.count*{SCALAR:1,VEC2:2,VEC3:3}[a.type]*T.BYTES_PER_ELEMENT))}
 const prim=gltf.meshes[pick].primitives[0],p=attr(prim.attributes.POSITION),n=attr(prim.attributes.NORMAL),uv=attr(prim.attributes.TEXCOORD_0),ids=Uint32Array.from(attr(prim.indices))
 const {min,max}=gltf.accessors[prim.attributes.POSITION]
 // The origin sits in the rock: what lies behind it goes into the mountain.
 const origin=[(min[0]+max[0])/2,min[1]+(max[1]-min[1])*.38,min[2]+(max[2]-min[2])*.42]
 const radius=Math.hypot(...[0,1,2].map(k=>Math.max(max[k]-origin[k],origin[k]-min[k])))
 // Scans are cut into many pieces of texture: join the points to simplify.
 const at=new Map(),weld=Uint32Array.from(ids,i=>{const k=[0,1,2].map(a=>p[i*3+a].toFixed(3)).join();if(!at.has(k))at.set(k,i);return at.get(k)})
 const levels=budgets.map(budget=>{
  let [out]=simplify.simplifyWithAttributes(weld,p,3,n,3,[.35,.35,.35],null,budget*3,1,[])
  if(out.length>budget*3*1.5)[out]=simplify.simplifySloppy(weld,p,3,null,budget*3,1)
  const seen=new Map(),vertices=[],index=[]
  for(const i of out){
   if(!seen.has(i)){seen.set(i,seen.size);vertices.push(...[0,1,2].map(k=>Math.round((p[i*3+k]-origin[k])*1024)),...[0,1,2].map(k=>Math.round(n[i*3+k]*32767)),Math.round((uv[i*2]%1+1)%1*65535),Math.round((uv[i*2+1]%1+1)%1*65535))}
   index.push(seen.get(i))
  }
  console.log(name,seen.size,'vertices',index.length/3,'triangles')
  return {vertices,index}
 })
 shapes.push({levels,radius,depth:max[2]-origin[2]})
 // Red, green: the scan's normals. Blue: its light and dark, mean one half.
 const [colour,normal]=await Promise.all(['diff','nor_gl'].map(k=>sharp(`${root}/${name}/textures/${name}_${k}_1k.jpg`).resize(1024,1024).removeAlpha().raw().toBuffer()))
 let sum=0,count=0;const lum=i=>colour[i*3]*.31+colour[i*3+1]*.52+colour[i*3+2]*.17
 for(let i=0;i<1<<20;i++)if(lum(i)>8){sum+=lum(i);count++}
 const out=Buffer.alloc(3<<20),mean=sum/count
 for(let i=0;i<1<<20;i++){out[i*3]=normal[i*3];out[i*3+1]=normal[i*3+1];out[i*3+2]=Math.min(255,lum(i)/mean*127.5)}
 tilesets.push(out)
}
await sharp({create:{width:2048,height:2048,channels:3,background:'#80807f'}})
 .composite(tilesets.map((input,i)=>({input,raw:{width:1024,height:1024,channels:3},left:i%2*1024,top:(i>>1)*1024})))
 .jpeg({quality:88,chromaSubsampling:'4:4:4'}).toFile('public/art/crags.jpg')

// ---- Where they stand.
const R=road(),CELL=40,near=new Map(),p0={}
for(let s=0;s<R.end;s+=4){R.at(s,p0);const key=Math.floor(p0.x/CELL)+','+Math.floor(p0.z/CELL);(near.get(key)||near.set(key,[]).get(key)).push([p0.x,p0.y,p0.z,p0.width,!!p0.tunnel])}
/** Flat distance from the edge of the road, up to `reach` metres. */
function clear(x,z,reach){
 let best=reach,y=0;const n=Math.ceil(reach/CELL)
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const q of near.get((Math.floor(x/CELL)+i)+','+(Math.floor(z/CELL)+j))||[]){const d=Math.hypot(q[0]-x,q[2]-z)-q[3];if(d<best){best=d;y=q[1]}}
 return {d:best,y}
}
const houses=json('buildings').map(b=>b[0])
const geology=new Uint8Array(read('geology'))
const chart=(x,z,layer,c)=>{const i=Math.max(0,Math.min(1023,Math.floor((x+10000)/20000*1024))),j=Math.max(0,Math.min(1023,Math.floor((z+7000)/16000*1024)));return geology[(layer*1048576+j*1024+i)*4+c]/255}
const aerial=await sharp('public/data/valley.jpg',{limitInputPixels:false}).resize(2000,1600).removeAlpha().raw().toBuffer()
const photo=(x,z)=>{const k=3*(Math.max(0,Math.min(1599,(z+7000)/10|0))*2000+Math.max(0,Math.min(1999,(x+10000)/10|0)));return [aerial[k]/255,aerial[k+1]/255,aerial[k+2]/255]}

// Heights on a 20 m grid tell a crest from a flank.
const W=1000,H=800,dem=new Float32Array(W*H).fill(-1e4),land=tiles()
for(const {position:p} of land)for(let i=0;i<p.length;i+=3){const x=(p[i]+10000)/20|0,z=(p[i+2]+7000)/20|0;if(x>=0&&z>=0&&x<W&&z<H)dem[z*W+x]=Math.max(dem[z*W+x],p[i+1])}
const high=(x,z)=>dem[Math.max(0,Math.min(H-1,(z+7000)/20|0))*W+Math.max(0,Math.min(W-1,(x+10000)/20|0))]
const crest=(x,y,z)=>{let n=0,s=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const h=high(x+a*55,z+b*55);if(h>-9000){s+=h;n++}}return n>5?y-s/n:0}

let seed=971
const rnd=()=>(seed=seed*16807%2147483647)/2147483647
const placed=new Map(),out=[]
function free(x,y,z,r){
 const G=24
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of placed.get((Math.floor(x/G)+i)+','+(Math.floor(z/G)+j))||[])if(Math.hypot(q[0]-x,q[1]-y,q[2]-z)<(q[3]+r)*.56)return false
 const key=Math.floor(x/G)+','+Math.floor(z/G);(placed.get(key)||placed.set(key,[]).get(key)).push([x,y,z,r]);return true
}
const v=[new Vector3(),new Vector3(),new Vector3()],e1=new Vector3(),e2=new Vector3(),normal=new Vector3(),point=new Vector3()
const X=new Vector3(),Y=new Vector3(),Z=new Vector3(),up=new Vector3(0,1,0),basis=new Matrix4(),q=new Quaternion(),roll=new Quaternion()
for(const {position:p,index:I,size} of land){
 if(size>2048)continue
 for(let t=0;t<I.length;t+=3){
  v.forEach((u,k)=>u.fromArray(p,I[t+k]*3))
  normal.crossVectors(e1.subVectors(v[1],v[0]),e2.subVectors(v[2],v[0]));const area=normal.length()/2
  if(area<.5)continue
  normal.normalize();if(normal.y<0)normal.negate()
  if(normal.y>.80)continue
  const cx=(v[0].x+v[1].x+v[2].x)/3,cy=(v[0].y+v[1].y+v[2].y)/3,cz=(v[0].z+v[1].z+v[2].z)/3
  const {d,y:roadY}=clear(cx,cz,1300)
  if(d>=1300||d<9)continue
  const ridge=crest(cx,cy,cz),steep=normal.y<.66,tooth=ridge>7&&normal.y<.80&&d>90
  if(!steep&&!tooth)continue
  // Far away only the outline counts.
  const want=area*(tooth?1/1400:d<140?1/520:d<420?1/2300:d<750&&cy>roadY-60?1/8500:0)
  let count=Math.floor(want)+(rnd()<want%1?1:0)
  while(count-->0){
   let a=rnd(),b=rnd();if(a+b>1){a=1-a;b=1-b}
   point.copy(v[0]).addScaledVector(e1,a).addScaledVector(e2,b)
   const x=point.x,y=point.y,z=point.z
   const ice=chart(x,z,0,2),lime=chart(x,z,0,0),granite=chart(x,z,0,1),snow=chart(x,z,1,0)
   const colour=photo(x,z),lum=colour[0]*.31+colour[1]*.52+colour[2]*.17,green=colour[1]-colour[2]
   // Not out of ice or lying snow, and not out of a meadow.
   if(ice>.1||snow>.8&&y>2400||green>.05&&normal.y>.55)continue
   // Crests break into angular blocks. The rounded chunks only lie low.
   const kind=tooth?(rnd()<.6?1:0):d<170&&normal.y>.55&&rnd()<.3?2:rnd()<(granite>.5?.45:.55)?0:1
   const shape=shapes[kind],grow=tooth?1+1.6*rnd()**2:d<140?.8+.9*rnd():1.6+1.6*rnd()
   const scale=grow*(kind===2?2.1:kind===1?1.25:.8)
   const r=shape.radius*scale
   if(clear(x,z,r+9).d<r*.9+4&&y<clear(x,z,r+9).y+r+9)continue
   if(houses.some(h=>Math.hypot(h[0]-x,h[2]-z)<r+16))continue
   if(!free(x,y,z,r))continue
   // Set it out from the slope, so that it stands proud as an outcrop does.
   const lift=shape.depth*scale*(tooth?0:.2),ox=x+normal.x*lift,oy=y+normal.y*lift,oz=z+normal.z*lift
   // Face out of the slope, stand upright.
   Z.set(normal.x,tooth?normal.y*.2:normal.y*.55,normal.z).normalize()
   Y.copy(up).addScaledVector(Z,-up.dot(Z)).normalize();X.crossVectors(Y,Z)
   q.setFromRotationMatrix(basis.makeBasis(X,Y,Z))
   // Turn about the line of sight until the scan's layers run as the rock's
   // do on this face: the survey's dip, and nearly flat in the limestone.
   const bed=lime>.5?new Vector3(-.10,.985,.14):granite>.5?new Vector3(-.62,.55,-.56):new Vector3(.33,.26,.908)
   const trace=new Vector3().crossVectors(bed.normalize(),Z),lean=Math.atan2(trace.dot(Y),trace.dot(X))
   const dip=((lean+Math.PI*1.5)%Math.PI)-Math.PI/2
   roll.setFromAxisAngle(Z,Math.max(-1.2,Math.min(1.2,dip))+(rnd()-.5)*.3);q.premultiply(roll)
   // Rock colour of the family, pulled towards what the photo saw.
   rnd() // one draw held back, so that the placing stays as it was judged
   out.push({x:ox,y:oy-(tooth?.22*r:0),z:oz,q:q.toArray(),scale,kind})
   // An outcrop runs on along its layers: smaller blocks to both sides,
   // turned the same way.
   if(!tooth&&kind!==2)for(const side of [-1,1]){
    if(rnd()<.3)continue
    const along=new Vector3(1,0,0).applyQuaternion(q),step=r*(.55+.35*rnd())*side,small=scale*(.5+.3*rnd()),sr=shape.radius*small
    // Stay on the slope: project back onto the plane of this triangle.
    const off=along.clone().multiplyScalar(step);off.addScaledVector(normal,-off.dot(normal))
    const X_=x+off.x,Y_=y+off.y,Z_=z+off.z
    if(clear(X_,Z_,sr+9).d<sr*.9+4&&Y_<clear(X_,Z_,sr+9).y+sr+9)continue
    if(houses.some(h=>Math.hypot(h[0]-X_,h[2]-Z_)<sr+16))continue
    const down=shape.depth*small*.2
    rnd()
    out.push({x:X_+normal.x*down,y:Y_+normal.y*down,z:Z_+normal.z*down,q:q.toArray(),scale:small,kind})
   }
  }
 }
}
const head=[KINDS.length,out.length]
for(const s of shapes)for(const l of s.levels)head.push(l.vertices.length/8,l.index.length)
const chunks=[new Uint32Array(head)]
for(const s of shapes)for(const l of s.levels){chunks.push(new Int16Array(l.vertices),new Uint16Array(l.index));if(l.index.length&1)chunks.push(new Uint16Array(1))}
// x, y, z, scale; quaternion; three spare bytes and the kind.
const list=new ArrayBuffer(out.length*28),f=new DataView(list)
out.forEach((o,i)=>{const at=i*28;[o.x,o.y,o.z,o.scale].forEach((n,k)=>f.setFloat32(at+k*4,n,true));o.q.forEach((n,k)=>f.setInt16(at+16+k*2,Math.round(n*32767),true));f.setUint8(at+27,o.kind)})
const bytes=[...chunks.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))]
while(bytes.reduce((n,b)=>n+b.length,0)%4)bytes.push(Buffer.alloc(1))
writeFileSync('public/data/crags.bin',Buffer.concat([...bytes,Buffer.from(list)]))
console.log(out.length,'formations:',KINDS.map(([n],k)=>n+' '+out.filter(o=>o.kind===k).length).join(', '))
