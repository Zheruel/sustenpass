import {test,shot,sleep} from './browser.mjs'
let states=process.argv.slice(2)
if(!states.length)states=['210,1','15340,1','4760,1','12008,1','9850,1']
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(1900)
 console.log(await page.evaluate(()=>{let g=window.susten;return {fps:g.fps.length/(g.fps.reduce((a,b)=>a+b,0)||1),draw:g.stage.renderer.info.render,memory:g.stage.renderer.info.memory,s:g.c.s}}))
 for(const state of states){
   const [s,m,d=1,frames=60]=state.split(',').map(Number)
   await shot(page,s,m,'shot'+s+'-'+m+(d===-1?'r':''),d,frames)
 }
})
