import * as T from 'three'
import {common} from '../graphics.js'
import {Shape} from '../stock.js'

// What is in the air: paragliders in the thermals, eagles and
// flocks of choughs. Colour channel: x surface, y and z free.
const CLOTH=0,CORE=1,ROPE=2,PILOT=3,BIRD=4
const vertex=`
 attribute vec3 color;attribute vec3 iA,iB;attribute vec4 iC;uniform float t;
 varying vec3 vP,vN,vL,vA,vB;varying vec4 vC;varying vec2 vUV;varying float vKind;
 void main(){
  vec3 p=position,n=normal;vKind=color.x;vA=iA;vB=iB;vC=iC;vUV=color.yz;vL=position;
  #ifdef FLOCK
  // iC: phase, circle, height, speed. Birds turn round a point that drifts.
  float a=t*iC.w/iC.y+iC.x*6.283,r=iC.y*(1.+.22*sin(t*.13+iC.x*9.));
  float beat=iA.x>.5?.12*sin(t*1.3+iC.x*30.)+.28*max(0.,sin(t*.31+iC.x*20.)-.8)*sin(t*9.):.5*sin(t*13.+iC.x*50.)*smoothstep(-.3,.4,sin(t*.9+iC.x*17.));
  float w=abs(p.x);p.y+=w*(.1+beat)+w*w*.08*beat;n=normalize(vec3(-sign(p.x)*beat,1.,0.));
  float bank=iA.x>.5?.38:.3;float cb=cos(bank),sb=sin(bank);p=vec3(cb*p.x-sb*p.y,sb*p.x+cb*p.y,p.z);
  float ca=cos(a),sa=sin(a);p=vec3(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z)*iA.y;n=vec3(ca*n.x,n.y,-sa*n.x);
  p+=vec3(cos(a)*r,iC.z+7.*sin(t*.21+iC.x*11.),-sin(a)*r);
  #endif
  mat4 m=modelMatrix*instanceMatrix;vec4 q=m*vec4(p,1.);
  vP=q.xyz;vN=mat3(m)*n;gl_Position=projectionMatrix*viewMatrix*q;
 }`
const fragment=common+`
 varying vec3 vP,vN,vL,vA,vB;varying vec4 vC;varying vec2 vUV;varying float vKind;
 void main(){
  vec3 n=normalize(vN),e=normalize(cameraPosition-vP),base=vec3(.2);float d=length(cameraPosition-vP),through=0.,own=0.;
  bool back=dot(n,e)<0.;if(back)n=-n;
  if(vKind<.5){
   float cell=fract(vUV.x*26.);base=mix(vA,vB,step(.28,abs(vUV.x-.5)*1.4-.18*vUV.y));base=mix(base,vec3(.93),step(.82,vUV.y)*.8);
   base*=.82+.18*smoothstep(0.,.2,min(cell,1.-cell));through=.55;
  }else if(vKind<1.5){base=vec3(.42,.26,.13)*(.7+.5*step(.5,fract(vL.y*7.+step(.5,fract((vL.x+vL.z)*4.))*.5)));}
  else if(vKind<2.5)base=vec3(.12);
  else if(vKind<3.5)base=vA*(.7+.4*fb(vL.xy*9.));
  else base=vA.x>.5?mix(vec3(.13,.085,.05),vec3(.34,.24,.13),vUV.y):vec3(.035,.035,.045);
  float vis=cloudShade(vP),nl=dot(n,sun),back_=max(0.,-nl);
  vec3 c=base*sumLight(skyTone(n.y),sunTone()*vis*(max(0.,nl)+through*back_));
  c+=base*vec3(1.5,.86,.42)*own;
  if(vKind<.5)c+=.05*sunTone()*vis*pow(max(0.,dot(reflect(-e,n),sun)),12.);
  gl_FragColor=vec4(fogged(c,vP,d),1.);
 }`
const put=(s,p,n,uv,i,kind)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();const q=g.toNonIndexed(),c=new Float32Array(q.attributes.position.count*3);for(let k=0;k<i.length;k++)c.set([kind,uv[i[k]*2],uv[i[k]*2+1]],k*3);q.setAttribute('color',new T.BufferAttribute(c,3));s.list.push(q)}
function glider(){
 const s=new Shape(),p=[],uv=[],i=[],N=26,M=5
 for(let k=0;k<=N;k++)for(let j=0;j<=M;j++){
  const u=k/N,a=(u-.5)*1.75,v=j/M,ch=2.7*Math.sqrt(1-(2*u-1)**2*.82)
  const lift=.24*Math.sin(Math.PI*Math.sqrt(v))*(1-.5*Math.abs(2*u-1))
  p.push(Math.sin(a)*(5.6+lift),Math.cos(a)*(5.6+lift)+1.1,(v-.38)*ch);uv.push(u,v)
  if(k&&j){const q=k*(M+1)+j,w=q-M-1;i.push(w-1,q-1,w,w,q-1,q)}
 }
 put(s,p,0,uv,i,CLOTH)
 for(const u of [-.72,-.45,-.2,.2,.45,.72])for(const z of [-.55,.7])s.link([ROPE,0,0],[Math.sign(u)*.22,1.25,0],[Math.sin(u)*5.6,Math.cos(u)*5.6+1.1,z*(1.1-.5*Math.abs(u))],.012,.012,3)
 s.ball([PILOT,0,0],.23,.4,.3,0,.95,0);s.ball([PILOT,0,0],.13,.15,.15,0,1.45,-.05);s.link([PILOT,0,0],[0,.75,-.1],[0,.62,-.95],.15,.09)
 return s.geometry()
}
function bird(){
 const s=new Shape(),p=[],uv=[],i=[]
 // Wings as a strip along x, fingers at the tip; -z is forward.
 const half=[[0,-.16,.2],[.25,-.17,.17],[.55,-.2,.13],[.8,-.13,.16],[1,.02,.15]]
 for(const k of [-1,1]){const b=p.length/3;half.forEach(([x,a,c],n)=>{p.push(k*x,0,a,k*x,0,c);uv.push(x,0,x,1);if(n){const q=b+n*2;i.push(q-2,q,q-1,q-1,q,q+1)}})}
 const b=p.length/3;p.push(-.05,0,.15,.05,0,.15,-.12,0,.46,.12,0,.46);uv.push(0,0,0,0,0,1,0,1);i.push(b,b+1,b+2,b+1,b+3,b+2)
 put(s,p,0,uv,i,BIRD);s.ball([BIRD,0,.4],.055,.05,.27,0,-.01,-.03);return s.geometry()
}
export class Aloft{
 constructor(stage){
  this.stage=stage;this.M=new T.Matrix4();this.q=new T.Quaternion();this.e=new T.Euler(0,0,0,'YXZ');this.v=new T.Vector3();this.one=new T.Vector3(1,1,1)
  const land=(x,z)=>Math.max(-1e3,stage.world.land(x,z))
  const make=(g,n,defines,a,b,c)=>{
   g.setAttribute('iA',new T.InstancedBufferAttribute(new Float32Array(a),3));g.setAttribute('iB',new T.InstancedBufferAttribute(new Float32Array(b),3));g.setAttribute('iC',new T.InstancedBufferAttribute(new Float32Array(c),4))
   const m=new T.InstancedMesh(g,new T.ShaderMaterial({uniforms:stage.u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,defines}),n);m.frustumCulled=false;stage.scene.add(m);return m
  }
  // Paragliders circle beside the road, always at a height where they are seen.
  const road=stage.road,p={},spots=[[980,-1,190,140],[5200,1,190,150],[9200,1,190,150],[13500,1,180,140],[1330,-1,150,170],[14860,1,170,210]]
  this.gliders=spots.map(([s,side,off,h],i)=>{const a=road.at(s,p),x=a.x-a.sn*side*off,z=a.z+a.c*side*off;return {x,z,y:Math.max(a.y+h,land(x,z)+70),r:46+13*(i%4),w:(i%2?1:-1)*(8.6+i%3),ph:i*2.1}})
  const bright=[[.62,.07,.05],[.75,.74,.7],[.04,.16,.36],[.72,.38,.05],[.2,.32,.12]],n=this.gliders.length
  this.wings=make(glider(),n,{},this.gliders.flatMap((_,i)=>bright[i%5]),this.gliders.flatMap((_,i)=>bright[(i*2+1)%5===i%5?(i+1)%5:(i*2+1)%5]),this.gliders.flatMap(()=>[0,0,0,0]))
  // Eagles alone, choughs by the dozen near the top.
  const a=[],c=[],at=[]
  const flock=(s,off,h,count,eagle)=>{const q=road.at(s,p),x=q.x-q.sn*off,z=q.z+q.c*off,y=q.y+h;for(let k=0;k<count;k++){at.push([x,y,z]);a.push(eagle?1:0,eagle?1.15:.42,0);c.push((k*.6180339+s*.01)%1,eagle?34+18*k:15+(k*7.3)%22,(k*5.7)%14,eagle?9:7.5+k%4)}}
  for(const s of [700,3300,6200,8800,11000,13800])flock(s,40,55,2,true)
  for(const [s,o,h] of [[10400,25,28],[12300,-20,22],[14900,22,24],[15960,26,17]])flock(s,o,h,16,false)
  this.birds=make(bird(),at.length,{FLOCK:1},a,a,c);at.forEach((o,k)=>this.birds.setMatrixAt(k,this.M.makeTranslation(...o)))
  this.time=0;this.update(0);(stage.alive||=[]).push(dt=>this.update(dt))
 }
 update(dt){
  const t=this.time+=dt,{M,q,e,v,one}=this
  this.gliders.forEach((g,i)=>{
   // Circles that open and close; the wing leans into the turn.
   const k=g.w/g.r,a=t*k+g.ph,r=g.r*(1+.16*Math.sin(t*.07+g.ph)),d=Math.sign(k)
   v.set(g.x+r*Math.cos(a)+30*Math.sin(t*.017+g.ph),g.y+16*Math.sin(t*.05+g.ph*3),g.z+r*Math.sin(a))
   e.set(.05*Math.sin(t*.8+g.ph),-a+(d>0?Math.PI:0),-.42*d);this.wings.setMatrixAt(i,M.compose(v,q.setFromEuler(e),one))
  })
  this.wings.instanceMatrix.needsUpdate=true
 }
}
