import * as T from 'three'
import {stockMaterial} from '../stock.js'
import {cow} from '../encounters.js'
import {thin} from './people.js'

// Brown cattle on the pastures. The same animal that sometimes stands on the
// road, all parts in one mesh; heads graze and look up in the shader.
function whole(){
 const parts=cow(),list=[]
 const add=(g,x,y,z,flag)=>{const q=g.clone();q.translate(x,y,z);q.setAttribute('part',new T.BufferAttribute(new Float32Array(q.attributes.position.count).fill(flag),1));list.push(q)}
 add(parts.body,0,0,0,0);add(parts.head,0,1.346,-.805,1)
 parts.limbs.forEach((g,k)=>{for(const i of [-1,1])add(g,.2*i,.82,k?.556:-.45,0)})
 const n=list.reduce((a,g)=>a+g.attributes.position.count,0),out=new T.BufferGeometry()
 for(const [k,w] of [['position',3],['normal',3],['color',3],['part',1]]){const a=new Float32Array(n*w);let o=0;for(const g of list){a.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}out.setAttribute(k,new T.BufferAttribute(a,w))}
 out.computeBoundingSphere();return out
}
/** Same trick as for people. The head is told apart by where it is. */
function lean(g,cell){
 const o=thin(g,cell),p=o.attributes.position,a=new Float32Array(p.count)
 for(let i=0;i<p.count;i++)a[i]=p.getZ(i)<-.93||p.getZ(i)<-.8&&p.getY(i)>1.3?1:0
 o.setAttribute('part',new T.BufferAttribute(a,1));return o
}
export class Herd{
 constructor(stage){
  this.stage=stage;this.near=whole();this.mid=lean(this.near,.035);this.far=lean(this.near,.09);this.groups=[]
  const m=this.material=stockMaterial(stage)
  m.vertexShader=`attribute vec3 color;attribute float part;attribute vec4 iMood;uniform float t;
  varying vec3 vC,vP,vN,local;
  void main(){
   vec3 p=position,n=normal;local=position;local.xz+=iMood.y*vec2(3.7,5.1);
   if(part>.5){
    float slow=t*.19+iMood.y*9.,down=iMood.x>.5?smoothstep(-.55,-.2,sin(slow)):0.,a=-down*(1.02+.05*sin(t*2.3+iMood.y*5.)),b=.3*sin(slow*1.7)*(1.-.6*down);
    vec3 o=vec3(0.,1.18,-.66);p-=o;float c=cos(a),s=sin(a);p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);n=vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z);
    c=cos(b);s=sin(b);p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);p+=o;
   }
   mat4 m=modelMatrix*instanceMatrix;vec4 q=m*vec4(p,1.);
   vP=q.xyz;vN=mat3(m)*n;vC=vec3(color.x,color.yz);
   gl_Position=projectionMatrix*viewMatrix*q;
  }`
  ;(stage.alive||=[]).push(()=>this.update())
 }
 /** list: [x, y, z, yaw, slope quaternion]. */
 group(list,rnd){
  if(!list.length)return
  const n=list.length,o=list[0],root=new T.Group(),mood=new Float32Array(n*4),M=new T.Matrix4()
  root.position.set(o[0],o[1],o[2])
  const mats=list.map(([x,y,z,q],i)=>{const h=.92+.14*rnd();mood.set([rnd()<.75?1:0,i*.61+rnd(),0,0],i*4);return M.compose(new T.Vector3(x-o[0],y-o[1],z-o[2]),q,new T.Vector3(h,h,h)).clone()})
  const make=g=>{const q=g.clone();q.setAttribute('iMood',new T.InstancedBufferAttribute(mood,4));const m=new T.InstancedMesh(q,this.material,n);mats.forEach((x,i)=>m.setMatrixAt(i,x));m.computeBoundingSphere();m.boundingSphere.radius+=1;root.add(m);return m}
  this.groups.push({root,near:make(this.near),mid:make(this.mid),far:make(this.far),center:root.position.clone()});this.stage.scene.add(root)
 }
 update(){
  const p=this.stage.camera.position,zoom=this.stage.camera.fov<25?2:1
  for(const g of this.groups){const d=g.center.distanceTo(p)/zoom;g.root.visible=d<1100;const k=d<16?0:d<36?1:2;g.near.visible=k===0;g.mid.visible=k===1;g.far.layers.mask=k<2?2:3}
 }
}
