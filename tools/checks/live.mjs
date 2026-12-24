// The public page as a visitor gets it: loads, drives, sounds.
import {test,sleep} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('.tmp/live',{recursive:true})
await test(async(page,errors)=>{
 await page.mouse.click(588,470);await page.keyboard.down('w');await sleep(5000);await page.screenshot({path:'.tmp/live/drive.jpg',quality:88})
 console.log(await page.evaluate(()=>JSON.stringify({kmh:(susten.c.u*3.6)|0,at:susten.c.s|0,audio:susten.audio.kind,recordings:!!susten.audio.bank,context:susten.audio.context?.state})),'errors',errors.length,errors.slice(0,3))
},{url:process.env.CAR_URL||'https://zheruel.github.io/sustenpass/',warm:4000,viewport:{width:1280,height:720,deviceScaleFactor:1}})
