// Is one build faster than another? They take turns every few frames.
// node tools/lab/bench.mjs [new=dist] [old=.tmp/base] [seconds per case=1.6]
// Give the same directory twice to see the noise. DRIVE=0 stands still.
//
// Of two identical pages the one loaded second draws a frame about 1 ms faster,
// and the one in front is faster too. So each comes forward for its turn, and
// the whole run is repeated with the loading order reversed.
import {open,go,paired,pool,show,STATIONS} from './index.mjs'
import {calm,outside,spent} from './load.mjs'
const [now='dist',old='.tmp/base',secs=1.6]=process.argv.slice(2),what=process.env.DRIVE==='0'?'frame':'drive'
await calm()
const runs=[],waits=+(process.env.WAIT||60)*1000;let waited=0
for(const flip of [false,true])await open(flip?[now,old]:[old,now],async pages=>{
 const [a,b]=flip?[...pages].reverse():pages,run={}
 for(const [label,step] of [['native',7],['reconstructed',10]])for(const [s,mode,mood] of STATIONS){
  for(const p of [a,b])await go(p,s,mode,mood,step)
  let rows,busy
  // Disturbed by another program: wait for a gap and take the case again.
  for(let go_=0;go_<3;go_++){
   rows=[];const end=Date.now()+secs*1000,before=outside(),t=performance.now()
   for(let k=0;Date.now()<end||k<6;k++){
    const row={}
    for(const [n,p] of k&1?[['b',b],['a',a]]:[['a',a],['b',b]]){await p.bringToFront();row[n]=await p.evaluate(w=>lab.burst(w,10),what)}
    rows.push(row)
   }
   busy=100*spent(before,outside())/(performance.now()-t)
   if(busy<12||waited>=waits)break
   const w=Date.now();await calm((waits-waited)/1000,false);waited+=Date.now()-w
  }
  const low=n=>rows.map(r=>r[n]).sort((x,y)=>x-y)[rows.length*.15|0]
  run[label+' '+s]={...paired(rows,'a','b'),a:low('a'),b:low('b'),busy}
 }
 runs.push(run)
})
const busiest=[]
for(const label of ['native','reconstructed']){
 const all=Object.keys(runs[0]).filter(k=>k.startsWith(label)).map(k=>{
  const p=pool([runs[0][k],runs[1][k]]);console.log(k.padEnd(20),'old',p.base.toFixed(2),'new',(p.base+p.diff).toFixed(2),'change',show(p.diff,2),'±',p.error.toFixed(2));const least=n=>Math.min(runs[0][k][n],runs[1][k][n]);busiest.push(Math.max(runs[0][k].busy,runs[1][k].busy));return {...p,a:least('a'),b:least('b'),low:p.diff-p.error,high:p.diff+p.error}})
 const p=pool(all);console.log(`${label.toUpperCase()} old ${p.base.toFixed(2)} new ${(p.base+p.diff).toFixed(2)} ms, change ${show(p.diff,2)} ± ${p.error.toFixed(2)}   quietest moments: ${(all.reduce((s,x)=>s+x.a,0)/all.length).toFixed(2)} → ${(all.reduce((s,x)=>s+x.b,0)/all.length).toFixed(2)} ms`)
}
console.log(Math.max(...busiest)<12?'Others left the GPU alone. A warm chip still runs up to 40 % slower: trust the changes before the absolute times.':`Others used up to ${Math.max(...busiest).toFixed(0)} % of the GPU: trust the changes, not the absolute times.`)
