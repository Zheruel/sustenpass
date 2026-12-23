// Listens to the running game: one path, a start, no holes, nothing left over.
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
import assert from 'node:assert/strict'
const setup=page=>page.evaluateOnNewDocument(()=>{window.paths=0;const c=window.plain=AudioNode.prototype.connect;AudioNode.prototype.connect=function(to,...a){if(to instanceof AudioDestinationNode)window.paths++;return c.call(this,to,...a)}})
await test(async(page,errors)=>{
 await seat(page)
 await page.evaluate(()=>{
  // Every way into the speakers is counted.
  const c=window.plain
  window.meter=()=>{const a=susten.audio,x=a.context,n=window.an=x.createAnalyser();n.fftSize=2048;n.smoothingTimeConstant=0;c.call(a.bus,n);window.trace=[];const b=new Float32Array(2048);setInterval(()=>{n.getFloatTimeDomainData(b);let s=0;for(const v of b)s+=v*v;trace.push([performance.now(),Math.sqrt(s/2048)])},20)}
  window.level=ms=>{const t=performance.now()-ms,l=trace.filter(q=>q[0]>t).map(q=>q[1]);return {min:+Math.min(...l).toFixed(4),max:+Math.max(...l).toFixed(4),n:l.length}}
 })
 const level=ms=>page.evaluate(ms=>level(ms),ms)
 // Before the first key there is a context, asleep and tied to nothing.
 const still=await page.evaluate(()=>[susten.audio.context?.state,susten.audio.enabled,paths]);console.log('title',still);assert.deepEqual(still,['suspended',false,0])
 await page.keyboard.down('w');await page.waitForFunction(()=>susten.audio.enabled);await page.evaluate(()=>meter());await sleep(350)
 console.log('start',await level(300),await page.evaluate(()=>[susten.game.hearing.started,paths,susten.audio.kind,susten.c.u.toFixed(1)]))
 await sleep(1500);await page.keyboard.up('w');console.log('driving',await level(1200))
 // People are cheering when the player leaves.
 const cue=()=>page.evaluate(async()=>{const g=susten.game;person=null;g.jump(8900,1,20,g.line[8900])
  // A film needs something to show.
  await new Promise(r=>setTimeout(r,3500));g.hearing.cheer(g.c.x,g.c.z,.8);return g.hearing.open.size})
 for(const [name,act] of [['jump',()=>page.keyboard.press('2')],['reset',()=>page.keyboard.press('Backspace')],['book',()=>page.keyboard.press('Tab')],['film',()=>page.keyboard.press('f')]]){
  assert(await cue()>0,'cue');await page.evaluate(()=>{window.old=[...susten.game.hearing.open]});await act();await sleep(450);
  // In the film the crowd of that place may start: only the old ones must be gone.
  const open=await page.evaluate(()=>old.filter(f=>susten.game.hearing.open.has(f)).length),l=await level(100);console.log('leave by',name,{open,...l});assert.equal(open,0)
  if(name==='book')assert(l.max<.002,'quiet in the book');if(name!=='jump'&&name!=='reset'){await page.keyboard.press('Escape');await sleep(300)}
 }
 // A film: the outside microphone, cuts and slow motion.
 await page.evaluate(()=>{const g=susten.game;g.jump(2300,1,15,g.line[2300]);sit('quick',1);susten.freeze=true;for(let i=0;i<60*120;i++){if(i%2==0)g.controls=person.input(g.c);g.advance(1/120)}person=null;susten.freeze=false})
 await page.keyboard.press('f');await sleep(900)
 await page.evaluate(()=>{window.cuts=[];window.mics=[];const h=susten.game.hearing,u=h.update.bind(h);h.update=(c,v,dt,p,o={})=>{if(o.cut)cuts.push(performance.now());if(o.at)mics.push([o.at.distance,o.at.side,o.at.closing,o.at.angle]);u(c,v,dt,p,o)}})
 for(const rate of [1,.5,.25]){
  if(rate<1)await page.keyboard.press('z')
  for(let i=0;i<4;i++){await sleep(1100);await page.keyboard.press('c')}await sleep(600)
  const q=await page.evaluate(()=>{const t0=trace.length-250,l=trace.slice(t0),dips=[];for(let i=2;i<l.length-2;i++){const m=Math.max(...l.slice(i-2,i+3).map(x=>x[1]));if(m<.0015)dips.push(l[i][0]|0)}return {rate:susten.audio.rate,cuts:cuts.length,silent:dips.length,min:Math.min(...l.map(x=>x[1])).toFixed(4),max:Math.max(...l.map(x=>x[1])).toFixed(4),bad:mics.filter(m=>m.some(v=>!Number.isFinite(v))).length,closing:[Math.min(...mics.map(m=>m[2])),Math.max(...mics.map(m=>m[2]))].map(x=>x|0)}})
  console.log('film',q);assert.equal(q.bad,0);assert.equal(q.silent,0);assert.equal(q.rate,rate)
 }
 await page.evaluate(()=>{delete susten.game.hearing.update});await page.keyboard.press('Escape');await sleep(500);console.log('back',await level(200),await page.evaluate(()=>[susten.audio.rate,susten.audio.listener]))
 // A hidden tab gets no frames.
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});await sleep(500)
 console.log('hidden',await page.evaluate(()=>susten.audio.context.state));assert.equal(await page.evaluate(()=>susten.audio.context.state),'suspended')
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});await sleep(600)
 console.log('shown',await level(200),await page.evaluate(()=>[susten.audio.context.state,'paths to the speakers '+paths]))
 assert.equal(await page.evaluate(()=>paths),1);assert.equal(errors.length,0);console.log('sound ok')
},{setup})
