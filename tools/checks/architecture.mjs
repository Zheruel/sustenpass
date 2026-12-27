import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {partition,clusters} from '../../src/world/clusters.js'
import {patchIndices} from '../../src/world/horizon.js'
import {routeWindow,nextTiles} from '../../src/world/lookahead.js'
import {Ortho} from '../../src/world/ortho.js'

test('one indexed depth patch covers its whole grid with the original diagonal',()=>{
 const indices=patchIndices()
 assert.equal(indices.length,96)
 assert.equal(new Set(indices).size,25)
 for(let i=0;i<16;i++){
  const k=i+(i>>2)
  assert.deepEqual([...indices.slice(i*6,i*6+6)],[k,k+1,k+5,k+1,k+6,k+5])
 }
})

test('all meshlets respect vertex and triangle limits and contain their triangles',()=>{
 const g=new T.PlaneGeometry(200,150,144,123).rotateX(-Math.PI/2)
 g.setIndex(new T.Uint32BufferAttribute(g.index.array,1))
 const src=g.index.array
 for(const car of [false,true]){
  const {geometry,bins}=partition(g,car),indices=geometry.index.array
  const key=(a,i)=>[a[i],a[i+1],a[i+2]].join('/')
  const faces=new Set()
  for(let i=0;i<src.length;i+=3)faces.add(key(src,i))
  let end=0
  for(const bin of bins)for(const node of bin.nodes)for(const leaf of node.leaves){
   assert.ok(bin.box.containsBox(node.box)&&node.box.containsBox(leaf.box))
   assert.equal(leaf.start,end)
   assert.ok(leaf.count>0&&leaf.count<=288&&leaf.count%3===0)
   end+=leaf.count
   const vertices=new Set(indices.subarray(leaf.start,end))
   assert.ok(vertices.size<=64)
   for(const v of vertices)assert.ok(leaf.box.containsPoint(new T.Vector3().fromBufferAttribute(g.attributes.position,v)))
   for(let i=leaf.start;i<end;i+=3)assert.ok(faces.delete(key(indices,i)))
  }
  assert.equal(end,src.length);assert.equal(faces.size,0)
 }
})

test('oblique meshlet frusta preserve every potentially visible face and restore state',()=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(200,150,110,110).rotateX(-Math.PI/2))
 const source=mesh.geometry,f=new T.Frustum(),camera=new T.PerspectiveCamera(51,1.8,.1,160)
 const batch=clusters({})
 for(const x of [-80,-13,50]){
  camera.position.set(x,8,2);camera.lookAt(x+7,0,-18);camera.updateMatrixWorld()
  f.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  batch.tile(mesh,f)
  const {groups,index,attributes}=mesh.geometry
  assert.ok(groups.length>0&&groups.length<=6)
  const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()],box=new T.Box3()
  for(let i=0;i<index.count;i+=3){
   if(groups.some(g=>i>=g.start&&i<g.start+g.count))continue
   points.forEach((v,j)=>v.fromBufferAttribute(attributes.position,index.array[i+j]))
   assert.ok(!f.intersectsBox(box.setFromPoints(points)))
  }
  batch.restore();assert.equal(mesh.geometry,source)
 }
})

test('route prediction handles switchbacks, changing transfer time and reverse travel',()=>{
 const road={end:5000,at:s=>({x:s,z:Math.sin(s/200)*300})}
 const ahead=routeWindow(road,1700,1,65)
 assert.ok(ahead.some(p=>p.z>290))
 assert.equal(ahead.at(-1).x,3260)
 assert.equal(routeWindow(road,1700,1,65,20).at(-1).x,4700)
 assert.deepEqual(routeWindow(road,1700,1,-65),routeWindow(road,1700,-1,65))
 assert.equal(routeWindow(road,4800,1,90).at(-1).x,5000)
 assert.equal(routeWindow(road,100,-1,90).at(-1).x,0)
})

test('predicted atlas pages are bounded and never overlap resident slots by ID',()=>{
 const keys=nextTiles([{x:0,z:0,distance:0},{x:160,z:5,distance:160}],40)
 assert.equal(new Set(keys).size,4)
 for(const k of keys)assert.equal(Math.floor((k%1048576)/256)-64,2)
 const warm=new Map(),closed=[]
 for(const k of keys)warm.set(k,{image:{close:()=>closed.push(k)}})
 Ortho.prototype.warmNext.call({warm,predicted:[],busy:new Map(),stage:{}})
 assert.equal(closed.length,4);assert.equal(warm.size,0)
})
