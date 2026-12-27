import * as T from 'three'
import {store} from '../play/store.js'
import {clamp} from '../route.js'

// The player's own marks stay on the road from one visit to the next: the
// newest of them, 27 bytes a piece and under 200 kB as text.
const KEPT=5000,SIZE=27,NAME='skids'

/** Rubber on the road. A ring of short pieces, each joined to the last. */
const FIELDS=[['a',4],['b',4],['across',4],['mark',4]]
export class Skids{
 constructor(stage,common,uniforms,count=6400){
  this.count=count;this.head=0;this.fresh=0;this.total=0
  const g=this.geometry=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  g.setIndex([0,2,1,1,2,3])
  this.at=FIELDS.map(([name,n])=>{const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a})
  g.instanceCount=0
  this.own=new Uint8Array(count);this.unsaved=false;this.written=false;this.looked=0;this.savedAt=performance.now()
  // Marks are born on the clock of the tape: a rewind turns that one back,
  // never the clock of smoke and dust. now stamps them, moment is what is shown.
  this.now=0;this.moment={value:1e9}
  const material=new T.ShaderMaterial({uniforms:{...stage.u,...uniforms,moment:this.moment},transparent:true,depthWrite:false,side:T.DoubleSide,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
   // a and b: the middle of the tyre and how dark. across: half its width
   // to the right at both ends. mark: metres rolled, born, kind, width.
   vertexShader:`attribute vec4 a,b,across,mark;uniform float moment;varying vec2 q;varying float vDark,vKind,vFar;varying vec3 vP;
   void main(){
    float e=position.y,lift=length(cameraPosition-a.xyz);
    vec4 c=mix(a,b,e);vec2 side=mix(across.xy,across.zw,e);
    vec3 p=c.xyz+vec3(side.x,0.,side.y)*position.x*mark.w;
    p.y+=.004+min(.05,lift*.0007);
    q=vec2(position.x,mark.x+e*distance(a.xyz,b.xyz));
    vKind=mark.z;vP=p;vFar=lift;
    vDark=c.w*(1.-smoothstep(150.,230.,lift))*step(mark.y,moment+.02);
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
    if(vKind>2.5){
      vec2 cell=vP.xz*32.;
      float seed=noise(floor(cell));
      vec2 d=fract(cell)-.5;
      float radius=length(d*vec2(.83,1.23));
      float grains=(1.-smoothstep(.21,.41,radius))*smoothstep(.58,.8,seed);
      k=vDark*grains*edge*(1.-smoothstep(6.,22.,vFar));
      ink=vec3(.39,.36,.33)*(.83+d.y)*mix(.56,1.,shadeAt(vP,vec3(0.,1.,0.)));
    }
    if(k<.01)discard;
    gl_FragColor=vec4(ink*exposure,k*.86);
   }`})
  this.mesh=new T.Mesh(g,material)
  this.mesh.frustumCulled=false;this.mesh.renderOrder=2.5;this.mesh.matrixAutoUpdate=false
  this.last=new Map()
  this.restore()
  globalThis.addEventListener?.('pagehide',()=>this.save())
  globalThis.document?.addEventListener('visibilitychange',()=>{if(document.hidden)this.save()})
 }
 reset(){
  this.head=this.total=0;this.geometry.instanceCount=0;this.last.clear();this.own.fill(0);this.unsaved=false
 }
 save(){
  // The player has wiped everything remembered: the marks go too.
  if(this.written&&store.get(NAME+'.n')===null){this.reset();this.written=false;return}
  if(!this.unsaved)return
  this.unsaved=false;this.savedAt=performance.now()
  const [a,b,s,m]=this.at.map(v=>v.array),list=[]
  const n=Math.min(this.count,this.total),first=this.total<this.count?0:this.head
  for(let k=n-1;k>=0&&list.length<KEPT;k--){
   const j=(first+k)%this.count
   if(this.own[j]&&Math.max(a[j*4+3],b[j*4+3])>.08)list.push(j*4)
  }
  const bytes=new Uint8Array(list.length*SIZE),view=new DataView(bytes.buffer)
  list.reverse().forEach((i,k)=>{
   const o=k*SIZE
   for(let c=0;c<3;c++){
    view.setInt32(o+c*4,Math.round(a[i+c]*100))
    view.setInt16(o+12+c*2,clamp(Math.round((b[i+c]-a[i+c])*100),-32767,32767))
   }
   for(let c=0;c<4;c++)view.setInt8(o+18+c,Math.round(clamp(s[i+c],-1,1)*127))
   bytes[o+22]=a[i+3]*255;bytes[o+23]=b[i+3]*255
   bytes[o+24]=m[i]*3.9;bytes[o+25]=m[i+2];bytes[o+26]=Math.min(255,Math.round(m[i+3]*500))
  })
  let text=''
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192))
  store.set(NAME,btoa(text));store.set(NAME+'.n',list.length);this.written=true
 }
 restore(){
  let text=''
  try{text=atob(store.get(NAME,'')||'')}catch{return}
  const n=Math.min(Math.floor(text.length/SIZE),this.count)
  if(!n)return
  const bytes=Uint8Array.from(text,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer)
  const [a,b,s,m]=this.at.map(v=>v.array)
  for(let k=0;k<n;k++){
   const o=k*SIZE,i=k*4
   for(let c=0;c<3;c++){a[i+c]=view.getInt32(o+c*4)/100;b[i+c]=a[i+c]+view.getInt16(o+12+c*2)/100}
   for(let c=0;c<4;c++)s[i+c]=view.getInt8(o+18+c)/127
   a[i+3]=bytes[o+22]/255;b[i+3]=bytes[o+23]/255
   // Born before anything a replay could go back to.
   m[i]=bytes[o+24]/3.9;m[i+1]=-1e6;m[i+2]=bytes[o+25];m[i+3]=bytes[o+26]/500
   this.own[k]=1
  }
  this.head=n%this.count;this.total=n;this.written=true
  for(const at of this.at){at.clearUpdateRanges();at.needsUpdate=true}
  this.geometry.instanceCount=n
 }
 /** Rewound to time t: what was driven after it never happened. */
 back(t){
  const [a,b,,m]=this.at.map(v=>v.array),n=Math.min(this.count,this.total)
  for(let k=0;k<n;k++){
   const i=k*4
   if(m[i+1]<=t||!(a[i+3]||b[i+3]))continue
   a[i+3]=b[i+3]=0;this.dirty(k);if(this.own[k])this.unsaved=true
  }
  this.lift()
 }
 /** Tell where a tyre touches. dark 0 lifts the pen. */
 touch(key,x,y,z,rx,rz,width,dark,kind=0){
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
   this.own[l.slot]=+(key>=0&&key<4)
   const i=l.slot*4
   a.array.set([l.x,l.y,l.z,l.dark],i);s.array[i]=l.rx;s.array[i+1]=l.rz;m.array.set([l.roll,this.now,kind,width],i)
  }
  const i=l.slot*4
  b.array.set([x,y,z,dark],i);s.array[i+2]=rx;s.array[i+3]=rz
  this.dirty(l.slot);if(this.own[l.slot])this.unsaved=true
  if(d>.42||kind!==l.kind){Object.assign(l,{x,y,z,rx,rz,dark,slot:-1,kind});l.roll=(l.roll+d)%64}
 }
 grit(x,y,z,rx,rz,own){
  const slot=this.head,i=slot*4,[a,b,s,m]=this.at
  this.head=(slot+1)%this.count;this.total++
  this.own[slot]=+!!own;if(own)this.unsaved=true
  a.array.set([x-rz*.13,y,z+rx*.13,.95],i)
  b.array.set([x+rz*.13,y,z-rx*.13,.95],i)
  s.array.set([rx,rz,rx,rz],i);m.array.set([0,this.now,3,.18],i)
  this.dirty(slot)
 }
 dirty(slot){(this.changed||=new Set()).add(slot)}
 lift(){for(const l of this.last.values())l.on=false}
 flush(){
  const now=performance.now()
  if(now-this.looked>1000){
   this.looked=now
   if(now-this.savedAt>12000)(globalThis.requestIdleCallback||setTimeout)(()=>this.save(),{timeout:2000})
  }
  if(!this.changed?.size)return
  for(const at of this.at){at.clearUpdateRanges();if(this.changed.size<48)for(const s of this.changed)at.addUpdateRange(s*4,4);at.needsUpdate=true}
  this.changed.clear();this.geometry.instanceCount=Math.min(this.count,this.total)
 }
}
