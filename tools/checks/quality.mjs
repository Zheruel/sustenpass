import {test} from '../browser.mjs'
import {server,domain} from '../static.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Garage,CHOICES} from '../../src/play/garage.js'
import {store} from '../../src/play/store.js'

assert.deepEqual(CHOICES.light.map(o=>o.value),['morning','mist','golden'])
for(const light of ['auto','rain','showers','dusk','morning','mist','golden']){
 store.set('garage',{light,plate:'FOEHN'})
 const saved=new Garage()
 assert.equal(saved.light,['mist','golden'].includes(light)?light:'morning')
 assert.equal(saved.plate,'FOEHN')
}

await mkdir('.tmp',{recursive:true})
const web=await server()
try{
 await test(async(page,errors)=>{
  const result=await page.evaluate(async()=>{
   const {stage,game:g}=susten,{fit,renderer:r,ortho}=stage
   const first=[...ortho.requests.keys()]
   const evenings=()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('evening')).length
   const initialEvenings=evenings()
   susten.freeze=true
   g.awake(true);g.mode=0
   const sequence=[]
   for(const step of [7,10,11,14]){
    fit.put(step)
    for(let i=0;i<6;i++)g.frame(1/60)
    sequence.push([stage.optics.main.width,stage.optics.history.width,r.domElement.width])
   }
   const light=[]
   for(const preset of ['morning','mist','golden','morning']){
    g.garage.light=preset;g.moodNow=preset
    await stage.mood(preset)
    for(const [s,dir] of [[4040,1],[9090,1],[12260,1],[11000,-1],[350,-1]]){
     g.jump(s,dir,4)
     for(let i=0;i<3;i++)g.frame(.1)
     light.push([preset,s,dir,stage.moods.name])
    }
   }
   await ortho.ready()
   const terrain={sectors:[...stage.terrainStream.sectors.values()].filter(s=>s.ready).length,roots:stage.rootCount,rocks:stage.outcropCount,pages:stage.pages.uploads,resident:stage.pages.ids.filter(x=>x>=0).length}
   // Simulate an interrupted first load and make sure stale requests cannot
   // switch a driver back to a preset they have already left.
   const load=stage.moods.relief
   stage.moods.relief=async function(name){
    if(name==='evening')throw new Error('test unavailable map')
    return load.call(this,name)
   }
   g.garage.put('light','golden');g.mood('golden',.8)
   await new Promise(resolve=>setTimeout(resolve,0))
   const fallback=[g.garage.light,g.moodNow,stage.moods.name]
   g.mood('golden',.8);g.garage.put('light','mist');g.mood('mist',.8)
   await new Promise(resolve=>setTimeout(resolve,0))
   stage.moods.relief=load
   return {terrain,initialEvenings,evenings:evenings(),fallback,latest:[g.garage.light,g.moodNow,stage.moods.name],first,loaded:[...ortho.requests.keys()],sequence,light,gl:r.getContext().getError(),hdr:stage.optics.hdr}
  })
  console.log(result)
  assert.equal(result.gl,0)
  const {roots,rocks,pages,resident}=result.terrain
  assert.ok(result.terrain.sectors>0&&roots>0&&rocks>0&&resident>0&&resident<=16&&pages>=resident)
  assert.equal(result.initialEvenings,0)
  assert.equal(result.evenings,3) // relief, clear air and roadside light
  assert.deepEqual(result.fallback,['morning','morning','morning'])
  assert.deepEqual(result.latest,['mist','mist','mist'])
  assert.ok(result.first.includes(1)&&!result.first.includes(5))
  assert.ok(result.loaded.includes(3))
  const [native,balanced,relief,economy]=result.sequence
  assert.equal(native[0],native[1])
  if(result.hdr)assert.ok(balanced[1]>balanced[0]&&relief[1]>relief[0])
  assert.equal(economy[0],economy[1])
  for(const [,out,w] of result.sequence)assert.equal(out,w)
  for(const [preset,s,dir,selected] of result.light)assert.equal(selected,preset)
  assert.deepEqual(errors,[])
 },{url:domain+'/',warm:700})
}finally{web.close()}
