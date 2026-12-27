// A long drive in real time, as a player has it: does memory grow, does the
// picture get slower as the machine gets warm, does anything hitch?
// node tools/soak.mjs [build=dist] [minutes=30] [out=.tmp/soak.json]
// FROM=15500 starts elsewhere. Up and down the pass without a break, all three views, a replay and a
// change of light every now and then. A line every ten seconds.
import {test,sleep} from './browser.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
const [dir='dist',minutes=30,out='.tmp/soak.json']=process.argv.slice(2)
const run=(c,a)=>new Promise(r=>execFile(c,a,(e,o)=>r(String(o||''))))
// Memory of this browser alone, all its processes, in megabytes.
async function resident(pid){
 const list=(await run('ps',['-axo','pid=,ppid=,rss='])).trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number)),mine=new Set([pid]);let more=true
 while(more){more=false;for(const [p,q] of list)if(mine.has(q)&&!mine.has(p)){mine.add(p);more=true}}
 return list.filter(x=>mine.has(x[0])).reduce((a,x)=>a+x[2],0)/1024
}
const rows=[]
await test(async(page,errors)=>{
 const pid=page.browser().process().pid,cdp=await page.createCDPSession();await cdp.send('Performance.enable')
 await page.evaluate(from=>{
  const {game:g,stage:t,c}=susten;g.awake(true);g.jump(from,1,15,g.line[from]);g.pilotOn=true
  const S=window.soak={gaps:[],turns:0,mood:0,films:0,was:0,way:0,at:c.s}
  let old=0;const tick=now=>{
   if(old)S.gaps.push(now-old);old=now
   if(g.state==='drive'){
    const gone=Math.abs(c.s-S.at);if(gone<50)S.way+=gone;S.at=c.s
    // The game parks the car at the end of a run. Turn round and drive on.
    if(g.arrival.parked){S.turns++;g.arrival.act('turn');g.pilotOn=true;old=0}
    if(c.direction>0&&c.s>16400||c.direction<0&&c.s<330){const d=-c.direction,s=d<0?16400:330;S.turns++;g.jump(s,d,12,g.line[s]);g.pilotOn=true;old=0}
    const mode=[0,2,0,1][Math.floor(now/20000)%4];if(g.mode!==mode)g.mode=mode
   }
   requestAnimationFrame(tick)
  };requestAnimationFrame(tick)
 },+(process.env.FROM||300))
 const t0=Date.now(),end=t0+minutes*60000;let n=0
 while(Date.now()<end){
  await sleep(10000);n++
  // Every four minutes a replay of 20 seconds, every six another light.
  if(n%24===12)await page.evaluate(()=>{const g=susten.game;g.film.resume=true;g.open('film',{from:Math.max(0,(g.tape.end-g.tape.start)-40)});soak.films++})
  if(n%24===14)await page.evaluate(()=>{susten.game.open('drive');susten.game.pilotOn=true})
  if(n%36===35)await page.evaluate(async()=>{const {game:g,stage:t}=susten,m=['golden','mist','morning'][soak.mood++%3];g.garage.light=m;await t.mood(m);g.moodNow=m})
  const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]))
  if(n%6===0)await cdp.send('HeapProfiler.collectGarbage').catch(()=>{})
  const heap=n%6===0?(await cdp.send('Performance.getMetrics')).metrics.find(x=>x.name==='JSHeapUsedSize').value:null
  const r=await page.evaluate(()=>{
   const {stage:t,game:g,c}=susten,a=soak.gaps.splice(0).sort((x,y)=>x-y),q=f=>a[Math.min(a.length-1,a.length*f|0)]||0,i=t.renderer.info
   return {s:Math.round(c.s),dir:c.direction,state:g.state,mode:g.mode,frames:a.length,p50:q(.5),p95:q(.95),p99:q(.99),max:a.at(-1)||0,late:a.filter(x=>x>34).length,step:t.fit.i,width:t.optics.main.width,geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs.length,ortho:t.ortho.requests.size,turns:soak.turns,way:Math.round(soak.way),gl:t.renderer.getContext().getError()}
  })
  const row={t:Math.round((Date.now()-t0)/1000),...r,heap:Math.round(m.JSHeapUsedSize/1e6),clean:heap&&Math.round(heap/1e6),nodes:m.Nodes,rss:Math.round(await resident(pid))}
  if(n%6===0)row.therm=(await run('pmset',['-g','therm'])).match(/CPU_Speed_Limit\s*=\s*(\d+)/)?.[1]||'ok'
  rows.push(row);if(n%6===0)console.log(JSON.stringify(row))
  writeFileSync(out,JSON.stringify(rows))
 }
 const way=rows.at(-1).way;console.log('driven',(way/1000).toFixed(1),'km,',rows.at(-1).turns,'turns')
 if(way<minutes*600)console.log('NOT VALID: the car stood still for much of this')
 if(errors.length)console.log('errors',[...new Set(errors)].slice(0,8))
 // Straight lines through the second half: growth per hour once warmed up.
 const half=rows.filter(r=>r.t>minutes*20),slope=k=>{const d=half.filter(r=>r[k]!=null),mx=d.reduce((a,r)=>a+r.t,0)/d.length,my=d.reduce((a,r)=>a+r[k],0)/d.length;return 3600*d.reduce((a,r)=>a+(r.t-mx)*(r[k]-my),0)/d.reduce((a,r)=>a+(r.t-mx)**2,1e-9)}
 for(const k of ['clean','rss','geometries','textures','programs','nodes','p50','p95'])console.log(k,'per hour',slope(k).toFixed(1))
},{url:pathToFileURL(resolve(dir,'index.html')).href,viewport:{width:2560,height:1440,deviceScaleFactor:1},warm:1500,quiet:true})
