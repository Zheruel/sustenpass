// One minute of driving, a picture every five seconds, on one sheet.
// node tools/minute.mjs [who] [station] [dir] [name] [view]
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
import {execFileSync} from 'node:child_process'
const [who='quick',s='300',dir='1',name='minute',view='0']=process.argv.slice(2)
await test(async(page,errors)=>{
 await page.evaluate(()=>{for(const k of ['car','go','brake','steer','drift','wind','back'])susten.game.store.set('met.'+k,1);susten.game.lessons.told={book:1,view:1};susten.game.basic=null})
 await seat(page);await page.keyboard.press('w')
 await page.evaluate(([s,dir,who,view])=>{const g=susten.game;g.mode=view;g.jump(s,dir,s===300?0:20,g.line[s]);sit(who,dir);susten.fps.length=0},[+s,+dir,who,+view])
 const files=[],t0=Date.now()
 for(let i=1;i<=12;i++){await sleep(Math.max(0,t0+i*5000-Date.now()));const f=`reports/${name}-${String(i*5).padStart(2,'0')}.jpg`;await page.screenshot({path:f,quality:88});files.push(f)}
 console.log(await page.evaluate(()=>{const f=susten.fps.slice().sort((a,b)=>a-b),c=susten.game.c;return JSON.stringify({s:c.s|0,fps:+(f.length/f.reduce((a,b)=>a+b,0)).toFixed(1),late:f.filter(x=>x>.025).length,size:susten.stage.renderer.domElement.width,best:susten.game.rhythm.best})}),'errors',errors.length)
 execFileSync('ffmpeg',['-loglevel','error','-y',...files.flatMap(f=>['-i',f]),'-filter_complex',files.map((_,i)=>`[${i}]scale=640:-2[a${i}]`).join(';')+';'+files.map((_,i)=>`[a${i}]`).join('')+'xstack=inputs=12:layout='+files.map((_,i)=>`${i%3*648}_${(i/3|0)*368}`).join('|')+':fill=black[o]','-map','[o]','-frames:v','1',`reports/${name}.jpg`])
})
