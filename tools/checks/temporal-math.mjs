import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector4,Mesh,ShaderMaterial,Group} from 'three'
import {jitter,shutterSeconds,trackParts,updateParts} from '../../src/motion.js'

test('jitter visits each subpixel row and column once with zero mean',()=>{
 for(const axis of [0,1]){
  const values=jitter.map(p=>p[axis])
  assert.equal(values.reduce((a,b)=>a+b),0)
  assert.ok(values.every(x=>Math.abs(x)<.5))
  assert.equal(new Set(values.map(x=>Math.floor(16*(x+.5)))).size,16)
 }
})
test('shutter follows elapsed time, closes on cuts and caps long exposures',()=>{
 for(const rate of [30,60,120,240])assert.equal(shutterSeconds(1/rate,false),1/Math.max(120,2*rate))
 for(const dt of [-1,0,NaN,.2])assert.equal(shutterSeconds(dt,false),0)
 assert.equal(shutterSeconds(1/120,true),0)
})
test('two instances sharing paint keep distinct previous poses and shared light',()=>{
 const root=new Group(),material=new ShaderMaterial({defines:{PLAYER_BODY:1},uniforms:{light:{value:1}}})
 for(const name of ['front rim','front rim','dashboard']){
  const mesh=new Mesh(undefined,material)
  mesh.name=name;root.add(mesh)
 }
 const parts=trackParts(root)
 assert.equal(parts.length,2)
 const matrices=parts.map(()=>new Matrix4())
 const last=new Matrix4().makePerspective(-.5,.5,.5,-.5,.5,1000)
 const now=last.clone().multiply(new Matrix4().makeTranslation(3,0,0))
 const point=new Vector4(.5,.2,.1,1)
 root.position.z=-8;root.children[1].position.x=2;root.updateMatrixWorld(true)
 const old=parts.map(p=>point.clone().applyMatrix4(p.mesh.matrixWorld).applyMatrix4(last))
 updateParts(parts,matrices,last,now.clone().invert())
 root.rotation.y=.4;root.scale.set(1,2,1);root.children[0].rotation.x=-1;root.updateMatrixWorld(true)
 updateParts(parts,matrices,last,now.clone().invert())
 parts.forEach(({mesh},i)=>{
  assert.equal(mesh.material.uniforms.light,material.uniforms.light)
  assert.equal(mesh.material.uniforms.motionPart.value,i+1)
  const projected=point.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(now)
  assert.ok(projected.applyMatrix4(matrices[i]).sub(old[i]).length()<1e-10)
 })
})
