import {test,sleep} from '../../tools/browser.mjs'
import {seat} from '../../tools/play.mjs'
await test(async(page,errors)=>{
 await seat(page);await page.keyboard.down('w');await page.waitForFunction(()=>susten.audio.enabled);await sleep(900)
 await page.evaluate(()=>{const a=susten.audio,n=window.an=a.context.createAnalyser();n.fftSize=4096;n.smoothingTimeConstant=0;a.bus.connect(n);window.hearIt=async ms=>{const f=new Float32Array(2048),w=new Float32Array(4096),sum=[0,0,0,0];let k=0,r=0,pk=0,t=performance.now();while(performance.now()-t<ms){n.getFloatFrequencyData(f);n.getFloatTimeDomainData(w);for(const v of w){r+=v*v;pk=Math.max(pk,Math.abs(v))}const hz=a.context.sampleRate/4096;f.forEach((d,i)=>{const h=i*hz;sum[h<250?0:h<2000?1:h<6000?2:3]+=10**(d/10)});k++;await new Promise(q=>setTimeout(q,40))}return {rms:+Math.sqrt(r/k/4096).toFixed(4),peak:+pk.toFixed(3),low_mid_high_air_dB:sum.map(s=>+(10*Math.log10(s/k)).toFixed(1)),v:(susten.c.u*3.6)|0,rain:susten.c.wetGrip}}})
 const d='Object.defineProperty(susten.game.day,"auto",{get:()=>false,set(){},configurable:true})';await page.evaluate(d)
 for(const m of ['morning','rain'])for(const v of [0,22]){await page.evaluate(async(m,v)=>{await susten.stage.mood(m);susten.game.moodNow=m;susten.jump(1500,1,v)},m,v);if(v)await page.keyboard.down('w');else await page.keyboard.up('w');await sleep(700);console.log(m,v,JSON.stringify(await page.evaluate(()=>hearIt(1500))))}
 // The menu, page by page.
 await page.keyboard.up('w');await page.keyboard.press('Tab');await sleep(500)
 for(const n of ['Garage','Settings']){await page.evaluate(n=>[...document.querySelectorAll('#book *')].find(e=>!e.children.length&&e.textContent.trim()===n)?.click(),n);await sleep(500);await page.screenshot({path:`.tmp/d/menu_${n}.jpg`,quality:88})}
 console.log('errors',errors.length,errors.slice(0,3))
},{url:'http://127.0.0.1:5186/',warm:800,viewport:{width:1280,height:720,deviceScaleFactor:1}});process.exit(0)
