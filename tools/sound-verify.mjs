// Exercise all three states of the streaming engine at common device rates.
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {FlatSix,idleState} from '../src/engine.js'
import {driverSound} from '../src/sound-state.js'
import {decodeField,pcmBank,extendedBank} from './sound-decode.mjs'
let core,field
global.window={
  sustenGT3:(index,data)=>core=pcmBank(index,data),
  sustenField:(index,data)=>field=decodeField(index,data)
}
await import('../public/sound/gt3.js')
await import('../public/sound/field.js')
const extra=await extendedBank()
const bytes=['gt3','gt3-runs'].reduce((n,k)=>n+statSync('public/sound/'+k+'.js').size,0)
assert(bytes<14e6)
console.log(bytes,'bytes')
for(const bank of [core,extra]){
 for(const [name,items] of Object.entries(bank.index)){
   if(name==='sync')continue
   for(const [offset,n,rpm,other,map,endRpm,source,follow] of items){
     const length=name==='takes'?(map.length-1)*480:n
     assert(offset>=0&&length>0&&offset+length<bank.wave.length,name+' outside decoded data')
     if(name==='takes')assert(map.every(x=>x>550&&x<9700))
     if(name==='takes'&&follow!==undefined){
       const side=follow // Last field of a continuous take is its paired side channel.
       assert(['edge','induction'].includes(n))
       assert(Number.isInteger(side)&&side>=offset+length&&side+length<bank.wave.length)
       assert(bank.wave.subarray(side,side+length).some(x=>Math.abs(x)>1000))
     }
     if(['up','down','insideUp','insideDown'].includes(name)){
       assert(rpm>other&&other>0&&endRpm>0&&source)
       assert(map>0&&map*48<n,'shift apex must leave a tail')
       if(bank===extra&&(name==='down'||name==='insideDown')){
         assert(follow.length>=28&&follow.every(x=>x>550&&x<9700))
         assert(n-(follow.length-1)*480>map*48,'clutch must couple after the blip')
         assert(Math.abs(follow[0]-endRpm)<350,'tail must meet the measured clutch speed')
       }
     }
   }
 }
}
assert(core.index.down.length+extra.index.down.length>=8)
for(const rate of [44100,48000,96000]){
 const e=new FlatSix(rate),s=idleState(),l=new Float32Array(128),r=l.slice()
 e.field(field)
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
     s.speed=26;s.material='rail';s.hitPan=.8
     s.impact=t>4.5&&t<4.6?9:0;s.scrape=+(t>4.5&&t<5)
     s.slip=+(t>6&&t<7)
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

// Same shaft speed, different load. Only open throttles should bring up
// the power microphones. Keep auxiliary takes out of the main voice.
drive({rpm:8400,gas:1,throttle:1,gear:5},100)
assert(motor.upper.gain>.2&&motor.upper.a.take?.kind==='edge')
assert(motor.induction.gain>.1&&motor.induction.a.take?.kind==='induction')
assert(motor.ring>.6&&motor.bloom>0,'both intake resonances should open near redline')
for(const mic of [motor.upper,motor.induction]){
  assert(mic.takes.some(t=>t.side),'missing stereo microphone')
  assert(Number.isFinite(mic.side))
}
assert(motor.grit.gain>.1&&motor.grit.a.take?.kind==='grit')
assert.equal(motor.braking.gain,0)
assert.equal(motor.breaker.gain,0)
assert(!motor.takes.some(t=>Object.hasOwn(motor.mics,t.kind)))
assert.notEqual(motor.now.take.kind,'edge')
drive({gas:0,throttle:0},120)
assert(motor.upper.gain<.001)
assert(motor.induction.gain<.001&&motor.grit.gain<.001)
assert(motor.ring<.001&&motor.bloom<.001,'the intake should close on lift')
assert(motor.valveLevel>0)
const box=motor.boxRate
drive({rpm:6100},100)
assert(Math.abs(motor.boxRate-box)<1e-5,'gear mesh must follow the rear wheels')
drive({wheelRL:5,wheelRR:7},80)
assert(motor.boxRate>box*1.15)
drive({wheelRL:0,wheelRR:0},80)
// Braking blip, a second paddle request before the first tail is gone,
// then reset on overrun. No lingering shift or body shock.
drive({rpm:6200,brake:.88},100)
assert(motor.braking.gain>.1&&motor.braking.a.take?.kind==='braking')
for(const gear of [4,3]){
  drive({gear,shift:5-gear,rpmFrom:6200,rpmTo:7950,rpm:6200},1)
  const event=motor.shift
  assert(event&&!event.up)
  const apex=(event.apex-event.from)/event.d/48000
  assert(apex>.055&&apex<.115)
  drive({rpm:8450,gas:1},28)
  assert(motor.rpm>8300&&event.weight<.55)
  assert(motor.bark>.2&&motor.exhaustBrake>.4,'braking blip needs both attack and overrun')
  assert.equal(motor.mode,'coast','blip must not switch to a separate power recording')
  drive({rpm:7360,gas:0},28)
  assert(Math.abs(motor.rpm-7360)<100&&motor.overrun>.4)
  assert([...l,...r].every(Number.isFinite))
}
const trailing=motor.shift
drive({rpm:6720},60)
assert(trailing.follow&&trailing.p>trailing.coupled&&trailing.weight>0)
assert([...l,...r].every(Number.isFinite))
engine.field(field)
drive({impact:9,material:'rock',hitPan:-.8},5)
assert(engine.unload>.4)
assert(engine.floorImpulse>0)
assert(Math.abs(engine.bulkhead.y)>1e-6,'the impact should excite the body')
const hit=engine.fields.voices.find(v=>v.pan<0&&v.wait<0)
assert(hit,'initial impact must be audible on the left')
drive({impact:0,hitPan:.8},15)
assert(hit.pan<0,'debris must remain on the side of impact')
drive({epoch:2,impact:0},2)
assert.equal(engine.unload,0)
assert.equal(engine.floorImpulse,0)
assert.equal(engine.bulkhead.y,0)
assert(!engine.fields.voices.some((v,i)=>v.pan&&(engine.fields.mask&(1<<i))))
assert.equal(motor.playing,0)
assert.equal(motor.overrun,0)
assert(motor.exhaustBrake<.1)
assert.equal(motor.cutDepth,0)
assert.equal(motor.clutch,0)
drive({speed:26,slip:.95,frontScrub:.84,rearScrub:.93},45)
const tyre=motor.events.find((v,i)=>v.tyre&&(motor.playing&(1<<i)))
assert(tyre)
const sliding=tyre.d
drive({slip:.1,frontScrub:.04,rearScrub:.12},45)
assert(tyre.d<sliding,'tyre pitch should fall as grip returns')
console.log('Load-dependent upper register, stacked blips, impact reset and grip recovery passed')

const state=driverSound({path:{width:4},u:22,axleSpeeds:[21,0,24,29],shelter:-11,
  s:1400,lateral:0,direction:1,rpm:5000,y:1400,hop:0,under:'road',
  brake:0,throttle:.6,gear:3},0,1/75,idleState())
assert.deepEqual([state.wheelFL,state.wheelFR,state.wheelRL,state.wheelRR],[-1,-22,2,7])
assert(state.portal>0&&state.portal<1&&state.tunnel===0)
drive({portal:1,tunnel:1,slip:0},150)
assert(engine.space.hang>.98)
drive({portal:0,tunnel:0},100)
assert(engine.space.hang>.4&&engine.space.hang<.9,'reflections should linger past the exit')
console.log('Wheel speeds, gear mesh, induction and tunnel approach/exit passed')

// The final slow climb to the limiter should stay on a long recording,
// even as the positive slope crosses the steady-state threshold.
drive({epoch:3,gear:1,brake:0,throttle:1,gas:1,rpm:8800,rpmRate:0},1200)
assert.equal(motor.now.take.kind,'steady')
for(let i=1;i<=80;i++){
  drive({rpm:8800+2.5*i,rpmRate:188},5)
  assert.equal(motor.now.take.kind,'steady')
}
console.log('Continuous high-rpm microphone through the limiter approach passed')

// Each ignition cut follows the vehicle, but the pressure between cuts
// varies. A lift should clear the limiter without leaving an open intake.
assert.equal(motor.breaker.gain,0,'limiter must stay silent on approach')
const depths=[]
for(let i=0;i<8;i++){
  drive({limiter:1,gas:0,rpm:8870},14)
  depths.push(motor.pressure)
  drive({limiter:0,gas:1,rpm:9000},20)
  assert(!motor.playing&&[...l,...r].every(Number.isFinite))
}
assert(motor.breaker.gain>.08&&motor.breaker.a.take?.kind==='limit')
assert(motor.breaker.takes.every(t=>t.map.every(rpm=>rpm===t.map[0])),
       'keep individual rev dips in the recording')
assert(Math.max(...depths)-Math.min(...depths)>.1,'identical limiter cuts')
drive({rpm:7600,gas:0,throttle:0},160)
assert.equal(motor.breaker.gain,0)
assert(motor.cutDepth<.001&&motor.ring<.001&&motor.bark<.001)
console.log('Variable ignition cuts and release passed')

// A roadside microphone receives two different arrival times for each
// emission. The indirect path has lower radial speed near the crossing.
const pass=new FlatSix(48000),car=idleState(),mic=pass.motion
pass.install(core)
for(let block=0;block<300;block++){
  const x=42*(block*128/48000-.4),distance=Math.hypot(x,5)
  car.listener={distance,side:x/distance,closing:-42*x/distance,angle:Math.acos(-x/distance)}
  pass.set(car)
  pass.render(l,r)
  assert([...l,...r].every(Number.isFinite))
  const i=mic.head-1,j=i&mic.mask
  const metres=(mic.arrival[j]-i)*343/48000
  assert(Math.abs((mic.reflected[j]-i)*343/48000-Math.hypot(metres,87))<1e-6)
  if(block>100)assert(mic.returnHead<mic.read)
}
car.listener={distance:25,cut:true}
pass.set(car)
assert.equal(mic.returnHead,mic.head)
console.log('Independent valley reflection path and camera cut passed')
