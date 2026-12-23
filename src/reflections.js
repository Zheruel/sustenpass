import * as T from 'three'
import {vec} from './graphics.js'

/** One shared low-detail scene layer feeds both the rear-facing camera and
 * the probe on the roof. Update a face at a time between location changes. */
export function reflections(stage){
 const {scene,renderer}=stage
 scene.traverse(o=>{
   if(!o.isMesh||o.userData.land||o.isInstancedMesh||o.renderOrder===6)return
   // A million blades of grass that nobody can find in a door panel. The
   // ground below them has the same colour.
   if(o.userData.meadow)return
   const style=o.userData.roadStyle
   if(style===8)return
   if(o.geometry.isInstancedBufferGeometry&&o.material.defines?.NEARBY)return
   o.layers.enable(2)
 })
 const cube=new T.WebGLCubeRenderTarget(512,{type:stage.optics.main.texture.type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const probe=new T.CubeCamera(.23,12800,cube)
 probe.layers.set(2)
 probe.coordinateSystem=renderer.coordinateSystem
 probe.updateCoordinateSystem()
 const rear=new T.WebGLRenderTarget(896,336,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const camera=new T.PerspectiveCamera(42,640/240,.62,11500)
 camera.layers.set(2);camera.layers.enable(3) // and other cars, see rivals.js
 const last=vec(1e6,0,0),look=vec(),up=vec(0,1,0)
 const sequence=[0,5,1,4,2,0,5,1,4,3]
 let counter=0,mirrorFrame=0
 const uniforms={
   panorama:{value:cube.texture},envMix:{value:.969},behind:{value:rear.texture},hasRear:{value:0}
 }
 stage.reflections=uniforms
 stage.reflect=(c)=>{
   const cockpit=stage.view===2
   const x0=c.x,y0=c.y+1.195,z0=c.z
   probe.position.set(x0,y0,z0)
   const gap=probe.position.distanceToSquared(last)
   const reset=gap>260
   // Every third frame one side of the cube. The paint is round, and at
   // speed nobody can tell half a second from a third.
   // From the seat only a strip of bonnet is left of it.
   const beat=cockpit?4:3
   if(reset||counter%beat===0&&(gap>.03||counter%32===0)){
    probe.updateMatrixWorld(true)
    const n=reset?6:1
    for(let i=0;i<n;++i){
      const face=reset?i:sequence[counter/beat%sequence.length|0]
      cube.texture.mipmapsAutoUpdate=i===n-1
      renderer.setRenderTarget(cube,face)
      renderer.render(scene,probe.children[face])
    }
    renderer.setRenderTarget(null)
    last.copy(probe.position)
   }
   counter++
   uniforms.hasRear.value=cockpit?1:0
   if(cockpit){
     const x=Math.cos(c.yaw),z=Math.sin(c.yaw)
     camera.position.set(c.x-.76*x,c.y+1.12-.76*c.grade,c.z-.76*z)
     look.set(c.x-10*x,c.y+.48-10*c.grade,c.z-10*z)
     camera.up.copy(up)
     camera.lookAt(look)
     camera.rotateZ(-c.bank-.5*c.roll)
     renderer.setRenderTarget(rear)
     renderer.render(scene,camera)
     renderer.setRenderTarget(null)
     mirrorFrame++
   }
 }
}

