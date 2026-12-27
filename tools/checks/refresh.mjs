import test from 'node:test'
import assert from 'node:assert/strict'
import {Fit, MAX_HZ} from '../../src/fit.js'

globalThis.devicePixelRatio=1
globalThis.requestAnimationFrame=()=>{}
for(const hz of [30,60,75,90,120,144,165,180,200,240,250,300,360,480]){
 test('refresh at '+hz+' Hz',()=>{
  const fit=new Fit({})
  let frames=0
  for(let i=0;i<hz*10;i++){
   const stamp=Math.round(i*10000/hz)/10
   frames+=Number(fit.turn(stamp))
   assert.equal(fit.turn(stamp),false)
  }
  assert.equal(frames,10*Math.min(hz,MAX_HZ))
  if(hz>=60)assert.equal(fit.rate,Math.min(hz,MAX_HZ))
  assert.ok(fit.turn(10500))
  assert.ok(!fit.turn(10502))
 })
}

test('intentional skips do not reduce scene detail on a faster screen',()=>{
 globalThis.document={hidden:false}
 const fit=new Fit({})
 globalThis.innerWidth=1920;globalThis.innerHeight=1080
 fit.rate=MAX_HZ;fit.ready=true;fit.model={a:1,b:.5}
 let last=0
 for(let i=1;i<=1800;i++){
  const now=i*1000/300
  if(!fit.turn(now))continue
  fit.frame(now-last,1,false);last=now
 }
 assert.equal(fit.bad,0)
 assert.equal(fit.late,0)
 assert.equal(fit.want,null)
})

test('the first reduction in effects preserves 1080p output',()=>{
 globalThis.innerWidth=1920;globalThis.innerHeight=1080
 const fit=new Fit({renderer:{capabilities:{maxTextureSize:8192}},optics:{hdr:true}})
 fit.ready=true
 for(const rate of [60,120,240]){
  fit.rate=rate
  for(const i of [10,11]){
   fit.i=i
   assert.deepEqual(fit.output(),[1920,1080])
  }
 }
})

test('the 4 km approach reserves headroom in either direction only when needed',()=>{
 globalThis.innerWidth=2560;globalThis.innerHeight=1440
 for(const direction of [1,-1]){
  const car={s:direction>0?3910:4240,u:25,direction}
  const fit=new Fit({renderer:{capabilities:{maxTextureSize:8192}},optics:{hdr:true}})
  fit.ready=true;fit.i=4;fit.now=10000;fit.model={a:1,b:1}
  fit.predict(car)
  assert.equal(fit.want,null)
  fit.model.b=2.5
  fit.predict(car)
  assert.equal(fit.want,5)
  assert.deepEqual(fit.output(),[2560,1440])
  fit.i=fit.want;fit.want=null
  assert.deepEqual(fit.output(),[2560,1440])
  fit.predict({...car,s:4040})
  assert.equal(fit.want,null)
 }
})
