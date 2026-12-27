import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {partition,clusters} from '../../src/world/clusters.js'
import {rockGroup,clipRocks,rockVisibility} from '../../src/world/visibleRocks.js'
import {Skids} from '../../src/fx/skids.js'

test('cluster extents include triangles that cross multiple cells',()=>{
 const source=new T.BufferGeometry()
 const positions=new T.Float32BufferAttribute([0,0,0, 3,1,1, 1,0,0, 40,0,40, 45,3,44, 44,0,40],3)
 const order=[3,4,5,0,1,2,2,3,0]
 source.setAttribute('position',positions).setIndex(order)
 for(const car of [false,true]){
  const {geometry,bins}=partition(source,car)
  assert.equal(geometry.attributes.position,positions)
  assert.deepEqual([...source.index.array],order)
  assert.ok(bins.length>=2)
  const faces=[]
  for(const {box,start,count} of bins)for(let i=start;i<start+count;i+=3){
   const face=geometry.index.array.slice(i,i+3)
   faces.push(face.join(','))
   for(const v of face)assert.ok(box.containsPoint(new T.Vector3().fromBufferAttribute(positions,v)))
  }
  assert.deepEqual(faces.sort(),['0,1,2','2,3,0','3,4,5'])
 }
})

test('camera culling leaves the original material and full mesh for the next pass',()=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(200,200,100,100).rotateX(-Math.PI/2))
 const {material,geometry}=mesh,batch=clusters({})
 batch.tile(mesh,{intersectsBox:box=>box.max.x<0})
 const count=mesh.geometry.groups.reduce((n,g)=>n+g.count,0)
 assert.ok(count>0&&count<geometry.index.count)
 batch.restore()
 assert.equal(mesh.material,material)
 assert.equal(mesh.geometry,geometry)
 assert.deepEqual(mesh.geometry.groups,[])
})

test('stream stones keep their own waterline in alternating sun and driving views',()=>{
 const g=new T.BoxGeometry()
 g.computeBoundingSphere()
 g.setAttribute('waterline',new T.InstancedBufferAttribute(new Float32Array([10,20,30]),1))
 const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial(),3)
 for(let i=0;i<3;i++)mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i*180,0,0))
 const group=rockGroup(mesh)
 for(const [shadow,id] of [[false,2],[true,1],[false,2],[true,0],[false,1]]){
  clipRocks(group,null,shadow,new T.Vector3(id*180,0,0))
  assert.equal(mesh.count,1)
  assert.equal(mesh.instanceMatrix.array[12],id*180)
  assert.equal(g.attributes.waterline.getX(0),10*(id+1))
 }
 clipRocks(group,null)
 assert.equal(mesh.count,3)
 assert.deepEqual([...g.attributes.waterline.array],[10,20,30])
})

test('gravel shares the bounded tyre mark buffer and survives a camera cut',()=>{
 const marks=new Skids({u:{}},'',{},4)
 for(let i=0;i<6;i++){marks.now=i;marks.grit(i,1,0,0,1)}
 marks.lift();marks.flush()
 assert.equal(marks.geometry.instanceCount,4)
 assert.equal(marks.head,2)
 assert.equal(marks.geometry.attributes.mark.getZ(1),3)
 assert.equal(marks.geometry.attributes.mark.getY(1),5)
})

test('a rewind takes back the marks laid after it, and only those',()=>{
 const marks=new Skids({u:{}},'',{},8)
 for(let i=0;i<6;i++){marks.now=i;marks.grit(i,1,0,0,1,true)}
 marks.back(2);marks.flush()
 const a=marks.geometry.attributes.a
 assert.deepEqual([0,1,2,3,4,5].map(i=>a.getW(i)>0),[true,true,true,false,false,false])
 assert.equal(marks.moment.value,1e9)
})

test('distance to the driver controls the stream fade in the sun pass',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const register=rockVisibility({scene,camera,eye:camera.position})
 const g=new T.BoxGeometry()
 g.computeBoundingSphere()
 g.setAttribute('waterline',new T.InstancedBufferAttribute(new Float32Array([1]),1))
 const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial(),1)
 mesh.setMatrixAt(0,new T.Matrix4())
 mesh.computeBoundingSphere();mesh.layers.enable(1)
 register(mesh)
 const light=new T.OrthographicCamera(-20,20,20,-20,1,400)
 light.layers.set(1);light.position.z=200;light.updateMatrixWorld()
 scene.onBeforeRender(null,scene,light,null)
 assert.equal(mesh.count,1)
 camera.position.x=205
 scene.onBeforeRender(null,scene,light,null)
 assert.equal(mesh.count,0)
})
