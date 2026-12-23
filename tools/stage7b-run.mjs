import {test} from './browser.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
const root='reports/stage7b/motion'
mkdirSync(root,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(()=>{susten.freeze=true;susten.pilotOn=true;document.querySelector('#overlay').hidden=true})
 for(const [name,start,count] of [['wall',2495,390],['trees',3400,390],['rock',5350,340],['snow',14530,270],['bore',11795,320]]){
  await page.evaluate(s=>{
    const g=susten
    g.mode=0;g.jump(s,1,25)
    for(let i=0;i<10;i++)g.frame(1/60)
    const canvas=document.createElement('canvas')
    canvas.width=640;canvas.height=360;window.capture=canvas.getContext('2d',{willReadFrequently:true})
  },start)
  for(let i=0;i<count;i+=10){
    const files=await page.evaluate(()=>{
      const a=[],g=susten
      for(let j=0;j<10;j++){
        g.simulate(2)
        capture.drawImage(g.stage.renderer.domElement,0,0,640,360)
        a.push([g.c.s,capture.canvas.toDataURL('image/jpeg',.92).split(',')[1]])
      }
      return a
    })
    for(const [j,[s,jpg]] of files.entries())writeFileSync(root+'/'+name+'-'+('000'+(i+j)).slice(-3)+'.jpg',Buffer.from(jpg,'base64'))
    if(i===count-10)console.log(name,start,files.at(-1)[0],errors)
  }
 }
},{url:process.env.CAR_URL})
