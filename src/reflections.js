import * as T from 'three'
import {vec} from './graphics.js'
import {mirrorForeground,mirrorView,rearLens} from './mirrorView.js'

/** One shared low-detail scene layer feeds both the rear-facing camera and
 * the probe on the roof. Update a face at a time between location changes. */
export function reflections(stage){
 const {scene,renderer}=stage
 scene.traverse(o=>{
   if(!o.isMesh||o.userData.land||o.isInstancedMesh||o.renderOrder===6)return
   // A million blades of grass that nobody can find in a door panel. The
   // ground below them has the same colour.
   if(o.userData.meadow||o.userData.fittings)return
   const style=o.userData.roadStyle
   // The wall backing has the normals and depth of every projecting
   // stone. Use that surface in the smaller mirror and paint probes.
   if(style===8||style===13||style===15)return
   if(o.geometry.isInstancedBufferGeometry&&o.material.defines?.NEARBY)return
   o.layers.enable(2)
 })
 const size=512
 const cube=new T.WebGLCubeRenderTarget(size,{type:stage.optics.main.texture.type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthTexture:new T.CubeDepthTexture(size)})
 const range=new T.Vector2(.23,12800)
 const probe=new T.CubeCamera(range.x,range.y,cube)
 probe.layers.set(2)
 probe.coordinateSystem=renderer.coordinateSystem
 probe.updateCoordinateSystem()
 const near=new T.WebGLRenderTarget(1024,144)
 const rear=new T.WebGLRenderTarget(960,360,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const camera=new T.PerspectiveCamera(rearLens.angle,rearLens.aspect,.62,11500)
 const eye=mirrorView(0)
 camera.layers.set(2);camera.layers.enable(3) // and other cars, see rivals.js
 const last=vec(1e6,0,0),lastSun=vec(),look=vec()
 const sequence=[0,5,1,4,2,0,5,1,4,3]
 let counter=0,nextFace=0,remaining=0,drawWindow
 // Faces are rendered over several frames. Each depth is measured from
 // its own camera position, even while the car is moving quickly.
 const origins=Array.from({length:6},()=>vec())
 const uniforms={
   panorama:{value:cube.texture},probeDepth:{value:cube.depthTexture},
   probeOrigins:{value:origins},probeRange:{value:range},
   behind:{value:rear.texture},nearMirror:{value:near.texture},hasRear:{value:0}
 }
 stage.reflections=uniforms
 stage.reflect=(c)=>{
   const cockpit=stage.view===2
   const x0=c.x,y0=c.y+1.195,z0=c.z
   probe.position.set(x0,y0,z0)
   const gap=probe.position.distanceToSquared(last)
   const reset=gap>260
   // In motion the sides change quickly. Advance the face sequence
   // independently of the refresh interval when the car changes speed.
   const beat=cockpit?4:Math.abs(c.u)>12?1:2
   // The light can change while stationary in the garage or photo mode.
   const light=stage.u.sunTint.value
   if(gap>.03||lastSun.distanceToSquared(light)>.0001)remaining=sequence.length
   if(reset||counter%beat===0&&(remaining>0||counter%32===0)){
    remaining=reset?0:Math.max(0,remaining-1)
    probe.updateMatrixWorld(true)
    const n=reset?6:1
    for(let i=0;i<n;++i){
      const face=reset?i:sequence[nextFace++%sequence.length]
      origins[face].copy(probe.position)
      cube.texture.mipmapsAutoUpdate=i===n-1
      renderer.setRenderTarget(cube,face)
      renderer.render(scene,probe.children[face])
    }
    renderer.setRenderTarget(null)
    last.copy(probe.position)
    lastSun.copy(light)
   }
   counter++
   uniforms.hasRear.value=cockpit?1:0
   if(cockpit){
     // Virtual eye on the far side of the glass. Move and roll it with
     // the sprung body, keeping the aperture fixed relative to the wing.
     const pose=stage.body.matrixWorld
     camera.position.set(eye.x,eye.y,eye.z).applyMatrix4(pose)
     look.set(eye.x,eye.y,9).applyMatrix4(pose)
     camera.up.set(0,1,0).transformDirection(pose)
     camera.lookAt(look)
     renderer.setRenderTarget(rear)
     renderer.render(scene,camera)
     drawWindow??=mirrorForeground(stage,near)
     drawWindow()
   }
 }
}

