import * as T from 'three'
import {Kit,tau} from '../model.js'

// Dimensions in mm, measured from the centre of the printed scale. Both
// the tachometer and Sport Chrono have a real pointer above the dial.
function mechanism(chrono){
 const kit=new Kit()
 const steel=[.542,.553,.581],dark=[.137,.142,.155],white=[1,.939,.618]
 const brass=[.967,.733,.081],length=chrono?21.69:42.61,cap=chrono?2.54:4.27
 const tip=chrono?1.31:1.75,tail=chrono?4.65:7.23
 const sections=[[-tail,.23],[-tail+.96,tip*.736],[-tail+1.86,tip*.712],[0,tip*.744],[length-1.42,tip*.537],[length,tip*.469]]
 const end=(i,s,z)=>[sections[i][0],sections[i][1]*s,z]
 for(let i=1;i<sections.length;i++){
  const j=i-1
  kit.quad(0,steel,end(j,-1,1.26),end(i,-1,1.26),end(i,1,1.26),end(j,1,1.26))
  for(const s of [-1,1])kit.quad(0,dark,end(j,s,.44),end(i,s,.44),end(i,s,1.26),end(j,s,1.26))
  if(j===0)continue
  const side=(k,z,s)=>[sections[k][0],s*sections[k][1]*.615,z]
  kit.quad(1,brass,side(j,1.31,-1),side(i,1.31,-1),side(i,1.31,1),side(j,1.31,1))
  kit.quad(1,white,side(j,1.34,.33),side(i,1.34,.33),side(i,1.34,.71),side(j,1.34,.71))
 }
 const rings=[[.006,.01],[.732,.01],[.87,.122],[.89,.422],[1,.47],[1,.588],[.917,.703],[.878,.711],[.008,.733]]
 kit.patch(2,steel,38,rings.length-1,(u,v)=>{
  const [radius,d]=rings[Math.round(v*(rings.length-1))]
  return [cap*radius*Math.cos(u*tau),cap*radius*Math.sin(u*tau),cap*d]
 })
 const geometry=kit.geom()
 geometry.scale(.001,.001,.001)
 return geometry
}

export function pointer(face,stage,chrono=false){
 const shader=new T.ShaderMaterial({
  uniforms:{shade:stage.u.shade},side:T.DoubleSide,
  vertexShader:`
    attribute float kind;
    attribute vec3 color;
    varying float part;
    varying vec3 pigment,n;
    varying vec2 radial;
    void main(){
      pigment=color;
      part=kind;
      n=normalMatrix*normal;
      radial=(modelViewMatrix*vec4(position.xy,0.,0.)).xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float shade;
    varying float part;
    varying vec3 pigment,n;
    varying vec2 radial;
    void main(){
      vec3 dir=normalize(n);
      vec3 rgb=pigment;
      if(part>1.5){
        float a=atan(radial.y,radial.x);
        float glint=cos(2.*a+.9)*.178+sin(5.*a+.5)*.11+.074*cos(9.*a-1.6);
        float rim=abs(dir.z);
        rgb=vec3(.587,.601,.619)+glint+dir.y*.158-.16*(1.-rim);
        rgb+=.264*pow(abs(dot(dir,vec3(.19,.616,.764))),9.);
      }
      if(part<.5||part>1.5)rgb*=1.-.461*shade;
      gl_FragColor=vec4(rgb,-2.);
    }`
 })
 const mesh=new T.Mesh(mechanism(chrono),shader)
 mesh.name=chrono?'chrono seconds hand':'tachometer needle'
 face.add(mesh)
 // Only the shadow lands on the LCD. Keep its axis in the plane of
 // the dial so it stays below the shaft from either seat.
 const arm=face.material.uniforms.arm.value
 arm.z=chrono?.824:.874
 return angle=>{
  mesh.rotation.z=-angle
  arm.set(Math.cos(angle),-Math.sin(angle),arm.z)
 }
}
