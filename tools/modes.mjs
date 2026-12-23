// Every screen by keys, by pad and by mouse, and the way back from each.
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
import assert from 'node:assert/strict'
await test(async(page,errors)=>{
 await seat(page)
 const state=()=>page.evaluate(()=>{const g=susten.game;return {state:g.state,t:g.film.t,playing:g.film.playing,crew:g.film.director.crew,focus:g.book.focus,dir:g.book.dir,s:g.c.s,u:g.c.u,pilot:g.pilotOn,mm:g.photo.set.mm,stop:g.photo.set.stop,n:g.photo.n}})
 const key=async(k,ms=130)=>{await page.keyboard.press(k);await sleep(ms);return state()}
 const pad=async(o={},ms=130)=>{
  await page.evaluate(({b=[],a=[0,0,0,0],gas=0})=>{testPad.buttons.forEach((q,i)=>{q.value=i===7?gas:+b.includes(i);q.pressed=q.value>.1});testPad.axes=a},o);await sleep(ms)
  const r=await state()
  await page.evaluate(()=>{testPad.buttons.forEach(q=>{q.value=0;q.pressed=false});testPad.axes=[0,0,0,0]});await sleep(60);return r
 }
 // The opening: a slow camera and a title until the first touch, and only once.
 const scene=()=>page.evaluate(()=>{const g=susten.game;return {wander:g.wander.active,title:document.getElementById('title').className,opening:g.opening,arrival:g.arrival.active,card:document.getElementById('arrival').className,u:g.c.u,s:g.c.s,dir:g.c.direction}})
 let o=await scene();assert(o.wander&&o.opening&&o.title==='on')
 await page.keyboard.down('w');await sleep(120);o=await scene();assert(!o.wander&&!o.opening&&o.title==='');await sleep(500);o=await scene();assert(o.u>2,'no delay '+o.u);await page.keyboard.up('w')
 await page.evaluate(()=>{susten.jump(6400)});await sleep(500);await page.evaluate(()=>{susten.game.quiet=44.6});await sleep(900);o=await scene();assert(o.wander&&!o.opening&&o.title==='')
 assert(await page.evaluate(()=>{const p=susten.stage.camera.position,c=susten.game.c;return Math.hypot(p.x-c.x,p.z-c.z)<12}),'idle camera stays with the car')
 await page.keyboard.press('c');await sleep(60);o=await scene();assert(!o.wander);await page.keyboard.press('c');await page.keyboard.press('c')
 // Arriving at both ends. A pedal held over the line does not close the card.
 for(const [from,to,dir] of [[13000,16075,1],[3200,262,-1]]){
  await page.evaluate(([from,to,dir])=>{const g=susten.game;g.jump(from,dir,15,g.line[from]);sit('expert',dir);susten.freeze=true;for(let i=0;i<300*120&&(g.c.s-to)*dir<0;i++){if(i%2==0)g.controls=person.input(g.c);g.advance(1/120)}person=null;susten.freeze=false},[from,to,dir])
  await page.keyboard.down('w');await sleep(4600);o=await scene();assert(o.arrival&&o.card==='on'&&o.wander&&Math.abs(o.u)<.1,JSON.stringify(o))
  await page.keyboard.up('w');await sleep(500);assert((await scene()).arrival)
  await page.keyboard.press('f');await sleep(400);assert.equal((await state()).state,'film');await page.keyboard.press('Escape');await sleep(300);o=await scene();assert(o.arrival&&o.card==='on')
  if(dir>0){await page.keyboard.press('u');await sleep(300);o=await scene();assert(!o.arrival&&o.card===''&&o.dir===-1&&o.s>16400,JSON.stringify(o))}
  else{await page.keyboard.down('w');await sleep(500);o=await scene();await page.keyboard.up('w');assert(!o.arrival&&o.card===''&&!o.wander&&o.u>1,JSON.stringify(o))}
 }
 await page.evaluate(()=>{susten.game.tape.count=0});
 // Too early for a film: say so and stay in the car.
 assert.equal((await key('f')).state,'drive')
 await page.evaluate(()=>{susten.freeze=true;const g=susten.game;g.jump(2300,1,15,g.line[2300]);sit('expert',1);for(let i=0;i<60*120;i++){if(i%2==0)g.controls=person.input(g.c);g.advance(1/120)}person=null;susten.freeze=false})
 let q=await key('Tab');assert.equal(q.state,'book')
 const still=q.s;await sleep(200);assert.equal((await state()).s,still)
 q=await key('ArrowDown');assert(q.focus>0)
 q=await key('ArrowDown');q=await key('ArrowUp');q=await key('Escape');assert.equal(q.state,'drive')
 q=await key('Escape');assert.equal(q.state,'book')
 // A chapter by mouse: rolling start, autopilot until touched.
 await page.evaluate(()=>[...document.querySelectorAll('#book .rows button')][5].click());await sleep(250);q=await state()
 assert(q.state==='drive'&&q.pilot&&q.u>8&&Math.abs(q.s-5130)<150,JSON.stringify(q))
 await page.keyboard.down('w');await sleep(150);q=await state();await page.keyboard.up('w');assert(!q.pilot)
 q=await key('n',300);assert(q.pilot&&q.u>8)
 q=await key('f',400);assert.equal(q.state,'film');assert(q.playing)
 const t=q.t;await sleep(300);q=await state();assert(q.t>t)
 // Away from the start of the tape, so there is something to wind back to.
 await page.evaluate(()=>{const f=susten.game.film;f.seek(f.t+20)});q=await key('Space');assert(!q.playing);const held=q.t;await sleep(200);assert.equal((await state()).t,held)
 await page.keyboard.down('ArrowLeft');await sleep(300);await page.keyboard.up('ArrowLeft');q=await state();assert(q.t<held-1)
 q=await key('v');assert.equal(q.crew,1);for(let i=0;i<5;i++)q=await key('v');assert.equal(q.crew,0)
 q=await key('c');q=await key('x',500);assert.equal(q.state,'photo')
 await page.mouse.move(700,500);await page.mouse.wheel({deltaY:-300});await sleep(150);assert((await state()).mm>q.mm)
 q=await key('Escape');assert.equal(q.state,'film');assert(Math.abs(q.t-(await state()).t)<.2)
 q=await key('Escape',300);assert.equal(q.state,'drive')
 // The same with a pad.
 q=await pad({b:[9]});assert.equal(q.state,'book');q=await pad({b:[13]});assert(q.focus>0);q=await pad({b:[1]});assert.equal(q.state,'drive')
 q=await pad({b:[15]},400);assert.equal(q.state,'film');await page.evaluate(()=>{const f=susten.game.film;f.seek(f.t+20)});q=await pad({b:[0]});assert(!q.playing)
 const a=q.t;q=await pad({a:[-1,0,0,0]},300);assert(q.t<a-1)
 q=await pad({b:[3]},400);assert.equal(q.state,'photo');const stop=q.stop;await pad({b:[13]});q=await pad({b:[15]});assert.equal(q.stop,stop+1)
 q=await pad({a:[0,-1,.4,0]},300);q=await pad({b:[1]});assert.equal(q.state,'film');q=await pad({b:[1]},300);assert.equal(q.state,'drive')
 q=await pad({b:[12]},300);assert(q.pilot);q=await pad({gas:.8},200);assert(!q.pilot)
 // Every page of the menu; a colour stays the player's choice.
 const page3=()=>page.evaluate(()=>document.getElementById('book').className)
 await key('Tab',300);for(const t of ['t1','t2','t0','t1']){await key('e',250);assert.equal(await page3(),t)}
 assert.equal(await page.evaluate(()=>susten.game.garage.paint),'#1b67c9');await page.evaluate(()=>document.querySelectorAll('#book .dots button')[4].click());await sleep(200)
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('susten.1.garage')).paint),'#c2121f');await page.evaluate(()=>document.querySelectorAll('#book .dots button')[0].click());await key('Escape')
 // A tap on R: back to where the bend began, driving, and compared.
 await page.evaluate(()=>{const g=susten.game,b=window.B=g.session.bends[1].find(b=>b.apex>2150&&b.turn>.8);g.jump(2050,1,20,g.line[2050]);sit('quick',1);susten.freeze=true;for(let i=0;i<60*120&&g.c.s<b.exit+20;i++){if(i%2==0)g.controls=person.input(g.c);g.advance(1/120)}susten.freeze=false})
 await key('r',1300);o=await page.evaluate(()=>({s:susten.game.c.s,u:susten.game.c.u,rew:!!susten.game.rew,brake:B.brake,redo:!!susten.game.redone}));assert(!o.rew&&o.redo&&o.u>5&&o.s<o.brake+25,JSON.stringify(o))
 await page.waitForFunction(()=>/before/.test(document.getElementById('notice').textContent),{timeout:20000});await page.evaluate(()=>{person=null})
 // Stop at a place and look.
 await page.evaluate(()=>susten.jump(12226));await sleep(5600)
 assert(await page.evaluate(()=>susten.game.session.places.includes('himmelrank')))
 // Bigger and smaller windows.
 await page.setViewport({width:900,height:600});await key('Tab',300);await page.screenshot({path:'reports/book-small.jpg'});await key('Escape')
 assert.equal(errors.length,0);console.log('modes ok')
},{setup:page=>page.evaluateOnNewDocument(()=>{
 window.testPad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
 Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]})
})})
