// The survey data of the mountains says what the real pass says, and nothing
// it places reaches the road or the houses.
import test from 'node:test'
import assert from 'node:assert/strict'
import {read,json,road} from '../lib/survey.mjs'

const geology=new Uint8Array(read('geology'))
/** Layer 0 or 1 of geology.bin at a place, 0 to 1. */
const at=(x,z,layer,c)=>geology[(layer*1048576+Math.floor((z+7000)/16000*1024)*1024+Math.floor((x+10000)/20000*1024))*4+c]/255
const R=road(),points=[];for(let s=0;s<R.end;s+=3){const p=R.at(s);points.push({x:p.x,y:p.y,z:p.z,width:p.width})}

test('rock and ice lie where the maps of swisstopo have them',()=>{
 assert.equal(geology.length,2*1024*1024*4)
 const top=R.at(R.end-50),gadmen=R.at(400)
 for(const p of [top,gadmen])assert.ok(at(p.x,p.z,0,0)<.5&&at(p.x,p.z,0,1)<.5,'the road runs on gneiss')
 assert.ok(at(-6000,-3500,0,0)>.9,'limestone north of the valley')
 assert.ok(at(3300,2300,0,2)>.3,'the tongue of the glacier south of the pass')
 assert.equal(at(top.x,top.z,0,2),0,'no ice on the road')
})

test('rock outcrops keep clear of the road',()=>{
 const buffer=new Uint8Array(read('crags')).buffer,view=new DataView(buffer),count=view.getUint32(4,true)
 assert.ok(count>1500&&count<6000)
 for(let i=0;i<count;i++){
  const o=buffer.byteLength-count*28+i*28,x=view.getFloat32(o,true),y=view.getFloat32(o+4,true),z=view.getFloat32(o+8,true),size=view.getFloat32(o+12,true)
  // Even the widest scan reaches less than 9 m times its scale.
  assert.ok(view.getUint8(o+27)<3&&size>0&&size<8)
  for(const p of points)if(Math.abs(p.x-x)<p.width+2&&Math.abs(p.z-z)<p.width+2)assert.ok(y-p.y>7||p.y-y>7,`outcrop ${i} over the road`)
 }
})

test('waterfalls drop near the road, not on it',()=>{
 const falls=json('falls')
 assert.ok(falls.length>=20)
 for(const [x,z,width,drop] of falls){
  const near=Math.min(...points.map(p=>Math.hypot(p.x-x,p.z-z)))
  assert.ok(near>15&&near<1000&&drop>=28&&width>1&&width<5)
 }
})
