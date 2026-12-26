import {FlatSix,idleState} from './engine.js'
import program from './engine.js?raw'
import {driverSound} from './sound-state.js'

const processor=program+`
class Powertrain extends AudioWorkletProcessor {
 constructor() {
  super()
  this.engine=new FlatSix(sampleRate)
  this.port.onmessage=e=>e.data.wave?this.engine.install(e.data):this.engine.set(e.data)
 }
 process(inputs,outputs) {
  const channels=outputs[0]
  this.engine.render(channels[0],channels[1])
  return true
 }
}
registerProcessor('susten-flat-six',Powertrain)
`
// A classic script can load from an opaque iframe and file://. The payload
// is a PCM WAV with separate mid and side regions with the 44-byte header written by pack.py.
let promise
function loadRecordings(){
 return promise??=new Promise(resolve=>{
   const script=document.createElement('script')
   window.sustenGT3=(index,payload)=>{
     const raw=atob(payload),bytes=new Uint8Array(raw.length-44)
     for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i+44)
     resolve({index,wave:new Int16Array(bytes.buffer)})
     delete window.sustenGT3;script.remove()
   }
   // Without the file the engine is played by the synthesizer alone.
   script.onerror=()=>{delete window.sustenGT3;script.remove()}
   script.src='./sound/gt3.js';script.fetchPriority='low'
   document.head.appendChild(script)
 })
}
export class Sound {
 constructor(){
   this.params=idleState();this.params.start=1
   this.listener=null;this.flow=0;this.rate=1
   this.recordings=()=>loadRecordings().then(bank=>{this.bank=bank;this.attach()})
   this.context=null;this.node=null;this.enabled=false;this.kind=''
   // Allocate during loading. Only a user gesture connects the output.
   this.prepare()
 }
 attach(){
   if(!this.node||!this.bank)return
   if(this.node.port)this.node.port.postMessage(this.bank)
   else this.flat.install(this.bank)
 }
 prepare(){
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext
   if(!AC||this.context)return
   try{
     const ctx=this.context=new AC({latencyHint:'interactive'})
     if(ctx.state==='running')ctx.suspend().catch(()=>{})
   }catch{}
 }
 async start(){
   this.prepare()
   const ctx=this.context
   if(!ctx)return
   if(ctx.state!=='running')ctx.resume().catch(()=>{})
   if(this.bus)return
   // Sum encounter voices and powertrain before a memoryless peak guard.
   this.bus=ctx.createWaveShaper()
   const curve=new Float32Array(4097)
   for(let i=0;i<curve.length;i++){
     const x=(i/2048-1)*2,a=Math.max(0,Math.abs(x)-.77)
     curve[i]=Math.sign(x)*(Math.min(.77,Math.abs(x))+.207*Math.tanh(a/.207))
   }
   this.bus.curve=curve
   const input=ctx.createGain();input.gain.value=.5
   input.connect(this.bus).connect(ctx.destination);this.bus=input
   if(ctx.audioWorklet){
     const url=URL.createObjectURL(new Blob([processor],{type:'text/javascript'}))
     try{
       await ctx.audioWorklet.addModule(url)
       this.node=new AudioWorkletNode(ctx,'susten-flat-six',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
       this.kind='worklet'
       this.node.onprocessorerror=()=>{this.node.disconnect();this.fallback()}
     }catch{}finally{URL.revokeObjectURL(url)}
   }
   if(!this.node)this.fallback()
   else {this.node.connect(this.bus);this.attach()}
   this.enabled=true
 }
 fallback(){
   const ctx=this.context
   const flat=this.flat=new FlatSix(ctx.sampleRate)
   const node=ctx.createScriptProcessor(1024,0,2)
   node.onaudioprocess=e=>{
     flat.set(this.params)
     flat.render(e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1))
   }
   this.node=node;this.kind='processor';node.connect(this.bus);this.attach()
 }
 update(car,mode,dt,paused,water,options={}){
   if(!this.enabled)return
   const ear='listener' in options?options.listener:this.listener
   driverSound(car,ear?0:mode,dt,this.params,water,paused)
   Object.assign(this.params,{listener:ear,rate:options.rate??this.rate,flow:options.flow??this.flow})
   this.node.port?.postMessage(this.params)
   if(ear?.cut&&ear===this.listener)this.listener={...ear,cut:false}
 }
}

