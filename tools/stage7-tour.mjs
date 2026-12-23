import {test} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const root='reports/stage7/tour-'+(process.argv[2]||'before')
mkdirSync(root,{recursive:true})
await test(async(page,errors)=>{
 for(const mode of [0,1,2])for(const d of [1,-1]){
   const result=await page.evaluate(async({mode,d})=>{
     const g=susten
     g.freeze=true;g.mode=mode;g.pilotOn=true;g.jump(d>0?8:g.road.end-8,d,19)
     const cv=document.createElement('canvas'),out=cv.getContext('2d')
     cv.width=352;cv.height=198
     const frames=[]
     let ticks=0,peak=0,highest=0
     for(let i=0;i<2200;i++){
       for(let j=0;j<90;j++){
         g.advance(1/120);ticks++;highest=Math.max(highest,g.c.u);peak=Math.max(peak,g.c.impact)
         if(d>0?g.c.s>=g.road.end-2:g.c.s<=2)break
       }
       g.frame(.016)
       if(!frames.length||Math.abs(g.c.s-frames.at(-1)[0])>=345){
         out.drawImage(g.stage.renderer.domElement,0,0,352,198)
         frames.push([Math.round(g.c.s),cv.toDataURL('image/jpeg',.91).split(',')[1]])
       }
       if((d>0?g.c.s>=g.road.end-2:g.c.s<=2)||g.c.direction!==d)break
       if(i%40===0)await new Promise(r=>requestAnimationFrame(r))
     }
     return {mode,d,ticks,peak,highest,end:g.c.s,frames}
   },{mode,d})
   for(const [s,jpg] of result.frames)writeFileSync(root+'/'+mode+'-'+d+'-'+s+'.jpg',Buffer.from(jpg,'base64'))
   console.log({...result,frames:result.frames.length},errors)
 }
},{url:process.env.CAR_URL})
