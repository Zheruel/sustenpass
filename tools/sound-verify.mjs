// Exercise all three states of the streaming engine at common device rates.
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {FlatSix,idleState} from '../src/engine.js'
import {pcmBank,extendedBank} from './sound-decode.mjs'
let core
global.window={sustenGT3:(index,data)=>core=pcmBank(index,data)}
await import('../public/sound/gt3.js')
const extra=await extendedBank()
const bytes=['gt3','gt3-runs'].reduce((n,k)=>n+statSync('public/sound/'+k+'.js').size,0)
assert(bytes<14e6)
console.log(bytes,'bytes')
for(const bank of [core,extra]){
 for(const [name,items] of Object.entries(bank.index)){
   if(name==='sync')continue
   for(const [offset,n,rpm,other,map,endRpm,source] of items){
     const length=name==='takes'?(map.length-1)*480:n
     assert(offset>=0&&length>0&&offset+length<bank.wave.length,name+' outside decoded data')
     if(name==='takes')assert(map.every(x=>x>550&&x<9700))
     if(['up','down','insideUp','insideDown'].includes(name)){
       assert(rpm>other&&other>0&&endRpm>0&&source)
       assert(map>0&&map*48<n,'shift apex must leave a tail')
     }
   }
 }
}
assert(core.index.down.length+extra.index.down.length>=8)
for(const rate of [44100,48000,96000]){
 const e=new FlatSix(rate),s=idleState(),l=new Float32Array(128),r=l.slice()
 let peak=0,gap=0,silent=0,loaded=false,extended=false
 for(let frame=0;frame<rate*8;frame+=128){
   if(frame%640===0){
     const t=frame/rate
     if(!loaded&&t>.6){e.install(core);loaded=true}
     if(!extended&&t>3.9){e.install(extra);extended=true}
     s.rpm=4930-3990*Math.cos(t*3.2)
     s.rpmRate=3990*3.2*Math.sin(t*3.2)
     s.throttle=s.gas=+(t%1.7<.78)
     s.inside=+(t%2.1>1)
     s.tunnel=+(t>3&&t<6)
     s.limiter=+(s.rpm>8790&&t%.1<.048)
     s.gear=1+Math.floor(t*2)%5;s.shift=Math.floor(t*2)
     s.epoch=+(t>=5)
     e.set(s)
   }
   e.render(l,r)
   for(let i=0;i<128;i++){
     const a=Math.max(Math.abs(l[i]),Math.abs(r[i]))
     assert(a<1)
     peak=Math.max(a,peak)
     silent=a<1e-6?silent+1:0
     gap=Math.max(gap,silent)
   }
 }
 assert(gap<rate*.001)
 // Count response in rendered samples, excluding device and frame latency.
 const motor=new FlatSix(rate)
 motor.install(core);motor.install(extra)
 Object.assign(s,idleState(),{rpm:4650,gas:0,throttle:0,epoch:0})
 motor.set(s)
 for(let i=0;i<rate/128;i++)motor.render(l,r)
 const tape=motor.records,before=tape.release
 s.gas=s.throttle=1
 motor.set(s)
 let delay=0
 do{
   motor.render(l,r);delay+=128/rate
 }while(tape.release<before*1.5&&delay<.1)
 assert(delay<.03)
 console.log(rate,'Hz, peak',peak.toFixed(3),'longest silence',gap,'samples, pedal +3.5 dB by',Math.ceil(delay*1000),'ms')
}

// A cut follows the shaft down and back up with continuous exhaust pressure.
const engine=new FlatSix(48000),q=idleState(),l=new Float32Array(128),r=l.slice()
engine.install(core);engine.install(extra)
function drive(state,blocks){
 engine.set(Object.assign(q,state))
 for(let i=0;i<blocks;i++)engine.render(l,r)
 return engine.records
}
const motor=drive({rpm:8880,gas:1,throttle:1,speed:30},100)
drive({limiter:1,gas:0},8)
assert(motor.rpm<8860&&motor.edge>0&&motor.edge<.85)
assert.equal(motor.playing,0,'limiter must not trigger pops')
drive({limiter:0,gas:1},35)
assert(motor.rpm>8860&&motor.edge>.96)
// Changing the camera alone cannot trigger the recorded passing air.
const listener={distance:18,angle:0,closing:0}
drive({listener},2)
assert.equal(motor.playing,0)
drive({listener:{...listener,closing:28}},2)
assert(motor.playing!==0)
drive({epoch:1,listener:null},2)
assert.equal(motor.playing,0)
console.log('Limiter recovery, approach and reset passed')
