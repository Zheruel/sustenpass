// The first picture, as a visitor sees it: node tools/title.mjs out.jpg [seconds] [bare]
import {test,sleep} from './browser.mjs'
const [out='.tmp/title.jpg',wait='4',bare='']=process.argv.slice(2)
await test(async(page,errors)=>{
 await sleep(+wait*1000)
 await page.evaluate(b=>{const g=susten;g.freeze=true;g.stage.fit.hold=true;g.stage.economy?.(0);g.stage.renderer.setSize(1920,1080,false);if(b)for(const q of document.querySelectorAll('#title,#overlay,.hud'))q.style.visibility='hidden';for(let i=0;i<14;i++)g.game.frame(1/60)
  const cam=g.stage.camera;console.log('CAM',JSON.stringify([cam.position.toArray().map(v=>+v.toFixed(1)),+cam.fov.toFixed(1),g.c.s,g.c.x,g.c.z,g.c.lateral]))},bare)
 await page.screenshot({path:out,quality:95});console.log('errors',errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:300})
