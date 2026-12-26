// Confirm a real key drives the car and produces non-silent samples, then
// check that rewind, the pause screens and resume work on the built site.
import {test,sleep} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const small=process.env.SMALL==='1'
const dir=process.argv[2]||'.tmp/experience'
mkdirSync(dir,{recursive:true})
const url=process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href
await test(async(page,errors)=>{
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
 await shot('opening')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>susten.audio.bus&&susten.audio.context.state==='running'&&susten.c.u>5)
 const drive=await page.evaluate(async()=>{
  const {audio,c}=susten,analysis=audio.context.createAnalyser()
  audio.bus.connect(analysis)
  const data=new Float32Array(analysis.fftSize)
  const start=c.s
  let sum=0,peak=0,quiet=0
  for(let i=0;i<60;i++){
   await new Promise(resolve=>setTimeout(resolve,35))
   analysis.getFloatTimeDomainData(data)
   let energy=0
   for(const v of data){energy+=v*v;peak=Math.max(peak,Math.abs(v))}
   if(energy<1e-8)quiet++
   sum+=energy
  }
  audio.bus.disconnect(analysis)
  return {start,end:c.s,kind:audio.kind,speed:c.u*3.6,rms:Math.sqrt(sum/(60*data.length)),peak,quiet}
 })
 console.log(drive)
 assert.ok(drive.end>drive.start+5&&drive.rms>.00001&&Number.isFinite(drive.peak)&&drive.quiet<5)
 await page.keyboard.up('w')
 await shot('moving')
 await page.keyboard.down('r')
 await page.waitForFunction(()=>susten.game.rew&&susten.game.rew.held>.8,{timeout:4000})
 await shot('rewind')
 await page.keyboard.up('r')
 await page.waitForFunction(()=>!susten.game.rew)
 const back=await page.evaluate(()=>susten.c.s)
 assert.ok(back<drive.end-1)
 console.log('Resumed at',back)
 await page.keyboard.press('Tab')
 for(const name of ['Road','Garage','Settings']){
  await page.waitForSelector('#book')
  await page.evaluate(name=>[...document.querySelectorAll('#book button')].find(e=>e.textContent.trim()===name).click(),name)
  await sleep(600);await shot(name)
  if(name==='Road'){
   for(let i=0;i<5;i++)await page.keyboard.press('ArrowDown')
   await sleep(200)
   await shot('Stretch')
   assert.ok(await page.evaluate(()=>susten.game.book.lit?.a===5130))
   await page.evaluate(()=>susten.game.book.pad(13))
   assert.ok(await page.evaluate(()=>susten.game.book.lit?.a===6030))
   await page.click('#book [data-d="-1"]')
   await page.keyboard.press('ArrowDown')
   await sleep(200);await shot('Descent')
  }
  if(name==='Settings'){
   await page.evaluate(()=>[...document.querySelectorAll('#book .rows button')].find(e=>e.textContent.includes('Camera motion')).click())
   assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('susten.1.options')).steady))
   await shot('Reduced')
  }
 }
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>susten.game.state==='drive')
 assert.equal(await page.evaluate(()=>susten.stage.renderer.getContext().getError()),0)
 assert.deepEqual(errors,[])
 const acoustics=await page.evaluate(()=>{
  const {game:g,c}=susten,h=g.hearing,range=[]
  // Sample the real collision mesh and microphone, on both sides of the car.
  for(let s=4500;s<6200;s+=20){
   c.reset(s,1,20,0);h.update(c,0,1/60,false)
   range.push([h.heard.returnL,h.heard.returnR])
  }
  g.arrival.begin({dir:1,whole:true,drove:false})
  return [Math.min(...range.flat()),Math.max(...range.flat()),range.filter(([a,b])=>Math.abs(a-b)>30).length]
 })
 console.log('Reflector range and asymmetric stations',acoustics)
 assert.ok(acoustics[0]<10&&acoustics[1]>=70&&acoustics[2]>10)
 await page.waitForFunction(()=>susten.game.arrival.shown)
 await sleep(900);await shot('Arrival')
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>!susten.game.arrival.active&&susten.c.direction===-1)
 console.log('Rewound, opened all tabs, verified motion preference and drove down')
},{url,viewport:{width:small?412:1600,height:small?850:900,deviceScaleFactor:1}})
