import * as T from 'three'
import {basicVertex} from '../graphics.js'
import {clamp,smooth} from '../route.js'
import {closure} from './roadcrew.js'

// What breaks beside the road, and what flies away from it. The physics in
// physics/edges.js decides; this file bends the rail that is drawn, takes the
// broken triangles out of the landscape and lets them fall as loose pieces.
const R=Math.random,spread=()=>R()*2-1,fract=x=>x-Math.floor(x)

/** Remember which triangles run() adds, so that they can be found again. */
export function note(batches,run){
 const from=batches.map(b=>[b.p.length/3,b.indices.length]);run()
 const parts=[]
 batches.forEach((batch,j)=>{const [v0,i0]=from[j],v1=batch.p.length/3;if(v1>v0)parts.push({batch,v0,v1,i0,i1:batch.indices.length})})
 return parts
}
/** The arrays of a batch are on the graphics chip now. */
export const spent=batches=>{for(const b of batches)if(b.host)b.p=b.n=b.uv=b.color=b.indices=[]}

const movers=new Map()
/** The same material for something that moves. */
function moving(material){
 let m=movers.get(material);if(m)return m
 m=new T.ShaderMaterial({uniforms:material.uniforms,fragmentShader:material.fragmentShader,side:T.DoubleSide,defines:material.defines,
  vertexShader:basicVertex.replace('vP=position;','vP=(modelMatrix*vec4(position,1.)).xyz;').replace('vN=normal;','vN=mat3(modelMatrix)*normal;')})
 movers.set(material,m);return m
}
/** A broken stone: a box that lost its corners. */
function rubble(w,h,d){
 const g=new T.BoxGeometry(1,1,1,2,2,2),p=g.attributes.position,n=p.count,col=new Float32Array(n*3),uv=g.attributes.uv,tone=.86+R()*.24,map=new Map()
 for(let i=0;i<n;i++){
  const k=[0,1,2].map(j=>p.array[i*3+j].toFixed(1)).join();let e=map.get(k);if(!e)map.set(k,e=[1-.26*R(),spread()*.09,spread()*.09,spread()*.09])
  const x=p.array[i*3],y=p.array[i*3+1],z=p.array[i*3+2],far=(Math.abs(x)+Math.abs(y)+Math.abs(z))>1.2?e[0]:1
  p.setXYZ(i,(x*far+e[1])*w,(y*far+e[2])*h,(z*far+e[3])*d);uv.setXY(i,uv.getX(i)*w,uv.getY(i)*h);col[i*3]=tone;col[i*3+1]=tone*1.02;col[i*3+2]=tone*1.03
 }
 const flat=g.toNonIndexed();flat.computeVertexNormals();const c=new Float32Array(flat.attributes.position.count*3);for(let i=0;i<c.length;i+=3){c[i]=tone;c[i+1]=tone*1.02;c[i+2]=tone*1.03}
 flat.setAttribute('color',new T.BufferAttribute(c,3));return flat
}
const MOST=90,v3=()=>new T.Vector3(),a=v3(),b=v3(),n=v3(),t=v3(),dq=new T.Quaternion()
class Piece{
 constructor(root,half,at,v,w,round=0){
  this.root=root;this.half=half;this.p=root.position;this.p.copy(at);this.q=root.quaternion;this.v=v;this.w=w;this.round=round
  const [x,y,z]=half;this.I=[(y*y+z*z)/3+.004,(x*x+z*z)/3+.004,(x*x+y*y)/3+.004];this.still=0;this.age=0;this.asleep=false
  this.corners=round?[[0,-1,0]]:[];if(!round)for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])this.corners.push([i*x,j*y,k*z])
 }
 step(h,world){
  this.age+=h;this.v.y-=9.81*h;this.v.multiplyScalar(1-.12*h);this.w.multiplyScalar(1-.5*h)
  this.p.addScaledVector(this.v,h);const w=this.w.length()
  if(w>.001){dq.setFromAxisAngle(a.copy(this.w).divideScalar(w),w*h);this.q.premultiply(dq)}
  for(const c of this.corners){
   if(this.round)a.set(0,-this.round,0);else a.set(...c).applyQuaternion(this.q)
   const x=this.p.x+a.x,z=this.p.z+a.z,y=world.height(x,z);if(y<-1e3)continue
   const pen=y-(this.p.y+a.y);if(pen<=0)continue
   world.normal(x,z,n);this.p.y+=Math.min(pen,.25)*(this.round?1:.5)
   b.copy(this.w).cross(a).add(this.v);const vn=b.dot(n);if(vn>=0)continue
   const bounce=vn<-1?.28:0,ease=d=>{t.copy(a).cross(d);return 1+t.x*t.x/this.I[0]+t.y*t.y/this.I[1]+t.z*t.z/this.I[2]}
   const j=-(1+bounce)*vn/ease(n),push=(d,k)=>{this.v.addScaledVector(d,k);t.copy(a).cross(d);this.w.x+=t.x*k/this.I[0];this.w.y+=t.y*k/this.I[1];this.w.z+=t.z*k/this.I[2]}
   push(n,j);b.addScaledVector(n,-vn);const s=b.length();if(s>.01){const d=b.divideScalar(s).clone();push(d,-Math.min(.62*j,s/ease(d)))}
  }
  const l=this.w.length();if(l>16)this.w.multiplyScalar(16/l)
  this.still=this.v.lengthSq()+.1*this.w.lengthSq()<.10?this.still+h:0
  if(this.still>.5||this.age>14)this.asleep=true
 }
}
export class Wreck{
 constructor(stage){
  this.stage=stage;this.road=stage.road;this.queue=[];this.saved=new Map();this.touched=new Map();this.pieces=[];this.moved=new Map();this.p={};this.closed=[]
  ;(stage.alive||=[]).push(dt=>this.update(dt))
  // One of everything for the first picture, so that no crash has to wait.
  const g=rubble(.1,.1,.1),show=[0,1,6,7,9,10].map(j=>{const m=new T.Mesh(g,moving(stage.solids[j]));m.visible=false;stage.scene.add(m);return m})
  ;(stage.warm||=[]).push(on=>show.forEach(m=>{m.visible=on;m.position.copy(stage.u.carPos.value);m.updateMatrixWorld()}))
 }
 watch(edges){this.edges=edges;edges.hear=e=>this.queue.push(e)}
 save(part){
  let o=this.saved.get(part);if(o)return o
  const g=part.batch.host?.geometry;if(!g)return null
  o={g,p:g.attributes.position.array.slice(part.v0*3,part.v1*3),i:g.index.array.slice(part.i0,part.i1)};this.saved.set(part,o);return o
 }
 hide(part,on){
  const o=this.save(part);if(!o)return;const {g}=o
  if(on)g.index.array.fill(part.v0,part.i0,part.i1);else g.index.array.set(o.i,part.i0)
  g.index.addUpdateRange(part.i0,part.i1-part.i0);g.index.needsUpdate=true
 }
 /** Draw the edge between two metres the way the physics says it is. */
 shape(side,from,to){
  const list=this.stage.fixtures?.[side],{bend,gone}=this.edges,B=bend[side],{road,p}=this;if(!list)return
  for(let s=Math.max(0,from-1);s<=to+1;s++){
   const parts=list.get(s);if(!parts)continue
   for(const part of parts){
    const o=this.save(part);if(!o)continue
    const {g}=o,at=g.attributes.position,out=at.array;let any=false
    for(let i=0;i<o.p.length;i+=3){
     const x=o.p[i],y=o.p[i+1],z=o.p[i+2];road.locate(x,z,s,p)
     const j=clamp(Math.floor(p.s),0,road.end-1),f=clamp(p.s-j,0,1),k=B[j]*(1-f)+B[j+1]*f;let dx=0,dy=0
     if(Math.abs(k)>.002){
      const h=y-p.y-p.bank*p.lateral
      if(part.what==='parapet'){const e=Math.floor(p.s*2.3),r=fract(Math.sin(e*12.9)*43758);dx=h>-.1?k*(.7+.6*r):0;dy=h>.3?-Math.abs(k)*.2*r:0}
      else{const lean=clamp(h/.6,0,1.3);dx=k*lean+k*.10*Math.sin(p.s*7+h*17)*lean;dy=-Math.abs(k)*lean*(.24+.2*Math.sin(p.s*2.1))}
      any=true
     }
     const q=part.v0*3+i;out[q]=x-p.sn*side*dx;out[q+1]=y+dy;out[q+2]=z+p.c*side*dx
    }
    if(any||o.bent){at.addUpdateRange(part.v0*3,o.p.length);at.needsUpdate=true}o.bent=any
    const off=!!gone[side][s];if(off!==!!o.off){this.hide(part,off);o.off=off}
   }
  }
  const t=this.touched.get(side)||[1e9,-1];this.touched.set(side,[Math.min(t[0],from),Math.max(t[1],to)])
 }
 /** Damage from an earlier visit: the pieces are cleared away, what was
  * knocked over still lies there, and the road crew has closed the gap. */
 found(){
  const {edges}=this
  for(const side of [-1,1]){
   const a=edges.age[side]
   for(let i=0;i<a.length;i++)if(a[i]){let j=i;while(a[j])j++;this.shape(side,i,j);i=j}
  }
  this.close()
  for(const [o,{at:m}] of edges.fallen){
   if(m.part){this.moved.set(o,m);for(const part of m.part){this.hide(part,true);const s=this.save(part);if(s)s.gone=true}}
   else if(m.mesh){
    const q=m.mesh,home=[q.position.clone(),q.quaternion.clone()];this.moved.set(o,m);q.geometry.boundingBox||q.geometry.computeBoundingBox();const s=q.geometry.boundingBox.getSize(v3()),turn=fract(m.x*7.3+m.z*3.1)*6.28
    q.quaternion.premultiply(dq.setFromAxisAngle(a.set(Math.cos(turn),0,Math.sin(turn)),1.5));q.position.y+=Math.min(s.x,s.z)*.5;q.updateMatrixWorld(true)
    const piece=new Piece(q,[.1,.1,.1],q.position.clone(),v3(),v3(),0);piece.home=home;piece.asleep=true;piece.born=-1e8;this.pieces.push(piece)
   }
  }
 }
 /** Trestles in every gap that is older than the run before. */
 close(){
  const {age,gone}=this.edges
  for(const side of [-1,1]){
   const a=age[side],g=gone[side]
   for(let i=0;i<g.length;i++)if(g[i]&&a[i]>1){
    let j=i;while(g[j]&&a[j]>1)j++
    if(!this.closed.some(q=>q.side===side&&q.a<j&&q.b>i)){this.clear(i,j);this.closed.push({side,a:i,b:j,...closure(this.stage,side,i,j)})}
    i=j
   }
  }
 }
 clear(from,to){const p=this.road.at((from+to)/2),r=(to-from)/2+14;this.pieces=this.pieces.filter(q=>q.home||Math.hypot(q.p.x-p.x,q.p.z-p.z)>r||(this.drop(q),false))}
 reopen(test){this.closed=this.closed.filter(q=>!test(q)||(q.remove(),false))}
 heal({runs,marks}){
  for(const [side,from,to] of runs){
   this.shape(side,from,to);this.reopen(q=>q.side===side&&q.a<=to&&q.b>=from)
   this.clear(from,to)
  }
  for(const o of marks){
   const m=this.moved.get(o);if(!m)continue
   for(const part of m.part||[]){this.hide(part,false);const s=this.save(part);if(s)s.gone=false}
   if(m.mesh)this.pieces=this.pieces.filter(q=>q.root!==m.mesh||(this.drop(q),false))
   this.moved.delete(o)
  }
 }
 /** Loose copies of parts of the landscape, as one body. */
 body(parts,v,w){
  const box=new T.Box3(),at=v3(),root=new T.Group()
  for(const part of parts){const h=part.batch.host;if(!h)continue;const o=this.save(part),p=h.geometry.attributes.position.array;for(let i=part.v0*3;i<part.v1*3;i+=3)box.expandByPoint(at.set(p[i],o.off||o.gone?o.p[i-part.v0*3+1]:p[i+1],p[i+2]))}
  if(box.isEmpty())return
  // The long side lies along the road, so turn the box with it.
  box.getCenter(at);const s=this.road.locate(at.x,at.z,this.near,{}),turn=-s.h,cs=Math.cos(turn),sn=Math.sin(turn),half=[0,0,0]
  for(const part of parts){
   const h=part.batch.host;if(!h)continue;const {geometry:src}=h,o=this.save(part),g=new T.BufferGeometry(),n0=part.v1-part.v0
   for(const k of ['position','normal','uv','color']){const q=src.attributes[k];if(q)g.setAttribute(k,new T.BufferAttribute(q.array.slice(part.v0*q.itemSize,part.v1*q.itemSize),q.itemSize))}
   for(const [k,c] of [['position',at],['normal',null]]){const q=g.attributes[k].array;for(let i=0;i<n0*3;i+=3){const x=q[i]-(c?.x||0),z=q[i+2]-(c?.z||0);q[i]=x*cs-z*sn;q[i+2]=x*sn+z*cs;if(c){q[i+1]-=c.y;for(let j=0;j<3;j++)half[j]=Math.max(half[j],Math.abs(q[i+j]))}}}
   g.setIndex(Array.from(o.i,i=>i-part.v0));g.computeBoundingSphere()
   const m=new T.Mesh(g,moving(h.material));m.layers.enable(1);root.add(m)
  }
  root.quaternion.setFromAxisAngle(a.set(0,1,0),-turn);return this.throw(root,half.map(x=>Math.max(.03,x)),at,v,w)
 }
 throw(root,half,at,v,w,round){
  this.stage.scene.add(root);const piece=new Piece(root,half,at,v,w,round);piece.born=this.now;root.updateMatrixWorld(true);this.pieces.push(piece)
  if(this.pieces.length>MOST){const i=this.pieces.findIndex(q=>!q.home);if(i>=0)this.drop(this.pieces.splice(i,1)[0])}
  return piece
 }
 drop(q){
  if(q.home){q.root.position.copy(q.home[0]);q.root.quaternion.copy(q.home[1]);q.root.updateMatrixWorld(true);return}
  this.stage.scene.remove(q.root);q.root.traverse(m=>m.geometry?.dispose())
 }
 fall(e,out,up){return v3().set(e.vx*(.35+.4*R())+out[0]*(1+2*R()),up*(.4+R()),e.vz*(.35+.4*R())+out[1]*(1+2*R()))}
 on(e){
  const {stage,road}=this,fx=stage.fx,log=this.edges.log;this.now=log.at(-1)?.t??0
  if(e.type==='keep'){for(const q of this.pieces)q.born=-1e8;return}
  if(e.type==='found')return this.found()
  if(e.type==='heal')return this.heal(e)
  if(e.type==='crew')return this.close()
  if(e.type==='back'){
   if(e.t<-1e8)this.reopen(()=>true)
   for(const [side,[a,b]] of this.touched)this.shape(side,a,b)
   if(e.t<-1e8)this.touched.clear()
   this.pieces=this.pieces.filter(q=>q.born<=e.t||(this.drop(q),false))
   for(const [o,m] of this.moved)if(!o.gone){for(const part of m.part||[]){this.hide(part,false);this.save(part).gone=false}this.moved.delete(o)}
   return
  }
  if(e.type==='bend')return this.shape(e.side,e.a,e.b)
  if(e.type==='tear'){
   this.near=e.s;const p=road.at(e.s),out=[-p.sn*e.side,p.c*e.side],speed=Math.hypot(e.vx,e.vz),list=stage.fixtures[e.side],x=p.x+out[0]*(p.width+.6),z=p.z+out[1]*(p.width+.6)
   if(e.kind==='parapet'){
    this.shape(e.side,e.a,e.b);const n=Math.min(34,Math.round((e.b-e.a)*4.4))
    for(let i=0;i<n;i++){
     const s=e.a+(e.b-e.a)*(i+R())/n,q=road.at(s),l=e.side*(q.width+.5+R()*.4),big=.16+.30*R()*R()+(i%5===0?.12:0),h=R()*.7,near=smooth(3.4,0,Math.abs(s-e.s))
     const m=new T.Mesh(rubble(big*1.3,big*.8,big),moving(stage.solids[10]));m.layers.enable(1);m.quaternion.set(spread(),spread(),spread(),1).normalize();const root=new T.Group();root.add(m)
     const v=this.fall(e,out,2.6);v.multiplyScalar(.25+.9*near)
     this.throw(root,[big*.6,big*.4,big*.5],v3().set(q.x-q.sn*l,q.y+q.bank*l+h,q.z+q.c*l),v,v3().set(spread()*7,spread()*7,spread()*7),big*.42)
    }
    // Rough ends where the wall still stands.
    for(const s of [e.a-.06,e.b+.06]){const q=road.at(s),l=e.side*(q.width+.69),m=new T.Mesh(rubble(.40,1.35,.52),moving(stage.solids[10]));m.layers.enable(1);const root=new T.Group();root.add(m);m.rotation.y=-q.h
     const k=this.throw(root,[.2,.6,.2],v3().set(q.x-q.sn*l,q.y+q.bank*l-.03,q.z+q.c*l),v3(),v3(),.1);k.asleep=true}
    for(let i=0;i<3;i++)fx.burst('dust',x+spread(),p.y+.5,z+spread(),e.vx*.3+out[0]*2,1.2,e.vz*.3+out[1]*2,1.5)
    fx.burst('gravel',x,p.y+.4,z,e.vx*.5+out[0]*3,2,e.vz*.5+out[1]*3,2.2)
   }else{
    // Cut at the joints and let the pieces go one by one.
    const long=e.kind==='rail'?4:3
    for(let s=e.a;s<e.b;s+=long){
     const parts=[];for(let k=s;k<Math.min(s+long,e.b);k++)for(const q of list.get(k)||[])if(!this.save(q)?.off)parts.push(q)
     if(!parts.length)continue
     const near=smooth(6,0,Math.abs(s+long/2-e.s)),v=this.fall(e,out,3.2);v.multiplyScalar(.12+.75*near)
     this.body(parts,v,v3().set(spread()*3,spread()*2.4,spread()*3).multiplyScalar(.3+near))
    }
    this.shape(e.side,e.a,e.b)
    fx.burst(e.kind==='rail'?'sparks':'wood',x,p.y+.6,z,e.vx*.6+out[0]*2,2,e.vz*.6+out[1]*2,1.4)
    fx.burst('dust',x,p.y+.3,z,e.vx*.3+out[0],1,e.vz*.3+out[1],1.2)
   }
   return
  }
  if(e.type==='mark'){
   const m=e.mark,o=m.group||m,v=v3().set(e.vx*(.55+.3*R()),1.2+1.8*R(),e.vz*(.55+.3*R())),speed=Math.hypot(e.vx,e.vz),w=v3().set(e.vz,0,-e.vx).multiplyScalar(-.25+.1*R()).add(a.set(spread(),spread()*2,spread())).clampLength(0,7)
   this.near=road.locate(m.x,m.z,m.s??0,{}).s;if(m.s!==undefined)this.near=m.s
   if(m.part){this.moved.set(o,m);this.body(m.part,v,w);for(const part of m.part){this.hide(part,true);this.save(part).gone=true}}
   else if(m.mesh){
    const q=m.mesh,home=[q.position.clone(),q.quaternion.clone()];this.moved.set(o,m);q.geometry.boundingBox||q.geometry.computeBoundingBox();const s=q.geometry.boundingBox.getSize(v3())
    q.position.y+=s.y*.5;const piece=this.throw(q,[s.x*.5,s.y*.5,s.z*.5],q.position.clone(),v.multiplyScalar(.6),w.multiplyScalar(.5),0);piece.home=home;q.position.y-=0
    // The body turns around its middle, the drawing stands on its foot.
    piece.foot=s.y*.5
   }
   const y=(m.y??0)+.5,kind={post:'plastic',snow:'plastic',stone:'gravel',picket:'wood',bench:'wood',bin:'plastic',mail:'plastic',garden:'wood',sign:'sparks'}[m.kind]
   if(kind&&m.y>-1e3)fx.burst(kind,m.x,y,m.z,e.vx*.6,1.5,e.vz*.6,m.kind==='stone'?1:.6)
  }
 }
 update(dt){
  while(this.queue.length)this.on(this.queue.shift())
  if(!(dt>0))return
  const {world}=this.stage,steps=Math.min(4,Math.ceil(dt/.012)),h=Math.min(dt,.05)/steps
  for(const q of this.pieces){
   if(q.asleep)continue
   for(let i=0;i<steps&&!q.asleep;i++)q.step(h,world)
   if(q.foot){const m=q.root,p=m.position.clone();m.position.add(a.set(0,-q.foot,0).applyQuaternion(m.quaternion));m.updateMatrixWorld(true);m.position.copy(p)}
   else q.root.updateMatrixWorld(true)
  }
 }
}
