import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Fit} from '../../src/fit.js'
import {Road} from '../../src/route.js'
import {pageWindow} from '../../src/world/pages.js'
import {readScans} from '../../src/world/outcrops.js'
import {encode} from '../../src/world/encode.js'

const data=name=>new Uint8Array(readFileSync('public/data/'+name+'.bin')).buffer

test('every page is addressable, slots are unique and crossing a border keeps three columns',()=>{
 const seen=new Set()
 for(let row=0;row<10;row++)for(let col=0;col<10;col++){
  const list=pageWindow(col*2000-9000,row*1600-6200)
  assert.equal(list[0].id,row*10+col)
  assert.equal(new Set(list.map(p=>p.slot)).size,list.length)
  for(const p of list){seen.add(p.id);assert.ok(p.slot>=0&&p.slot<16)}
 }
 assert.equal(seen.size,100)
 const before=pageWindow(999,0),after=pageWindow(1001,0)
 assert.equal(before.filter(a=>after.some(b=>a.id===b.id&&a.slot===b.slot)).length,12)
})

test('baked probe counts and coverage follow the surveyed road',()=>{
 const road=new Road(new Float32Array(data('line')),[])
 for(const sun of ['indirect','indirect-evening']){
  const light=new Uint8Array(data(sun))
  assert.equal(light.length,(1+road.end)*96)
  // Traced out to the skyline, even an open meadow loses some sky.
  const occlusion=light.filter((_,i)=>i%4===3)
  assert.ok(occlusion.some(x=>x>140)&&occlusion.some(x=>x<30)&&occlusion.every(x=>x>5))
  for(let i=0;i<light.length;i+=4)assert.ok(light[i]&&light[i+1]&&light[i+2])
 }
})

test('rock and roots reference vertices inside their own atlas tiles',()=>{
 for(const [tile,g] of readScans(data('outcrops')).entries()){
  const {uv,position}=g.attributes
  assert.ok(g.index.count>0&&g.index.count%3===0)
  assert.ok(g.index.array.every(i=>i<position.count))
  assert.ok(position.array.every(Number.isFinite))
  for(let i=0;i<uv.count;i++){
   assert.equal(Math.floor(2*uv.getX(i)),tile%2)
   assert.equal(Math.floor(2*uv.getY(i)),tile>>1)
  }
 }
})

test('BC1 mip tails occupy at least one complete block',()=>{
 for(let n=1;n<=1024;n*=2){
  const blocks=encode(new Uint8Array(n*n*4).fill(255),n)
  assert.equal(blocks.byteLength,Math.max(8,n*n/2))
  assert.deepEqual([...blocks.slice(0,8)],[255,255,255,255,0,0,0,0])
 }
})

test('predict ahead in both directions, respect photo lock and leave ample headroom alone',t=>{
 for(const [key,value] of Object.entries({requestAnimationFrame:()=>{},devicePixelRatio:1,innerWidth:2560,innerHeight:1440})){
  const prior=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key])
 }
 const f=new Fit({optics:{hdr:true}})
 Object.assign(f,{now:5000,ready:true,i:7,model:{a:2,b:3}})
 f.i=9
 assert.ok(f.scale()>1)
 f.i=7
 const uphill={u:30,s:3050,direction:1},downhill={u:30,s:3820,direction:-1}
 f.hold=true;f.predict(uphill);assert.equal(f.want,null)
 f.hold=false;f.predict({...uphill,s:2800});assert.equal(f.want,null)
 f.clean=10000;f.predict({...uphill,s:3200});assert.equal(f.approach,false)
 f.predict(uphill);assert.equal(f.want,8)
 f.want=null;f.predict(downhill);assert.equal(f.want,8)
 f.want=null;f.model.b=.3;f.predict(uphill);assert.equal(f.want,null)
 // With a full display and a mirror, require a clean interval at this size.
 f.stage.view=2;f.clean=9500;f.up();assert.equal(f.want,null)
 f.clean=12500;f.up();assert.ok(f.want!==null&&f.want<f.i)
 Object.assign(f.stage,{resize(){},economy(){},renderer:{domElement:{width:2560,height:1440}}})
 f.settle(true);assert.equal(f.clean,0)
 f.up();assert.equal(f.want,null)
})
