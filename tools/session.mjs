// A long session in one page: drive, film, photo, book, again. Watches frame
// times, JS heap, GPU objects and page nodes for growth.
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
const laps=+(process.argv[2]||3)
await test(async(page,errors)=>{
 await seat(page)
 const read=()=>page.evaluate(()=>{const i=susten.stage.renderer.info,f=susten.fps.slice(4).sort((a,b)=>a-b);susten.fps.length=0;gc?.()
  return {fps:+(f.length/f.reduce((a,b)=>a+b,0)).toFixed(1),p99:+(f[f.length*.99|0]*1000).toFixed(1),max:+(f.at(-1)*1000).toFixed(0),slow:f.filter(x=>x>.021).length,heap:+(performance.memory.usedJSHeapSize/1e6).toFixed(1),geo:i.memory.geometries,tex:i.memory.textures,prog:i.programs.length,nodes:document.querySelectorAll('*').length}})
 for(let k=0;k<laps;k++){
  await page.evaluate(k=>{const g=susten.game,s=[600,5200,11300,14400][k%4];g.mode=k%3;g.jump(s,1,18,g.line[s]);sit(['quick','expert','cruiser'][k%3],1);susten.fps.length=0},k)
  await sleep(7000);const drive=await read()
  // A long tape without waiting for it.
  await page.evaluate(()=>{susten.freeze=true;const g=susten.game;for(let i=0;i<150*120;i++){if(i%2==0)g.controls=person.input(g.c);g.advance(1/120)}susten.freeze=false})
  await page.keyboard.press('f');await sleep(300);await page.evaluate(()=>susten.fps.length=0);await sleep(6000);const film=await read()
  await page.keyboard.press('x');await sleep(1500);await page.keyboard.press('Escape');await sleep(200);await page.keyboard.press('Escape');await sleep(200)
  await page.keyboard.press('Tab');await sleep(300);await page.keyboard.press('ArrowDown');await page.keyboard.press('Escape');await sleep(200);await page.keyboard.press('n');await sleep(300)
  console.log(k,'drive',JSON.stringify(drive));console.log('  film ',JSON.stringify(film))
 }
 console.log('errors',errors.length,await page.evaluate(()=>susten.game.state))
},{flags:['--js-flags=--expose-gc','--enable-precise-memory-info']})
