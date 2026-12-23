// Real time, real keys: drive, crash, rewind, menu, film, photo.
import {test,sleep} from '../../tools/browser.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('.tmp/d/play',{recursive:true});let n=0
await test(async(page,errors)=>{
 const pic=async()=>{await page.screenshot({path:`.tmp/d/play/${Math.floor(n/3)}_${n++%3}.jpg`,quality:88})},st=()=>page.evaluate(()=>{const {c,game,fps}=susten,f=fps.slice(-60).sort((a,b)=>a-b);return JSON.stringify({state:game.state,s:c.s|0,v:(c.u*3.6)|0,lvl:+c.damage.level.toFixed(2),gone:c.edges.gone[1].reduce((a,b)=>a+b,0)+c.edges.gone[-1].reduce((a,b)=>a+b,0),pieces:susten.stage.wreck.pieces.length,assist:c.assist,ms:+(f[30]*1000).toFixed(1),worst:+(f.at(-1)*1000).toFixed(0)})})
 await page.keyboard.down('KeyW');await sleep(3500);await pic();console.log('start',await st())
 await page.evaluate(()=>{susten.jump(745,1,30);susten.c.yaw+=.45;susten.c.absorb()});await sleep(900);await pic();console.log('crash',await st());await sleep(500);console.log('later',await st())
 await page.keyboard.up('KeyW');await page.keyboard.down('KeyR');await sleep(700);await pic();console.log('rewinding',await st());await sleep(900);await page.keyboard.up('KeyR');await sleep(300);console.log('back',await st());await pic()
 await page.keyboard.press('Tab');await sleep(500);await pic();console.log(await page.evaluate(()=>[...document.querySelectorAll('#book *')].filter(e=>!e.children.length).map(e=>e.textContent.trim()).filter(Boolean).join(' | ').slice(0,900)))
 for(let i=0;i<3;i++){await page.keyboard.press('KeyE').catch(()=>{});await sleep(250)};await pic();console.log(await page.evaluate(()=>document.querySelector('#book')?.innerText?.slice(0,900)))
 await page.keyboard.press('Escape');await sleep(300);await page.keyboard.press('KeyF');await sleep(1800);await pic();console.log('film',await st());await page.keyboard.press('Escape');await sleep(300);await page.keyboard.press('KeyX');await sleep(1200);await pic();console.log('photo',await st())
 console.log('errors',errors.length,errors.slice(0,3))
},{url:'http://127.0.0.1:5186/',warm:1500,viewport:{width:1280,height:720,deviceScaleFactor:1}})
