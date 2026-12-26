import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BROAD,KINDS,nursery} from '../../src/boughs.js'
import {readSprigs} from '../../src/shoots.js'
import {treeKind} from '../../src/forest.js'
import {rand} from '../../src/graphics.js'

const asset=name=>readFileSync(new URL('../../public/data/'+name+'.bin',import.meta.url))
test('tree atlas indices agree with all packed bough meshes',()=>{
 const data=asset('trees')
 assert.equal(data.readUInt32LE(0),KINDS)
 let at=4+8*KINDS
 for(let k=0;k<KINDS;k++){
   const vertices=data.readUInt32LE(4+k*8),indices=data.readUInt32LE(8+k*8)
   assert.ok(vertices>0&&indices>0&&indices%3===0)
   at+=24*vertices
   for(let j=0;j<indices;j++)assert.ok(data.readUInt16LE(at+2*j)<vertices)
   at+=2*indices+(indices%2)*2
 }
 assert.equal(at,data.length)
})

test('every surveyed tree has two sun angles and a matching crown',()=>{
 const forest=asset('forest'),shade=asset('stand')
 const trees=new Float32Array(forest.buffer,forest.byteOffset,forest.length/4)
 assert.equal(trees.length%8,0)
 assert.equal(shade.length,trees.length/2)
 const pick=rand(933),used=new Set()
 let changes=0
 for(let i=0;i<trees.length;i+=8){
   const [x,y,z,h,,broad]=trees.subarray(i,i+6)
   const k=treeKind(x,y,z,h,broad,pick())
   pick();pick();pick() // orientation, lean, spread
   assert.ok(Number.isInteger(k)&&k>=0&&k<KINDS)
   assert.equal(k>=BROAD,Boolean(broad))
   if(Math.abs(shade[i/2]-shade[i/2+2])>30)changes++
   used.add(k)
 }
 assert.equal(used.size,KINDS)
 assert.ok(changes>trees.length/8*.25)
})
test('each close shoot starts on its parent branch and has a corresponding pair of cards',()=>{
 const buf=asset('sprigs'),parent=asset('trees')
 const parts=readSprigs(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const meshes=[],seen=new Set()
 let start=4+8*KINDS
 for(let k=0;k<KINDS;k++){
  const n=parent.readUInt32LE(4+k*8),indices=parent.readUInt32LE(8+k*8)
  const wood=[]
  let cards=0
  for(let i=0;i<n;i++){
   const off=start+24*i
   const style=parent.readInt8(off+15)
   if(style>45)wood.push([0,2,4].map(d=>parent.readInt16LE(off+d)/16383))
   else cards++
  }
  meshes.push({wood,cards,ids:new Set()})
  start+=24*n+2*indices+(indices%2)*2
 }
 for(const {kind,radius:r,height:h,vertices,indices,poses} of parts){
  assert.ok(kind>=BROAD&&kind<KINDS)
  seen.add(kind)
  const {wood,ids}=meshes[kind],n=vertices.position.count
  assert.ok(n>0&&indices.length%3===0)
  for(const a of Object.values(vertices))assert.equal(a.count,n)
  for(const v of indices)assert.ok(v<n)
  for(let i=0;i<poses.length;i+=21){
   const id=poses[i]
   assert.ok(Number.isInteger(id)&&id>=0&&!ids.has(id))
   ids.add(id)
   const tip=poses.subarray(i+1,i+21)
   assert.ok(tip.every(Number.isFinite))
   // Position quantisation is at most 0.46 mm per axis. The last ring
   // of a hardwood fork is 3.8 mm from its centre.
   const attached=wood.some(([x,y,z])=>((x-tip[3])*r)**2+((y-tip[7])*h)**2+((z-tip[11])*r)**2<.0046**2)
   assert.ok(attached,`floating shoot ${kind}:${id}`)
  }
 }
 assert.equal(seen.size,KINDS-BROAD)
 for(const {ids,cards} of meshes.slice(BROAD)){
  assert.equal(ids.size*15,cards)
  assert.equal(Math.max(...ids)+1,ids.size)
 }
})

test('all near conifers add indexed wooden limbs to the original sprays',()=>{
 const trees=asset('trees'),meshes=[]
 const stage={scene:{add(){}},chunk:m=>meshes.push(m)}
 const grove=nursery(stage,{trees:new Uint8Array(trees).buffer,sprigs:new Uint8Array(asset('sprigs')).buffer})
 for(let k=0;k<BROAD;k++)grove.add(0,0,0,14,2,k,0,0)
 grove.finish()
 assert.equal(meshes.length,BROAD)
 meshes.forEach(({geometry:g},k)=>{
  const old=trees.readUInt32LE(4+k*8),{position,facing}=g.attributes
  assert.ok(position.count>old,'missing limbs for kind '+k)
  assert.equal((position.count-old)%12,0)
  assert.equal(g.index.count-trees.readUInt32LE(8+k*8),(position.count-old)*4)
  assert.ok(g.index.array.every(i=>i<position.count))
  for(let i=old;i<position.count;i++)assert.equal(Math.round(facing.getW(i)*4),2)
 })
})
