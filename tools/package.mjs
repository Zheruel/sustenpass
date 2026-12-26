import {readFileSync,writeFileSync,mkdirSync,rmSync,readdirSync,statSync,copyFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {upgrades,divisor} from '../src/world/detail.js'
import {packDirectory} from '../src/world/payload.js'
import sharp from 'sharp'
import {encode} from '../src/world/encode.js'
import {pack,packLand,surfaceKTX} from './pack-assets.mjs'
import {Script} from 'node:vm'
import {join,basename} from 'node:path'

const root='dist',packs=join(root,packDirectory)
mkdirSync(packs,{recursive:true})
const html=join(root,'index.html')
let markup=readFileSync(html,'utf8').replace('type="module"','defer').replaceAll(' crossorigin','')
const main=markup.match(/<script[^>]+src="([^"]+)"/)[1]
const code=readFileSync(join(root,main),'utf8')
// Ensure the production JS can run as a classic script in opaque frames.
new Script(code,{filename:basename(main)})
writeFileSync(html,markup)
// Only the simplified body casts the player's shadow. Leave the other
// vehicle parts in the source cache for tools that inspect the entire car.
const car=join(root,'data/rival.bin'),mesh=readFileSync(car)
for(let i=8;i<mesh.length;){
 const start=i,n=mesh.readUInt32LE(i),count=mesh.readUInt32LE(i+4)
 const name=mesh.toString('utf8',i+13,i+13+mesh[i+12])
 i+=13+mesh[i+12]+n*20
 for(let j=0;j<count;j++)if(mesh[i++]>127&&mesh[i++]>127)i++
 if(name==='body1'){
  mesh.writeUInt32LE(1,4)
  writeFileSync(car,Buffer.concat([mesh.subarray(0,8),mesh.subarray(start,i)]));break
 }
}
for(const key of ['wood','roof','concrete']){
 const levels=[],image=sharp(join(root,'art',key+'.jpg'))
 for(let n=1024;n>=1;n>>=1){
  const pixels=await image.clone().resize(n,n).ensureAlpha().raw().toBuffer()
  levels.push(encode(pixels,n))
 }
 writeFileSync(join(root,'data',key+'KTX2.bin'),surfaceKTX(levels))
}
// Only fern and alpine flower locations feed geometry. Other species
// now use the habitat map. Preserve the order and quantisation of survivors.
const herbs=join(root,'data/flowers.bin'),plants=readFileSync(herbs),tiles=[]
for(let p=0;p<plants.length;){
 const n=plants.readUInt32LE(p),header=plants.subarray(p,p+16)
 p+=16
 let kept=0
 for(let j=0;j<n;j++){
  const i=p+8*j
  if(plants[i+7]<8)continue
  plants.copy(plants,p+8*kept++,i,i+8)
 }
 header.writeUInt32LE(kept)
 if(kept)tiles.push(header,plants.subarray(p,p+kept*8))
 p+=n*8
}
writeFileSync(herbs,Buffer.concat(tiles))
// Mid-distance indices are ordered exactly as the terrain loader visits them.
const sectors=new Map(),middle=readFileSync(join(root,'data/mids.bin'))
let offset=0
for(const name of ['land0','land1']){
 const raw=readFileSync(join(root,'data',name+'.bin'))
 for(let i=0;i<raw.length;){
  const s=raw.readUInt32LE(i+8),x=raw.readFloatLE(i+12)
  i+=28+raw.readUInt32LE(i)*10+raw.readUInt32LE(i+4)*6
  if(s>=2000)continue
  const key=Math.floor((x+12000)/1500),end=offset+4+middle.readUInt32LE(offset)*6
  if(!sectors.has(key))sectors.set(key,[])
  sectors.get(key).push(middle.subarray(offset,end));offset=end
 }
}
if(offset!==middle.length)throw Error('Incomplete terrain sector index')
for(const [id,parts] of sectors)writeFileSync(join(root,'data/ridge'+id+'.bin'),Buffer.concat(parts))
// Replace the two full-size maps with individually addressable pages.
const page=await (await import('./survey-pages.mjs')).makePages()
for(let i=0;i<100;i+=4)await Promise.all([0,1,2,3].map(async j=>{
 writeFileSync(join(root,'data','page'+(i+j)+'.jpg'),await page(i+j))
}))
// One starter pack avoids a separate round trip for every mip.
const starter={}
for(const folder of ['art','data']){
 for(const file of readdirSync(join(root,folder))){
  const [name,ext]=file.split('.')
  if(!upgrades.includes(name)||!['webp','jpg'].includes(ext))continue
  const image=sharp(join(root,folder,file)),{width,height}=await image.metadata()
  const scale=divisor(name)
  image.resize(Math.round(width/scale),Math.round(height/scale),{fit:'fill'})
  if(ext==='jpg')image.jpeg({quality:86,chromaSubsampling:'4:4:4'})
  else image.webp({quality:84,effort:2})
  starter[name]=(await image.toBuffer()).toString('base64')
 }
}
if(Object.keys(starter).length!==upgrades.length)throw Error('Missing opening textures')
writeFileSync(join(root,'data/starter.json'),JSON.stringify(starter))
const scratch=new Set(['mids.bin','valley.jpg','slopes.jpg','land.json','water.json','paths.json','chalets.json','coach.bin','trunks.json','brush.bin'])
for(const directory of ['data','art']){
 for(const filename of readdirSync(join(root,directory))){
  const path=directory+'/'+filename,file=join(root,path)
  if(scratch.has(filename)){rmSync(file);continue}
  const buf=readFileSync(file),image=/\.(jpg|webp|png)$/.test(path)
  if(!image&&!/\.(bin|json)$/.test(path))throw Error('Unrecognised format '+path)
  const bytes=/^land[01]\.bin$/.test(filename)?await packLand(buf):buf
  const value=path.endsWith('.json')?buf.toString():'"'+pack(image?bytes:gzipSync(bytes,{level:9}))+'"'
  writeFileSync(join(packs,filename+'.js'),'sustenAsset('+JSON.stringify(path)+','+value+')\n')
  // A single JPEG, PNG or WebP payload works in both origin modes.
  rmSync(file)
 }
}
copyFileSync('node_modules/three/LICENSE',join(root,'THREE-LICENSE.txt'))
copyFileSync('node_modules/meshoptimizer/LICENSE.md',join(root,'MESHOPT-LICENSE.txt'))
copyFileSync('node_modules/ktx-parse/LICENSE',join(root,'KTX-LICENSE.txt'))
const files=readdirSync(root,{recursive:true}).map(k=>[k,statSync(join(root,k))]).filter(f=>f[1].isFile()).map(([k,s])=>[k,s.size]).sort((a,b)=>b[1]-a[1])
const total=files.reduce((count,row)=>count+row[1],0)
console.log(files.length+' files, '+(total/1e6).toFixed(2)+' MB. Largest '+files[0][0]+' '+(files[0][1]/1e6).toFixed(2)+' MB.')
if(files.length>=250||files[0][1]>=30000000||total>=300000000)throw Error('Static build exceeds its size budget')
if(/(?:src|href)=["'](?:\/|https?:)/.test(markup))throw Error('Absolute asset path')

