import {forestBatch} from './forest-batch.js'
import {Matrix4,Frustum} from 'three'
import {clusters} from './clusters.js'
import {backend} from './horizon.js'

export function visibility(stage,tiles){
 const camera=stage.camera,clip=new Matrix4(),frustum=new Frustum()
 const state=stage.visibility={
  hidden:0,stands:0,patches:0,completed:0,applied:0,backend:'webgl2',
  add(mesh,box){tiles.push({full:mesh,box,forest:true})}
 }
 let gpu,pending=false,last,tick=0,resume=0,frame=0
 const disable=()=>{gpu=null;last=null;state.patches=0;state.backend='webgl2'}
 // Wait for vegetation to register its boxes before uploading the list.
 const mode=new URLSearchParams(location.search).get('gpu')
 let start=navigator.gpu&&mode!=='off'&&(mode==='on'||isSecureContext)
 function initialize(){
  start=false
  backend(tiles).then(b=>{
   if(!b)return
   gpu=b;state.backend='webgpu';b.device.lost.then(disable)
  }).catch(e=>{disable();console.warn('Terrain visibility unavailable',e.message)})
 }
 const excluded=[],batch=clusters(stage)
 let stands
 state.prepareCar=()=>{
  batch.vehicle()
  stands??=forestBatch(stage.scene,tiles)
 }
 state.restore=()=>{
  batch.restore()
  stands?.restore()
  for(const mesh of excluded)mesh.layers.enable(0)
  excluded.length=0
 }
 return ()=>{
  // Sharing the GPU between APIs has a synchronization cost. Only
  // request the extra depth pass for high refresh, then back off for
  // five seconds after missed deadlines. Never stall waiting for it.
  const forced=mode==='on',fit=stage.fit
  const high=fit.ready&&fit.rate>90
  if(start&&(forced||high))initialize()
  camera.updateMatrixWorld()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(clip)
  batch.cabin(clip)

  if(fit.late>.04||fit.bad)resume=fit.now+5000
  const use=forced||high&&fit.now>=resume
  frame++
  if(gpu&&use&&!pending&&tick++%8===0){
   pending=true
   const submitted=frame,eye=camera.position.clone(),orientation=camera.quaternion.clone()
   // Extend the field for bounds that only partly intersect the picture.
   for(const i of [0,1,4,5,8,9,12,13])clip.elements[i]*=.69
   gpu.render(clip,eye).then(bits=>{
    if(!gpu)return
    state.patches=bits[bits.length-1];state.completed++
    last={eye,orientation,bits,submitted}
   }).catch(disable).finally(()=>{pending=false})
  }
  const valid=use&&last&&frame-last.submitted<=16&&last.eye.distanceToSquared(camera.position)<36&&Math.abs(last.orientation.dot(camera.quaternion))>.99
  if(valid)state.applied++
  state.hidden=state.stands=0
  for(let i=0;i<tiles.length;i++){
   const {box,full,lod,forest}=tiles[i]
   const mesh=lod?.visible?lod:full
   if(!mesh.visible||!mesh.layers.isEnabled(0)){
    if(forest)stands?.select(tiles[i],false)
    continue
   }
   // Layer zero only. The mirror, lighting and physics need the other side.
   const hidden=valid&&(last.bits[i>>>5]&(1<<(i&31)))
   if(hidden){state.hidden++;if(forest)state.stands++}
   const show=!hidden&&frustum.intersectsBox(box)
   if(show&&!forest&&mesh===full&&lod)batch.tile(mesh,frustum)
   if(forest)stands?.select(tiles[i],show&&frustum.intersectsObject(mesh))
   if(!show||forest&&stands){
    mesh.layers.disable(0);excluded.push(mesh)
   }
  }
  stands?.submit()
 }
}
