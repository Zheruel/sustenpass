// Uninterrupted drive through the lower gorge. Measure rAF with no readbacks.
import {test,sleep} from '../browser.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const url=process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href
await test(async(page,errors)=>{
 await page.evaluate(s=>{
  const {game:g}=susten
  g.awake(true);g.jump(s,1,25,g.line[s]);g.pilotOn=true
 },Number(process.argv[2]||2960))
 await sleep(2200)
 const stats=await page.evaluate(async()=>{
  const {game:g,stage:t,c}=susten,frames=[],sizes=new Set(),modes=[0,0,0]
  const initialHits=t.ortho.hits||0
  const start=c.s,loaded=t.ortho.requests.size,spikes=[],sectors=new Set()
  susten.fps.length=0
  let switches=0,minOutput=Infinity,old,first,tunnels=0,under=false
  await new Promise(resolve=>{
   const tick=now=>{
    first??=now
    const elapsed=now-first
    if(old){
     frames.push(now-old)
     if(now-old>40)spikes.push([Math.round(elapsed),Math.round(now-old),Math.round(c.s),g.mode,t.optics.main.width,t.detail.done,t.ortho.requests.size])
    }
    for(const [id,sector] of t.terrainStream.sectors)if(sector.ready)sectors.add(id)
    old=now
    sizes.add(t.optics.main.width)
    minOutput=Math.min(minOutput,t.optics.history.height)
    modes[g.mode]++
    if(!under&&c.path.tunnel)tunnels++
    under=!!c.path.tunnel
    const mode=Math.floor(elapsed/6000+(elapsed%18000>15000?(elapsed%18000-15000)/475:0))%3
    if(g.mode!==mode){g.mode=mode;switches++}
    if(elapsed<72000)requestAnimationFrame(tick)
    else resolve()
   }
   requestAnimationFrame(tick)
  })
  frames.sort((a,b)=>a-b)
  const q=f=>+frames[Math.floor(f*frames.length)].toFixed(2)
  return {start,end:c.s,rendered:susten.fps.length,spikes,sectors:sectors.size,loaded,final:t.ortho.requests.size,tunnels,modes,switches,frames:frames.length,
   fps:frames.length*1000/(old-first),p95:q(.95),p99:q(.99),max:frames.at(-1),late:frames.filter(d=>d>25).length,
   predictedTiles:(t.ortho.hits||0)-initialHits,sizes:[...sizes],minOutput,gl:t.renderer.getContext().getError()}
 })
 console.log(JSON.stringify(stats))
 assert.deepEqual(errors,[]);assert.equal(stats.gl,0)
 assert.ok(stats.end>stats.start+900&&stats.switches>=10&&stats.modes.every(n=>n>100))
},{url,viewport:{width:2560,height:1440,deviceScaleFactor:1}})
