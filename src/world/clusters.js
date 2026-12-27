import {Box3,BufferAttribute,BufferGeometry,Frustum,Matrix4,Vector3} from 'three'

// Partition triangles by centroid, but bound all three corners. Reordering
// a separate index leaves collision, reflection and shadow geometry intact.
export function partition(g,car=false){
 const index=g.index.array,p=g.attributes.position.array
 if(!g.boundingBox)g.computeBoundingBox()
 const {min,max}=g.boundingBox
 const nx=car?3:4,nz=car?6:4,dx=nx/(3*(max.x-min.x)+.0001),dz=nz/(3*(max.z-min.z)+.0001)
 // Counting sort by parent and then Morton order inside each parent.
 // Adjacent visible leaves can share an indexed range without an upload.
 const offsets=new Uint32Array(nx*nz*64),cell=new Uint16Array(index.length/3)
 const spread=[0,1,4,5,16,17,20,21]
 for(let i=0;i<index.length;i+=3){
  const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
  const x=Math.max(0,Math.min(nx*8-1,Math.floor((p[a]+p[b]+p[c]-3*min.x)*dx*8)))
  const z=Math.max(0,Math.min(nz*8-1,Math.floor((p[a+2]+p[b+2]+p[c+2]-3*min.z)*dz*8)))
  const id=((z>>3)*nx+(x>>3))*64+spread[x&7]+2*spread[z&7]
  cell[i/3]=id;offsets[id]+=3
 }
 let start=0
 for(let i=0;i<offsets.length;i++){
  const n=offsets[i];offsets[i]=start;start+=n
 }
 const sorted=new index.constructor(index.length)
 for(let i=0;i<index.length;i+=3){
  const k=cell[i/3],j=offsets[k]
  sorted[j]=index[i];sorted[j+1]=index[i+1];sorted[j+2]=index[i+2];offsets[k]+=3
 }
 // A leaf references at most 64 vertices and 96 triangles. Keep global
 // indices so every pass shares the source vertex attributes.
 const bins=[],v=new Vector3(),seen=new Uint32Array(g.attributes.position.count)
 let tag=0
 start=0
 for(let k=63;k<offsets.length;k+=64){
  const end=offsets[k]
  if(end===start)continue
  const bin={box:new Box3(),start,count:end-start,leaves:[]}
  while(start<end){
   const box=new Box3(),first=start
   let vertices=0
   tag++
   while(start<end&&start-first<288){
    const a=sorted[start],b=sorted[start+1],c=sorted[start+2]
    if(vertices+(seen[a]!==tag)+(seen[b]!==tag)+(seen[c]!==tag)>64)break
    for(let j=0;j<3;j++){
     const id=sorted[start++]
     if(seen[id]===tag)continue
     vertices++;seen[id]=tag;box.expandByPoint(v.fromArray(p,id*3))
    }
   }
   box.expandByScalar(car?.19:1)
   bin.leaves.push({box,start:first,count:start-first})
   bin.box.union(box)
  }
  bin.nodes=[]
  for(let i=0;i<bin.leaves.length;i+=12){
   const leaves=bin.leaves.slice(i,i+12),box=new Box3()
   for(const leaf of leaves)box.union(leaf.box)
   const start=leaves[0].start,last=leaves.at(-1)
   bin.nodes.push({leaves,box,start,count:last.start+last.count-start})
  }
  bins.push(bin)
 }
 const geometry=new BufferGeometry()
 for(const name in g.attributes)geometry.setAttribute(name,g.attributes[name])
 geometry.setIndex(new BufferAttribute(sorted,1))
 geometry.boundingSphere=g.boundingSphere
 return {geometry,bins}
}

function inside(frustum,{min,max}){
 if(!frustum.planes)return false
 for(const {normal:n,constant} of frustum.planes){
  if(n.x*(n.x<0?max.x:min.x)+n.y*(n.y<0?max.y:min.y)+n.z*(n.z<0?max.z:min.z)+constant<0)return false
 }
 return true
}

export function clusters(stage){
 const cache=new WeakMap(),parts=[],active=[]
 const clip=new Matrix4(),local=new Frustum()
 function prepare(mesh,car){
  const g=mesh.geometry
  if(!g.index||g.index.count<45000||g.drawRange.count!==Infinity)return
  let pack=cache.get(g.index)
  if(!pack){
   pack=partition(g,car)
   pack.materials=[mesh.material]
   cache.set(g.index,pack)
  }
  return pack
 }
 function vehicle(){
  if(!stage.vehicle||parts.length)return
  stage.vehicle.traverse(m=>{
   if(!m.isMesh||!m.geometry.index||m.material.transparent)return
   if(!['body','dashboard','seats'].includes(m.name))return
   parts.push(m)
   prepare(m,true)
  })
 }
 function divide(mesh,frustum,car=false){
  if(!mesh.visible||!mesh.layers.isEnabled(0))return
  const pack=prepare(mesh,car)
  if(!pack)return
  const g=mesh.geometry,{geometry,bins,materials}=pack
  materials[0]=mesh.material
  geometry.clearGroups()
  let previous,total=0
  // Drawing through a small gap is cheaper than opening another draw.
  const append=(start,count)=>{
   const gap=previous?start-previous.start-previous.count:Infinity
   if(gap<=1200){previous.count+=gap+count;total+=gap}
   else{geometry.addGroup(start,count,0);previous=geometry.groups.at(-1)}
   total+=count
  }
  for(const bin of bins){
   if(!frustum.intersectsBox(bin.box))continue
   if(inside(frustum,bin.box)){append(bin.start,bin.count);continue}
   for(const node of bin.nodes){
    if(!frustum.intersectsBox(node.box))continue
    if(inside(frustum,node.box)){append(node.start,node.count);continue}
    for(const leaf of node.leaves)if(frustum.intersectsBox(leaf.box))append(leaf.start,leaf.count)
   }
  }
  // Limit submission overhead at oblique angles. Merge the shortest gaps
  // first, never cutting away a visible triangle.
  const ranges=geometry.groups
  const limit=car?6:3
  while(ranges.length>limit){
   let best=Infinity,at=0
   for(let i=1;i<ranges.length;i++){
    const gap=ranges[i].start-ranges[i-1].start-ranges[i-1].count
    if(gap<best){best=gap;at=i}
   }
   ranges[at-1].count+=best+ranges[at].count;total+=best
   ranges.splice(at,1)
  }
  // Fragmenting a nearly full draw costs more than the saved vertices.
  if(total>g.index.count*.82)return
  active.push({mesh,g,material:mesh.material})
  mesh.geometry=geometry;mesh.material=materials
 }
 return {
  vehicle,
  tile(mesh,frustum){divide(mesh,frustum)},
  cabin(matrix){
   if(stage.view!==2||!stage.vehicle)return
   vehicle()
   for(const m of parts){
    local.setFromProjectionMatrix(clip.multiplyMatrices(matrix,m.matrixWorld))
    divide(m,local,true)
   }
  },
  restore(){
   for(const {mesh,g,material} of active){mesh.geometry=g;mesh.material=material}
   active.length=0
  }
 }
}
