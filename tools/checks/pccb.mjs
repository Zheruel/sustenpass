// Check the shipped mesh after running tools/recoach.sh.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {uncrate} from '../../src/coach/packed.js'
import {capIndices} from '../../src/coach/ceramic.js'
import {ROTOR,ALLOY} from '../../src/model.js'
import {Group,ShaderMaterial,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from 'three'
import {wheel} from '../../src/coach/wheels.js'

const binary=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
const read=uncrate(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength))
function measure(axle){
 const wheel=read(axle+' rim'),caliper=read(axle+' brake')
 let radius=0,min=Infinity,max=-Infinity
 const {position,kind}=wheel.attributes
 for(let i=0;i<kind.count;i++){
  if(kind.getX(i)===ROTOR)radius=Math.max(radius,Math.hypot(position.getY(i),position.getZ(i)))
 }
 const {position:p,kind:k}=caliper.attributes
 for(let i=0;i<k.count;i++){
  if(k.getX(i)!==19)continue
  // Project the yellow casting onto its long axis, excluding the parking brake.
  const along=p.getY(i)*Math.cos(.35)+Math.abs(p.getZ(i))*Math.sin(.35)
  min=Math.min(min,along);max=Math.max(max,along)
 }
 const cut=wheel.userData.continuous
 assert.ok(cut>0&&cut<wheel.index.count&&cut%3===0)
 assert.ok(k.array.includes(23),'the printed name stays on the fixed caliper')
 return {diameter:radius*2000,length:(max-min)*1000}
}
test('PCCB has 410/390 mm discs and a larger front casting on both sides',()=>{
 for(let side=0;side<2;side++){
  const front=measure('front'),rear=measure('rear')
  // Mesh quantisation is below 0.1 mm per vertex.
  assert.ok(Math.abs(front.diameter-410)<.2)
  assert.ok(Math.abs(rear.diameter-390)<.2)
  assert.ok(rear.length>0&&front.length>rear.length*1.15)
 }
})

// Bound a triangle's radial interval with the support plane normal to its
// centroid and a cylinder through its farthest point. This overestimates
// both parts, so a clear result also covers every intermediate wheel angle.
function envelope(g,start,outward){
 const {position:p}=g.attributes,index=g.index.array
 const bound=new Float64Array(400).fill(-Infinity)
 for(let i=start;i<index.length;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2]
   const y=p.getY(a)+p.getY(b)+p.getY(c),z=p.getZ(a)+p.getZ(b)+p.getZ(c)
   const d=Math.hypot(y,z)||1
   let lo=Infinity,hi=0,h=-Infinity
   for(const j of [a,b,c]){
     const u=p.getY(j)*1000,v=p.getZ(j)*1000
     lo=Math.min(lo,(y*u+z*v)/d)
     hi=Math.max(hi,Math.hypot(u,v))
     h=Math.max(h,p.getX(j)*1000*outward)
   }
   for(let j=Math.max(0,Math.floor(lo));j<=hi;j++)bound[j]=Math.max(h,bound[j])
 }
 return bound
}
function clearance(rim,brake){
 const {kind}=rim.attributes,index=rim.index.array
 let start=index.length
 while(start>0&&kind.getX(index[start-1])===ALLOY)start-=3
 assert.ok(start>rim.userData.continuous&&start<index.length)
 const s=Math.sign(rim.attributes.position.getX(index[0]))
 const leg=envelope(rim,start,-s),housing=envelope(brake,0,s)
 return Math.min(...leg.map((v,i)=>-v-housing[i]))
}

function drilling(rim,front){
 const {position:p,kind:k,uv}=rim.attributes,index=rim.index.array
 const caps=capIndices(front),centres=new Set()
 for(let j=0;j<caps;j+=3){
   const i=index[j]
   assert.equal(k.getX(i),ROTOR)
   assert.equal(uv.getX(i),1)
   centres.add(i)
 }
 assert.equal(centres.size,front?90:70)
 const mesh=new Mesh(rim,new MeshBasicMaterial({side:DoubleSide}))
 const ray=new Raycaster(),a=new Vector3()
 const s=Math.sign(p.getX(index[0]))
 ray.ray.direction.set(-s,0,0)
 ray.far=.039
 // Trace each opening from just off the face. The near plate must be
 // open all the way into the air channel; the back plate must be present.
 rim.setDrawRange(caps,Infinity)
 for(const i of centres){
   a.fromBufferAttribute(p,i);a.x+=s*.0003
   ray.ray.origin.copy(a)
   const hit=ray.intersectObject(mesh,false)[0]
   assert.ok(hit&&hit.distance>.019&&hit.distance<.026,`unexpected plate at ${hit?.distance}`)
 }
 rim.setDrawRange(0,rim.userData.continuous)
 for(const i of centres){
   a.fromBufferAttribute(p,i);a.x+=s*.0003
   ray.ray.origin.copy(a)
   assert.ok(ray.intersectObject(mesh,false)[0]?.distance<.0005)
 }
 mesh.material.dispose()
}

test('drilled plates are open at rest and the swept forging clears both fixed calipers on either side',()=>{
 const part=uncrate(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength))
 for(const axle of ['front','rear','front','rear']){
   const rim=part(axle+' rim'),brake=part(axle+' brake')
   const gap=clearance(rim,brake)
   assert.ok(gap>1&&gap<30,`${axle} conservative spoke clearance ${gap.toFixed(2)} mm`)
   drilling(rim,axle==='front')
 }
})

test('one locked wheel does not stop or blur a different wheel',()=>{
 const group=new Group(),mat=new ShaderMaterial()
 mat.userData.parts=uncrate(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength))
 const all=[-1,1].flatMap(s=>[wheel(group,mat,true,s),wheel(group,mat,false,s)])
 const c={steer:0,steerRear:0,axleMotion:[1,2,3,4],axleSpeeds:[34,-30,0,4]}
 for(const apply of all)apply(c)
 c.wheels=[{fz:5846,fy:-2923},{fz:0,fy:0},{fz:4481,fy:0},{fz:4481,fy:4481}]
 for(const apply of all)apply(c)
 const [lf,lr,rf,rr]=group.children
 for(const [index,hub] of [lf,rf,lr,rr].entries()){
  const [rim,brake]=hub.children
  const speed=Math.abs(c.axleSpeeds[index])
  assert.ok(Math.abs(rim.rotation.x+c.axleMotion[index]-(index<2?.047:-.034))<1e-8)
  assert.equal(brake.rotation.x,0)
  assert.deepEqual(rim.material.uniforms.tyreContact.value.toArray(),[[2,-1],[0,0],[1,0],[1,1]][index])
  assert.equal(rim.geometry.drawRange.start,speed>1.8?0:capIndices(index<2))
  assert.deepEqual(rim.material.uniforms.wheelState.value.toArray(),[speed,+(index<2)])
  assert.equal(rim.getObjectByName('spoke exposure').visible,speed>1.8)
  assert.equal(rim.getObjectByName('forging transition').visible,speed>1.8&&speed<5.55)
 }
})
