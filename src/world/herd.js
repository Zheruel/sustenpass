import * as T from 'three'
import {common} from '../graphics.js'
import {cow,shoulder,poll,bellAt,legAt} from './cattle.js'
import {thin} from './people.js'

// The joint index belongs to the component. Never infer it from position
// after simplifying the mesh: an ear and a horn can occupy one coarse cell.
export function whole(){
 const parts=cow(),list=[]
 const add=(g,offset,flag)=>{
  const q=g.clone().translate(...offset)
  q.setAttribute('part',new T.BufferAttribute(new Float32Array(q.attributes.position.count).fill(flag),1))
  list.push(q)
 }
 add(parts.body,[0,0,0],0);add(parts.head,poll,1)
 parts.limbs.forEach((g,k)=>{for(const i of [-1,1])add(g,[.2*i,.82,legAt[k]],2+k)})
 add(parts.tail,[0,0,0],4);add(parts.strap,[0,0,0],5);add(parts.bell,bellAt,6)
 const n=list.reduce((a,g)=>a+g.attributes.position.count,0),out=new T.BufferGeometry()
 for(const [k,w] of [['position',3],['normal',3],['color',3],['part',1]]){
  const a=new Float32Array(n*w);let o=0
  for(const g of list){a.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}
  out.setAttribute(k,new T.BufferAttribute(a,w))
 }
 out.computeBoundingSphere()
 return out
}

const vertex=`
 attribute vec3 color;
 attribute float part;
 attribute vec4 iMood;
 uniform float t;
 varying vec3 vC,vP,vN,local;
 varying vec2 coat;
 vec3 tilt(vec3 v,float a){
   float c=cos(a),s=sin(a);
   return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);
 }
 vec3 turn(vec3 v,float a){
   float c=cos(a),s=sin(a);
   return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);
 }
 void main(){
   vec3 p=position,n=normal;
   local=position;coat=iMood.zw;
   float slow=t*.19+iMood.y*9.,phase=t*1.41+iMood.y*17.;
   float down=iMood.x*smoothstep(-.58,-.16,sin(slow));
   float swing=.34*sin(slow*1.7)*(1.-.73*down);
   float graze=-1.263*down+.012*sin(phase);
   vec3 reach=vec3(0.,-.015,-.193)*down;
   const vec3 shoulder=vec3(${shoulder.join(',')}),poll=vec3(${poll.join(',')}),bell=vec3(${bellAt.join(',')});
   if(part==1.){
     vec3 axis=turn(tilt(poll-shoulder,graze),swing*.61);
     float nod=-down*.782+.058*sin(phase*1.54)+.026*sin(phase*.26);
     // A chew at the lower lip and an occasional flick of an ear.
     vec3 h=p-poll;
     h.y+=smoothstep(.415,.475,-h.z)*.005*sin(phase*3.1);
     h.y+=smoothstep(.176,.28,abs(h.x))*.039*pow(max(0.,cos(slow*6.+4.*h.x)),22.);
     p=shoulder+reach+axis+turn(tilt(h,nod),swing);
     n=turn(tilt(n,nod),swing);
   }else if(part==0.||part==5.){
     float w=part==5.?1.:smoothstep(.458,.864,-p.z);
     vec3 v=p-shoulder;
     p=shoulder+w*reach+turn(tilt(v,graze*w),swing*.61*w);
     n=turn(tilt(n,graze*w),swing*.61*w);
     if(part==0.)p.x*=1.+.008*sin(phase)*(1.-smoothstep(.08,.32,abs(p.z)));
   }else if(part==6.){
     // The bell hangs vertically from a moving attachment on the collar.
     vec3 anchor=shoulder+reach+turn(tilt(bell-shoulder,graze),swing*.61);
     float a=sin(phase*2.)*.065+.05*sin(phase*3.5);
     p=anchor+turn(tilt(p-bell,a),swing);n=turn(tilt(n,a),swing);
   }else if(part==4.){
     float swish=.14*sin(phase)+.61*pow(max(0.,sin(phase*.52)),7.)*sin(phase*2.);
     p.x+=swish*smoothstep(.04,1.08,1.38-p.y);
     p.z+=.08*sin(phase+.3)*smoothstep(.15,.83,1.38-p.y);
   }else{
     float stagger=sin(4.5*iMood.y+(part-2.)*4.3);
     p.z+=sign(p.x)*stagger*.109*(1.-smoothstep(.055,.833,p.y));
   }
   mat4 m=modelMatrix*instanceMatrix;vec4 q=m*vec4(p,1.);
   vP=q.xyz;vN=mat3(m)*n;vC=color;
   gl_Position=projectionMatrix*(viewMatrix*q);
 }`

const fragment=common+`
 varying vec3 vC,vP,vN,local;
 varying vec2 coat;
 void main(){
   float style=floor(vC.x*.5+.0001);
   vec3 base=vec3(vC.x-2.*style,vC.yz),to=cameraPosition-vP;
   float d=length(to);vec3 e=to/d,n=normalize(vN);
   if(dot(e,n)<0.)n=-n;
   float rim=1.-sat(dot(n,e));
   float hair=1.-smoothstep(8.,34.,d);
   float vis=shadeAt(vP,n),ao=.5+.46*smoothstep(.044,.935,local.y);
   vec3 spec=vec3(0.);
   if(style==7.||style==6.){
     // Large patches and a much finer, directional nap. Pattern and
     // pigment differ per animal and follow the skin when it moves.
     vec2 p=local.zy+vec2(.31,-.42)*local.x+coat.x*vec2(27.5,31.8);
     vec2 whorl=vec2(.81,.51)*fb(p*8.9)*.26;
     float grain=fb(p*vec2(113.,224.)),spot=fb(p*vec2(2.58,2.32)+whorl);
     if(style==7.){
       float edge=spot+.29*fb(p*6.37)+.15*fb(p*16.)+.079*fb(p*36.)+.03*grain;
       float ivory=smoothstep(.776,.842,edge-.09*coat.y+.12*(.49-coat.x));
       ivory=max(ivory,1.-smoothstep(.358,.53,local.y+.162*(spot-.54)));
       ivory=max(ivory,.85*(1.-smoothstep(.53,.71,local.y))*(1.-smoothstep(.16,.27,abs(local.x))));
       vec3 brown=mix(vec3(.273,.154,.105),vec3(.521,.347,.236),coat.y);
       base=mix(brown,vec3(.726,.673,.585),ivory);
       base*=.897+.156*fb(p*9.7)+.09*(spot-.5);
       ao*=.53+.47*smoothstep(.07,.6,abs(local.x)+local.y-.37);
       float dewlap=smoothstep(.5,.71,-local.z)*(1.-smoothstep(.963,1.3,local.y));
       float crease=sin(local.z*142.+local.y*39.+4.8*fb(p*11.3));
       n=normalize(n+vec3(0.,1.,-.352)*crease*.184*dewlap*hair);
       base*=1.-.158*dewlap*crease*crease;
     }
     base*=1.+(.235*(grain-.5)+.128*(fb(p*vec2(38.,64.))-.5))*hair;
     base*=mix(vec3(.549,.498,.409),vec3(1.),smoothstep(.06,.274,local.y+.053*grain));
     spec+=vec3(.079,.067,.052)*rim*rim*(.43+.57*vis);
     spec+=vec3(.082,.069,.046)*vis*pow(max(0.,dot(n,normalize(sun+e))),13.)*(.25+.75*grain);
   }else if(style==1.){
     spec=skyColour(reflect(-e,n))*(.145+.46*rim*rim);
   }else{
     float glint=pow(max(0.,dot(n,normalize(sun+e))),38.);
     spec=sunTone()*glint*vis*.139;
     if(local.z<-1.47)base*=.74+.42*fb(local.xy*174.);
   }
   vec3 col=lit(base,n,vis,ao*clamp(daylight(vP).b,.48,1.));
   gl_FragColor=vec4(fogged(col+spec,vP,d),1.);
 }`

export class Herd{
 constructor(stage){
  this.stage=stage;this.near=whole();this.mid=thin(this.near,.032);this.far=thin(this.near,.089);this.groups=[]
  this.material=new T.ShaderMaterial({uniforms:stage.u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  this.depth=new T.ShaderMaterial({uniforms:stage.u,vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false,side:T.DoubleSide})
  ;(stage.alive||=[]).push(()=>this.update())
 }
 group(list,rnd){
  if(!list.length)return
  const n=list.length,o=list[0],root=new T.Group(),mood=new Float32Array(n*4)
  root.position.set(o[0],o[1],o[2])
  const mats=list.map(([x,y,z,q],i)=>{
    const h=.934+.127*rnd(),grazer=rnd()<.82,yaw=i*.61+rnd()
    mood.set([+grazer,yaw,Math.abs(Math.sin(x*311.93+z*541.7)),Math.abs(Math.sin(x*79.65-z*27.83))],i*4)
    return new T.Matrix4().compose(new T.Vector3(x-o[0],y-o[1],z-o[2]),q,new T.Vector3(h,h,h))
  })
  // Only instance transforms and coat colours are unique to a herd.
  const make=(g,shadow=false)=>{
   const q=new T.BufferGeometry()
   for(const [name,attr] of Object.entries(g.attributes))q.setAttribute(name,attr)
   q.setIndex(g.index);q.boundingSphere=g.boundingSphere
   q.setAttribute('iMood',new T.InstancedBufferAttribute(mood,4))
   const m=new T.InstancedMesh(q,shadow?this.depth:this.material,n)
   mats.forEach((x,i)=>m.setMatrixAt(i,x));m.computeBoundingSphere();m.boundingSphere.radius+=1
   if(shadow){
     m.layers.set(1);m.position.copy(root.position);this.stage.cutouts.add(m)
   }else root.add(m)
   return m
  }
  const group={root,near:make(this.near),mid:make(this.mid),far:make(this.far),shadow:make(this.far,true),center:root.position.clone(),list}
  this.groups.push(group);this.stage.scene.add(root)
 }
 update(){
  const p=this.stage.camera.position,zoom=this.stage.camera.fov<25?2:1
  for(const g of this.groups){
    const d=g.center.distanceTo(p)
    g.root.visible=d<1100;g.shadow.visible=d<465
    if(!g.root.visible)continue
    let nearest=d*d
    if(d<155)for(const [x,y,z] of g.list)nearest=Math.min(nearest,(x-p.x)**2+(y-p.y)**2+(z-p.z)**2)
    const k=nearest<(12*zoom)**2?0:nearest<(39*zoom)**2?1:2
    g.near.visible=k===0;g.mid.visible=k===1;g.far.visible=k===2
  }
 }
}
