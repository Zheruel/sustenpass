import * as T from 'three'

/** Shorter lists of triangles over the points of the car, for a picture in
 * which a pixel covers millimetres of it: a fifth of them, nowhere more than a
 * third of a pixel off. Written by tools/far.mjs. Returns a function that
 * switches between the full and the short lists. */
export function farCar(root,buffer){
 const bytes=new Uint8Array(buffer),n=new DataView(buffer).getUint32(0,true)
 const parts=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+n))),lists=new Map(),forms=[],casts=[],plain=new T.MeshBasicMaterial()
 let p=4+n
 for(const [name,ends] of parts){
  const ids=new Uint32Array(ends.at(-1));let x=0
  for(let i=0;i<ids.length;i++){
   let d=0,s=0,b;do{b=bytes[p++];d|=(b&127)<<s;s+=7}while(b>127)
   ids[i]=x+=(d>>>1)^-(d&1)
  }
  if(!lists.has(name))lists.set(name,[]);lists.get(name).push({ids,ends})
 }
 // Left and right come in the order in which they were built.
 root.traverse(m=>{
  if(!m.isMesh||!lists.get(m.name)?.length)return
  const {ids,ends}=lists.get(m.name).shift(),g=m.geometry,full=g.index
  const less=new T.BufferAttribute(g.attributes.position.count>65535?ids:new Uint16Array(ids),1)
  // The sun draws the short list always: its map resolves two centimetres.
  if(m.layers.isEnabled(1)){
   const q=new T.BufferGeometry(),cast=new T.Mesh(q,plain);q.setAttribute('position',g.attributes.position);q.setIndex(less)
   q.boundingSphere=g.boundingSphere;cast.name='shadow';cast.layers.set(1);m.layers.disable(1);casts.push([m,cast])
  }
  // The rims are drawn in stretches: caps, what turns evenly, spokes.
  const spokes=m.children.find(o=>o.name==='forging transition')?.geometry
  forms.push(small=>{
   g.setIndex(small?less:full);if(ends.length<2)return
   g.userData.ends=small?ends:null
   spokes?.setIndex(g.index).setDrawRange(small?ends[1]:g.userData.continuous,Infinity)
  })
 })
 for(const [m,cast] of casts)m.add(cast)
 return small=>forms.forEach(f=>f(small))
}
