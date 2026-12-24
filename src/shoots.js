import * as T from 'three'

// Positions in a branch are in metres. A shoot sits on a limb by the three
// rows of a 3x4 matrix, followed by its sky visibility, tint and centre.
// Its first value identifies the pair of cards it replaces on the parent.
export function readSprigs(buf){
 const items=[],count=new Uint32Array(buf,0,1)[0]
 let at=4
 for(let i=0;i<count;i++){
  const [kind,n,m,number]=new Uint32Array(buf,at,4)
  const [radius,height]=new Float32Array(buf,at+16,2)
  at+=24
  const vertices={}
  for(const [name,Type,size] of [['position',Int16Array,3],['uv',Uint16Array,2],['normal',Int8Array,3],['pigment',Uint8Array,3],['cover',Int8Array,4]]){
   const array=new Type(buf,at,n*size)
   vertices[name]=new T.BufferAttribute(array,size,true)
   at+=array.byteLength
  }
  const indices=new Uint16Array(buf,at,m)
  at+=indices.byteLength
  const poses=new Float32Array(buf,at,number*21)
  at+=poses.byteLength
  items.push({kind,radius,height,vertices,indices,poses})
 }
 if(at!==buf.byteLength)throw Error('Mismatched shoots and branch templates')
 return items
}

// Bound the work even from inside a tree. The same distance selects both
// representations, including when a dense crown shortens the transition.
const budget=245000,range=5.6,stride=28
function batch(stage,mat,part){
 const {vertices,indices,radius,height}=part
 const g=new T.InstancedBufferGeometry()
 const triangles=indices.length/3
 for(const [name,attribute] of Object.entries(vertices))g.setAttribute(name,attribute)
 g.setIndex(new T.BufferAttribute(indices,1))
 const data=new T.InstancedInterleavedBuffer(new Float32Array(Math.ceil(budget/triangles)*stride),stride)
 data.setUsage(T.DynamicDrawUsage)
 for(const [i,name] of ['origin','form','mx','my','mz','light','tip'].entries()){
  g.setAttribute(name,new T.InterleavedBufferAttribute(data,4,i*4))
 }
 g.instanceCount=0
 const m=new T.Mesh(g,mat)
 m.visible=false
 m.frustumCulled=false
 m.renderOrder=3
 m.onBeforeRender=()=>{
  mat.uniforms.grown.value.set(radius*radius,height*height)
  mat.uniformsNeedUpdate=true
 }
 stage.scene.add(m)
 return {data,m,triangles,used:0}
}

export function shoots(stage,data,shapes,mat){
 const batches=[],kinds=[],trees=[],pool=[],near=[]
 const parts=readSprigs(data.sprigs)
 for(const part of parts){
  const {kind,poses}=part
  const b=batch(stage,mat,part)
  batches.push(b)
  const list=kinds[kind]||=[]
  for(let i=0;i<poses.length;i+=21){
   list[poses[i]]={pose:poses.subarray(i+1,i+21),batch:b}
  }
 }
 for(const [k,list] of kinds.entries()){
  if(!list)continue
  const centre=new Float32Array(shapes[k].attributes.position.count*3)
  for(const [j,{pose}] of list.entries()){
   for(let v=j*15;v<(j+1)*15;v++){
    centre[v*3]=pose[17];centre[v*3+1]=pose[18];centre[v*3+2]=pose[19]
   }
  }
  shapes[k].setAttribute('shootCenter',new T.BufferAttribute(centre,3))
 }
 const update=()=>{
  const cam=stage.camera.position
  near.length=0
  for(const {form,list} of trees){
   const dx=form[0]-cam.x,dz=form[2]-cam.z
   const r=range+1.65*form[4]+Math.abs(form[7])
   if(dx*dx+dz*dz>r*r)continue
   const dy=form[1]-cam.y
   if(dy>range||dy+form[3]*1.05<-range)continue
   for(const shoot of list){
    const p=shoot.pose
    const x=dx+form[5]*p[17]-form[6]*p[19]
    const y=dy+form[3]*p[18]
    const z=dz+form[6]*p[17]+form[5]*p[19]+form[7]*p[18]
    const d=x*x+y*y+z*z
    if(d>=range*range)continue
    const item=pool[near.length]||={}
    item.d=d;item.shoot=shoot;item.form=form
    near.push(item)
   }
  }
  let end=range,left=budget
  near.sort((a,b)=>a.d-b.d)
  for(const {d,shoot,form} of near){
   const {batch:b,pose}=shoot
   if((left-=b.triangles)<0){end=Math.sqrt(d);break}
   const at=b.used++*stride
   b.data.array.set(form,at)
   b.data.array.set(pose,at+8)
  }
  mat.uniforms.twigRange.value=end
  for(const b of batches){
   b.m.geometry.instanceCount=b.used
   b.m.visible=b.used>0
   if(!b.used)continue
   b.data.clearUpdateRanges()
   b.data.addUpdateRange(0,b.used*stride)
   b.data.needsUpdate=true
   b.used=0
  }
 }
 ;(stage.alive||=[]).push(update)
 return (x,y,z,h,w,k,az,tilt)=>{
  const form=new Float32Array([x,y-.11,z,h+.11,w,w*Math.cos(az),w*Math.sin(az),h*tilt])
  trees.push({form,list:kinds[k]})
 }
}
