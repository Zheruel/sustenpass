import * as T from 'three'
import {ALLOY,MIRROR} from './model.js'

// All three mirrors share one road view. The bodywork is close enough
// that the viewpoint matters, so give each mirror its own foreground.
// Relative to the body, x is to the right and +z looks back along the car.
export function mirrorView(side){
 return side?{x:.919*side,y:.904,z:-.318,left:-.285-.081*side,right:.285-.081*side,bottom:-.221,top:.116}
            :{x:0,y:1.079,z:-.833,left:-.228,right:.228,bottom:-.054,top:.061}
}
// Background lens covers slopes ±8/15 horizontally and ±1/5 vertically.
export const rearLens={angle:Math.atan(.2)*360/Math.PI,aspect:8/3}
export function mirrorRay(side){
 const {left:l,right:r,bottom:b,top:t}=mirrorView(side)
 const lit=n=>n.toFixed(5)
 const x=side?lit((l+r)*.5)+'*s':'0.'
 return `vec2(${x},${lit((b+t)*.5)})+st*vec2(${lit(r-l)},${lit(t-b)})`
}

// Reuse the production vertex buffers. Clip the *triangles* to a loose
// mirror frustum just once, leaving room for flex in the wing and for dents.
export function mirrorSubset(source,side){
 const result=new T.BufferGeometry(),indices=[],tri=source.index.array
 const {position:p,kind}=source.attributes
 const v=mirrorView(side),mask=new Uint8Array(p.count)
 for(const [key,attr] of Object.entries(source.attributes))result.setAttribute(key,attr)
 for(let i=0;i<p.count;i++){
   const z=p.getZ(i),k=kind.getX(i)
   if(k===MIRROR||z<(side?-.28:.56)||(!side&&k===ALLOY&&z<1.53)){
     // The thin heater wires alias at mirror resolution.
     mask[i]=16;continue
   }
   const dx=v.x-p.getX(i),dy=p.getY(i)-v.y,dz=z-v.z
   mask[i]=(dx<v.left*dz-.032?1:dx>v.right*dz+.032?2:0)|
           (dy<v.bottom*dz-.032?4:dy>v.top*dz+.032?8:0)
 }
 for(let i=0;i<tri.length;i+=3){
   const a=tri[i],b=tri[i+1],c=tri[i+2]
   if(!(mask[a]&mask[b]&mask[c]))indices.push(a,b,c)
 }
 result.setIndex(indices)
 return result
}

export function mirrorForeground(stage,target){
 const render=stage.renderer,colour=new T.Color(),look=new T.Vector3(),saved=new T.Vector4()
 const frustum=new T.Frustum(),clip=new T.Matrix4(),pane=new T.Sphere()
 // The mirror atlas uses alpha as coverage. It must not inherit the
 // negative motion tag or project the driver's screen into the rear view.
 // Keep the live paint, damage and wing flex uniforms shared with the GT3.
 const materials=new Map()
 function foreground(source){
  if(!materials.has(source)){
   const {vertexShader,fragmentShader,side,uniforms}=source
   materials.set(source,new T.ShaderMaterial({vertexShader,fragmentShader,side,
    defines:{MIRROR_FOREGROUND:1},uniforms:{...uniforms,screenWeight:{value:0}}}))
  }
  return materials.get(source)
 }
 const panes=[0,-1,1].map(side=>{
   const scene=new T.Scene(),v=mirrorView(side)
   const cam=new T.PerspectiveCamera(),near=.038,far=5
   cam.projectionMatrix.makePerspective(v.left*near,v.right*near,v.top*near,v.bottom*near,near,far)
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   const parts=(side?['body']:['body','seats']).map(name=>{
     const source=stage.body.getObjectByName(name)
     const mesh=new T.Mesh(mirrorSubset(source.geometry,side),foreground(source.material))
     mesh.matrixAutoUpdate=false
     scene.add(mesh)
     return [mesh,source]
   })
   const viewport=new T.Vector4(side<0?0:side>0?768:256,0,side?256:512,144)
   return ()=>{
     const pose=stage.body.matrixWorld
     pane.center.set(side*.915,side?.904:1.11,side?-.318:-.375).applyMatrix4(pose)
     pane.radius=side?.114:.126
     if(!frustum.intersectsSphere(pane))return
     cam.position.set(v.x,v.y,v.z).applyMatrix4(pose)
     cam.up.set(0,1,0).transformDirection(pose)
     cam.lookAt(look.set(v.x,v.y,v.z+4).applyMatrix4(pose))
     for(const [mesh,source] of parts)mesh.matrix.copy(source.matrixWorld)
     render.setViewport(viewport)
     render.render(scene,cam)
   }
 })
 return ()=>{
   const clear=render.autoClear,alpha=render.getClearAlpha(),{nearMirror}=stage.reflections
   const eye=stage.camera
   eye.updateMatrixWorld()
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
   render.getClearColor(colour)
   render.getViewport(saved)
   // Do not bind a texture currently being drawn, even for a non-mirror
   // fragment of the common paint shader.
   nearMirror.value=null
   render.autoClear=false
   render.setRenderTarget(target)
   render.setClearColor(0,0)
   try{
     render.clear(true,true,false)
     for(const draw of panes)draw()
   }finally{
     render.setClearColor(colour,alpha)
     render.setViewport(saved)
     render.autoClear=clear
     nearMirror.value=target.texture
     render.setRenderTarget(null)
   }
 }
}
