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
 const rear=new T.WebGLRenderTarget(1152,432,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const camera=new T.PerspectiveCamera(rearLens.angle,rearLens.aspect,.62,11500)
 const eye=mirrorView(0)
 camera.layers.set(2);camera.layers.enable(3) // and the animals, see world/wild.js
 const last=vec(1e6,0,0),lastSun=vec(),look=vec()
 const age=new Uint16Array(6),lastDirection=vec()
 let wasInside=false,counter=0,dirty=0,lastDraw=-10,drawWindow
 // Give the pavement and sky less time than nearby walls and trees.
 // The oldest face eventually wins even if its parallax stays small.
 function nextFace(){
   let best=-1,face=0
   for(let i=0;i<6;i++){
     if(!(dirty&(1<<i)))continue
     const origin=origins[i],vertical=i===2||i===3
     const shift=Math.abs(i<2?origin.z-probe.position.z:origin.x-probe.position.x)
     const score=age[i]*(vertical?.55:1)+Math.min(3,shift)*.65
     if(score>best){best=score;face=i}
   }
   return face
 }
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
   const light=stage.u.sunTint.value,direction=stage.u.sun.value
   const reset=gap>260||!direction.equals(lastDirection)
   const moving=Math.abs(c.r||0)>.22||gap>2.25
   // Budget probe faces in real time. At 120–240 Hz the body travels
   // only centimetres per frame. Prioritise fast turns and camera cuts.
   const hz=stage.fit.hold?60:stage.fit.rate
   const pressure=stage.thrift||stage.fit.late>.06||stage.fit.bad>0||hz>90&&!moving
   const period=cockpit?(pressure?6:4):moving&&!stage.thrift?1:Math.abs(c.u)>12?2:3
   const beat=Math.max(period,Math.round(hz/(cockpit?18:moving?80:40)))
   const mirrorBeat=Math.max(pressure?2:1,Math.round(hz/60))
   if(gap>.03||lastSun.distanceToSquared(light)>.0001)dirty=63
   // Leave space for an expensive static shadow update, at most one frame.
   const busy=stage.thrift<2&&stage.shadowCache?.age===0
   const elapsed=counter-lastDraw
   if(reset||elapsed>=beat&&(!busy||elapsed>beat)&&(dirty||elapsed>=32)){
    if(!dirty)dirty=63
    const idle=!reset&&gap<=.03&&elapsed>=32
    lastDraw=counter
    for(let i=0;i<6;i++)age[i]++
    probe.updateMatrixWorld(true)
    const n=reset?6:1
    for(let i=0;i<n;++i){
      const face=reset?i:nextFace()
      age[face]=0
      dirty&=~(1<<face)
      origins[face].copy(probe.position)
      cube.texture.mipmapsAutoUpdate=i===n-1
      renderer.setRenderTarget(cube,face)
      renderer.render(scene,probe.children[face])
    }
    renderer.setRenderTarget(null)
    if(idle)dirty=0
    last.copy(probe.position)
    lastSun.copy(light);lastDirection.copy(direction)
   }
   counter++
   uniforms.hasRear.value=cockpit?1:0
   // Build the rear-window meshes and compile the mirror pass behind the
   // loading screen. A first switch at speed must not pay that cost.
   if(!drawWindow||cockpit&&(reset||!wasInside||counter%mirrorBeat===0)){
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
   wasInside=cockpit
 }
}

