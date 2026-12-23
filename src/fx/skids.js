import * as T from 'three'

/** Rubber on the road. A ring of short pieces, each joined to the last. */
const FIELDS=[['a',4],['b',4],['across',4],['mark',4]]
export class Skids{
 constructor(stage,common,uniforms,count=2600){
  this.count=count;this.head=0;this.fresh=0;this.total=0
  const g=this.geometry=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  g.setIndex([0,2,1,1,2,3])
  this.at=FIELDS.map(([name,n])=>{const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a})
  g.instanceCount=0
  const material=new T.ShaderMaterial({uniforms:{...stage.u,...uniforms},transparent:true,depthWrite:false,side:T.DoubleSide,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
   // a and b: the middle of the tyre and how dark. across: half its width
   // to the right at both ends. mark: metres rolled, born, kind, width.
   vertexShader:`attribute vec4 a,b,across,mark;uniform float clock;varying vec2 q;varying float vDark,vKind,vFar;varying vec3 vP;
   void main(){
    float e=position.y,lift=length(cameraPosition-a.xyz);
    vec4 c=mix(a,b,e);vec2 side=mix(across.xy,across.zw,e);
    vec3 p=c.xyz+vec3(side.x,0.,side.y)*position.x*mark.w;
    p.y+=.004+min(.05,lift*.0007);
    q=vec2(position.x,mark.x+e*distance(a.xyz,b.xyz));
    vKind=mark.z;vP=p;vFar=lift;
    vDark=c.w*(1.-smoothstep(150.,230.,lift))*(1.-smoothstep(420.,600.,clock-mark.y))*step(mark.y,clock+.05);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
   fragmentShader:common+`varying vec2 q;varying float vDark,vKind,vFar;varying vec3 vP;
   void main(){
    float x=abs(q.x),near=1.-smoothstep(14.,55.,vFar);
    float edge=1.-smoothstep(.80,1.,x);
    // The shoulders of a sliding tyre press hardest.
    float ribs=mix(.86,.70+.30*smoothstep(.1,.4,abs(fract(q.x*2.9+.5)-.5)*2.),near);
    float press=.72+.42*smoothstep(.35,.85,x);
    float stone=mix(.8,.45+.75*noise(floor(vP.xz*170.)),near*.75);
    float drift=.72+.42*fb(vec2(q.x*2.2+7.,q.y*.9));
    float k=sat(vDark*edge*ribs*press*stone*drift);
    vec3 ink=vec3(.075,.077,.084);
    if(vKind>.5){ink=mix(vec3(.27,.235,.18),vec3(.72,.77,.83),step(1.5,vKind));k*=.8;ink*=mix(.62,1.05,shadeAt(vP,vec3(0.,1.,0.)));}
    if(k<.01)discard;
    gl_FragColor=vec4(ink*exposure,k*.86);
   }`})
  this.mesh=new T.Mesh(g,material)
  this.mesh.frustumCulled=false;this.mesh.renderOrder=2.5;this.mesh.matrixAutoUpdate=false
  this.last=new Map()
 }
 /** Tell where a tyre touches. dark 0 lifts the pen. */
 touch(key,x,y,z,rx,rz,width,dark,clock,kind=0){
  let l=this.last.get(key)
  if(!l)this.last.set(key,l={on:false,roll:0})
  if(dark<.03){l.on=false;return}
  if(!l.on){Object.assign(l,{on:true,x,y,z,rx,rz,dark:0,slot:-1,kind});return}
  const d=Math.hypot(x-l.x,z-l.z)
  if(d>6){l.on=false;return}
  const [a,b,s,m]=this.at
  // Stretch the open piece until it is long enough, then start another.
  if(l.slot<0){
   l.slot=this.head;this.head=(this.head+1)%this.count;this.total++
   const i=l.slot*4
   a.array.set([l.x,l.y,l.z,l.dark],i);s.array[i]=l.rx;s.array[i+1]=l.rz;m.array.set([l.roll,clock,kind,width],i)
  }
  const i=l.slot*4
  b.array.set([x,y,z,dark],i);s.array[i+2]=rx;s.array[i+3]=rz
  this.dirty(l.slot)
  if(d>.42||kind!==l.kind){Object.assign(l,{x,y,z,rx,rz,dark,slot:-1,kind});l.roll=(l.roll+d)%64}
 }
 dirty(slot){(this.changed||=new Set()).add(slot)}
 lift(){for(const l of this.last.values())l.on=false}
 flush(){
  if(!this.changed?.size)return
  for(const at of this.at){at.clearUpdateRanges();if(this.changed.size<48)for(const s of this.changed)at.addUpdateRange(s*4,4);at.needsUpdate=true}
  this.changed.clear();this.geometry.instanceCount=Math.min(this.count,this.total)
 }
}
