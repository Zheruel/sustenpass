import * as T from 'three'
import {common} from '../graphics.js'
import {Shape} from '../stock.js'

// People who came to see the pass open. One body, moved in the shader: the
// arms wave, clap or film, and clothes, skin, hair and hat come per person.
// Colour channel: x what it is made of, y which part of the arms, z shade.
const SKIN=0,COAT=1,TROUSER=2,HAIR=3,SHOE=4,HAT=5,DARK=6,FLAG=7
class Body extends Shape{
 /** Rings from bottom to top: [y, x, z, half width, half depth]. */
 tower(c,rings,n=10){
  const a=[],i=[]
  rings.forEach(([y,x,z,w,d],k)=>{for(let j=0;j<n;j++){const u=j*2*Math.PI/n;a.push(x+w*Math.cos(u),y,z+d*Math.sin(u));if(k){const p=k*n+j,q=k*n+(j+1)%n;i.push(p-n,p,q-n,q-n,p,q)}}})
  const e=(rings.length-1)*n;for(let j=1;j<n-1;j++)i.push(0,j,j+1,e,e+j+1,e+j)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(i);g.computeVertexNormals();return this.put(g,c)
 }
 egg(c,a,b,d,x,y,z,n=10){const g=new T.SphereGeometry(1,n,Math.ceil(n*.7));g.scale(a,b,d);g.computeVertexNormals();return this.put(g,c,x,y,z)}
}
// Second channel: 1-4 arms, 6 what the right hand holds, 7 head, 5 legs, and
// what only some wear: 11 bobble hat, 12 cap, 13 brim, 14 long hair, 15 bun,
// 16 sunglasses, 17 scarf, 18 backpack, 19 phone.
function person(){
 const s=new Body()
 for(const k of [-1,1]){
  const x=.088*k
  s.tower([TROUSER,5,1],[[.07,x*1.12,0,.052,.056],[.3,x*1.1,-.006,.062,.068],[.5,x*1.05,.008,.062,.068],[.74,x,0,.082,.09],[.95,x*.86,0,.072,.084]],9)
  s.egg([SHOE,5,1],.05,.052,.13,x*1.14,.045,.045,8)
  // Arms hang down at rest. 1, 2 upper arm, 3, 4 below the elbow.
  const up=k<0?1:2,low=up+2,ax=.205*k
  s.tower([COAT,up,1],[[1.075,ax*1.1,0,.047,.052],[1.14,ax*1.09,0,.049,.054],[1.2,ax*1.08,0,.05,.055],[1.28,ax*1.06,0,.053,.059],[1.39,ax*1.,0,.066,.075],[1.45,ax*.92,0,.056,.068],[1.485,ax*.78,-.004,.03,.045]],9)
  s.tower([COAT,low,.97],[[.905,ax*1.14,.012,.036,.038],[1.0,ax*1.13,.004,.045,.048],[1.085,ax*1.1,0,.0475,.0525]],8)
  s.egg([SKIN,low,1],.024,.052,.038,ax*1.15,.862,.012,7);s.egg([SKIN,low,.97],.012,.032,.014,ax*1.05,.87,.04,5)
 }
 s.tower([COAT,0,1],[[.85,0,0,.174,.135],[.97,0,0,.17,.13],[1.1,0,.004,.156,.118],[1.25,0,.012,.178,.132],[1.35,0,.006,.192,.13],[1.42,0,-.002,.184,.116],[1.47,0,-.01,.136,.098],[1.515,0,-.014,.082,.078]],16)
 s.tower([COAT,0,.7],[[1.47,0,-.022,.09,.09],[1.51,0,-.02,.084,.083],[1.532,0,-.012,.072,.072]],12)
 s.tower([SKIN,7,.88],[[1.44,0,-.01,.052,.052],[1.58,0,.0,.048,.052]],8)
 // The head: chin, jaw, cheeks, temples, crown. The face is painted by the shader.
 s.tower([SKIN,7,1],[[1.548,0,.036,.026,.034],[1.56,0,.028,.044,.054],[1.585,0,.018,.06,.074],[1.62,0,.013,.07,.086],[1.655,0,.01,.0755,.092],[1.7,0,.004,.0755,.094],[1.735,0,0,.062,.078],[1.757,0,0,.034,.044]],14)
 s.tower([SKIN,7,1.02],[[1.624,0,.096,.0125,.016],[1.634,0,.097,.0115,.015],[1.672,0,.092,.006,.008]],6)
 for(const k of [-1,1])s.egg([SKIN,7,.92],.011,.025,.017,.076*k,1.648,-.002,6)
 s.egg([HAIR,7,1],.0835,.085,.094,0,1.703,-.016,12)
 s.egg([HAIR,7,.9],.069,.07,.05,0,1.632,-.05,10)
 s.tower([HAIR,14,.94],[[1.4,0,-.085,.085,.03],[1.5,0,-.078,.098,.05],[1.6,0,-.05,.094,.066],[1.7,0,-.03,.09,.082],[1.77,0,-.012,.05,.05]],10)
 s.egg([HAIR,15,.96],.04,.04,.036,0,1.735,-.105,8)
 s.tower([HAT,11,1],[[1.695,0,-.004,.0915,.107],[1.728,0,-.006,.094,.108],[1.785,0,-.012,.075,.086],[1.82,0,-.016,.03,.034]],12);s.egg([HAT,11,1.25],.03,.03,.03,0,1.842,-.016,7)
 s.tower([HAT,12,1],[[1.7,0,-.004,.0895,.105],[1.745,0,-.006,.084,.098],[1.778,0,-.01,.058,.066],[1.79,0,-.012,.02,.02]],12);s.tower([HAT,12,.8],[[1.697,0,.125,.062,.058],[1.706,0,.12,.066,.062]],10)
 s.tower([HAT,13,.86],[[1.697,0,0,.17,.185],[1.706,0,0,.165,.18]],14);s.tower([HAT,13,1],[[1.7,0,-.004,.09,.105],[1.755,0,-.006,.08,.094],[1.788,0,-.01,.062,.072]],12)
 for(const k of [-1,1])s.egg([DARK,16,1],.026,.017,.008,.031*k,1.668,.1,7)
 s.tower([DARK,16,1],[[1.67,0,.004,.079,.094],[1.676,0,.004,.079,.094]],10)
 s.tower([HAT,17,.95],[[1.475,0,-.012,.088,.088],[1.505,0,-.01,.098,.1],[1.54,0,-.006,.076,.078]],10);s.box([HAT,17,.9],.046,.17,.014,.04,1.405,.128)
 s.tower([HAT,18,.75],[[1.02,0,-.18,.12,.07],[1.1,0,-.195,.135,.085],[1.32,0,-.19,.13,.08],[1.42,0,-.17,.09,.05]],10)
 // A paper flag, or a phone held in both hands.
 const stick=new T.CylinderGeometry(.006,.006,.56,5);s.put(stick,[FLAG,6,.3],.236,.66,.02)
 const cloth=new T.PlaneGeometry(.3,.21,4,1);s.put(cloth,[FLAG,6,1],.39,.485,.02)
 s.box([DARK,19,1],.075,.012,.15,.2,.815,.04)
 // Heads sit lower and a little larger than drawn: warmer figures.
 for(const g of s.list){const p=g.attributes.position,k=g.attributes.color.getY(0);if(k===7||k>10&&k<17)for(let i=0;i<p.count;i++){p.setY(i,1.6+(p.getY(i)-1.655)*1.13);p.setX(i,p.getX(i)*1.13);p.setZ(i,.018+p.getZ(i)*1.13)}}
 return s.geometry()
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
   float aa=fwidth(vL.y)*.8+.0008,x=abs(vL.x),kid=0.;vec2 eye=vec2((x-.034)/1.35,vL.y-1.6175);float r=length(eye),pen=1.-smoothstep(.004,.012,aa);
   base=mix(base,base*vec3(1.05,.72,.68),(1.-smoothstep(.006,.03,length(vec2(x-.046,vL.y-1.578))))*.6);
   base*=1.-.2*(1.-smoothstep(.008,.024,length(vec2(x-.034,(vL.y-1.624)*1.2))));
   base=mix(base,vec3(.9,.89,.87),(1.-smoothstep(.0095-aa,.0095+aa,r))*pen);
   base=mix(base,mix(vec3(.05,.035,.03),vec3(.12,.2,.28),step(.7,fract(vS.w*7.7))),1.-smoothstep(.0058-aa,.0058+aa,length(vec2(x-.034,vL.y-1.617))));
   base=mix(base,vec3(.1,.06,.05),(1.-smoothstep(.0014,.0014+2.*aa,abs(vL.y-1.6268+(x-.034)*(x-.034)*9.)))*step(abs(x-.034),.015)*.8);
   base=mix(base,vec3(.14,.09,.06),(1.-smoothstep(.0026,.0026+2.*aa,abs(vL.y-1.645-.004*vS.y+(x-.034)*(x-.034)*11.)))*step(abs(x-.034),.02)*.8);
   float open_=.0022+.0135*smoothstep(.15,.6,vS.y),my=vL.y-(1.5595+7.*vL.x*vL.x),mw=.026+.004*vS.y,in_=1.-smoothstep(1.-aa/open_*.6,1.+aa/open_,length(vec2(vL.x/mw,my/open_)));
   base=mix(base,base*vec3(.86,.5,.48),1.-smoothstep(1.,1.5,length(vec2(vL.x/(mw+.002),my/(open_+.004)))));
   base=mix(base,my>open_*.15&&open_>.006?vec3(.9,.88,.84):vec3(.25,.05,.05),in_);
   // Some have a beard.
   if(vS.z>1.5)base=mix(base,vec3(.2,.135,.1),smoothstep(1.574,1.555,vL.y-.32*x)*.7*(1.-in_));
  }
  if(vKind>6.5&&vL.x>.24){vec2 q=abs(vec2(vL.x-.39,vL.y-.485));base=min(q.x,q.y)<.02&&max(q.x,q.y)<.066?vec3(.95):vec3(.82,.04,.05);}
  float vis=shadeAt(vP,n),nl=dot(n,sun),soft_=vKind<.5?.3:.12,direct=sqrt(clamp((nl+soft_)/(1.+soft_),0.,1.));
  float ao=(.55+.45*smoothstep(0.,.9,vL.y))*clamp(daylight(vP).b,.45,1.);
  vec3 c=base*sumLight(skyTone(n.y)*ao,sunTone()*direct*vis);
  if(vKind<.5)c+=vec3(.12,.035,.02)*sunTint*vis*smoothstep(-.35,.15,nl)*(1.-smoothstep(.1,.5,nl));
  c+=base*skyTone(1.)*.5*pow(1.-max(0.,dot(n,e)),3.);
  gl_FragColor=vec4(fogged(c,vP,d),1.);
 }`
const COATS=[[.84,.06,.22],[.96,.66,.05],[.04,.5,.56],[.9,.9,.87],[.09,.13,.36],[.27,.5,.13],[.9,.28,.05],[.45,.16,.5],[.13,.33,.7],[.2,.2,.22],[.62,.78,.86],[.95,.55,.6],[.35,.3,.2],[.55,.08,.1]]
const LEGS=[[.1,.14,.25],[.16,.16,.17],[.38,.33,.25],[.22,.27,.36],[.45,.43,.4],[.12,.1,.1]]
export class People{
 constructor(stage){
  this.stage=stage;this.mood={pace:{value:0},cheers:{value:Array.from({length:4},()=>new T.Vector4(0,0,-99,0))},cheerR:{value:[1,1,1,1]}};this.next=0;this.near=person();this.mid=thin(this.near,.05);this.far=thin(this.near,.1);this.speck=thin(this.near,.19);this.groups=[]
  this.material=new T.ShaderMaterial({uniforms:{...stage.u,...this.mood},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  ;(stage.alive||=[]).push((dt,c)=>this.update(c));stage.crowd=this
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
 update(c){
  this.mood.pace.value=c?Math.hypot(c.u||0,c.v||0):0
  const p=this.stage.camera.position,zoom=this.stage.camera.fov<25?2:1
  for(const g of this.groups){const d=g.center.distanceTo(p)/zoom;g.root.visible=d<650;const k=d<14?0:d<30?1:d<105?2:3;g.near.visible=k===0;g.mid.visible=k===1;g.far.layers.mask=k===2?3:2;g.far.visible=k<3;g.speck.visible=k===3}
 }
}
