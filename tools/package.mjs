import {readFileSync,writeFileSync,mkdirSync,rmSync,readdirSync,statSync,copyFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {Script} from 'node:vm'
import {join,basename} from 'node:path'

const root='dist',packs=join(root,'packs')
mkdirSync(packs,{recursive:true})
const html=join(root,'index.html')
let markup=readFileSync(html,'utf8').replace('type="module"','defer').replaceAll(' crossorigin','')
const main=markup.match(/<script[^>]+src="([^"]+)"/)[1]
const code=readFileSync(join(root,main),'utf8')
// Ensure the production JS can run as a classic script in opaque frames.
new Script(code,{filename:basename(main)})
writeFileSync(html,markup)
const scratch=new Set(['land.json','water.json','paths.json','chalets.json','coach.bin','trunks.json','brush.bin'])
for(const directory of ['data','art']){
 for(const filename of readdirSync(join(root,directory))){
  const path=directory+'/'+filename,file=join(root,path)
  if(scratch.has(filename)){rmSync(file);continue}
  const buf=readFileSync(file),image=/\.(jpg|webp|png)$/.test(path)
  if(!image&&!/\.(bin|json)$/.test(path))throw Error('Unrecognised format '+path)
  const value=path.endsWith('.json')?buf.toString():JSON.stringify((image?buf:gzipSync(buf,{level:9})).toString('base64'))
  writeFileSync(join(packs,filename+'.js'),'sustenAsset('+JSON.stringify(path)+','+value+')\n')
  // A single JPEG, PNG or WebP payload works in both origin modes.
  rmSync(file)
 }
}
copyFileSync('node_modules/three/LICENSE',join(root,'THREE-LICENSE.txt'))
const files=readdirSync(root,{recursive:true}).map(k=>[k,statSync(join(root,k))]).filter(f=>f[1].isFile()).map(([k,s])=>[k,s.size]).sort((a,b)=>b[1]-a[1])
const total=files.reduce((count,row)=>count+row[1],0)
console.log(files.length+' files, '+(total/1e6).toFixed(2)+' MB. Largest '+files[0][0]+' '+(files[0][1]/1e6).toFixed(2)+' MB.')
if(files.length>=250||files[0][1]>=30000000||total>=300000000)throw Error('Static build exceeds its size budget')
if(/(?:src|href)=["'](?:\/|https?:)/.test(markup))throw Error('Absolute asset path')

