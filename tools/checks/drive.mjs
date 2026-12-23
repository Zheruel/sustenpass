// node drive.mjs out '{"s":2400,"dir":1,"sec":30,"every":1,"keys":true,"view":0}'
import {test,sleep} from '../../tools/browser.mjs'
import {mkdirSync} from 'node:fs'
const [out,opt]=process.argv.slice(2),q=JSON.parse(opt);mkdirSync('.tmp/d/'+out,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(q=>{const g=susten;g.freeze=true;document.querySelector('#title').hidden=true;document.querySelector('#load').style.display='none';g.stage.fit.hold=true
  g.mode=q.view||0;g.pilotOn=true;g.jump(q.s,q.dir||1,q.v||0);g.pilotOn=true;g.game.wander.stop?.();g.game.opening=false},q)
 const n=Math.round(q.sec/q.every),rows=[]
 for(let i=0;i<n;i++){
  const r=await page.evaluate(q=>{const g=susten,{c}=g;const m={beta:0,ay:0,imp:0};for(let i=0;i<q.every*60;i++){if(q.script){const t=(g.T=(g.T||0)+1/60);g.pilotOn=false;g.game.controls={gas:0,brake:0,steer:0,...q.script.find(x=>t<x.t)}}g.simulate(2);m.beta=Math.max(m.beta,Math.abs(c.slide)*57);m.ay=Math.max(m.ay,Math.abs(c.ay));m.imp=Math.max(m.imp,c.impact)}
   return [Math.round(c.s),Math.round(c.u*3.6),c.gear,Math.round(c.rpm),+c.lateral.toFixed(1),+m.beta.toFixed(0),+m.ay.toFixed(1),+m.imp.toFixed(1),+(c.roll*57).toFixed(1),+(c.pitch*57).toFixed(1)]},q)
  rows.push(r);await sleep(30);await page.screenshot({path:`.tmp/d/${out}/${Math.floor(i/3)}_${i%3}.jpg`,quality:88})}
 console.log('s kmh gear rpm lat beta ay imp roll pitch\n'+rows.map(r=>r.join(' ')).join('\n'));console.log('errors',errors.length)
},{url:'http://127.0.0.1:5186/',warm:300,viewport:{width:1280,height:720,deviceScaleFactor:1}})
