import {test,sleep} from './browser.mjs'
import assert from 'node:assert/strict'

await test(async(page,errors)=>{
 const read=()=>page.evaluate(()=>{
    const g=window.susten,c=g.c
    return {s:c.s,l:c.lateral,u:c.u,steer:c.steer,gas:c.throttle,brake:c.brake,gear:c.gear,auto:c.auto,paddle:c.paddle,pilot:g.pilotOn,assist:c.assist,mode:g.mode,paused:g.paused,time:g.game.session.trip?.time,dir:c.direction,pad:g.inputs.padActive,orbit:g.inputs.orbit,ctx:g.audio.context?.state,kind:g.audio.kind}
 })
 const key0=async k=>{await page.keyboard.press(k);await sleep(112);return read()}
 const snap=name=>page.screenshot({path:'reports/'+name+'.jpg',quality:94})
 const pad=async (ctls={},ms=125)=>{
  await page.evaluate(({buttons=[],gas=0,brake=0,steer=0,pan=0})=>{
   window.testPad.buttons.forEach((b,j)=>{
    b.value=j===7?gas:j===6?brake:+buttons.includes(j)
    b.pressed=b.value>.12
   })
   window.testPad.axes[0]=steer;window.testPad.axes[2]=pan
  },ctls)
  await sleep(ms)
  return read()
 }
 await snap('start')
 const ready=await read()
 assert(ready.s>239&&ready.u===0&&!ready.pilot)
 const part=await pad({gas:.63,steer:-.36},700)
 console.log('analog',part)
 assert(part.steer<-.08&&Math.abs(part.gas-.63)<.01&&part.u>1)
 const brake=await pad({brake:.64},180)
 assert(brake.brake>.6&&brake.gas<.05)
 let state=await pad({buttons:[2]})
 assert.equal(state.mode,1)
 await pad()
 state=await pad({buttons:[2]})
 assert.equal(state.mode,2)
 await pad()
 state=await pad({buttons:[5]})
 assert.equal(state.gear,2);assert.equal(state.auto,true);assert(state.paddle>4)
 await pad({},185)
 state=await pad({buttons:[4]})
 assert.equal(state.gear,1)
 await pad()
 state=await pad({buttons:[8]})
 assert.equal(state.auto,false)
 await pad();state=await pad({buttons:[8]});assert.equal(state.auto,true)
 await pad()
 state=await pad({buttons:[9]})
 assert(state.paused)
 await pad()
 state=await pad({buttons:[9]})
 assert(!state.paused)
 await pad()
 state=await key0('p')
 assert(state.pilot)
 console.log('pad command response',state)
 await pad({steer:.6});assert.equal((await read()).pilot,false)
 await pad()
 const key=async key=>{await page.keyboard.press(key);await sleep(112);return read()}
 state=await key('1')
 assert.equal(state.u,0)
 state=await key('c');assert.equal(state.mode,0)
 await page.mouse.move(740,487);await page.mouse.down()
 await page.mouse.move(1400,511,{steps:10});await sleep(200)
 await snap('orbit')
 assert((await read()).orbit>1)
 await page.mouse.up()
 await page.keyboard.down('b');await sleep(180);await snap('look-back');await page.keyboard.up('b')
 for(const [digit,m] of [['1',241],['2',11762],['3',14798],['4',15705]]){
   state=await key(digit)
   assert(Math.abs(state.s-m)<.1)
 }
 state=await key('u');assert.equal(state.dir,-1)
 state=await key('1');assert.equal(state.time,undefined)
 await page.keyboard.down('w')
 await sleep(1855)
 state=await read()
 assert(state.u>9&&state.time>1&&state.ctx==='running')
 await page.keyboard.up('w')
 console.log('climb',state)
 state=await key('Backspace');assert(state.time>4.5)
 await key('Escape')
 const stopped=await read();await sleep(321);assert.equal((await read()).time,stopped.time)
 await key('Escape')
 state=await key('p');assert(state.pilot)
 await page.keyboard.down('s');await sleep(1030)
 assert(!(await read()).pilot);await page.keyboard.up('s')
 state=await key('Backspace');assert.equal(state.gear,1)
 await page.keyboard.down('Space');await page.keyboard.down('w')
 await sleep(1050);state=await read()
 assert.equal(state.u,0)
 await page.keyboard.up('Space');await sleep(470)
 state=await read();assert(state.u>2)
 await page.keyboard.up('w')
 console.log('Launch and reset OK',state)
 // Rewind: hold R and the car is where it was. Nothing is lost on the way.
 await page.keyboard.down('w');await sleep(3000);const far=await read();await page.keyboard.up('w')
 await page.keyboard.down('r');await sleep(900);await page.keyboard.up('r');await sleep(500);state=await read()
 assert(state.s<far.s-5&&state.s>240,'rewound '+far.s+' to '+state.s)
 await page.keyboard.press('r');await sleep(1300);assert((await read()).s<=far.s)
 // Tailwind is spent with Shift.
 await page.evaluate(()=>{const c=susten.game.c;c.wind=1});await page.keyboard.down('w');await page.keyboard.down('ShiftLeft');await sleep(900)
 assert(await page.evaluate(()=>susten.game.c.wind<.85&&susten.game.c.blow>.5));await page.keyboard.up('ShiftLeft');await page.keyboard.up('w')
}, {setup:page=>page.evaluateOnNewDocument(()=>{
   window.testPad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.testPad]})
})})
