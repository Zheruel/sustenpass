import * as T from 'three'
import {common,rand} from '../graphics.js'
import {store} from '../play/store.js'

// Who lives here. Marmots on the meadows above the forest: one stands guard,
// and when a car comes close it whistles and all of them run for the burrow.
// They remember: a colony that has often been disturbed goes sooner. Chamois
// in the gullies, ibex on the rocks around the pass, butterflies by the road.
// Bodies look along +z and come from tools/beasts.mjs, in three sizes. rig:
// joint (0 body, 1 neck and head, 2-5 legs, 6 tail, 7 ear), how far a point
// follows it, length of the fur, open sky. comb: which way the hair lies.
const LAYERS=9
function herdbook(buffer){
 const view=new DataView(buffer),n=view.getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),o=4+n+(4-n%4)%4,out={}
 for(const {name,lods} of head)out[name]=lods.map(l=>{
  const g=new T.BufferGeometry(),p=new Int16Array(buffer,o+l.pos,l.n*3),at=(A,k,s,norm=true)=>new T.BufferAttribute(new A(buffer,o+l[k],l.n*s),s,norm)
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,v=>v/20000),3))
  g.setAttribute('normal',at(Int8Array,'nor',4));g.setAttribute('color',at(Uint8Array,'col',4));g.setAttribute('rig',at(Uint8Array,'rig',4,false));g.setAttribute('comb',at(Int8Array,'com',4))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,o+l.idx,l.i),1));g.computeBoundingSphere();return g
 })
 return out
}
const vertex=`
 attribute vec4 color,rig,comb;attribute vec4 iPose;
 uniform float t;uniform vec3 carPos;uniform vec2 neck,poll;uniform float small,layer,coat;
 varying vec3 vC,vP,vN,vL,vH;varying vec4 vR;varying float vOwn,vRun;
 vec3 tilt(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
 vec3 turn(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}
 vec3 P_,N_,H_;
 void about(vec3 o,float a){P_=o+tilt(P_-o,a);N_=tilt(N_,a);H_=tilt(H_,a);}
 void swing(vec3 o,float a){P_=o+turn(P_-o,a);N_=turn(N_,a);H_=turn(H_,a);}
 // iPose: standing up, running, own number, watchful.
 void main(){
  float part=rig.x,w=rig.y/255.,fur=rig.z/255.;mat4 m=modelMatrix*instanceMatrix;
  P_=position;N_=normal;H_=comb.xyz;vL=position;vC=color.rgb;vR=vec4(part,w,fur,rig.w/255.);vOwn=fract(iPose.z*7.31);vRun=iPose.y;
  float own=iPose.z*17.,run=iPose.y,up=iPose.x,stride=t*(small>.5?19.:8.5)+own;
  vec3 to=transpose(mat3(m))*(carPos-m[3].xyz);float far_=length(carPos.xz-m[3].xz),car=max(iPose.w,1.-smoothstep(70.,190.,far_));
  float side=sign(position.x);
  if(part>6.5){
   // An ear turns by itself now and then.
   float f=sin(t*.9+own*7.+side*2.3),flick=smoothstep(.93,.99,f)*sin(t*31.);swing(vec3(side*.04,poll.x,poll.y-.02),side*w*(.28*sin(t*.37+own*3.+side)+.5*flick));
  }
  if(part>1.5&&part<5.5){
   float phase=part==2.||part==5.?0.:3.14;if(small>.5)phase=part>3.5?2.2+.35*side:.35*side;
   float a=run*.85*sin(stride+phase);
   // Sitting up, the forepaws hang before the chest.
   if(part<3.5)a+=up*.82;else a*=1.-up;
   about(vec3(0.,small>.5?.085:.52,part>3.5?(small>.5?-.10:-.28):(small>.5?.11:.23)),a*w);
  }
  if(part==1.||part==7.){
   float n=part==7.?1.:min(1.,w/.7),h=part==7.?1.:clamp((w-.7)/.3,0.,1.);if(small>.5){n=w;h=w;}
   // Grazing, then up for a look around, or at what comes along the road.
   float down=smoothstep(-.35,.15,sin(t*.17+own*3.))*(1.-car)*(1.-up)*(1.-run);
   float yaw=clamp(atan(to.x,to.z),-1.25,1.25)*car*(1.-run)+(1.-car)*(1.-down)*.7*sin(t*.41+own*5.);
   vec3 o=vec3(0.,neck);
   swing(vec3(0.,poll),yaw*.6*h);about(vec3(0.,poll),h*(small>.5?.1*down+up*1.1+.05*sin(t*1.3+own):.2-.62*down+.05*sin(t*1.3+own)+down*.035*sin(t*9.+own)));
   swing(o,yaw*.4*n*(1.-down));about(o,n*(down*(small>.5?.55:1.92)+.02*sin(t*.8+own)));
  }
  if(part==6.){float a=(small>.5?.25+.5*run:.5*smoothstep(.7,1.,sin(t*.6+own*9.)))*sin(t*(small>.5?3.:17.)+own);swing(vec3(0.,0.,small>.5?-.2:-.42),a*w);if(small>.5)about(vec3(0.,.07,-.2),w*(.45*run-.12));}
  // A marmot on guard: the back bends up from the hips, the feet stay.
  if(small>.5){float b=part==1.?1.:smoothstep(-.17,.07,position.z);if(part>3.5&&part<5.5)b*=1.-w;about(vec3(0.,.075,-.085),-1.27*up*b);P_.y+=.012*up*b;}
  if(part<.5)P_.x*=1.+.02*sin(t*(small>.5?2.6:1.5)+own)*smoothstep(small>.5?.03:.42,small>.5?.1:.55,position.y);
  P_.y+=run*(small>.5?.05:.10)*abs(sin(stride*.5));
  if(small>.5&&run>0.&&part<1.5){float gallop=.16*run*sin(stride);about(vec3(0.,.09,-.05),gallop);}
  // Hair: every layer a little further out, lying down towards its tip.
  float hair=coat*fur*layer;P_+=N_*hair*.62+H_*hair*layer*.95;
  vec4 q=m*vec4(P_,1.);vP=q.xyz;vN=mat3(m)*N_;vH=mat3(m)*H_;gl_Position=projectionMatrix*(viewMatrix*q);
 }`
const fragment=common+`
 varying vec3 vC,vP,vN,vL,vH;varying vec4 vR;varying float vOwn,vRun;uniform float small,layer,coat;
 float cell(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
 void main(){
  vec3 e=cameraPosition-vP,n=normalize(vN);float d=length(e);e/=d;
  float k=small>.5?2.2:1.,hair=1.-smoothstep(9.,34.,d),furry=smoothstep(.02,.2,vR.z);
  if(layer>0.){
   if(vR.z<.03)discard;
   // Strands about as wide as a pixel, never finer than real ones.
   float size=max(small>.5?.00125:.0021,d*.00062);size=exp2(ceil(log2(size)*2.)*.5);
   float strand=cell(floor(vL/size)+71.);
   if(strand<layer*(.80+.17*layer)+.06)discard;
  }
  float streak=.55*fb(vec2(vL.y*97.+vL.x*121.,vL.z*31.)*k)+.45*fb(vec2(vL.y*47.-vL.x*59.,vL.z*15.)*k),patch_=fb(vL.zy*4.7*k+vL.x*3.);
  // Each animal has a coat of its own, some redder, some darker.
  vec3 base=vC*mix(vec3(.84,.85,.87),vec3(1.12,1.08,1.03),vOwn)*(.86+.28*patch_);
  // The painted colours are those of a photograph; in full sun they need less red.
  float grey=dot(base,vec3(.3,.59,.11));base=mix(vec3(grey),base,.60)*vec3(.95,.97,1.);
  base*=1.+furry*hair*.38*(streak-.5);
  // Dark at the root, paler where the tips catch the light.
  if(layer>0.)base*=.62+.62*layer;else base*=mix(1.,.74,furry*(1.-smoothstep(5.,13.,d)));
  float gloss=1.-smoothstep(.02,.06,vR.z),eye=gloss*(1.-smoothstep(.035,.05,vC.r));
  n=normalize(n+furry*hair*.30*vec3(streak-.5,patch_-.5,.5-streak));if(dot(n,e)<0.)n=normalize(n-1.02*dot(n,e)*e);
  float vis=shadeAt(vP,n),open=vR.w,ao=mix(.35,1.,open)*mix(1.,clamp(daylight(vP).b,.48,1.),.9);
  vec3 S=sunTone()*vis;
  vec3 c=lit(base,n,vis,ao);
  // Light that runs along the hair, and through its ends against the sun.
  float th=dot(normalize(vH+n*.35),normalize(sun+e)),along=pow(max(0.,1.-th*th),24.),rim=1.-sat(dot(n,e));
  c+=furry*S*(base*.10+.02)*along*sat(dot(n,sun)*2.+.3)+furry*base*S*rim*rim*rim*(.22+.5*pow(max(0.,-dot(e,sun)),3.));
  vec3 r=reflect(-e,n);float f=.04+.96*pow(1.-sat(dot(n,e)),5.);
  if(gloss>0.)c+=gloss*mix(.25,1.,eye)*(skyTone(max(0.,r.y))*f*2.+S*pow(sat(dot(r,sun)),mix(18.,240.,eye))*mix(.10,1.6,eye));
  gl_FragColor=vec4(fogged(c,vP,d),vRun>.02?.26:.2);
 }`
const wingV=`
 uniform vec3 lodShift;attribute vec4 iAt,iKind;uniform float t;varying vec3 vP,vN,vC;varying vec2 q;
 void main(){
  vec4 a=iAt;float own=iKind.w*40.,far_=distance(a.xyz,(cameraPosition+lodShift));
  if(far_>46.){gl_Position=vec4(2.,2.,2.,1.);return;}
  // From flower to flower: it wanders, dips and now and then settles.
  float T_=t+own,rest=smoothstep(.55,.8,sin(T_*.23));T_-=0.;
  vec3 way=vec3(sin(T_*.61)+.5*sin(T_*1.37+1.),0.,cos(T_*.47)+.5*cos(T_*1.13))*a.w;
  way.y=mix(.55+.30*sin(T_*1.9)+.12*sin(T_*7.3),.30,rest);way.xz*=1.-.6*rest;
  float yaw=T_*.7+2.*sin(T_*.43),flap=mix(.25+1.05*abs(sin(T_*17.)),1.25+.12*sin(T_*2.),rest),size=iKind.z;
  vec3 p=position;q=p.xz;float s=sign(p.x);p=vec3(abs(p.x)*cos(flap)*s,abs(p.x)*sin(flap),p.z)*size;
  vN=vec3(-s*sin(flap),cos(flap),0.);float c=cos(yaw),n=sin(yaw);
  p=vec3(c*p.x+n*p.z,p.y,c*p.z-n*p.x);vN=vec3(c*vN.x,vN.y,-n*vN.x);
  vP=a.xyz+way+p;vC=vec3(iKind.xy,iKind.w);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`
const wingF=common+`
 varying vec3 vP,vN,vC;varying vec2 q;
 void main(){
  float kind=vC.x,x=abs(q.x),r=length(vec2(x-.45,(abs(q.y)-.36)*1.1));vec3 base;
  float rim=smoothstep(.70,.86,length(vec2(x*.92,q.y*.95)));
  // Tortoiseshell, chalkhill blue, marbled white, apollo of the high screes.
  if(kind<.5){base=mix(vec3(.84,.35,.07),vec3(.07,.05,.045),max(rim,smoothstep(.62,.7,fb(q*vec2(9.,11.)+3.))*step(0.,q.y)));}
  else if(kind<1.5)base=mix(vec3(.30,.48,.80),vec3(.90),rim);
  else if(kind<2.5)base=mix(vec3(.92,.91,.86),vec3(.09,.08,.07),max(rim*.8,smoothstep(.50,.6,fb(q*vec2(7.,8.)+9.))));
  else base=mix(vec3(.93,.92,.86),vec3(.70,.05,.04),(1.-smoothstep(.09,.12,r))*step(q.y,0.));
  base=mix(base,vec3(.06,.05,.045),1.-smoothstep(.035,.06,x));
  vec3 n=normalize(vN),e=normalize(cameraPosition-vP);if(dot(n,e)<0.)n=-n;
  float vis=shadeAt(vP,vec3(0.,1.,0.)),nl=dot(n,sun);
  vec3 c=base*sumLight(skyTone(n.y),sunTone()*vis*sqrt(max(max(nl,0.),max(-nl,0.)*.55)));
  gl_FragColor=vec4(fogged(c,vP,distance(vP,cameraPosition)),.26);
 }`
const CALL=43
export class Fauna{
 constructor(stage,data){
  this.stage=stage;this.groups=[];this.M=new T.Matrix4();this.q=new T.Quaternion();this.v=new T.Vector3();this.s=new T.Vector3()
  const books=herdbook(data),coat={marmot:.030,chamois:.030,ibex:.036}
  const kind=(name,small,neck,poll,at,far)=>{
   const u={...stage.u,small:{value:small},neck:{value:new T.Vector2(...neck)},poll:{value:new T.Vector2(...poll)},coat:{value:coat[name]}}
   const make=layer=>new T.ShaderMaterial({uniforms:{...u,layer:{value:layer}},vertexShader:vertex,fragmentShader:fragment})
   return {lod:books[name],at,far,mat:make(0),fur:Array.from({length:LAYERS},(_,i)=>make((i+1)/LAYERS))}
  }
  this.kinds={marmot:kind('marmot',1,[.150,.115],[.180,.205],[17,42],130),chamois:kind('chamois',0,[.655,.285],[.945,.500],[26,80],460),ibex:kind('ibex',0,[.655,.285],[.945,.500],[26,80],520)}
  const rnd=rand(1909);this.known=store.get('marmots',{})
  this.count={marmots:this.colonies(rnd),game:this.game(rnd),butterflies:this.butterflies(rnd)}
  ;(stage.alive||=[]).push((dt,c)=>this.update(dt,c))
 }
 make(kind,list){
  // list: [x, y, z, yaw, size, up]
  const k=this.kinds[kind],n=list.length,o=list[0],root=new T.Group(),pose=new Float32Array(n*4);root.position.set(o[0],o[1],o[2])
  const attr=new T.InstancedBufferAttribute(pose,4);attr.setUsage(T.DynamicDrawUsage)
  const lods=k.lod.map(g=>{const q=new T.BufferGeometry();for(const a in g.attributes)q.setAttribute(a,g.attributes[a]);q.setIndex(g.index);q.setAttribute('iPose',attr);q.boundingSphere=g.boundingSphere;const m=new T.InstancedMesh(q,k.mat,n);m.layers.enable(1);root.add(m);return m})
  // Fur is drawn only for whoever is close enough to see it.
  const fur=k.fur.map(f=>{const m=new T.InstancedMesh(lods[0].geometry,f,n);m.instanceMatrix=lods[0].instanceMatrix;m.visible=false;m.boundingSphere=lods[0].boundingSphere;root.add(m);return m})
  const g={kind,root,lods,fur,pose:attr,at:list.map(([x,y,z,yaw,size,up=0],i)=>({x,y,z,yaw,size,up,X:x,Y:y,Z:z,sink:0,wait:0,i})),center:root.position.clone()}
  g.at.forEach((a,i)=>pose.set([a.up,0,(i*.618+o[0]*.013)%1,0],i*4));this.place(g,true)
  for(const m of lods){m.computeBoundingSphere();m.boundingSphere.radius+=kind==='marmot'?9:2}
  for(const m of fur)m.boundingSphere=lods[0].boundingSphere
  root.updateMatrixWorld(true);this.stage.scene.add(root);this.groups.push(g);return g
 }
 place(g){
  const {M,q,v,s}=this,o=g.root.position
  g.at.forEach((a,i)=>{q.setFromAxisAngle(s.set(0,1,0),a.yaw);const k=a.size*(1-.75*a.sink);M.compose(v.set(a.X-o.x,a.Y-o.y-a.sink*.24,a.Z-o.z),q,s.set(k,k,k));for(const m of g.lods)m.setMatrixAt(i,M)})
  for(const m of g.lods)m.instanceMatrix.needsUpdate=true;g.pose.needsUpdate=true
 }
 /** A burrow on open grass and three to five of them around it. */
 colonies(rnd){
  const {road,world}=this.stage,N=new T.Vector3(),p={};let n=0
  for(const s of [8080,8480,9820,10120,10620,11280,11780,12700,12980,13380,13900,14240,14700,15180,15560,15860]){
   const side=rnd()<.5?-1:1;road.at(s,p);if(p.tunnel)continue
   let done=false
   for(const e of [side,-side])for(let t=0;t<70&&!done;t++){
    const l=e*(p.width+6+rnd()*24),f=(rnd()-.5)*50,x=p.x-p.sn*l+p.c*f,z=p.z+p.c*l+p.sn*f,y=world.land(x,z)
    if(y<-1e3||world.hit(x,z,1.4)||world.beside(x,z)||y>p.y+12||y<p.y-5)continue
    world.normal(x,z,N,1.2);if(N.y<.83||world.surface(x,z)!=='grass')continue
    const list=[],m=3+(rnd()*3|0)
    for(let i=0;i<m*5&&list.length<m;i++){
     const a=rnd()*6.28,r=.9+rnd()*4.4,X=x+r*Math.cos(a),Z=z+r*Math.sin(a),Y=world.land(X,Z);if(Y<-1e3||world.hit(X,Z,.4)||world.beside(X,Z)||Math.abs(Y-y)>r*.6||list.some(q=>Math.hypot(q[0]-X,q[2]-Z)<.7))continue
     list.push([X,Y,Z,rnd()*6.28,(i&3?1:.62)*(1.05+.25*rnd()),list.length?+(rnd()<.35):1])
    }
    if(list.length<3)continue
    const g=this.make('marmot',list);g.home=[x,y,z];g.id=s;g.calm=true;n+=list.length;done=true
   }
  }
  return n
 }
 /** Where rock and grass meet, in sight of the road and well above it. */
 game(rnd){
  const {road,world}=this.stage,N=new T.Vector3(),p={},q={};let n=0
  const seen=(x,y,z)=>{for(const back of [0,40,-40]){road.at(p.s+back,q);if(q.tunnel)continue;let ok=true;for(let i=1;i<12&&ok;i++){const u=i/12,h=world.land(q.x+(x-q.x)*u,q.z+(z-q.z)*u);ok=h<q.y+1.3+(y+.6-q.y-1.3)*u}if(ok)return true}return false}
  for(const [kind,s,m] of [['chamois',6650,5],['chamois',7900,6],['chamois',9880,5],['chamois',11600,7],['ibex',12560,6],['ibex',13460,8],['chamois',13960,6],['ibex',14620,7],['ibex',15480,9],['ibex',15960,7]]){
   road.at(s,p);const list=[]
   for(let t=0;t<260&&!list.length;t++){
    const l=(rnd()<.5?-1:1)*(38+rnd()*105),f=(rnd()-.5)*170,x=p.x-p.sn*l+p.c*f,z=p.z+p.c*l+p.sn*f,y=world.land(x,z)
    if(y<p.y+8||y>p.y+85||world.beside(x,z))continue
    world.normal(x,z,N,2);if(N.y<.70||N.y>.95||!seen(x,y,z))continue
    for(let i=0;i<m*9&&list.length<m;i++){
     const a=rnd()*6.28,r=i?2+rnd()*13:0,X=x+r*Math.cos(a),Z=z+r*Math.sin(a),Y=world.land(X,Z);if(Y<-1e3||world.hit(X,Z,.7))continue
     world.normal(X,Z,N,.8);if(N.y<.66||list.some(o=>Math.hypot(o[0]-X,o[2]-Z)<1.8))continue
     // They stand across the slope.
     const along=Math.atan2(N.z,-N.x)+(rnd()<.5?0:Math.PI)+(rnd()-.5)*.7;list.push([X,Y-.03,Z,along,(i%4===3?.68:1)*(.92+.16*rnd())])
    }
    if(list.length<3)list.length=0
   }
   if(list.length){this.make(kind,list);n+=list.length;(this.spots||=[]).push([kind,s,list[0].slice(0,3).map(Math.round)])}
  }
  return n
 }
 butterflies(rnd){
  const {stage}=this,{road,world}=stage,at=[],kind=[],p={}
  for(let t=0;t<7000&&at.length<900*4;t++){
   const s=250+rnd()*15900;road.at(s,p);if(p.tunnel)continue
   const l=(rnd()<.5?-1:1)*(p.width+1.8+rnd()*rnd()*13),x=p.x-p.sn*l,z=p.z+p.c*l,y=world.land(x,z);if(y<-1e3||Math.abs(y-p.y)>5||world.hit(x,z,.6)||world.surface(x,z)!=='grass')continue
   const k=p.y>1800&&rnd()<.45?3:rnd()*3|0;at.push(x,y,z,.7+1.5*rnd());kind.push(k,0,k===1?.021:k===3?.040:.031,rnd())
  }
  const g=new T.InstancedBufferGeometry(),a=[]
  // Fore and hind wing on either side, a fan each.
  for(const e of [-1,1])for(const fan of [[[0,0],[.10,.42],[.86,.78],[.98,.55],[.80,.05]],[[0,0],[.80,.02],[.78,-.40],[.46,-.72],[.08,-.55]]])for(let i=2;i<fan.length;i++)for(const [x,z] of [fan[0],fan[i-1],fan[i]])a.push(e*x,0,z)
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('iAt',new T.InstancedBufferAttribute(new Float32Array(at),4));g.setAttribute('iKind',new T.InstancedBufferAttribute(new Float32Array(kind),4));g.instanceCount=at.length/4
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:stage.u,vertexShader:wingV,fragmentShader:wingF,side:T.DoubleSide}));m.frustumCulled=false;stage.scene.add(m);return at.length/4
 }
 /** From a watching colony to an empty meadow, and back when it is quiet. */
 colony(g,c,dt){
  const d=Math.hypot(c.x-g.home[0],c.z-g.home[2]),v=Math.abs(c.u||0),worn=Math.min(1,(this.known[g.id]||0)/12),reach=15+14*worn+Math.min(26,v*1.05)
  if(g.calm&&d<reach&&v>.8){
   g.calm=false;g.quiet=0;this.known[g.id]=Math.min(99,(this.known[g.id]||0)+1);store.set('marmots',this.known);this.call?.(g.home[0],g.home[2],Math.min(1,18/d))
   for(const a of g.at){a.wait=a.up?.5+.3*a.i%1:.08+.13*a.i;a.go=true}
  }
  let moved=false
  if(!g.calm){
   g.quiet=d>CALL+12*worn||v<.3&&d>9?g.quiet+dt:0
   if(g.quiet>9+16*worn&&g.at.every(a=>a.sink>=1)){g.calm=true;for(const a of g.at){a.back=true;a.wait=1.5*a.i+2*((a.i*.37)%1)}}
  }
  for(const a of g.at){
   if(!a.go&&!a.back)continue
   a.wait-=dt;if(a.wait>0)continue
   moved=true;const [tx,,tz]=a.go?g.home:[a.x,0,a.z],i=a.i*4
   if(a.back&&a.sink>0){a.sink=Math.max(0,a.sink-dt*1.2);if(a.sink>0)continue}
   const dx=tx-a.X,dz=tz-a.Z,left=Math.hypot(dx,dz),speed=a.go?3.9:1.0,want_=left>.05?speed*(.25+.75*Math.min(1,left/.5)):0
   // Off the haunches, into the stride: nobody is at full speed at once.
   a.v=(a.v||0)+(want_-(a.v||0))*Math.min(1,dt*(a.go?4.5:3));const step=Math.min(left,a.v*dt)
   if(left>.05){a.X+=dx/left*step;a.Z+=dz/left*step;a.Y=this.stage.world.land(a.X,a.Z);const want=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(want-a.yaw),Math.cos(want-a.yaw));a.yaw+=turn*Math.min(1,dt*11)}
   const run=left>.05?Math.min(1,a.v/(a.go?3.2:1.7)):0;g.pose.array[i]+=((a.back&&left<=.05||false?a.up:0)-g.pose.array[i])*Math.min(1,dt*7);g.pose.array[i+1]=run
   if(a.go&&left<.35){a.sink=Math.min(1,a.sink+dt*3.6);if(a.sink>=1)a.go=false}
   if(a.back&&left<=.05&&Math.abs(g.pose.array[i]-a.up)<.02)a.back=false
  }
  if(moved)this.place(g)
 }
 forget(){this.known={}}
 update(dt,c){
  const eye=this.stage.eye,zoom=this.stage.camera.fov<25?2.2:1
  for(const g of this.groups){
   const d=g.center.distanceTo(eye)/zoom,k=this.kinds[g.kind];g.root.visible=d<k.far
   if(g.kind==='marmot'&&c&&dt>0&&(d<k.far||!g.calm))this.colony(g,c,Math.min(dt,.1))
   if(!g.root.visible)continue
   const n=d<k.at[0]?0:d<k.at[1]?1:2;g.lods.forEach((m,i)=>{m.visible=i===n})
   const near=n===0&&d<k.at[0]*.75;for(const m of g.fur)m.visible=near
  }
 }
}
