import * as T from 'three'

/** Small things planted in square patches round the camera: each patch draws
 * one of a few prepared shapes. The vertex shader finds the ground (see
 * meadow.js) and places every plant; here only patches are chosen.
 *   size   side of a patch, metres     reach   how far patches are drawn
 *   shapes [{geometry, material}]      geometry may use `position` and any
 *          per-vertex attribute; the instance attribute `offset` is
 *          x, z (the patch's low corner), a quarter turn 0..3, a random 0..1
 *   pick(x,z,y,r) which shape grows on the patch with this centre, or -1.
 *          y: height of the land there, r: random 0..1. Asked once per patch. */
export function patches(stage,{size,reach,shapes,pick,cap=1600,renderOrder=5}){
 const meshes=shapes.map(({geometry,material})=>{
  const g=new T.InstancedBufferGeometry()
  g.setIndex(geometry.index)
  for(const name in geometry.attributes)g.setAttribute(name,geometry.attributes[name])
  const offset=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('offset',offset);g.instanceCount=0
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=renderOrder;mesh.visible=false;mesh.userData.meadow=true
  stage.scene.add(mesh)
  return {mesh,g,offset,count:0}
 })
 const known=new Map(),frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(),inverse=new T.Matrix4()
 ;(stage.alive||=[]).push(()=>{
  const {camera,world}=stage,eye=stage.eye
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,inverse.copy(camera.matrixWorld).invert()))
  for(const m of meshes)m.count=0
  const far=reach+size
  for(let i=Math.floor((eye.x-far)/size);i<=(eye.x+far)/size;i++)for(let j=Math.floor((eye.z-far)/size);j<=(eye.z+far)/size;j++){
   const x=(i+.5)*size,z=(j+.5)*size
   if((x-eye.x)**2+(z-eye.z)**2>(reach+size*.75)**2)continue
   const key=(i+8192)*16384+(j+8192)
   let p=known.get(key)
   if(p===undefined){
    if(known.size>40000)known.clear()
    const h=Math.imul(i*73856093^j*19349663,83492791)>>>0,y=world.land(x,z),r=(h>>>8&1023)/1024
    const shape=y<-1e3?-1:pick(x,z,y,r)
    known.set(key,p={shape,y,turn:h&3,r:(h>>>18&1023)/1024})
   }
   if(p.shape<0)continue
   sphere.center.set(x,p.y,z);sphere.radius=size*1.2+1
   if(!frustum.intersectsSphere(sphere))continue
   const m=meshes[p.shape]
   if(m.count<cap)m.offset.setXYZW(m.count++,i*size,j*size,p.turn,p.r)
  }
  for(const {mesh,g,offset,count} of meshes){
   g.instanceCount=count;mesh.visible=count>0
   if(!count)continue
   offset.clearUpdateRanges();offset.addUpdateRange(0,count*4);offset.needsUpdate=true
  }
 })
}
