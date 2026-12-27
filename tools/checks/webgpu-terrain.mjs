// Bundle the probe separately so it can share the game's meshlet partitioner.
import {build} from 'vite'
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const result=await build({configFile:false,logLevel:'error',build:{write:false,
 lib:{entry:'tools/probes/terrain.js',name:'terrainProbe',formats:['iife']}}})
const url=pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href+'?gpu=off'
await test(async(page,errors)=>{
 await page.addScriptTag({content:result[0].output[0].code})
 const report=await page.evaluate(()=>terrainProbe.inspect())
 console.log(JSON.stringify(report))
 assert.deepEqual(errors,[])
 for(const row of report.results){
  assert.ok(row.covered>0&&row.triangles>0&&row.triangles<report.triangles)
  assert.equal(row.mismatch,0)
 }
},{url})
