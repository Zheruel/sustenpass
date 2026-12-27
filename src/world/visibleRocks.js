import {Frustum,Matrix4,InstancedBufferAttribute,DynamicDrawUsage} from 'three'

// A tile may span a whole bend. Its bounding sphere cannot tell which
// individual stones are visible to the driver, or to either shadow camera.
// Keep the original matrices in survey order and compact only the prefix
// that WebGL actually draws. Compute the bounds once, in world space.
export function rockGroup(mesh){
 const source=mesh.instanceMatrix.array.slice(),n=mesh.count
 const bounds=new Float32Array(n*4),order=new Uint32Array(n)
 const wet=mesh.geometry.attributes.waterline
 const ranges=wet&&new Float32Array(n)
 const {center:c,radius}=mesh.geometry.boundingSphere
 for(let i=0;i<n;i++){
  const j=i*16,k=i*4
  const x=Math.hypot(source[j],source[j+1],source[j+2])
  if(wet)ranges[i]=(x>.79?139:Math.min(63,17+x*76))**2
  const y=Math.hypot(source[j+4],source[j+5],source[j+6])
  const z=Math.hypot(source[j+8],source[j+9],source[j+10])
  // Cover both the undisturbed rock and the end of the fade into the
  // slope. The downward displacement is along its local, tilted axis.
  for(let a=0;a<3;a++)bounds[k+a]=source[j+12+a]+
    source[j+a]*c.x+source[j+4+a]*(c.y-.339)+source[j+8+a]*c.z
  bounds[k+3]=radius*Math.max(x,y,z)+.339*y+.006
  order[i]=i
 }
 return {mesh,source,bounds,order,ranges,marks:wet?.array.slice(),wet,main:mesh.instanceMatrix.setUsage(DynamicDrawUsage)}
}

export function clipRocks(group,planes,light=false,eye=null){
 const {mesh,source,bounds}=group
 // The near sun pass and the driver rarely see the same set. Keep their
 // visibility lists separate so an unchanged view needs no buffer upload.
 if(light&&!group.light){
  group.light=new InstancedBufferAttribute(source.slice(),16).setUsage(DynamicDrawUsage)
  if(group.wet)group.shadowWet=new InstancedBufferAttribute(group.marks.slice(),1).setUsage(DynamicDrawUsage)
  group.shadowOrder=Uint32Array.from(group.order,(_,j)=>j)
 }
 const buffer=mesh.instanceMatrix=light?group.light:group.main,array=buffer.array
 const order=light?group.shadowOrder:group.order
 const wet=light?group.shadowWet:group.wet
 if(wet)mesh.geometry.setAttribute('waterline',wet)
 let kept=0,dirty=false
 for(let j=0;j<order.length;j++){
  if(eye&&wet){
   const b=j*16+12
   if((source[b]-eye.x)**2+(source[b+1]-eye.y)**2+(source[b+2]-eye.z)**2>=group.ranges[j])continue
  }
  const i=j*4,x=bounds[i],y=bounds[i+1],z=bounds[i+2],r=bounds[i+3]
  let outside=false
  if(planes)for(let k=0;k<6;k++){
   const p=planes[k],v=p.normal
   if(x*v.x+y*v.y+z*v.z+p.constant < -r){outside=true;break}
  }
  if(outside)continue
  if(order[kept]!==j){
   for(let a=0;a<16;a++)array[kept*16+a]=source[j*16+a]
   if(wet)wet.array[kept]=group.marks[j]
   order[kept]=j
   dirty=true
  }
  kept++
 }
 mesh.count=kept
 if(dirty){buffer.needsUpdate=true;if(wet)wet.needsUpdate=true}
}

export function rockVisibility(stage){
 const groups=[],matrix=new Matrix4(),frustum=new Frustum()
 const {scene}=stage
 const rocks=stage.rocks={groups,enabled:true}
 const before=scene.onBeforeRender
 scene.onBeforeRender=function(renderer,scene,camera,target){
  before.call(this,renderer,scene,camera,target)
  // No rock instances on the car reflection layer.
  if(!(camera.layers.mask&3))return
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth)
  for(const g of groups){
   const o=g.mesh
   if(!o.visible||!o.layers.test(camera.layers)||!frustum.intersectsSphere(o.boundingSphere))continue
   if(g.coarse){
    const range=o.boundingSphere.center.distanceTo(camera===stage.camera?stage.eye:camera.position)-o.boundingSphere.radius
    const threshold=g.range*(o.geometry===g.coarse?.88:1)
    o.geometry=camera.isOrthographicCamera||range>threshold?g.coarse:g.fine
   }
   // The sun camera sits hundreds of metres away. Its distance must
   // never remove a stone beside the player from the shadow map.
   const eye=camera.isOrthographicCamera||camera===stage.camera?stage.eye:camera.position
   clipRocks(g,rocks.enabled?frustum.planes:null,camera.isOrthographicCamera,rocks.enabled?eye:null)
  }
 }
 return (mesh,coarse,range)=>{groups.push({...rockGroup(mesh),fine:mesh.geometry,coarse,range})}
}
