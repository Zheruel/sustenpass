import {test,sleep} from './browser.mjs'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(600)
 console.log(await page.evaluate(()=>{
  let {audio}=window.susten
  const analyser=audio.context.createAnalyser()
  analyser.fftSize=4096
  audio.node.connect(analyser)
  window.rms=[]
  const a=new Float32Array(analyser.fftSize)
  const id=setInterval(()=>{
    analyser.getFloatTimeDomainData(a)
    let energy=a.reduce((s,v)=>s+v*v,0)/a.length
    window.rms.push([audio.context.currentTime,energy])
  },24)
  return [audio.kind,audio.context.state,audio.context.sampleRate,window.isSecureContext]
 }))
 await sleep(5000)
 console.log(await page.evaluate(()=>{
  const {audio,c}=window.susten,levels=window.rms.map(r=>r[1])
  return {kind:audio.kind,t:audio.context.currentTime,rpm:c.rpm,speed:c.u*3.6,max:10*Math.log10(Math.max(...levels)),min:10*Math.log10(Math.min(...levels)),zero:levels.filter(x=>x===0).length}
 }))
})
