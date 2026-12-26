import {test,sleep} from '../browser.mjs'
import {server,domain} from '../static.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const sampleMs=Number(process.env.SAMPLE_MS||2400)
const adaptive=process.env.ADAPTIVE==='1'
const [width,height]=(process.env.SIZE||'1920x1080').split('x').map(Number)
const web=await server(),out='.tmp/'+(process.argv[2]||'render')
mkdirSync(out,{recursive:true})
try{
 await test(async(page,errors)=>{
  console.log('load',await page.evaluate(()=>susten.phases.map(([k,t])=>[k,Math.round(t)])))
  for(const [mood,mode,s] of [['morning',0,800],['morning',2,3450],['morning',0,305],['golden',0,14300],['mist',0,5200],['golden',2,10940]]){
   await page.evaluate(async({mood,mode,s,width,height,adaptive})=>{
    const {stage,game:g}=susten
    if(!adaptive){stage.fit.hold=true;stage.economy(0)}
    g.awake(true);g.garage.light=mood
    await stage.mood(mood);g.moodNow=mood;g.mode=mode;g.jump(s,1,25,g.line[s]);g.pilotOn=true
    if(!adaptive)stage.renderer.setSize(width,height,false)
   },{mood,mode,s,width,height,adaptive})
   await sleep(900)
   await page.evaluate(()=>{
    const {stage,fps}=susten
    fps.length=0
    const sample=()=>{
     window.minOutput=Math.min(window.minOutput,stage.optics.history.height)
     window.measureOutput=requestAnimationFrame(sample)
    }
    window.minOutput=Infinity;sample()
   })
   await sleep(sampleMs)
   const result=await page.evaluate(()=>{
    const {stage,c,fps}=susten,r=stage.renderer,a=fps.map(x=>Math.round(x*10000)/10).sort((a,b)=>a-b)
    cancelAnimationFrame(window.measureOutput)
    return {minOutput:window.minOutput,s:Math.round(c.s),light:stage.moods.name,n:a.length,fps:+(a.length/fps.reduce((s,x)=>s+x,0)).toFixed(1),p95:a[a.length*.95|0],late:a.filter(x=>x>25).length,
     size:[stage.optics.main.width,stage.optics.history.width],calls:stage.optics.stats.calls,triangles:stage.optics.stats.triangles,
     gl:r.getContext().getError(),gpu:!!navigator.gpu,renderer:stage.visibility?.backend,hidden:stage.visibility?.hidden,stands:stage.visibility?.stands,compressed:stage.compressed}
   })
   console.log(mood,s,result)
   assert.equal(result.gl,0);assert.equal(result.light,mood);assert.ok(result.n>0)
   await page.screenshot({path:out+'/'+mood+s+'.jpg',quality:92})
  }
  if(adaptive)console.log('changes',await page.evaluate(()=>susten.stage.fit.log))
  assert.deepEqual(errors,[])
 },{viewport:{width,height,deviceScaleFactor:1},url:process.env.CAR_URL||domain+'/'+(process.env.OPTIONS||'')})
}finally{web.close()}
