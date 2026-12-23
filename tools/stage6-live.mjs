import {test,sleep} from './browser.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(900)
 console.log(await page.evaluate(async()=>{
   const a=window.susten.audio,c=a.context
   const url=URL.createObjectURL(new Blob([`
   class Meter extends AudioWorkletProcessor{
     constructor(){super();this.blocks=this.zero=this.prev=this.peak=this.step=this.gaps=0}
     process(inputs){
       const src=inputs[0][0]
       if(!src)return true
       if(this.blocks&&currentFrame!==this.end)this.gaps++
       this.end=currentFrame+src.length
       let peak=0
       for(const y of src){
         peak=Math.max(peak,Math.abs(y));this.step=Math.max(this.step,Math.abs(y-this.prev));this.prev=y
       }
       this.peak=Math.max(this.peak,peak)
       if(!peak)this.zero++
       if(++this.blocks%100===0)this.port.postMessage([this.blocks,this.gaps,this.zero,this.peak,this.step])
       return true
     }
   }
   registerProcessor('meter',Meter)`],{type:'text/javascript'}))
   await c.audioWorklet.addModule(url)
   URL.revokeObjectURL(url)
   const meter=window.meter=new AudioWorkletNode(c,'meter')
   meter.port.onmessage=e=>window.stats=e.data
   a.node.connect(meter).connect(c.destination)
   return [c.sampleRate,c.state,a.kind]
 }))
 for(let i=0;i<12;i++){
   await page.evaluate(i=>{
     const g=window.susten
     g.mode=i%3
     if(i===5)g.jump(16033,1,29)
     g.audio.rate=i===3?.25:i===4?.5:1
     g.audio.flow=i/12
     const end=performance.now()+105
     while(performance.now()<end){}
   },i)
   await sleep(550)
 }
 console.log('blocks,gaps,zero,peak,step',await page.evaluate(()=>window.stats),errors)
 const src=readFileSync('src/voices.js','utf8')
 const bytes=await page.evaluate(async src=>{
   const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
   const {Voices}=await import(url)
   const c=new OfflineAudioContext(2,48000*13,48000),v=new Voices({context:c})
   v.horn(6,-.33);v.bus(4,.55,25,2.4);v.plough(5,-.4,17,8)
   const resume=async t=>{await c.suspend(t);if(t===4)v.cowbell(3,.3);else v.bell(11,-.5);await c.resume()}
   const events=[resume(4),resume(9)]
   const data=await c.startRendering()
   await Promise.all(events)
   let buf='',x=data.getChannelData(0),y=data.getChannelData(1)
   for(let i=0;i<x.length;i++){
     if(!Number.isFinite(x[i]+y[i])||Math.max(Math.abs(x[i]),Math.abs(y[i]))>=1)throw Error('voice overload')
     const l=Math.round(x[i]*32767),r=Math.round(y[i]*32767)
     buf+=String.fromCharCode(l&255,(l>>8)&255,r&255,(r>>8)&255)
   }
   return btoa(buf)
 },src)
 writeFileSync('.tmp/stage6/voices.pcm',Buffer.from(bytes,'base64'))
},{url:process.env.CAR_URL})
