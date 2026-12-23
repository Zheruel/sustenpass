// Pictures of everything around the driving, for the eye: opening, arrivals,
// pause, garage, settings, film and photo. node tools/stills.mjs open|pass|home
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
const part=process.argv[2]||'open',files=[];mkdirSync('reports/stills',{recursive:true})
await test(async(page,errors)=>{
 const shot=async n=>{const f=`reports/stills/${part}-${n}.jpg`;await page.screenshot({path:f,quality:90});files.push(f)}
 if(part==='open'){
  await shot('0-title');await sleep(2500);await shot('1-title');await seat(page)
  await page.keyboard.down('w');const t0=Date.now()
  for(let i=1;i<=5;i++){await sleep(Math.max(0,t0+i*1000-Date.now()));await shot('2-second-'+i)}
  await sleep(2500);await page.keyboard.up('w');await page.keyboard.press('Tab');await sleep(900);await shot('3-road')
  await page.keyboard.press('e');await sleep(1300);await shot('4-garage')
  await page.keyboard.press('e');await sleep(900);await shot('5-settings');await page.keyboard.press('Escape');await sleep(500)
  await page.keyboard.down('h');await sleep(600);await shot('6-keys');await page.keyboard.up('h')
 }else{
  const dir=part==='pass'?1:-1;await seat(page);await page.keyboard.press('w')
  await page.evaluate(dir=>{const g=susten.game,s=dir>0?13100:3100,end=dir>0?15850:420;g.jump(s,dir,15,g.line[s]);sit('cruiser',dir)
   // Most of the way much faster than life.
   susten.freeze=true;for(let i=0;i<72000&&(end-g.c.s)*dir>0;i++){g.input(1/120);g.advance(1/120)}susten.freeze=false},dir)
  await page.waitForFunction(()=>susten.game.arrival.active,{timeout:90000});await sleep(900);await shot('0-line')
  await page.evaluate(()=>{person=null});await sleep(4500);await shot('1-words');await sleep(4000);await shot('2-later')
  await page.keyboard.press('f');await sleep(2500);await page.mouse.move(700,500);await sleep(500);await shot('3-film');await page.keyboard.press('Escape');await sleep(900)
  await page.keyboard.press('x');await sleep(1500);await shot('4-photo');await page.keyboard.press('Escape');await sleep(900)
  await page.keyboard.press('u');await sleep(1800);await shot('5-away')
 }
 const n=files.length,W=960,H=540
 execFileSync('ffmpeg',['-loglevel','error','-y',...files.flatMap(f=>['-i',f]),'-filter_complex',files.map((_,i)=>`[${i}]scale=${W}:${H}[a${i}]`).join(';')+';'+files.map((_,i)=>`[a${i}]`).join('')+`xstack=inputs=${n}:layout=`+files.map((_,i)=>`${i%3*(W+8)}_${(i/3|0)*(H+8)}`).join('|')+':fill=black[o]','-map','[o]','-frames:v','1',`reports/stills-${part}.jpg`])
 console.log(part,n,'errors',errors.length,errors.slice(0,3))
})
