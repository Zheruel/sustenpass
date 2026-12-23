import {test} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const root='reports/stage7b/'+process.argv[2]
mkdirSync(root,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(()=>{susten.freeze=true;document.querySelector('#overlay').hidden=true})
 for(const s of [840,2600,2849,3480,5400,14592,15960,16200,11762,241]){
  for(const mode of [0,2]){
   const jpg=await page.evaluate(([s,mode])=>{
    const g=susten
    g.mode=mode;g.pilotOn=false;g.jump(s,1,0,1.48)
    for(let i=0;i<8;i++)g.frame(1/60)
    return g.stage.renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1]
   },[s,mode])
   writeFileSync(root+'/'+(mode?'cab':'rear')+s+'.jpg',Buffer.from(jpg,'base64'))
  }
 }
 console.log(errors)
},{url:process.env.CAR_URL})
