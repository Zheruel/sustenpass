import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {forestBatch} from '../../src/world/forest-batch.js'
import {Clouds} from '../../src/fx/sky.js'

test('far stands retain instance data and upload only on visibility changes',()=>{
 const scene=new T.Scene(),material=new T.MeshBasicMaterial()
 const stands=[[3,4],[12],[31,32,33]].map(values=>{
  const g=new T.InstancedBufferGeometry()
  g.setIndex([0,1,2])
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0],3))
  g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(values.flatMap(x=>[x,-x])),2))
  g.setAttribute('shelter',new T.InstancedBufferAttribute(new Uint8Array(values),1,true))
  g.instanceCount=values.length
  return {forest:true,full:new T.Mesh(g,material)}
 })
 const batch=forestBatch(scene,stands),[mesh]=scene.children
 const g=mesh.geometry,{shelter,origin}=g.attributes
 assert.equal(mesh.visible,false)
 assert.equal(shelter.normalized,true)
 assert.equal(g.index,stands[0].full.geometry.index)
 const submit=mask=>{
  stands.forEach((s,i)=>batch.select(s,!!(mask&1<<i)))
  batch.submit()
  return Array.from(shelter.array.subarray(0,g.instanceCount))
 }
 assert.deepEqual(submit(5),[3,4,31,32,33])
 assert.equal(mesh.visible,true)
 assert.deepEqual([...origin.array.slice(4,8)],[31,-31,32,-32])
 const v=shelter.version
 batch.restore()
 assert.equal(mesh.visible,false)
 submit(5)
 assert.equal(shelter.version,v)
 assert.deepEqual(submit(0),[])
 assert.equal(mesh.visible,false)
 assert.deepEqual(submit(2),[12])
 assert.equal(shelter.version,v+1)
 assert.deepEqual(shelter.updateRanges,[{start:0,count:1}])
 assert.equal(stands[0].full.geometry.instanceCount,2)
})

function sky(){
 const u={}
 for(const key of ['cloudDrift','driftBefore','cloudWind','skyFade'])u[key]={value:new T.Vector2()}
 const stage={renderer:{autoClear:true,setRenderTarget(){}},camera:{position:new T.Vector3()},u}
 const base={ox:0,oz:0,x:0,z:0}
 return Object.assign(Object.create(Clouds.prototype),{stage,taken:[base,base],wind:new T.Vector2(17,9),
  credit:0,time:0,part:0,pieces:0,piece(){this.pieces++},turn(){},begin(){this.part=0}})
}

test('cloud motion is continuous across refresh rates while volume work stays bounded',()=>{
 for(const rate of [30,60,120,240]){
  const c=sky()
  for(let i=0;i<rate*2;i++)c.update(1/rate)
  assert.ok(Math.abs(c.pieces-Math.min(48,rate)*2)<=1)
  assert.ok(Math.abs(c.stage.u.cloudDrift.value.x-34)<1e-6)
  assert.equal(c.stage.renderer.autoClear,true)
 }
})
test('shadow refresh delays cloud work without starvation or catch-up bursts',()=>{
 const c=sky()
 c.update(1/48,true);assert.equal(c.pieces,0)
 c.update(1/48,true);assert.equal(c.pieces,1)
 c.update(10);assert.equal(c.pieces,2)
 c.update(0);assert.equal(c.pieces,2)
})
