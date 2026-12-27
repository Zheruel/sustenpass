// Time and compare ideas inside one running game, before any of them is built.
// node tools/lab/try.mjs ideas.js [dist] [seconds]    WHAT=main|frame  STEP=7
// ideas.js adds to lab.variants, e.g.
//   lab.variants.flat=lab.edit([['gl_FragColor=x','gl_FragColor=vec4(.5)']])
import {readFile} from 'node:fs/promises'
import {open,paired,pool,show,STATIONS} from './index.mjs'
import {calm} from './load.mjs'
const [ideas,dir='dist',secs=2.5]=process.argv.slice(2),what=process.env.WHAT||'main',step=+(process.env.STEP||7),only=process.env.AT?.split(',').map(Number)
await calm()
await open([dir],async([page])=>{
 await page.evaluate(await readFile(ideas,'utf8'))
 const found=await page.evaluate(()=>Object.entries(lab.variants).map(([k,v])=>[k,v.count??'']));console.log('variants',found.map(x=>x.join(':')).join('  '))
 const names=found.map(x=>x[0]).filter(x=>x!=='base'),sum={}
 for(const [s,mode,mood] of STATIONS.filter(x=>!only||only.includes(x[0]))){
  await page.evaluate((...x)=>lab.go(...x),s,mode,mood,step)
  const rows=await page.evaluate((n,o)=>lab.race(n,o),['base',...names],{what,ms:secs*1000*Math.max(1,names.length/3)})
  console.log(`-- ${s} ${mood} view ${mode}`)
  for(const n of names){
   const p=paired(rows,'base',n);(sum[n]??=[]).push(p)
   const d=process.env.LOOK==='0'?null:await page.evaluate(n=>lab.differ('base',n),n)
   console.log(n.padEnd(18),p.base.toFixed(2),show(p.diff),`[${show(p.low)} ${show(p.high)}]`,d?`changed ${(d.changed*100).toFixed(2)}% mean ${d.mean.toFixed(3)} bias ${d.bias.toFixed(3)} p99 ${d.p99.toFixed(1)} max ${d.max.toFixed(0)}`:'')
  }
 }
 console.log('== all stations')
 for(const n of names){const p=pool(sum[n]);console.log(n.padEnd(18),p.base.toFixed(2),'→',(p.base+p.diff).toFixed(2),show(p.diff),'±',p.error.toFixed(3))}
})
