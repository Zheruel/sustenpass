// node --test tools/checks/handling.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vehicle,DT,RF,RR} from '../../src/dynamics.js'
import {Road,STRIDE,postedLimit} from '../../src/route.js'
import {Controls} from '../../src/controls.js'
import {indications} from '../../src/physics/instruments.js'
import {Tape} from '../../src/play/tape.js'

// A level skidpad isolates input response from grades, bumps and barriers.
const data=new Float32Array(1200*STRIDE)
for(let i=0;i<1200;i++){data[i*STRIDE]=i;data[i*STRIDE+7]=500}
const track=new Road(data,[])
const degrees=180/Math.PI
function drive(kmh,seconds,input,assist=1){
 const c=new Vehicle(track,600)
 c.texture=()=>0
 c.assist=assist
 c.reset(600,1,kmh/3.6,0)
 const log=[]
 for(let i=0;i<seconds/DT;i++){
  c.step(input(i*DT,c,log))
  log.push({slip:c.slide*degrees,heading:c.yaw*degrees,steer:c.steer,speed:c.u*3.6})
 }
 return log
}

test('the dashboard follows the paired village signs in both directions',()=>{
 assert.deepEqual([252,253,705,706].map(s=>postedLimit(s,1)),[null,50,50,null])
 assert.deepEqual([711,710,258,257].map(s=>postedLimit(s,-1)),[null,50,50,null])
})

test('instruments warm under load, follow rewind and count trips without adding jumps',()=>{
 const car=new Vehicle(track,200),tape=new Tape(.25),actor=tape.actor(track)
 car.texture=()=>0
 const state=c=>[c.travel,c.odometer,c.runtime,...indications(c),c.range]
 let saved,t
 for(let i=0;i<1000;i++){
  car.step({gas:1})
  tape.push(car,car.time)
  if(i===459){saved=state(car);t=car.time}
 }
 assert.ok(car.oil>saved[4]&&car.coolant>saved[3]&&car.range<saved.at(-1))
 assert.ok(car.travel>200&&car.travel===car.odometer)
 tape.read(t,actor)
 car.restore(actor)
 for(const c of [car,actor])state(c).forEach((value,i)=>assert.ok(Math.abs(value-saved[i])<.001))
 const count=car.odometer
 car.reset(840,-1)
 assert.equal(car.travel,0)
 assert.equal(car.odometer,count)
})

test('fast and reversing wheels interpolate through the correct revolution in replay',()=>{
 const car=new Vehicle(track,200),tape=new Tape(.01),actor=tape.actor(track)
 const initial=Math.PI*2000-.78
 car.axleSpeeds.set([63,0,49,-52])
 const turn=(k,t)=>car.axleSpeeds[k]*t/(k<2?RF:RR)
 for(let i=0;i<7;i++){
  for(let k=0;k<4;k++)car.axleMotion[k]=initial+turn(k,i*DT)
  tape.push(car,i*DT)
 }
 for(let i=1;i<12;i++){
  const time=.5*i*DT
  tape.read(time,actor)
  for(let k=0;k<4;k++){
   const error=actor.axleMotion[k]-initial-turn(k,time)
   assert.ok(1-Math.cos(error)<1e-6,'incorrect wheel phase at '+[time,k])
  }
 }
})

test('brief key corrections stay small and unwind immediately',()=>{
 for(const sign of [-1,1]){
  const log=drive(100,1,t=>({steer:t<.06?sign:0,gas:.2}))
  const change=log.at(-1).heading*sign
  assert.ok(change>.45&&change<1.6)
  assert.ok(Math.abs(log[8].steer)<Math.abs(log[7].steer))
 }
})

test('Sport keeps drive out of a tight bend on full throttle',()=>{
 const log=drive(55,4,(t,c)=>({steer:1,gas:t<1?(c.u<15?.5:.1):1}))
 assert.ok(Math.max(...log.map(x=>Math.abs(x.slip)))<11)
 assert.ok(log.at(-1).speed>90)
})

test('partial braking in a bend permits more rotation in Sport than Road',()=>{
 const peak=assist=>Math.max(...drive(90,3,(t,c)=>({
  steer:.8,analog:true,...(t<1.4?{gas:c.u<25?.5:.1}:{brake:.4})
 }),assist).map(x=>Math.abs(x.slip)))
 const sport=peak(1)
 assert.ok(sport<14&&sport>peak(2)+2)
})

test('handbrake slide can be caught after a driver reaction delay',()=>{
 const log=drive(65,4,(t,c,past)=>{
  const seen=past.at(-26)?.slip??0
  return t<.6?{steer:1,handbrake:true}:{gas:.7,steer:seen<-14?-1:seen>7?1:0}
 })
 const peak=-Math.min(...log.map(x=>x.slip))
 assert.ok(peak>17&&peak<40)
 assert.ok(Math.max(...log.map(x=>x.slip))<10)
 assert.ok(Math.abs(log.at(-1).slip)<1)
})

test('centering a gamepad leaves analog pedals active, including with keyboard steering',t=>{
 const pad={connected:true,axes:[.5,0,0,0],buttons:Array.from({length:17},()=>({value:0}))}
 pad.buttons[7].value=.63
 const events=new EventTarget()
 for(const [key,value] of Object.entries({window:events,navigator:{getGamepads:()=>[pad]}})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{
   if(previous)Object.defineProperty(globalThis,key,previous)
   else delete globalThis[key]
  })
 }
 const controls=new Controls(events,()=>{},()=>{})
 const gas=controls.sample(DT).gas
 assert.ok(gas>.62&&gas<.64)
 pad.axes[0]=0
 assert.equal(controls.sample(DT).analog,true)
 controls.keys.add('KeyA')
 const input=controls.sample(DT)
 assert.equal(input.analog,false)
 assert.equal(input.analogPedals,true)
 assert.equal(input.gas,gas)
})
