// Every check in one command. Those that only look at results run side by side,
// those that watch the clock run alone at the end.
// node tools/check.mjs            all but the slow ones
// node tools/check.mjs all        everything except the public site
// node tools/check.mjs light play named ones     JOBS=2
import {spawn} from 'node:child_process'
import {mkdirSync,createWriteStream,readFileSync,readdirSync,existsSync} from 'node:fs'
const JOBS=+(process.env.JOBS||2),LOGS='.tmp/checks',node=process.execPath
mkdirSync(LOGS,{recursive:true})
const files=readdirSync('tools/checks').map(f=>f.slice(0,-4))
const unit=files.filter(n=>/from ['"]node:test['"]/.test(readFileSync(`tools/checks/${n}.mjs`,'utf8')))
// serve: which server a check expects. Some import source files, which only the dev server has.
const NEEDS={play:'dist',pose:'dist',crash:'dev',rainear:'dev',planting:'dist',displays:'dist'}
const ARGS={crash:['check','[{"k":1,"v":100,"a":20,"at":[0.4,1,2.5],"view":0}]'],stalls:['dist','30']}
const SLOW=['road-test','route-captures','experience','sequences','motion','coverage']
const ALONE=['temporal','endurance','stalls','refresh-cost'],SKIP=['live','drive'],AFTER={'cut-light':'sequences'}
const asked=process.argv.slice(2),all=asked.includes('all')
if(!existsSync('dist/index.html')){console.error('Run npm run build first.');process.exit(1)}
let list=files.filter(n=>!unit.includes(n)&&!SKIP.includes(n)&&!ALONE.includes(n)&&(all||!SLOW.includes(n)&&!AFTER[n]))
let alone=all?ALONE:[]
if(asked.length&&!all){list=asked.filter(n=>files.includes(n)&&!unit.includes(n)&&!ALONE.includes(n));alone=asked.filter(n=>ALONE.includes(n));const odd=asked.filter(n=>!files.includes(n)&&n!=='unit');if(odd.length){console.error('No such check: '+odd.join(', '));process.exit(1)}}
const kids=new Set(),stop=()=>{for(const k of kids)k.kill('SIGTERM')}
process.on('exit',stop);for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>process.exit(1))
const run=(name,args,env={},limit=300)=>new Promise(done=>{
 const began=Date.now(),log=createWriteStream(`${LOGS}/${name}.log`),k=spawn(node,args,{env:{...process.env,...env}});kids.add(k)
 k.stdout.pipe(log,{end:false});k.stderr.pipe(log,{end:false});const timer=setTimeout(()=>{log.write('\nTimed out\n');k.kill('SIGTERM')},limit*1000)
 k.on('close',code=>{clearTimeout(timer);kids.delete(k);log.end();const ok=code===0;console.log(`${ok?'ok  ':'FAIL'} ${name.padEnd(16)} ${((Date.now()-began)/1000).toFixed(0)} s${ok?'':'   '+LOGS+'/'+name+'.log'}`);done({name,ok})})
})
const results=[],servers={}
async function serve(kind,port){
 const answers=()=>fetch(`http://127.0.0.1:${port}/`).then(r=>r.ok,()=>false)
 if(await answers())throw Error(`Port ${port} is already in use: stop whatever serves there first`)
 const k=spawn(node,['node_modules/vite/bin/vite.js',...kind==='dist'?['preview']:[],'--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'ignore'});kids.add(k)
 for(let i=0;i<60;i++){
  if(k.exitCode!==null)throw Error(`The server for port ${port} stopped`)
  if(await fetch(`http://127.0.0.1:${port}/`).then(r=>r.ok,()=>false))return servers[kind]=k;await new Promise(r=>setTimeout(r,150))}
 throw Error(`Port ${port} did not answer`)
}
if(!asked.length||all||asked.includes('unit')||asked.some(n=>unit.includes(n)))results.push(await run('unit',['--test',...unit.filter(n=>!asked.length||all||asked.includes('unit')||asked.includes(n)).map(n=>`tools/checks/${n}.mjs`)]))
// Both servers use the port the checks were written for, so one group follows the other.
let port=5200
for(const kind of ['dist','dev']){
 const group=list.filter(n=>(NEEDS[n]||'dist')===kind);if(!group.length)continue
 if(group.some(n=>NEEDS[n]))await serve(kind,5186)
 const waiting=[...group],finished=new Set()
 await Promise.all(Array.from({length:JOBS},async()=>{
  while(waiting.length){
   let i=waiting.findIndex(n=>!AFTER[n]||finished.has(AFTER[n])||!group.includes(AFTER[n]))
   if(i<0){await new Promise(r=>setTimeout(r,300));continue}
   const [n]=waiting.splice(i,1);results.push(await run(n,[`tools/checks/${n}.mjs`,...ARGS[n]||[]],{STATIC_PORT:String(port++),...NEEDS[n]?{CAR_URL:'http://127.0.0.1:5186/'}:{}},600));finished.add(n)
  }
 }))
 if(servers[kind]){const gone=new Promise(r=>servers[kind].on('close',r));servers[kind].kill('SIGTERM');await gone}
}
for(const n of alone)results.push(await run(n,[`tools/checks/${n}.mjs`,...ARGS[n]||[]]))
const bad=results.filter(r=>!r.ok);console.log(bad.length?`${bad.length} of ${results.length} failed: ${bad.map(r=>r.name).join(', ')}`:`All ${results.length} passed`)
process.exitCode=bad.length?1:0
