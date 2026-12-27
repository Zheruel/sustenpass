import * as T from 'three'
import {common} from '../graphics.js'

// People who came to see the pass open. One body, moved in the shader: the
// arms wave, clap or film, and clothes, skin, hair and hat come per person.
// The body comes from tools/bodies.mjs. color: x what it is made of, y which
// part it belongs to (7 head, 1-4 arms, 5 legs, 6 and 10 up: things), z shade.
function bodies(buffer){
 const view=new DataView(buffer),n=view.getUint32(0,true),[{lods}]=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),o=4+n+(4-n%4)%4
 return lods.map(l=>{
  const g=new T.BufferGeometry(),C=new Uint8Array(buffer,o+l.col,l.n*4)
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(buffer,o+l.pos,l.n*3),v=>v/16000),3))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,o+l.nor,l.n*4),4,true))
  g.setAttribute('color',new T.BufferAttribute(Float32Array.from({length:l.n*3},(_,i)=>C[(i/3|0)*4+i%3]/(i%3===2?200:1)),3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,o+l.idx,l.i),1));g.computeBoundingSphere();return g
 })
}
/** Fewer triangles for far away: corners that share a cell become one. */
export function thin(g,cell){
 const {position:p,color:c,part}=g.attributes,map=new Map(),pos=[],col=[],idx=[],n=[],joints=[]
 const id=i=>{
  const k=[Math.round(p.getX(i)/cell),Math.round(p.getY(i)/cell),Math.round(p.getZ(i)/cell),c.getX(i).toFixed(1),c.getY(i).toFixed(1),part?.getX(i)].join()
  let v=map.get(k);if(v===undefined){
    map.set(k,v=pos.length/3);pos.push(0,0,0);col.push(c.getX(i),c.getY(i),c.getZ(i));n.push(0)
    if(part)joints.push(part.getX(i))
  }
  pos[v*3]+=p.getX(i);pos[v*3+1]+=p.getY(i);pos[v*3+2]+=p.getZ(i);n[v]++;return v
 }
 for(let i=0;i<p.count;i+=3){const a=id(i),b=id(i+1),d=id(i+2);if(a!==b&&b!==d&&a!==d)idx.push(a,b,d)}
 for(let i=0;i<pos.length;i++)pos[i]/=n[i/3|0]
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3))
 if(part)o.setAttribute('part',new T.Float32BufferAttribute(joints,1))
 o.setIndex(idx);o.computeVertexNormals();o.computeBoundingSphere();return o
}
const vertex=`
 attribute vec3 color;attribute vec4 iCoat,iLegs,iLook,iMore;
 uniform float t,pace;uniform vec3 carPos;uniform vec4 cheers[4];uniform float cheerR[4];
 varying vec3 vP,vN,vBase,vL;varying vec4 vS;varying float vKind;
 vec3 turnX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
 vec3 turnY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
 vec3 turnZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
 float bit(float v,float k){return mod(floor(v/k),2.);}
 void main(){
  vec3 p=position,n=normal;float kind=color.x,limb=color.y,pose=iCoat.w,ph=iLegs.w,wear=iLook.w,seat=bit(wear,16.),carry=bit(wear,32.);
  bool held=limb==6.||limb==19.,head=limb==7.||limb>10.5&&limb<16.5;
  float k=held?2.:limb>2.5&&limb<4.5?limb-2.:limb<2.5?limb:0.,side=k<1.5?-1.:1.,T_=t+ph*7.;
  mat4 m=modelMatrix*instanceMatrix;vec3 at=m[3].xyz,to=carPos-at;float far_=length(to.xz);
  vL=position;
  // Hair lies flat under a hat.
  if(kind==3.&&iMore.x>.5&&iMore.x<3.5){float press=smoothstep(1.645,1.70,p.y);p=mix(p,vec3(0.,1.64,-.012)+(p-vec3(0.,1.64,-.012))*.86,press);}
  // How loud: a wave that runs out from where something happened, a car that
  // comes past fast, and now and then somebody for no reason at all.
  float wild=pose<1.?.62*smoothstep(.35,.8,sin(T_*.31)):0.;
  for(int i=0;i<4;i++){float r=distance(cheers[i].xy,at.xz),age=t-cheers[i].z-r/17.-.35*fract(ph*3.7);
   wild=max(wild,cheers[i].w*smoothstep(0.,.3,age)*(1.-smoothstep(1.6+2.2*cheers[i].w,3.4+3.4*cheers[i].w+fract(ph*5.3),age))*(1.-smoothstep(cheerR[i]*.6,cheerR[i],r)));}
  wild=max(wild,.8*smoothstep(14.,38.,pace)*(1.-smoothstep(16.,42.,far_))*step(.25,fract(ph*2.9)));
  float shy=(1.-smoothstep(2.6,5.6,far_))*smoothstep(.6,5.,pace)*(1.-seat)*step(abs(to.y),4.);
  // Build: slim to stout, narrow or wide in the shoulder.
  if(limb==0.||limb==18.){float b=max(-.25,iMore.w),low=smoothstep(1.38,1.12,p.y);p.x*=1.+b*.13*low+.06*sin(ph*4.);p.z*=1.+b*(p.z>0.?.34:.12)*low;}
  if(k>.5)p.x+=side*.012*(sin(ph*4.)+max(0.,iMore.w));
  if(limb==5.){
   p.x*=1.+.1*max(0.,iMore.w);
   if(seat>.5){
    // Astride somebody's shoulders.
    p.x=p.x*1.55+sign(p.x)*.03;vec3 hip=vec3(p.x,.93,0.),knee=vec3(p.x,.5,0.);bool shin=p.y<.5;vec3 q=shin?knee:p;
    q=hip+turnX(q-hip,-1.25);if(shin)q+=turnX(p-knee,.12+.18*sin(T_*5.+p.x*9.)*wild);else n=turnX(n,-1.25);p=q;
   }else if(pose>5.5){
    // One step after the other, the knee bent on the way forward.
    float a=t*5.4+ph*9.+(p.x>0.?3.1416:0.),knee=.75*max(0.,cos(a+.5));vec3 hip=vec3(p.x,.93,0.),k_=vec3(p.x,.5,0.);
    if(p.y<.5){p=k_+turnX(p-k_,knee);n=turnX(n,knee);}p=hip+turnX(p-hip,-.44*sin(a));n=turnX(n,-.44*sin(a));
   }else{float s=max(0.,sin(T_*7.1))*wild;if(p.y<.5)p.z-=.06*s*(1.-p.y*2.);}
  }
  if(k>.5){
   // Shoulder forward, shoulder outward, elbow: at rest, and carried away.
   float fwd=.12+.05*sin(T_*.9),out_=.1,bend=.25,beat=6.4+1.8*fract(ph*1.7);
   if(pose<1.){fwd=.35;out_=.05;bend=1.2+.1*sin(T_*1.3);}
   else if(pose<2.){float c=.5+.5*sin(T_*(9.+3.*wild));fwd=.95+.35*wild;out_=-.12-.1*c;bend=1.35;}
   else if(pose<3.){if(k>1.5){fwd=1.38;bend=1.05;out_=-.24;}else{fwd=1.25;bend=1.3;out_=-.34;}}
   else if(pose<4.){if(k>1.5){fwd=.62+.1*sin(T_*4.);out_=2.5+.22*sin(T_*4.4);bend=.4;}else{fwd=.3;out_=.12;bend=.7;}}
   else if(pose<5.&&k>1.5){fwd=.7;bend=1.75;}
   else if(pose>5.5){fwd=.46*sin(t*5.4+ph*9.+(side>0.?0.:3.1416));bend=.45;out_=.08;}
   else if(fract(ph*2.3)>.6){fwd=-.25;out_=.42;bend=1.75;}
   vec3 up=vec3(.25+.18*sin(T_*beat+side),2.6+.3*sin(T_*beat*1.1+side*.7),.3+.3*sin(T_*beat+side+1.));
   if(pose>=3.&&pose<4.&&k>1.5)up=vec3(.35+.15*sin(T_*8.),2.5+.55*sin(T_*8.6),.12);
   else if(fract(ph*6.1)<.3){if(k<1.5)up=vec3(.15,.25,.5);else up=vec3(.3+.3*sin(T_*9.),2.85,.25+.5*max(0.,sin(T_*9.)));}
   float go=pose>=1.&&pose<3.?.0:pose>=4.&&pose<5.&&k>1.5?0.:smoothstep(.1,.6,wild);
   vec3 a=mix(vec3(fwd,out_,bend),up,go);a=mix(a,vec3(1.15,.12,.95),shy*.8*(1.-go*.5));
   if(carry>.5)a=vec3(.95,.12,2.05);
   vec3 el=vec3(.225*side,1.14,0.),sh=vec3(.195*side,1.42,0.);
   float joint=a.z*smoothstep(1.215,1.075,position.y);if(held)joint=a.z;p=el+turnX(p-el,-joint);n=turnX(n,-joint);
   p=sh+turnZ(turnX(p-sh,-a.x),a.y*side);n=turnZ(turnX(n,-a.x),a.y*side);
  }
  // What this one does not have is folded away.
  bool gone=limb==6.&&(pose<3.||pose>=4.||carry>.5)||limb==19.&&(pose<2.||pose>=3.)||limb==11.&&iMore.x!=1.||limb==12.&&iMore.x!=2.||limb==13.&&iMore.x!=3.
   ||limb==14.&&iMore.y!=1.||limb==15.&&iMore.y!=2.||limb==16.&&bit(wear,1.)<.5||limb==17.&&bit(wear,2.)<.5||limb==18.&&bit(wear,4.)<.5;
  if(gone)p=vec3(0.,1.3,-.01);
  // Eyes follow the car, then the head, then the shoulders.
  vec3 l=transpose(mat3(m))*to;float yaw=atan(l.x,l.z),see=(1.-smoothstep(45.,85.,far_))*(1.-smoothstep(1.9,2.8,abs(yaw)));yaw=clamp(yaw,-1.5,1.5)*see+.35*sin(T_*.37)*(1.-see);
  if(head){float a=yaw*.6;vec3 c=vec3(0.,p.y,-.005);p=c+turnY(p-c,a);n=turnY(n,a);float nod=.07*sin(T_*.8)-.16*wild;vec3 o=vec3(0.,1.5,0.);if(!gone)p=o+turnX(p-o,nod);}
  float twist=yaw*.32*smoothstep(.85,1.25,position.y+(k>.5?.6:0.));p=turnY(p,twist);n=turnY(n,twist);
  // Nobody stands quite straight, and the loud ones jump.
  float loose=1.-max(seat,carry),tilt=.05*sin(ph*3.7);
  p.x+=loose*(tilt*.5+sin(T_*1.1+ph)*.02+.03*wild*sin(T_*3.4))*p.y;p.z+=loose*.03*sin(ph*5.1+T_*.35)*p.y;
  p.y+=smoothstep(.3,.8,wild)*max(0.,sin(T_*7.1))*(.04+.11*loose*fract(ph*4.3));
  float hatted=abs(iLook.z);
  vBase=kind<.5?mix(vec3(.93,.7,.56),vec3(.36,.215,.14),iLook.x):kind<1.5?iCoat.rgb:kind<2.5?iLegs.rgb:kind<3.5?(iLook.y>1.?vec3(.62,.61,.59):mix(vec3(.1,.065,.05),vec3(.74,.55,.3),iLook.y)):kind<4.5?mix(vec3(.1,.085,.08),vec3(.7,.68,.64),step(.6,fract(ph*8.3))):kind<5.5?(hatted<.25?vec3(.86,.05,.2):hatted<.45?vec3(.95,.72,.1):hatted<.6?vec3(.93,.92,.88):hatted<.8?vec3(.08,.2,.42):vec3(.05,.42,.4)):kind<6.5?vec3(.045,.04,.05):vec3(.86,.045,.05);
  if(limb==13.)vBase=mix(vec3(.72,.58,.36),vBase,.15);
  // Short sleeves and shorts show skin.
  float tee=iMore.z;if(kind==1.&&limb>2.5&&limb<4.5&&tee>.5&&tee<1.5||kind==2.&&position.y<.45&&bit(wear,8.)>.5)vBase=mix(vec3(.93,.7,.56),vec3(.36,.215,.14),iLook.x),kind=.2;
  if(kind>6.5&&color.z<.5)vBase=vec3(1.9,1.4,.85);
  vBase*=color.z;vKind=kind;vS=vec4(tee,wild,head&&color.x==0.?1.+bit(wear,64.):0.,ph);
  vec4 q=m*vec4(p,1.);
  // A step back, leaning away, while a car comes close.
  vec2 off=-to.xz/max(.5,far_);q.xz+=off*shy*(.42+.16*loose*p.y);
  vP=q.xyz;vN=mat3(m)*n;gl_Position=projectionMatrix*viewMatrix*q;
 }`
const fragment=common+`
 varying vec3 vP,vN,vBase,vL;varying vec4 vS;varying float vKind;
 void main(){
  vec3 n=normalize(vN),e=normalize(cameraPosition-vP),base=vBase;float d=length(cameraPosition-vP);
  if(dot(n,e)<0.)n=-n;
  if(vKind>.5&&vKind<2.5){
   float fold=fb(vL.xy*vec2(9.,21.)+vL.z*8.),crease=fb(vec2(vL.x*7.+vL.z*5.,vL.y*5.+vS.w))-.5;base*=.8+.33*fold;n=normalize(n+.9*crease*vec3(n.z,.5,-n.x)+.35*(fold-.5)*vec3(0.,1.,0.));
   if(vKind<1.5){
    float body=step(abs(vL.x),.17);
    // Quilted jacket, T-shirt, two colours, stripes, open waistcoat.
    if(vS.x<.5)base*=(.86+.17*smoothstep(0.,.3,abs(fract(vL.y*11.)-.5)*2.));
    else if(vS.x<1.5){float k=fract(vS.w*5.3);if(k<.45)base=mix(base,k<.2?vec3(.92,.9,.85):base*.45,step(abs(vL.y-1.27),.035)*(1.-smoothstep(.0,.004,abs(vL.y-1.27)-.03)));}
    else if(vS.x<2.5)base=mix(base,mix(vec3(.93,.92,.9),vec3(.1,.13,.2),step(.5,fract(vS.w*3.1))),step(1.3,vL.y+.1*abs(vL.x)));
    else if(vS.x<3.5)base=mix(base,vec3(.92,.91,.87),step(.5,fract(vL.y*9.)));
    else base=mix(base,vec3(.88,.86,.8),max(step(.175,abs(vL.x)),step(abs(vL.x),.05)*step(0.,vL.z)));
    if(vS.x!=1.)base*=1.-.4*(1.-smoothstep(.003,.008,abs(vL.x)))*step(0.,vL.z)*step(vL.y,1.46);
   }
  }
  if(vS.z>.5&&d<40.&&vL.z>.03){
   // The face, drawn on the head: whites, iris, lid, brow, cheeks, a mouth that opens.
   float aa=fwidth(vL.y)*.8+.0008,x=abs(vL.x),kid=0.;vec2 eye=vec2((x-.0315)/1.45,(vL.y-1.6175)/.62);float r=length(eye),pen=1.-smoothstep(.004,.012,aa);
   base=mix(base,base*vec3(1.05,.72,.68),(1.-smoothstep(.006,.03,length(vec2(x-.043,vL.y-1.580))))*.6);
   base*=1.-.2*(1.-smoothstep(.008,.024,length(vec2(x-.0315,(vL.y-1.624)*1.2))));
   base=mix(base,vec3(.9,.89,.87),(1.-smoothstep(.0095-aa,.0095+aa,r))*pen*.92);
   base=mix(base,mix(vec3(.05,.035,.03),vec3(.12,.2,.28),step(.7,fract(vS.w*7.7))),(1.-smoothstep(.0056-aa,.0056+aa,length(vec2(x-.0315,vL.y-1.6178))))*(1.-smoothstep(.0085,.0105,r)));
   base=mix(base,vec3(.1,.06,.05),(1.-smoothstep(.0014,.0014+2.*aa,abs(vL.y-1.6237+(x-.0315)*(x-.0315)*22.)))*step(abs(x-.0315),.0145)*.8);
   base=mix(base,vec3(.14,.09,.06),(1.-smoothstep(.0020,.0036+2.*aa,abs(vL.y-1.6405-.004*vS.y+(x-.030)*(x-.030)*9.)))*smoothstep(.024,.014,abs(x-.0325))*.62);
   float open_=.0011+.0135*smoothstep(.15,.6,vS.y),my=vL.y-(1.5470+5.*vL.x*vL.x),mw=.0225+.004*vS.y,in_=1.-smoothstep(1.-aa/open_*.6,1.+aa/open_,length(vec2(vL.x/mw,my/open_)));
   base=mix(base,base*vec3(.88,.62,.58),1.-smoothstep(.8,1.5,length(vec2(vL.x/(mw+.001),my/(open_+.0065)))));
   base=mix(base,my>open_*.15&&open_>.006?vec3(.9,.88,.84):vec3(.25,.05,.05),in_);
   // Some have a beard.
   if(vS.z>1.5)base=mix(base,vec3(.2,.135,.1),smoothstep(1.572,1.552,vL.y-.32*x)*.7*(1.-in_));
  }
  if(vKind>6.5&&vL.x>.24){vec2 q=abs(vec2(vL.x-.39,vL.y-.485));base=min(q.x,q.y)<.02&&max(q.x,q.y)<.066?vec3(.95):vec3(.82,.04,.05);}
  // Dyed cloth in full sun is duller than its name.
  if(vKind>.5&&vKind<5.5)base=mix(vec3(dot(base,vec3(.3,.59,.11))),base,.74);
  float vis=shadeAt(vP,n),nl=dot(n,sun),soft_=vKind<.5?.3:.12,direct=sqrt(clamp((nl+soft_)/(1.+soft_),0.,1.));
  float ao=(.55+.45*smoothstep(0.,.9,vL.y))*clamp(daylight(vP).b,.45,1.);
  vec3 c=base*sumLight(skyTone(n.y)*ao,sunTone()*direct*vis);
  if(vKind<.5)c+=vec3(.12,.035,.02)*sunTint*vis*smoothstep(-.35,.15,nl)*(1.-smoothstep(.1,.5,nl));
  c+=base*skyTone(1.)*.5*pow(1.-max(0.,dot(n,e)),3.);
  gl_FragColor=vec4(fogged(c,vP,d),.2);
 }`
// What hangs in Swiss hallways: much navy, black, olive and grey, and a few loud ones.
const COATS=[[.70,.10,.13],[.80,.56,.12],[.10,.36,.40],[.78,.76,.71],[.12,.16,.27],[.30,.37,.20],[.74,.31,.12],[.30,.19,.30],[.20,.34,.52],[.17,.18,.20],[.52,.60,.64],[.70,.46,.46],[.36,.31,.23],[.42,.12,.13]]
const LEGS=[[.13,.17,.26],[.15,.15,.16],[.40,.36,.29],[.24,.29,.36],[.42,.40,.36],[.13,.12,.12]]
export class People{
 constructor(stage,data){
  this.stage=stage;this.mood={pace:{value:0},cheers:{value:Array.from({length:4},()=>new T.Vector4(0,0,-99,0))},cheerR:{value:[1,1,1,1]}};this.next=0;[this.near,this.mid,this.far,this.speck]=bodies(data);this.groups=[]
  this.material=new T.ShaderMaterial({uniforms:{...stage.u,...this.mood},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  ;(stage.alive||=[]).push((dt,c)=>this.update(c,dt));stage.crowd=this
 }
 /** Something worth shouting about at x, z. The noise spreads at 17 m/s, up
  * to `radius` metres, and dies down after 3 to 7 seconds. power 0 to 1. */
 cheer(x,z,power=1,radius=45){
  const {cheers,cheerR}=this.mood,i=this.next;this.next=(i+1)%4
  cheers.value[i].set(x,z,this.stage.u.t.value,Math.max(.25,Math.min(1,power)));cheerR.value[i]=radius
 }
 /** list: [x, y, z, yaw, pose or null]. Poses: 0 cheer, 1 clap, 2 film, 3 flag, 4 cup in hand, 5 at ease. */
 group(list,rnd){
  if(!list.length)return
  const o=list[0],root=new T.Group(),all=[],Q=new T.Quaternion(),Y=new T.Vector3(0,1,0),last=[[],[],[],[]]
  root.position.set(o[0],o[1],o[2])
  // Never what one of the last few wears.
  const pick=(row,size,keep)=>{let v,k=0;do v=rnd()*size|0;while(last[row].includes(v)&&k++<9);last[row].unshift(v);last[row].length=Math.min(last[row].length,keep);return v}
  const add=(x,y,z,yaw,w,h,pose,ph,wear,kid)=>{
   const c=COATS[pick(0,COATS.length,5)],l=LEGS[pick(1,LEGS.length,2)],hat=[0,1,2,3,0,1,0,2][pick(2,8,2)],hair=rnd(),age=rnd()
   const skin=rnd()<.8?rnd()*.3:.5+.5*rnd(),extra=(rnd()<.2?1:0)+(rnd()<.16?2:0)+(!(wear&48)&&!kid&&rnd()<.16?4:0)+(rnd()<.2?8:0)+(!kid&&hair<.55&&rnd()<.24?64:0)
   all.push({coat:[...c.map(v=>v*(.85+.25*rnd())),pose],legs:[...l,ph],look:[skin,!kid&&age>.8?2:rnd()**1.6,[.1,.35,.52,.7,.9][pick(3,5,3)],wear+extra],
    more:[wear&32&&hat===3?0:hat,hair<.55?0:hair<.85?1:2,[0,0,1,2,3,4,1,0][rnd()*8|0],kid?-.2:(rnd()*2-.8)],
    m:new T.Matrix4().compose(new T.Vector3(x-o[0],y-o[1],z-o[2]),Q.setFromAxisAngle(Y,yaw),new T.Vector3(w,h,w))})
  }
  for(const [x,y,z,yaw,set] of list){
   const kid=rnd()<.12,h=kid?.62+.2*rnd():.92+.17*rnd(),w=kid?h*1.12:.95+.09*rnd(),ph=rnd()*9,pose=set??[0,0,1,1,2,3,3,5][rnd()*8|0]
   const father=!kid&&set===null&&rnd()<.065
   add(x,y,z,yaw,w,h,father?5:pose,ph,father?32:0,kid)
   if(father){const k=.56+.06*rnd();add(x-Math.sin(yaw)*.035,y+1.475*h-.86*k,z-Math.cos(yaw)*.035,yaw,k*1.1,k,rnd()<.5?3:0,ph,16,true)}
  }
  const n=all.length,mats=all.map(a=>a.m),flat=k=>new Float32Array(all.flatMap(a=>a[k])),coat=flat('coat'),legs=flat('legs'),look=flat('look'),more=flat('more')
  const make=g=>{
   const q=g.clone();for(const [k,a] of [['iCoat',coat],['iLegs',legs],['iLook',look],['iMore',more]])q.setAttribute(k,new T.InstancedBufferAttribute(a,4))
   const m=new T.InstancedMesh(q,this.material,n);mats.forEach((x,i)=>m.setMatrixAt(i,x));m.computeBoundingSphere();m.boundingSphere.radius+=1.6;root.add(m);return m
  }
  const g={root,near:make(this.near),mid:make(this.mid),far:make(this.far),speck:make(this.speck),center:root.position.clone()}
  this.stage.scene.add(root);this.groups.push(g)
 }
 /** path: points [x, y, z] on open ground. A few people walk it, there and back. */
 walk(path,n,rnd){
  const start=path[0],from=this.groups.length;this.group(Array.from({length:n},()=>[...start,0,6]),rnd)
  const g=this.groups[from],long=[0];for(let i=1;i<path.length;i++)long.push(long[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][2]-path[i-1][2]))
  const mid=path[path.length>>1],r=long.at(-1)/2+4;g.center.set(...mid)
  g.walk={path,long,at:rnd()*long.at(-1)*2,pace:.95+.3*rnd(),size:Array.from({length:n},(_,i)=>{const m=new T.Matrix4();g.near.getMatrixAt(i,m);return [m.elements[5],Math.hypot(m.elements[0],m.elements[2])]}),
   // The car keeps clear of them like of everyone else.
   folk:Array.from({length:n},()=>({x:start[0],y:start[1],z:start[2],r:.42,cow:false,fenced:false,s:0}))}
  for(const m of [g.near,g.mid,g.far,g.speck])m.boundingSphere=new T.Sphere(new T.Vector3(mid[0]-start[0],mid[1]-start[1],mid[2]-start[2]),r)
  ;(this.walking||=[]).push(...g.walk.folk);this.stride(g,0);return g
 }
 stride(g,dt){
  const w=g.walk,all=w.long.at(-1),o=g.root.position,M=this.M||=new T.Matrix4(),q=this.q||=new T.Quaternion(),v=this.v||=new T.Vector3(),s=this.s||=new T.Vector3(),Y=this.Y||=new T.Vector3(0,1,0);w.at=(w.at+w.pace*dt)%(all*2)
  w.size.forEach(([h,b],i)=>{
   let d=(w.at-i*1.5+all*2)%(all*2),back=d>all;if(back)d=all*2-d
   let k=1;while(k<w.long.length-1&&w.long[k]<d)k++
   const a=w.path[k-1],c=w.path[k],f=(d-w.long[k-1])/Math.max(.01,w.long[k]-w.long[k-1]),e=back?-1:1,dx=c[0]-a[0],dz=c[2]-a[2],l=Math.hypot(dx,dz)||1,off=.28*(i%2?1:-1)
   const x=a[0]+dx*f-dz/l*off,z=a[2]+dz*f+dx/l*off,y=this.stage.world.land(x,z)
   Object.assign(w.folk[i],{x,y,z});q.setFromAxisAngle(Y,Math.atan2(dx*e,dz*e));M.compose(v.set(x-o.x,y-o.y-.02,z-o.z),q,s.set(b,h,b));for(const m of [g.near,g.mid,g.far,g.speck])m.setMatrixAt(i,M)
  })
  for(const m of [g.near,g.mid,g.far,g.speck])m.instanceMatrix.needsUpdate=true
 }
 update(c,dt=0){
  this.mood.pace.value=c?Math.hypot(c.u||0,c.v||0):0
  const p=this.stage.eye,zoom=this.stage.camera.fov<25?2:1
  for(const g of this.groups){const d=g.center.distanceTo(p)/zoom;g.root.visible=d<650;if(g.walk&&d<650&&dt>0)this.stride(g,Math.min(dt,.1));const k=d<14?0:d<30?1:d<105?2:3;g.near.visible=k===0;g.mid.visible=k===1;g.far.layers.mask=k===2?3:2;g.far.visible=k<3;g.speck.visible=k===3}
 }
}
