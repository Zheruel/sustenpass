// Time and compare edits to one full-screen pass.
// node tools/lab/tune.mjs <pass> edits.mjs [dist]    AT=840,3480
// edits.mjs exports {name:[[text,replacement],...]}
import {open,go,paired,middle,show,STATIONS} from './index.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const [k,file,dir='dist']=process.argv.slice(2),edits=(await import(pathToFileURL(resolve(file)))).default,only=process.env.AT?.split(',').map(Number)
await open([dir],async([page])=>{
 const all={}
 for(const [s,mode,mood] of STATIONS.filter(x=>!only||only.includes(x[0]))){
  await go(page,s,mode,mood,+(process.env.STEP||7))
  const r=await page.evaluate((k,e)=>lab.tune(k,e),k,edits),rows=r.base.time.map((_,i)=>Object.fromEntries(Object.keys(r).map(n=>[n,r[n].time[i]])))
  for(const n in edits){const p=paired(rows,'base',n);(all[n]??=[]).push(p.diff);console.log(String(s).padEnd(6),n.padEnd(16),p.base.toFixed(3),show(p.diff),`[${show(p.low)} ${show(p.high)}]`,'changed %, mean, max:',r[n].diff.map(d=>d.map(x=>x.toFixed(2)).join(' ')).join(' | '))}
 }
 for(const n in all)console.log('ALL',n.padEnd(16),show(all[n].reduce((s,x)=>s+x,0)/all[n].length))
})
