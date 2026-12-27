// Shared by the bench, the shader lab and the picture comparison.
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {test} from '../browser.mjs'
// STATIONS='1500,0,morning;10400,0,morning' measures other places.
export const STATIONS=process.env.STATIONS?process.env.STATIONS.split(';').map(x=>x.split(',')).map(([s,m,l])=>[+s,+m,l]):[[840,0,'morning'],[3480,2,'morning'],[395,0,'morning'],[14390,0,'golden'],[11000,2,'morning'],[5340,0,'mist']]
export const address=(dir='dist',query='')=>pathToFileURL(resolve(dir,'index.html')).href+query
const script=()=>readFile(new URL('page.js',import.meta.url),'utf8')
/** Opens one or more builds side by side with `lab` installed. */
export async function open(dirs,run,options={}){
 await test(async(page,errors)=>{
  const pages=[page]
  for(const dir of dirs.slice(1)){
   const p=await page.browser().newPage()
   if(options.setup)await options.setup(p)
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.goto(address(dir,options.query),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.susten,{timeout:100000});pages.push(p)
  }
  for(const p of pages){await p.bringToFront();await p.evaluate(await script());await p.evaluate(()=>lab.ready())}
  await run(pages,errors)
 },{url:address(dirs[0],options.query),warm:800,quiet:true,...options})
}
/** Loading waits for animation frames, which a page behind another never gets. */
export async function go(p,...where){await p.bringToFront();await p.evaluate((...x)=>lab.go(...x),...where)}
const mid=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n&1?s[n>>1]:(s[n/2-1]+s[n/2])/2}
/** Median of paired differences and its 95 % interval. Rounds that something
 * else interrupted are dropped by the total of the round, never by its sign. */
export function paired(rows,a,b){
 const total=r=>r[a]+r[b],limit=1.35*mid(rows.map(total)),kept=rows.filter(r=>total(r)<limit),d=kept.map(r=>r[b]-r[a])
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 const boot=Array.from({length:600},()=>mid(d.map(()=>d[rnd()*d.length|0]))).sort((x,y)=>x-y)
 return {base:mid(kept.map(r=>r[a])),diff:mid(d),low:boot[15],high:boot[584],rounds:kept.length,dropped:rows.length-kept.length}
}
export const middle=mid
/** Independent stations: average the differences, add the errors in square. */
export function pool(list){
 const n=list.length,avg=k=>list.reduce((s,x)=>s+x[k],0)/n
 const e=Math.sqrt(list.reduce((s,x)=>s+((x.high-x.low)/2)**2,0))/n
 return {base:avg('base'),diff:avg('diff'),error:e}
}
export const show=(x,d=3)=>(x>=0?'+':'')+x.toFixed(d)
