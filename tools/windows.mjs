// With the dev build running, node tools/windows.mjs captures the local
// surroundings of the street-facing glass. Rebuild after changing facades.
import {writeFileSync} from 'node:fs'
import {test} from './browser.mjs'

await test(async(page,errors)=>{
 const {centers,image,coverage,error}=await page.evaluate(async revision=>{
  const {bakeWindows}=await import('/tools/bakeWindows.js?revision='+revision)
  return bakeWindows(susten)
 },Date.now())
 if(error||errors.length||!image.startsWith('data:image/webp;base64,'))throw Error('Window capture failed')
 const bytes=Buffer.from(image.split(',')[1],'base64')
 writeFileSync('public/art/frontages.webp',bytes)
 writeFileSync('public/data/frontages.json',JSON.stringify(centers)+'\n')
 console.log(coverage,bytes.length,'bytes')
})
