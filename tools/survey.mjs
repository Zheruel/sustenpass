import {test,shot,sleep} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import {STATIONS} from '../src/route.js'
const out=process.argv[2]||'survey'
mkdirSync('reports/'+out,{recursive:true})
const stops=process.argv.slice(3).map(Number)
await test(async(page,errors)=>{
 await page.screenshot({path:'reports/'+out+'/startup.jpg',quality:97})
 await page.keyboard.press('p')
 await sleep(2200)
 await page.evaluate(()=>{ document.getElementById('notice').textContent='' })
 for(const [index,s] of (stops.length?stops:[...STATIONS,405,3710,4355,7922,10602,10942,11933,12202,14886,16015]).entries()){
   for(let m=0;m<3;m++){
      await shot(page,s,m,out+'/'+s+'-'+m,1,55)
   }
 }
 console.log('rendered',out,'console errors',errors.length)
})
