import {test} from '../browser.mjs'
import {resolve} from 'node:path'
import {server,domain,nested} from '../static.mjs'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]||'dist'),url=domain+nested,web=await server(dir)
try{await test(async(page,errors)=>{
 const initial=await page.evaluate(()=>({
  shown:susten.phases.find(([k])=>k==='frame')[1],
  resources:performance.getEntriesByType('resource').map(e=>[e.encodedBodySize,e.startTime,e.responseEnd])
 }))
 let bytes=0,files=0
 for(const [size,start] of initial.resources){
  if(start>=initial.shown)continue
  bytes+=size;files++
 }
 assert.ok(bytes>1e6)
 console.log({initialBytes:bytes,files,ms:Math.round(initial.shown)})
 await page.keyboard.down('w')
 const result=await page.evaluate(async()=>{
  const {c,stage:t}=susten,start=c.s
  await t.detail?.ready
  await new Promise(resolve=>setTimeout(resolve,2000))
  return {start,end:c.s,upgrades:t.detail?.done,failed:t.detail?.failed,gl:t.renderer.getContext().getError()}
 })
 console.log(result)
 assert.ok(result.end>result.start+1);assert.equal(result.gl,0)
 if(result.failed)assert.deepEqual(result.failed,[])
 assert.deepEqual(errors,[])
},{url,warm:50})}finally{web.close()}
