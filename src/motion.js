import {Matrix4,ShaderMaterial,CustomBlending,ZeroFactor,OneFactor} from 'three'

// Keep the identity in the existing floating-point alpha attachment. The
// lighting uniforms stay shared, including the individual tyre deformation.
const animated=new Set(['front rim','rear rim','front brake','rear brake',
 'wheel','up','down','glove','upper','forearm','elbow','helmet','suit'])
export const PARTS=24
export function trackParts(root){
 const parts=[]
 root.traverse(mesh=>{
  if(!mesh.isMesh)return
  const mat=mesh.material
  if(mat.transparent){
   // Glass and the swept spokes blend colour over opaque IDs. Preserve
   // the destination alpha, including any road heat behind the glass.
   if(['glass','spoke exposure','forging transition'].includes(mesh.name)){
    mat.blending=CustomBlending;mat.blendSrcAlpha=ZeroFactor;mat.blendDstAlpha=OneFactor
   }
   return
  }
  if(!mat.defines?.PLAYER_BODY||!animated.has(mesh.name)||parts.length>=PARTS)return
  parts.push({mesh,before:new Matrix4()})
  const {vertexShader,fragmentShader,side,defines}=mat
  mesh.material=new ShaderMaterial({vertexShader,fragmentShader,side,defines,
   uniforms:{...mat.uniforms,motionPart:{value:parts.length}}})
 })
 return parts
}

// Reproject using the pose at the last rendered frame. There may have
// been zero, one or several physics steps between these two poses.
export function updateParts(parts,matrices,last,inverse){
 for(let i=0;i<parts.length;i++){
  const {mesh,before}=parts[i]
  matrices[i].copy(mesh.matrixWorld).invert().multiply(inverse).premultiply(before).premultiply(last)
  before.copy(mesh.matrixWorld)
 }
}

// 180 degree shutter with an 8.33 ms maximum exposure. A discontinuity
// has no valid interval to integrate, even if the simulation kept moving.
export function shutterSeconds(dt,cut){
 return cut||!(dt>0)||dt>.1?0:Math.min(.5*dt,1/120)
}

// A centred low-discrepancy pattern. Each half visits all eight columns
// and rows. The reflected second half cancels the first half's bias.
const rows=[2,6,4,0,7,3,5,1]
export const jitter=Array.from({length:16},(_,i)=>{
 const k=i&7,s=i<8?1:-1
 return [s*((k*5%8+.25)/8-.5),s*((rows[k]+.75)/8-.5)]
})
