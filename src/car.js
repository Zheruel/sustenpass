import * as T from 'three'
import {Kit,canvasTexture,sides} from './model.js'
import {wheel,wheelIndex} from './coach/wheels.js'
import {wipers} from './coach/wipers.js'
import {cockpit} from './cockpit.js'
import {spill} from './fx/lights.js'
import {finish,pigment,SHARK} from './finish.js'
import {coachwork} from './coach/index.js'
import {insignia} from './coach/identity.js'
import {part,uncrate} from './coach/packed.js'
import {lean} from './coach/lean.js'
import {smooth} from './route.js'
import {PIPE_AT} from './coach/diffuser.js'

// Short-range contact and larger aperture visibility are traced offline against
// this entire assembly by tools/visibility.cpp. Animated parts use their own
// occluder sets to keep stationary shadows off rotating tyres and steering.
function applyVisibility(scaffold,transfer){
 const meshes=[]
 let count=0
 scaffold.traverse(o=>{
    if(!o.isMesh||!o.geometry.attributes.kind)return
    count+=o.geometry.attributes.kind.count
    meshes.push(o.geometry)
 })
 const valid=transfer&&new Uint32Array(transfer,0,1)[0]===count
 let offset=4
 for(const geom of meshes){
   const n=2*geom.attributes.kind.count
   const bytes=valid?new Uint8Array(transfer,offset,n):new Uint8Array(n).fill(255)
   geom.setAttribute('ambient',new T.BufferAttribute(bytes,2,true))
   offset+=n
 }
}
export function makeCar(stage,transfer=null,packed=null){
 const root=new T.Group(),body=new T.Group(),ext=new T.Group(),scaffold=new T.Group()
 root.add(scaffold)
 scaffold.position.z=-.191
 scaffold.add(body)
 body.add(ext)
 stage?.scene.add(root)
 const materials=stage?finish(stage):{opaque:new T.MeshBasicMaterial(),glass:new T.MeshBasicMaterial()}
 let panel,glass
 if(packed){
    materials.opaque.userData.parts=materials.glass.userData.parts=uncrate(packed)
 }else{
    panel=new Kit();glass=new Kit()
    coachwork(panel,glass,null,stage)
 }
 if(stage)insignia(ext,stage)
 part(ext,'body',materials.opaque,()=>panel.geom())
 const panes=part(ext,'glass',materials.glass,()=>glass.geom(),false)
 // Smoke stops at what lies deepest in the picture, and that is the cabin
 // behind the window. While there is smoke the panes count as solid, seen
 // from outside, or it would hang between the seats.
 const seal=new T.Mesh(panes.geometry,new T.ShaderMaterial({colorWrite:false,side:T.DoubleSide,transparent:true,
  vertexShader:'attribute float kind;void main(){gl_Position=abs(kind-5.)<.5?projectionMatrix*modelViewMatrix*vec4(position,1.):vec4(3.,3.,3.,1.);}',
  fragmentShader:'void main(){gl_FragColor=vec4(0.);}'}))
 seal.renderOrder=30;seal.visible=false
 // Not in the workshop: there it would be baked as a second set of panes.
 if(packed){ext.add(seal);(stage.warm||=[]).push(on=>seal.visible=on)}
 if(stage?.rivalData){
  // The shadow of the car is that of a rival's body: a fifth of the
  // triangles, and nobody can tell.
  const take=uncrate(stage.rivalData),shape=take('body1'),cast=new T.Mesh(shape,materials.opaque)
  stage.rivalParts=n=>n==='body1'?shape:take(n)
  cast.name='shadow';cast.layers.set(1);ext.add(cast);ext.getObjectByName('body').layers.disable(1)
 }
 const interior=cockpit(stage,body,materials.opaque)
 const wheels=sides.flatMap(s=>[wheel(scaffold,materials.opaque,true,s),wheel(scaffold,materials.opaque,false,s)])
 if(!stage)return {scaffold,interior,wheels}
 if(!packed)applyVisibility(scaffold,transfer)
 else{
   delete materials.opaque.userData.parts
   delete materials.glass.userData.parts
 }
 const ao=canvasTexture(256,512,(ctx,w,h)=>{
   const p=ctx.createImageData(w,h)
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const x=Math.abs((i+.5-w/2)/w*3.2),z=(j+.5-h/2)/h*5.82
     const d=Math.hypot(Math.max(0,x-.58),Math.max(0,Math.abs(z)-1.78))
     const broad=(1.-smooth(.032,.72,d))*(1-.18*smooth(.94,2.4,Math.abs(z)))
     const tyre=Math.hypot(x-.78,Math.min(Math.abs(z+1.296),Math.abs(z-1.161)))
     p.data[(j*w+i)*4+3]=255*Math.min(.97,.71*broad+.36*(1-smooth(.065,.31,tyre))+.13*(1-smooth(.22,.63,tyre)))
   }
   ctx.putImageData(p,0,0)
 })
 const contact=new T.Mesh(new T.PlaneGeometry(3.2,5.82),new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
 contact.rotation.x=-Math.PI*.5;contact.position.y=.023
 contact.renderOrder=2
 scaffold.add(contact)
 const glow=spill(stage,materials.uniforms.braking,materials.uniforms.backing);glow.material.uniforms.front.value=0;scaffold.add(glow);(stage.warm||=[]).push(on=>glow.visible=on)
 // What other cars are made of. See rivals.js.
 stage.kit={uniforms:materials.uniforms,vertexShader:materials.vertexShader,fragmentShader:materials.fragmentShader,contact}
 const {uniforms}=materials,hubs=scaffold.children.slice(1,5).map(o=>[o,o.position.y,wheelIndex(o.position.z<0,o.position.x)])
 /** The dents of the physics, in the space of the drawing. */
 let dented=''
 function dents(c){
  const d=c.playback?c.tape?.damage?.at(c.time):c.damage;if(!d)return
  const id=c.playback?'t'+d.dents.length+d.level+d.rubs:d.serial;if(id===dented)return;dented=id
  uniforms.dents.value=d.dents.length;uniforms.rubs.value.set(...d.rubs)
  d.dents.forEach((q,i)=>{uniforms.dentA.value[i].set(q.r,q.h,.191-q.f,q.size);uniforms.dentB.value[i].set(-q.dr,-q.dh,q.df,q.deep)})
 }
 wipers(ext,materials.opaque)
 let then=NaN,ember=0
 // From where one drives, a pixel covers several millimetres of car. What is
 // smaller goes: see lean.js. Near cameras and large pictures get it all.
 const forms=[]
 if(packed){
  // Rims have their own speed-dependent index ranges. Reducing their
  // triangles here would move the boundary between the disc and spokes.
  const fine=new Set([1,4,5,6,7,8,10,18,20,21,41,42,44,46])
  for(const [name,size] of [['body',.006],['dashboard',.02],['seats',.022],['front brake',.003],['rear brake',.003]])scaffold.traverse(m=>{
   if(m.name!==name||!m.isMesh)return
   const g=m.geometry,full=g.index;forms.push([g,full,lean(g,k=>name==='body'&&fine.has(k)||k===23?0:name==='body'&&k===45?.003:size)])})
 }
 let small=false
 const eyeAt=new T.Vector3()
 // The mouths of the two pipes, left then right, in the space of car.body:
 // metres, x right, y up, z to the rear. Use body.localToWorld for the world.
 const pipes=sides.map(s=>({position:new T.Vector3(s*PIPE_AT.x,PIPE_AT.y,PIPE_AT.z).multiplyScalar(.001),direction:new T.Vector3(0,-.035,1).normalize(),radius:PIPE_AT.inner*.001}))
 return {root,body,ext,materials,pipes,
 /** Body colour as '#rrggbb', at once. metal 0 to 1 is chosen by the colour
  * unless given. Nothing brings back Shark Blue. */
 paint(hex=SHARK,metal){const p=pigment(hex||SHARK,hex===SHARK||!hex?.055:metal);uniforms.paint.value.copy(p.paint);uniforms.flake.value=p.flake},
 /** Colour of the forged wheels. */
 rims(hex){if(hex)uniforms.rim.value.copy(pigment(hex).paint);else uniforms.rim.value.set(.0205,.0212,.0232)},
 /** Number plates, up to about 14 characters. */
 plate(text='BE · 911 992'){ext.userData.plate(String(text).toUpperCase().slice(0,16))},
 update(c,mode){
  interior(c,mode)
  materials.uniforms.glassFade.value=mode===2?0:1
  scaffold.children.slice(1,5).forEach(w=>w.visible=mode===0)
  root.position.set(c.x,c.y+.004,c.z)
  root.rotation.set(c.grade,-Math.PI/2-c.yaw,c.bank,'YXZ')
  // No shadow of contact under a car that flies or lies on its side.
  const off=Math.max(Math.abs(c.bank),Math.abs(c.grade),(c.hop||0)*2);contact.visible=off<.7;contact.material.opacity=1-smooth(.35,.7,off)
  dents(c)
  const dt=Math.abs(c.time-then)<.2?c.time-then:NaN
  then=c.time
  // Soot creeps out of the pipes over some twenty kilometres. A bang lights
  // them from inside, hard work at high revs leaves a dull glow behind.
  if(dt>0){
   uniforms.soot.value+=(1-uniforms.soot.value)*Math.abs(c.u)*dt/14000
   const work=smooth(6200,8800,c.rpm)*smooth(.6,1,c.throttle||0);ember+=(work-ember)*(1-Math.exp(-dt*(work>ember?.35:.5)))
   const g=uniforms.pipeGlow.value,pop=Math.min(1,Math.max(0,c.pop||0));g.x=pop>g.x?pop:g.x*Math.exp(-dt*22);g.y=ember
  }
  const cam=stage.camera,span=eyeAt.copy(cam.position).sub(root.position).length()*2*Math.tan(cam.fov*Math.PI/360)/stage.renderer.domElement.height
  // Film, photo and garage look closely, so only driving takes the short list.
  const plain=mode===0&&!this.keep&&(window.susten?.game?.state??'drive')==='drive'&&span>(small?.0030:.0034)
  if(plain!==small){small=plain;for(const [g,full,less] of forms)g.setIndex(small?less:full)}
  seal.visible=mode===0&&!!stage.fx?.active
  // Millimetres at the ends of the wing: weight of the air, and its unrest.
  const wind=c.u*c.u/6400,rough=.3+(c.rough||0)*2+Math.min(1,Math.abs(c.jolt||0))
  uniforms.wingLoad.value.set(.0075*Math.min(1.3,wind),.0011*Math.min(1,wind*1.6)*rough*Math.sin(c.time*83)*Math.sin(c.time*31+.7))
  body.rotation.set(c.pitch,0,c.roll)
  body.position.y=c.bob
  for(const [o,y,i] of hubs)o.position.y=y+c.susp[i]
  materials.uniforms.roadUp.value.set(0,1,0).applyQuaternion(root.quaternion)
  wheels.forEach(fn=>fn(c))
  materials.uniforms.braking.value=smooth(.03,.24,c.brake)
  materials.uniforms.backing.value=c.gear===0?1:0
  glow.visible=mode===0&&stage.u.shade.value>.02
 }}
}
