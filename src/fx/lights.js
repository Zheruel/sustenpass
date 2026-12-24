import * as T from 'three'
import {pos} from '../graphics.js'

/** What shines after sunset besides the player's own headlamps: the street
 * lamps of Gadmen, and what other cars throw on the road. */
export const streetLight=`
  uniform vec3 streetLamps[8];
  uniform int lampCount;
  vec3 streetGlow(vec3 p){
    float sum=0.;
    for(int i=0;i<lampCount;i++){
      vec3 d=p-streetLamps[i];
      float l=dot(d,d);
      // The shade of the lamp cuts off what is above it.
      sum+=smoothstep(.35,-1.6,d.y)*smoothstep(700.,60.,l)*(.35+.65*sat(-d.y/sqrt(l+.01)))/(1.+l*.045);
    }
    return vec3(3.3,2.75,2.0)*sum;
  }`
const STATIONS=[276,315,351,387,423,459,495,530]
/** Lamp heads as signage.js puts them up. */
const heads=road=>STATIONS.map(s=>{
 const p=road.at(s),side=s===351||s===387||s===423||s===530?1:-1
 return new T.Vector3(...pos(p,(p.width+(side<0||s===387||s===423?1.23:.826))*side-side*.65,5.76))
})
export class StreetLamps{
 constructor(stage){
  this.stage=stage
  const {u}=stage,at=heads(stage.road)
  u.streetLamps={value:at};u.lampCount={value:0}
  this.middle=at[3].clone().lerp(at[4],.5)
  const p=[],q=[],ix=[]
  for(const l of at){const n=p.length/3;for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){p.push(l.x,l.y-.12,l.z);q.push(a,b)}ix.push(n,n+1,n+2,n+2,n+1,n+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(q,2));g.setIndex(ix)
  this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{nightfall:u.nightfall},
   vertexShader:`varying vec2 q;void main(){q=uv;vec3 to=cameraPosition-position;float d=length(to);vec4 v=viewMatrix*vec4(position+to/d*.35,1.);v.xy+=uv*max(.62,d*.004);gl_Position=projectionMatrix*v;}`,
   fragmentShader:`uniform float nightfall;varying vec2 q;void main(){float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(vec3(1.35,1.02,.62)*(1.6*exp(-r*46.)+.24*(exp(-r*5.)-.0067))*nightfall,1.);}`}))
  this.mesh.frustumCulled=false;this.mesh.renderOrder=22;this.mesh.visible=false
  stage.scene.add(this.mesh)
 }
 update(){
  const {u,camera}=this.stage,on=u.nightfall.value>.03&&camera.position.distanceToSquared(this.middle)<810000
  this.mesh.visible=on;u.lampCount.value=on?8:0
 }
}

/** Light on the road around a car: white in front, red behind. Lies in the
 * car's own frame, so it follows gradient and banking. */
let sheet
export function spill(stage,brake,backing){
 if(!sheet){
  const p=[],q=[],ix=[]
  for(const [z0,z1,w,kind] of [[-2.2,-24,3.3,0],[2.1,6.2,2.0,1]])for(let i=0;i<8;i++){
   const n=p.length/3
   for(const [x,f] of [[-1,i/8],[1,i/8],[-1,(i+1)/8],[1,(i+1)/8]]){p.push(x*w*(kind?1:.5+.75*f),.045+(kind?0:f*.05),z0+(z1-z0)*f);q.push(x,f+2*kind)}
   ix.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  sheet=new T.BufferGeometry();sheet.setAttribute('position',new T.Float32BufferAttribute(p,3));sheet.setAttribute('uv',new T.Float32BufferAttribute(q,2));sheet.setIndex(ix)
 }
 const mesh=new T.Mesh(sheet,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
  uniforms:{nightfall:stage.u.nightfall,shade:stage.u.shade,brake,backing,front:{value:1}},
  vertexShader:`varying vec2 q;varying float far;void main(){q=uv;vec4 p=viewMatrix*modelMatrix*vec4(position,1.);far=length(p.xyz);gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float nightfall,shade,brake,backing,front;varying vec2 q;varying float far;
  void main(){
   float dark=max(nightfall,shade*.8);vec3 c;
   if(q.y>1.5){
    float f=q.y-2.,s=1.-q.x*q.x;
    float bounce=(1.-f)*(1.-f)*smoothstep(0.,.30,f)*s*s;
    float cones=exp(-7.*pow(abs(abs(q.x)-.27),2.));
    c=(vec3(.097,.004,.002)*brake*(1.-f)+vec3(.142,.153,.161)*backing*cones)*bounce;
   }
   else{float s=q.x*q.x;c=vec3(.17,.18,.20)*front*smoothstep(0.,.16,q.y)*pow(1.-q.y,1.4)*(1.-s)*(1.-s*.5);}
   gl_FragColor=vec4(c*dark*smoothstep(420.,200.,far),1.);
  }`}))
 mesh.renderOrder=1
 return mesh
}
