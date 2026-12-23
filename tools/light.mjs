import {test,sleep} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const [name='after',...args]=process.argv.slice(2)
const dir='reports/stage1/'+name
mkdirSync(dir,{recursive:true})
const states=args.length?args:[241,1700,2600,3480,4355,5400,7426,8600,10602,10942,12500,13500,14592,15960,16500,'241,1','7426,2','4355,2','12500,1']
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.evaluate(()=>{susten.freeze=true;document.querySelector('#overlay').hidden=true})
 for(const a of states){
   const [s,m=0]=String(a).split(',').map(Number)
   await page.evaluate(({s,m})=>{
      const g=susten
      g.mode=m;g.pilotOn=true;g.jump(s-6,1,Math.min(25,g.pilot.up.speed[s]*.85))
      for(let j=0;j<16;j++)g.simulate(2)
   },{s,m})
   await sleep(60)
   await page.screenshot({path:dir+'/'+s+'-'+m+'.jpg',quality:96})
 }
 console.log(name,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

