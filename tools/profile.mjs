import {test,sleep} from './browser.mjs'
let states=process.argv.slice(2)
if(!states.length)states=['241,0','3850,0','5550,2','14500,0','9600,1']
const flags=process.env.UNLOCK?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]
const runs=+(process.env.CYCLES||48)
await test(async(page,errors)=>{
 await sleep(550)
 console.log(await page.evaluate(()=>{
   const {stage,phases}=window.susten
   const gl=stage.renderer.getContext()
   const timings=phases.map(([name,t],i)=>[name,Math.round(t),Math.round(t-(phases[i-1]?.[1]||0))])
   return {timings,frame:window.susten.fps.slice(0,8).map(x=>Math.round(x*1e3)),extensions:gl.getSupportedExtensions().filter(k=>/timer|depth|buffer_float|debug/.test(k)),gpu:stage.renderer.info.memory}
 }))
 await page.keyboard.press('p')
 for(const state of states){
   const [s,m,d=1]=state.split(',').map(Number)
   const result=await page.evaluate(async({s,m,d,runs})=>{
    const g=window.susten,S=g.stage,{scene,renderer:r}=S
    const gl=r.getContext()
    const original=r.render
    const stats={}
    let timing,wall,off,pass,shadows,rr,SMS
    r.render=function(s,c){
      let type=c===S.shadowCamera?(s===S.cutouts?'cutouts':'shadow'):c===S.camera?'main':c.isOrthographicCamera?'quad':c.fov===42?'mirror':'probe'
      const t=performance.now()
      const a=original.call(this,s,c)
      if(!stats[type])stats[type]=[0,0,0,0]
      stats[type][0]++;stats[type][1]+=performance.now()-t
      stats[type][2]+=r.info.render.calls;stats[type][3]+=r.info.render.triangles
      return a
    }
    const raf=()=>new Promise(res=>requestAnimationFrame(res))
    const sample=new Uint8Array(4)
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
    g.freeze=true;g.mode=m;g.pilotOn=true;g.jump(s,d,Math.min(31,(d===1?g.pilot.up:g.pilot.down).speed[s]*.85))
    for(let i=0;i<8;i++){g.simulate(2);await raf()}
    sync()
    for(const k in stats)delete stats[k]
    let t0=performance.now()
    const sampleAt=async()=>{
      g.simulate(2)
      if(runs>19)await raf()
    }
    for(let i=0;i<runs;i++)await sampleAt()
    sync()
    let mean=(performance.now()-t0)/runs
    const short=[]
    for(let i=0;i<4;i++){
      const count=8
      const t=performance.now()
      for(let j=0;j<count;j++)g.simulate(2)
      sync();short.push((performance.now()-t)/count)
      await raf()
    }
    for(const k in stats){const [n,t,c,p]=stats[k];stats[k]=[n,+(t/n).toFixed(2),Math.round(c/n),Math.round(p/n)]}
    r.render=original
    return {mean:+mean.toFixed(2),peak:short.map(x=>+x.toFixed(2)),stats}
   },{s,m,d,runs})
   console.log(state,JSON.stringify(result))
 }
},{flags,warm:960,url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

