import assert from 'node:assert/strict'
import {test} from './browser.mjs'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.waitForFunction(()=>susten.audio.enabled&&susten.audio.node)
 console.log(await page.evaluate(()=>{
  let {audio}=window.susten
  const analyser=audio.context.createAnalyser()
  analyser.fftSize=4096
  audio.node.connect(analyser)
  window.rms=[]
  // A running context can still be waiting for its first device buffer.
  // Sample from the first audio clock advance, including bank installation.
  window.attachedAt=audio.context.currentTime
  window.attachedWallTime=performance.now()
  const a=new Float32Array(analyser.fftSize)
  window.audioTimer=setInterval(()=>{
    const time=audio.context.currentTime
    if(time===window.attachedAt)return
    if(!window.rms.length)window.startupMs=performance.now()-window.attachedWallTime
    analyser.getFloatTimeDomainData(a)
    let energy=a.reduce((s,v)=>s+v*v,0)/a.length
    window.rms.push([time,energy])
  },24)
  return [audio.kind,audio.context.state,audio.context.sampleRate,window.isSecureContext]
 }))
 await page.waitForFunction(()=>window.rms.length>0,{timeout:2500})
 await page.waitForFunction(()=>window.rms.at(-1)[0]-window.rms[0][0]>=5,{timeout:10000})
 await page.waitForFunction(()=>susten.audio.runs?.node===susten.audio.node,{timeout:15000})
 const result=await page.evaluate(()=>{
  clearInterval(window.audioTimer)
  const {audio,c}=window.susten,levels=window.rms.map(r=>r[1])
  return {kind:audio.kind,takes:audio.runs.index.takes.length,readings:levels.length,
    startupMs:Math.round(window.startupMs),t:audio.context.currentTime,rpm:c.rpm,speed:c.u*3.6,
    max:10*Math.log10(Math.max(...levels)),min:10*Math.log10(Math.min(...levels)),
    zero:levels.filter(x=>x===0).length}
 })
 console.log(result)
 assert(result.takes>0&&result.readings>0&&Number.isFinite(result.min)&&result.max>-65)
 assert.equal(result.zero,0)
 assert.equal(errors.length,0)
})
