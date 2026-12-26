import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Int8BufferAttribute,Uint8BufferAttribute} from 'three'
import {refineRidge} from '../../src/world/ridges.js'

function patch(height){
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute([0,height,0,100,height,0,100,height,100,0,height,100],3))
 g.setAttribute('normal',new Int8BufferAttribute([-90,90,0,90,90,0,90,90,0,-90,90,0],3,true))
 g.setAttribute('cover',new Uint8BufferAttribute([0,40,120,240],1,true))
 g.setIndex([0,2,1,0,3,2])
 return g
}

test('ridge splits preserve the perimeter and share one bounded crest',()=>{
 const g=patch(2500)
 assert.equal(refineRidge(g),1)
 const {position:p,normal:n,cover}=g.attributes
 assert.deepEqual([...p.array.slice(12)],[50,2505,50])
 assert.equal(cover.array[4],60)
 assert.ok(cover.normalized&&n.normalized)
 assert.equal(n.getY(4),1)
 assert.equal(g.index.count,12)
 const edges=new Map()
 for(let i=0;i<g.index.count;i+=3){
  const [a,b,c]=g.index.array.slice(i,i+3)
  assert.ok((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))>(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)))
  for(const [x,y] of [[a,b],[b,c],[c,a]]){
   const key=[x,y].sort().join()
   edges.set(key,(edges.get(key)||0)+1)
  }
 }
 assert.deepEqual([...edges].filter(([,n])=>n===1).map(([k])=>k).sort(),['0,1','0,3','1,2','2,3'])
})

test('valley terrain and unpaired boundary edges retain their original mesh',()=>{
 for(const g of [patch(2100),patch(2500).setIndex([0,2,1])]){
  const {index,attributes:{position}}=g
  assert.equal(refineRidge(g),0)
  assert.equal(g.index,index)
  assert.equal(g.attributes.position,position)
 }
})
