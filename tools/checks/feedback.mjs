import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {Rig} from '../../src/play/camera.js'
import {reflector} from '../../src/play/hearing.js'
import {Rumble} from '../../src/play/rumble.js'
import {Vehicle,DT} from '../../src/dynamics.js'
import {road} from '../drivers.mjs'

test('the terrain probe distinguishes an exposed drop from a cliff',()=>{
 const c={x:0,y:500,z:0,path:{sn:0,c:1}}
 const world={land:(x,z)=>500+z*.3}
 assert.equal(reflector(world,c,-1),80)
 assert.ok(Math.abs(reflector(world,c,1)-1.5/.21)<.001)
})
test('reduced motion damps lens and suspension travel under braking',()=>{
 const c=new Vehicle(road,880)
 c.reset(880,1,39,0)
 const rigs=[false,true].map(steady=>{
  const camera=new PerspectiveCamera(55,16/9),rig=new Rig({camera},road)
  rig.cut(c)
  return {steady,rig,camera,roll:0,zoom:0}
 })
 for(let i=0;i<120;i++){
  c.step({brake:+(i>20),steer:+(i>45&&i<61)})
  for(const a of rigs){
   a.rig.update(c,DT,2,{orbit:0,tilt:0},a.steady)
   a.roll+=Math.abs(a.camera.rotation.z)
   a.zoom+=Math.abs(a.camera.fov-55.5)
  }
 }
 const [full,reduced]=rigs
 console.log(rigs.map(({steady,roll,zoom})=>({steady,roll,zoom})))
 assert.ok(reduced.zoom<full.zoom*.3&&reduced.roll<full.roll)
})
test('front and rear slip use distinct gamepad motors',()=>{
 const c=new Vehicle(road,880),values=[]
 c.reset(880,1,20,0)
 const pad={vibrationActuator:{playEffect:(mode,state)=>values.push(state)}}
 for(const scrubF of [1,0]){
  c.scrubF=scrubF;c.scrubR=1-scrubF
  new Rumble().update(c,pad,120,true)
 }
 assert.ok(values[0].weakMagnitude>values[1].weakMagnitude)
 assert.ok(values[0].strongMagnitude<values[1].strongMagnitude)
})
