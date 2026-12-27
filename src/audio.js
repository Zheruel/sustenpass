import {FlatSix,idleState} from './engine.js'
import program from './engine.js?raw'
import {driverSound} from './sound-state.js'

const processor=program+`
class Powertrain extends AudioWorkletProcessor {
 constructor() {
  super()
  this.engine=new FlatSix(sampleRate,(Math.random()*2147483647|0)||911992)
  this.port.onmessage=e=>e.data.field?this.engine.field(e.data):e.data.wave?this.engine.install(e.data):this.engine.set(e.data)
 }
 process(inputs,outputs) {
  const channels=outputs[0]
  this.engine.render(channels[0],channels[1])
  return true
 }
}
registerProcessor('susten-flat-six',Powertrain)
`
// Keep parsing and PCM unpacking off the animation thread. Local file builds
// and opaque frames can still load classic scripts when workers are blocked.
function unpack(payload,header){
 const raw=atob(payload),bytes=new Uint8Array(raw.length-header)
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i+header)
 return header?new Int16Array(bytes.buffer):bytes
}
function load(name,callback,header,done){
 const src=new URL('./sound/'+name+'.js',document.baseURI).href
 function classic(){
   const script=document.createElement('script')
   const clean=()=>{delete window[callback];script.remove()}
   window[callback]=(index,payload)=>{
     clean()
     const bytes=new Uint8Array(payload.length/4*3)
     let i=0
     function chunk(){
       const part=atob(payload.slice(i,i+131072)),offset=i/4*3
       for(let j=0;j<part.length;j++)bytes[offset+j]=part.charCodeAt(j)
       i+=131072
       if(i<payload.length)setTimeout(chunk,0)
       else done({index,wave:header?new Int16Array(bytes.buffer,header,(offset+part.length-header)/2):bytes.slice(0,offset+part.length)})
     }
     chunk()
   }
   script.src=src;script.fetchPriority='low';script.onerror=clean;document.head.appendChild(script)
 }
 if(location.protocol==='file:'||!globalThis.Worker)return classic()
 const code=`const window=self;self.${callback}=(index,payload)=>{
   const wave=(${unpack})(payload,${header})
   postMessage({index,wave},[wave.buffer])
 };importScripts(${JSON.stringify(src)})`
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 try{
   const worker=new Worker(url)
   worker.onmessage=e=>{worker.terminate();done(e.data)}
   worker.onerror=e=>{e.preventDefault();worker.terminate();classic()}
 }catch{classic()}finally{URL.revokeObjectURL(url)}
}
export class Sound {
 constructor(){
   this.params=idleState();this.params.start=1
   this.listener=null;this.flow=0;this.rate=1
   this.recordings=()=>{
     if(this.loading)return
     this.loading=true
     load('gt3','sustenGT3',44,bank=>{
       this.bank=bank;this.attach()
       load('gt3-runs','sustenRuns',0,extra=>this.decodeRuns(extra,bank).catch(()=>{}))
     })
     load('field','sustenField',0,bank=>this.decodeField(bank).catch(()=>{}))
   }
   this.context=null;this.node=null;this.enabled=false;this.kind=''
   // Allocate during loading. Only a user gesture connects the output.
   this.prepare()
 }
 async decodeRuns(bank,core){
   // The PCM set remains playable while the long takes stream and decode.
   const offline=new OfflineAudioContext(1,1,48000)
   const buf=await offline.decodeAudioData(bank.wave.buffer)
   const samples=buf.getChannelData(0)
   // Some decoders retain the MP3 priming samples. Measure the actual
   // offset before indexing the recording, independent of the output rate.
   let peak=0
   for(let j=1;j<5760;j++)if(Math.abs(samples[j])>Math.abs(samples[peak]))peak=j
   const skip=peak-bank.index.sync
   if(skip<0||samples[peak]<.2)return
   bank.wave=new Int16Array(samples.length-skip)
   let i=0
   const convert=()=>{
     if(this.bank!==core)return
     const end=Math.min(i+131072,bank.wave.length)
     for(;i<end;i++)bank.wave[i]=Math.max(-32768,Math.min(32767,32768*samples[i+skip]))
     if(i<bank.wave.length)setTimeout(convert,0)
     else{this.runs=bank;this.attach()}
   }
   convert()
 }
 async decodeField(bank){
   const ctx=this.context
   if(!ctx)return
   // Decode at the atlas rate even on 48/96 kHz output devices.
   const offline=new OfflineAudioContext(1,1,44100)
   const buf=await offline.decodeAudioData(bank.wave.buffer)
   const [a,b]=bank.index.crowd[0],samples=buf.getChannelData(0)
   this.marmots=bank.index.marmot.map(([start,end])=>{
     const call=ctx.createBuffer(1,end-start,44100)
     call.copyToChannel(samples.subarray(start,end),0)
     return call
   })
   for(const name of ['back','lever','watch','split']){
     const [lo,hi]=bank.index[name][0],clip=ctx.createBuffer(1,hi-lo,44100)
     clip.copyToChannel(samples.subarray(lo,hi),0)
     this[name]=clip
   }
   this.crowd=ctx.createBuffer(1,b-a,44100)
   this.crowd.copyToChannel(samples.subarray(a,b),0)
   bank.wave=new Int16Array(samples.length)
   let i=0
   function convert(){
     const end=Math.min(i+65536,samples.length)
     for(;i<end;i++)bank.wave[i]=Math.max(-32768,Math.min(32767,32768*samples[i]))
     if(i<samples.length)setTimeout(convert,0)
     else finish()
   }
   const finish=()=>{bank.field=true;this.nature=bank;this.attach()}
   convert()
 }
 attach(){
   if(!this.node)return
   for(const bank of [this.bank,this.runs,this.nature]){
     if(!bank||bank.node===this.node)continue
     if(this.node.port)this.node.port.postMessage({index:bank.index,wave:bank.wave,field:bank.field},[bank.wave.buffer])
     else if(bank.field)this.flat.field(bank)
     else this.flat.install(bank)
     bank.node=this.node
   }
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
   this.motor=ctx.createGain();this.motor.connect(input)
   if(ctx.audioWorklet){
     const url=URL.createObjectURL(new Blob([processor],{type:'text/javascript'}))
     try{
       await ctx.audioWorklet.addModule(url)
       this.node=new AudioWorkletNode(ctx,'susten-flat-six',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
       this.kind='worklet'
       this.node.onprocessorerror=()=>{
         this.node.disconnect();this.bank=this.runs=this.nature=null;this.loading=false
         this.fallback();this.recordings()
       }
     }catch{}finally{URL.revokeObjectURL(url)}
   }
   if(!this.node)this.fallback()
   else {this.node.connect(this.motor);this.attach()}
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
   this.node=node;this.kind='processor';node.connect(this.motor);this.attach()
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

