// Start the regular dev build, then node tools/bays.mjs.
import {readFileSync,writeFileSync} from 'node:fs'
import {test} from './browser.mjs'

const bays=JSON.parse(readFileSync('public/data/yards.json'))[1].filter(([kind])=>kind==='car')
await test(async(page,errors)=>{
 const atlas=await page.evaluate(async rows=>{
   const {bakeBays}=await import('/tools/bakeBays.js')
   return bakeBays(susten,rows)
 },bays)
 if(errors.length||!atlas.startsWith('data:image/webp;base64,'))throw Error('Bay capture failed')
 const bytes=Buffer.from(atlas.split(',')[1],'base64')
 writeFileSync('public/art/bays.webp',bytes)
 console.log('Captured',bays.length,'parking spaces in',bytes.length,'bytes')
})
