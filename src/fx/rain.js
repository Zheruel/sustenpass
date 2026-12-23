import * as T from 'three'
import {common} from '../graphics.js'
/** Falling rain. A box of drops goes with the eye and wraps around, and each
 * is drawn as long as the shutter was open. Under trees, roofs and rock
 * there is none: the map of heights knows. */
const N=5200,BOX=[26,15,26]
export class Rain{
 constructor(stage){
  this.stage=stage;const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
  const a=new Float32Array(N*4);for(let i=0;i<a.length;i++)a[i]=Math.random();g.setAttribute('seed',new T.InstancedBufferAttribute(a,4));g.instanceCount=N
  this.u={...stage.u,above:stage.optics.u.above,aboveAt:stage.optics.u.aboveAt,go:{value:new T.Vector3()},pixel:{value:.001},time:{value:0}}
  this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:common+`
   attribute vec4 seed;uniform sampler2D above;uniform vec4 aboveAt;uniform vec3 go;uniform float pixel,time;varying float vA;varying vec2 vQ;
   void main(){
    vec3 box=vec3(${BOX.map(x=>x.toFixed(1))}),fall=vec3(1.6,-8.4-2.4*seed.w,.8);
    vec3 p=mod(seed.xyz*box+fall*time-cameraPosition,box)-box*.5;
    float d=length(p);vec3 at=cameraPosition+p;
    vec3 way=(fall-go)*.021;float len=length(way);
    vec3 side=normalize(cross(way,p));float w=max(.0016+.0014*seed.w,d*pixel*.55);
    float roof=textureLod(above,.5+(at.xz-aboveAt.xy)*aboveAt.w,0.).r+aboveAt.z;
    vA=rain*smoothstep(.7,1.6,d)*(1.-smoothstep(9.,13.,d))*step(roof,at.y+.4)*(.0022/w)*(.35+.65*seed.w)/(1.+len*.8);
    vQ=vec2(position.x,position.y);
    vec3 q=at+way*(position.y-.5)+side*w*position.x;
    gl_Position=vA<.004?vec4(3.,3.,3.,1.):projectionMatrix*viewMatrix*vec4(q,1.);
   }`,
   fragmentShader:common+`varying float vA;varying vec2 vQ;
   void main(){float a=(1.-vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.7,vQ.y);gl_FragColor=vec4(skyTone(.6)*1.75*exposure,a*vA*1.05);}`}))
  this.mesh.frustumCulled=false;this.mesh.renderOrder=31;this.mesh.visible=false;stage.scene.add(this.mesh)
  ;(stage.warm||=[]).push(on=>this.mesh.visible=on);this.was=new T.Vector3()
 }
 update(dt){
  const {stage,u,was}=this,p=stage.camera.position,on=stage.u.rain.value>.02;this.mesh.visible=on
  if(on&&dt>0){u.time.value+=dt;if(was.distanceToSquared(p)<25)u.go.value.copy(p).sub(was).divideScalar(dt);else u.go.value.set(0,0,0)}
  was.copy(p);u.pixel.value=2*Math.tan(stage.camera.fov*Math.PI/360)/stage.renderer.domElement.height
 }
}
