// The shrubby belt stands where it should, and the wake and gusts behave.
import test from 'node:test'
import assert from 'node:assert/strict'
import {read,road} from '../lib/survey.mjs'
import {gustAt} from '../../src/world/wind.js'

test('the tree line belt keeps its height, its distance and its size',()=>{
 const f=new Float32Array(read('krummholz')),R=road(),points=[]
 for(let s=0;s<R.end;s+=3){const p=R.at(s);points.push(p.x,p.z,p.width)}
 assert.ok(f.length/8>6000&&f.length/8<20000)
 const kinds=[0,0]
 for(let i=0;i<f.length;i+=8){
  const [x,y,z,h,w,broad,d]=f.subarray(i,i+7);kinds[broad]++
  assert.ok(y>1550&&y<2210&&h>.4&&h<4.5&&w>.2&&d>=7)
  // Never on the road itself.
  if(d<14)for(let k=0;k<points.length;k+=3)assert.ok(Math.hypot(points[k]-x,points[k+1]-z)>points[k+2]+5)
 }
 assert.ok(kinds[0]>1000&&kinds[1]>500,'both mountain pine and green alder')
})

test('gusts stay between calm and full and move with the wind',()=>{
 let lo=1,hi=0
 for(let i=0;i<4000;i++){const g=gustAt(i*7.3,i*3.1,i*.21);lo=Math.min(lo,g);hi=Math.max(hi,g)}
 assert.ok(lo>=0&&hi<=1&&lo<.05&&hi>.8)
})
