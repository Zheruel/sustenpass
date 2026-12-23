import * as T from 'three'
import {Models,SIZE} from '../src/encounters.js'
import assert from 'node:assert/strict'
const m=new Models({scene:new T.Scene(),u:{}})
for(const [kind,{long,wide}] of Object.entries(SIZE)){
 const s=m.get(kind)
 assert.equal(s.parts.body,m.get(kind,1).parts.body)
 assert(!s.root.visible)
 const {min,max}=new T.Box3().setFromObject(s.root,true)
 console.log(kind,min.toArray(),max.toArray())
 assert(min.y>=-.002&&Math.max(-min.z,max.z)<=long+.001&&Math.max(-min.x,max.x)<=wide+.001)
 if(kind==='cow')assert(s.head&&s.limbs.length===4)
 else if(kind==='rider')assert(s.parts.leg&&s.legs.length===2)
 else assert(s.wheels.length>=4)
 for(const p of s.wheels??s.legs??s.limbs)p.rotation.x=.1
 m.place(s,3,4,5,0,0,0)
 assert(s.root.visible&&new T.Vector3(0,0,-1).applyQuaternion(s.root.quaternion).x>.999)
 m.hide();assert(!s.root.visible)
}
assert.equal(m.material.uniforms.glow.value,0)

