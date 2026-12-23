import * as T from 'three'
import {wheelUniforms} from './coach/wheels.js'
import {common} from './graphics.js'
import {legendMap} from './cabin/legends.js'
import {vehicleLight} from './vehicle-light.js'
import {cabinLight} from './cabin/light.js'

/** What a paint shop needs to know. Colours are light, not screen values. */
const linear=hex=>{const c=new T.Color(hex);return new T.Vector3(c.r,c.g,c.b)}
export function pigment(hex,metal){
 const p=linear(hex),most=Math.max(p.x,p.y,p.z),least=Math.min(p.x,p.y,p.z),vivid=(most-least)/Math.max(.001,most)
 // Solid white, black, yellow and red. Metallic greys, blues and greens.
 const plain=most>.72&&vivid<.25||most<.03||p.x>.45&&p.z<.12
 return {paint:p,flake:metal??(plain?.06:vivid<.25?.8:.42)}
}
export const SHARK='#007ecb'
export const skin=()=>{const {paint,flake}=pigment(SHARK,.3);return {paint:{value:paint},flake:{value:flake},rim:{value:new T.Vector3(.0205,.0212,.0232)},dirt:{value:0},discHeat:{value:new T.Vector2()},soot:{value:.25},pipeGlow:{value:new T.Vector2()},wingLoad:{value:new T.Vector2()}}}
export function finish(stage){
 const uniforms={...stage.u,...wheelUniforms(),inkMap:{value:legendMap()},...skin(),dents:{value:0},rubs:{value:new T.Vector4()},dentA:{value:Array.from({length:10},()=>new T.Vector4())},dentB:{value:Array.from({length:10},()=>new T.Vector4())},braking:{value:0},glassFade:{value:1},cabLight:{value:1},...stage.reflections}
 const vertexShader=`
 uniform vec3 roadUp;
 uniform vec2 wingLoad;
 attribute float kind;
 attribute vec2 ambient;
 varying vec3 vSurfaceView;
 attribute vec3 color;
 varying vec3 vC,vP,vN,vLocal;
 varying vec2 vUV,vVisibility;
 varying float vKind;
 #define DENTS 10
 uniform int dents;
 uniform vec4 dentA[DENTS],dentB[DENTS];
 varying float vHurt;
 void main(){
   vec3 shape=position,bent=normal;vHurt=0.;
   // Sheet metal gives way where it was hit, in folds. Wheels, and what is
   // inside the cabin, stay as they are.
   if(dents>0&&!(abs(position.x)<.2&&length(position.yz)<.38)&&!(kind>23.5&&kind<40.5)&&abs(kind-9.)>.1&&abs(kind-16.)>.1){
     for(int i=0;i<DENTS;i++){
       if(i>=dents)break;
       vec3 d=position-dentA[i].xyz;float z=dentA[i].w,r=dot(d,d)/(z*z);
       if(r>=1.)continue;
       float w=(1.-r)*(1.-r),k=dentB[i].w;vec3 a=vec3(11.,17.,9.),b=vec3(-23.,9.,19.);
       float f1=dot(position,a)+float(i),f2=dot(position,b),fold=.76+.20*asin(sin(f1)*.97)*.64+.13*asin(sin(f2)*.97)*.64;
       vec3 dir=dentB[i].xyz,grad=k*(fold*-4.*(1.-r)*d/(z*z)+w*(.115*clamp(cos(f1)*4.,-1.,1.)*a+.075*clamp(cos(f2)*4.,-1.,1.)*b));
       shape+=dir*k*w*fold;bent-=grad*dot(dir,normal);
       vHurt=max(vHurt,w*min(1.,k*8.));
     }
     bent=normalize(bent);
   }
   // The wing carries more than a hundred kilos at speed: it settles on its
   // struts and its ends hang and shiver a little.
   if(position.z>1.55&&position.y>1.085){float out_=position.x*position.x*2.;shape.y-=wingLoad.x*(.35+out_)*smoothstep(1.085,1.16,position.y);shape.y+=wingLoad.y*out_*sign(position.x+.001);}
   vec4 p=modelMatrix*vec4(shape,1.);
   // Static loaded radius and a continuous contact patch. The tread spins
   // through the deformation while the flat remains aligned with the road.
   if(abs(kind-21.)<.1||abs(kind-12.)<.1){
     float height=abs(position.x)<.139&&length(position.yz)<.348?.329:.347;
     // Both edges of the tread use the same axle's hub height.
     if(kind<13.)height=length(position.yz)<.349?.329:.347;
     float heightToGround=dot(roadUp,mat3(modelMatrix)*position)+height+.003;
     float bulge=(1.-smoothstep(.0,.076,heightToGround))*smoothstep(.076,.124,abs(position.x));
     p.xyz+=mat3(modelMatrix)*vec3(.004*sign(position.x)*bulge,0.,0.);
     p.xyz+=roadUp*.5*(sqrt(heightToGround*heightToGround+.000012)-heightToGround);
   }
   vP=p.xyz;
   vN=mat3(modelMatrix)*bent;
   vC=color;
   vUV=uv;
   vLocal=position;
   vKind=kind;
   vSurfaceView=(cameraPosition-p.xyz)*mat3(modelMatrix);
   vVisibility=ambient;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
 const fragmentShader=common+`
 varying vec3 vC,vP,vN,vLocal;
 varying vec2 vUV,vVisibility;
 varying float vKind,vHurt;
 uniform vec4 rubs;
 varying vec3 vSurfaceView;
 uniform float braking,glassFade,cabLight,envMix,flake,dirt;
 uniform vec3 paint,rim;
 uniform vec2 discHeat,pipeGlow;
 uniform float soot;
 #ifdef FORGING_FADE
 uniform float weight;
 #endif
 uniform vec2 axleMotion;
 uniform sampler2D frontSidewall,rearSidewall,hubMap,brakePrint;
 uniform samplerCube panorama;
 uniform sampler2D behind;
 uniform float hasRear;
 ${vehicleLight}
 ${cabinLight}
 vec3 refl(vec3 r,float gloss){
   float az=atan(r.z,r.x);
   float valley=sin(az*6.2+1.3)*.035+sin(az*13.)*.026+sin(az*1.9)*.089;
   vec3 sk=skyColour(r);
   vec3 lower=mix(vec3(.145,.158,.172),vec3(.31,.345,.33),smoothstep(-.31,-.04,r.y));
   vec3 ground=mix(lower,vec3(.18,.22,.209),smoothstep(-.16,-.02,r.y));
   float ridge=.078+valley;
   vec3 upper=mix(ground,sk,smoothstep(ridge-.015,ridge+.031,r.y));
   vec3 finalR=mix(upper,textureLod(panorama,r,gloss).rgb,envMix);
   float flash=pow(max(0.,dot(r,sun)),126.);
   vec3 tunnel=finalR*.64;
   if(shade>.01&&r.y>.03){
     vec3 hit=vP-carPos+r*((4.47-vP.y+carPos.y)/r.y);
     float s=chainage+dot(hit,carFront)*driveSign;
     float z=mod(s+6.,12.)-6.;
     float x=travelSide+driveSign*dot(hit.xz,vec2(-carFront.z,carFront.x))-2.63*cos((s-z)*PI/12.);
     float footprint=.089+gloss*.084+.015/r.y;
     tunnel+=vec3(3.1,2.38,1.66)*(1.-smoothstep(.0,footprint,length(max(abs(vec2(x,z))-vec2(.09,.49),vec2(0.)))));
   }
   return mix(finalR+vec3(.35,.29,.21)*flash,tunnel,shade);
 }
 void main(){
   vec3 v=normalize(cameraPosition-vP);
   vec3 n=normalize(vN);
   if(vHurt>.02)n=normalize(n+.45*min(1.,vHurt*1.5)*(normalize(cross(dFdx(vP),dFdy(vP)))*sign(dot(cross(dFdx(vP),dFdy(vP)),n))-n));
   int k0=int(vKind+.5);
   if(rain>.05&&shade<.7&&(k0==1||k0==5||k0==18||k0==41||k0==2||k0==45)){
     // Beads of water, larger ones that slide off, none where it is sheltered.
     vec3 an=abs(vN)/max(.001,abs(vN.x)+abs(vN.y)+abs(vN.z));vec2 bq=vLocal.xz;float up_=abs(vN.y);if(up_<.55)bq=abs(dot(vN,vec3(carFront.x,0.,carFront.z)))>.6?vLocal.xy:vLocal.zy;
     vec2 lean=vec2(0.);float fine=1./(1.+18.*s2(fwidth(bq.x*120.)+fwidth(bq.y*120.)));
     for(int i=0;i<2;i++){
       float size=i==0?96.:41.;vec2 g=bq*size+float(i)*5.3;if(i==1&&up_<.8)g.y+=t*.35*(.4+noise(vec2(floor(g.x),3.)));
       vec2 id=floor(g),f=fract(g)-.5-(vec2(noise(id),noise(id+19.))-.5)*.55;float r=.10+.26*noise(id+47.),q=length(f)/r;
       if(q<1.&&noise(id+83.)>.38)lean+=f/r*sqrt(max(0.,1.-q*q))*1.9;
     }
     vec3 e1=normalize(cross(n,vec3(.13,.02,1.))),e2=cross(n,e1);n=normalize(n+(e1*lean.x+e2*lean.y)*fine*rain*sat(.35+vN.y));
   }
   if(dot(v,n)<0.)n=-n;
   float cv=sat(dot(v,n));
   vec3 r=reflect(-v,n);
   float sunR=max(0.,dot(r,sun));
   float fill=roadFill(vP);
   float contact=clamp(vVisibility.x,.0,1.);
   float airy=sqrt(sat(vVisibility.y));
   float shadow=.29+.42*sqrt(contact)+.29*airy;
   float direct=shadeAt(vP+n*.024,n)*(1.-shade)*(.18+.82*smoothstep(.031,.67,contact));
   float facing=max(0.,dot(n,sun));
   float f=pow(1.-cv,4.7);
   float brake=braking;
   float bodyAO=.705+.295*smoothstep(-.01,.44,vP.y-carPos.y-dot(vP-carPos,carFront)*carFront.y);
   float horizon=.6+.4*sat(n.y+.68);
   float shine=pow(sunR,390.)*direct;
   vec3 keyTint=vec3(1.,.898,.704)*sunTint;
   float lampsOn=max(shade,nightfall);
   int k=int(vKind+.5);
   vec3 base=vC;
   vec3 env=refl(r,k==1?1.28:k==5||k==18?.17:k==3?3.5:k==14?3.2:k==4?.47:k==2?2.36:1.26);
   if(k!=5&&k!=11&&k!=18&&k!=41&&k!=42)env*=.093+.416*contact+.491*airy;
   vec3 envReflect=env*env*1.29;
   float up=.5+.5*n.y;
   float ao=bodyAO*(.89+.11*up)*shadow;
   vec3 tint=mix(vec3(.95,.97,1.),vec3(.437,.396,.365)+vec3(1.56,1.08,.64)*pool(chainage,travelSide),shade);
   vec3 light=sumLight(skyLight(vec3(.468,.512,.556))*(.55+.55*up),
      keyTint*direct*sqrt(facing)*1.06)*ao*tint;
   vec3 col=light*base;
   float alpha=1.;
   if(k>=24&&k<41){
     col=interiorSurface(k,base,n,v,r,cv,env,direct,facing,sunR,keyTint,ao,fill);
   }else if(k==1){
     // Three layers, as in the paint shop: pigment that scatters light,
     // aluminium flakes that mirror it in the colour of the pigment, and a
     // clear coat on top that reflects without any colour at all.
     bool accent=base.r<.0235;
     vec3 P=accent?base*base:paint;
     // The body stands in the light of the road under it. Open sky from
     // above, asphalt and verge from below, less of both beside a wall.
     float skyOpen=smoothstep(.04,.54,dot(textureLod(panorama,normalize(n+vec3(0,.35,0)),6.).rgb,vec3(.26,.64,.1)));
     float panelFill=mix(pow(fill,1.34),1.,(.21*sat(n.y)+.076*skyOpen)*(1.-shade));
     vec3 around=skyTone(n.y)*(.62+.5*up)*panelFill;
     around+=(vec3(.17,.16,.13)*sunTint*fill+vec3(.05,.06,.07)*skyTint)*(1.-up)*(1.-shade);
     // The eye takes most of the warmth out of what it knows to be white.
     vec3 key=sunTone();float warmth=sat((key.r/max(key.b,.01)-1.12)*1.6)*(1.-nightfall);float keyLum=dot(key,vec3(.3,.6,.1));key=mix(key,vec3(keyLum),.80);
     vec3 skyE=around*around*tint*tint*ao;
     // The eye balances to the light it stands in, the paint keeps its own blue.
     skyE=mix(skyE,vec3(dot(skyE,vec3(.25,.6,.15))),.45);
     vec3 sunE=key*key*direct*facing;
     // Orange peel: a breath of unevenness in the last coat, seen only close.
     vec2 pq=vec2(vLocal.x*.8+vLocal.z,vLocal.y*1.1+vLocal.x*.6-vLocal.z*.3)*620.;
     vec2 pd=fwidth(pq);float peelSeen=1./(1.+4.*dot(pd,pd));
     vec3 peel=vec3(0.);
     if(peelSeen>.02)peel=vec3(sin(pq.x*1.13+1.7*sin(pq.y*.61)),sin(pq.x*.71-pq.y*.83),sin(pq.y*1.07+1.6*sin(pq.x*.53)));
     // Flakes: a broad mirror. Dark towards the edge, bright towards sun and sky.
     float flop=mix(1.,.42,pow(1.-cv,1.6));
     vec3 soft=textureLod(panorama,normalize(mix(r,n,.18)),5.).rgb;
     float lower=smoothstep(-.42,.12,r.y);
     vec3 metal=soft*soft*mix(.35,1.,lower)*mix(fill,1.,.35+.4*sat(r.y))*(.55+.6*airy);
     float wide=pow(sunR,9.)*.55+pow(sunR,46.)*1.5;
     vec2 micro=(vLocal.xz+vLocal.y*vec2(.793,.68))*1500.;
     vec2 dd=fwidth(micro);
     float seen=1./(1.+1.6*dot(dd,dd));
     float glint=0.;
     if(seen>.02&&direct>.01){
       vec2 tilt=vec2(noise(floor(micro)),noise(floor(micro)+71.))-.5;
       glint=pow(max(0.,dot(normalize(r+vec3(tilt.x,tilt.x*tilt.y,tilt.y)*.62),sun)),90.)*step(.55,noise(floor(micro)+13.));
     }
     metal+=key*key*direct*(wide*(1.-.5*seen)+seen*4.*glint);
     metal=mix(metal*tint,metal*.5,shade);
     vec3 tone=pow(P+.0006,vec3(.86));
     // Pigment under lacquer: light goes in and comes out through the coat,
     // so the edge towards the horizon turns deeper, not paler.
     float depth=mix(.70,1.,pow(cv,.6));
     // The flakes mirror broadly: what faces the road is deeper than what
     // faces the sky, with the horizon between them, and the sill deepest.
     float skyline=smoothstep(-.10,.09,r.y+.035*(soft.g-.5));
     float upright=1.-smoothstep(.45,.85,abs(n.y));
     depth*=mix(1.,mix(.60,1.,skyline)*mix(.70,1.,smoothstep(.16,.66,vLocal.y)),upright*(1.-.5*nightfall));
     vec3 light2=skyE*1.15+sunE*.80;
     // Film turns bright blue to milk. The pigment stays on the part of its
     // curve that keeps the colour, whatever the eye has opened to.
     float eye=mix(1.,exposure,.61),lum=dot(light2,vec3(.3,.6,.1))*eye*eye;
     light2/=(1.+.10*lum)*sqrt(1.+s2(lum/mix(.375,.325,warmth)));
     metal/=1.+.9*dot(metal,vec3(.3,.6,.1))*eye*eye;
     // Film gives up colour in warm light; the eye does not, for a paint it knows.
     P=mix(P,P*P/max(max(P.r,P.g),max(P.b,.02)),.27*warmth);
     vec3 body=P*light2*depth*(1.-.38*flake)+tone*metal*flake*flop*.8;
     // Yellow without sun goes to olive under a blue sky. Paint it as the
     // eye remembers it, a little towards orange.
     float yolk=sat((min(P.r,P.g)-P.b)*2.2)*(1.-sat(1.1*dot(light2,vec3(.3,.6,.1))));
     body*=mix(vec3(1.),vec3(1.62,1.16,.9),yolk);
     // Clear coat. A sharp mirror that grows towards grazing angles.
     float coat=.033+.90*pow(1.-cv,5.);
     vec3 mirrored=refl(normalize(r+peel*.0032*peelSeen),.6);mirrored*=mirrored;
     float roadFacing=1.-smoothstep(-.36,.10,r.y);
     mirrored*=mix(1.,(.16+.64*fill)*(1.-.55*nightfall),.9*roadFacing)*(.16+.84*sqrt(contact)*(.45+.55*airy));
     // At dusk the road in the car's own beams is by far the brightest thing
     // in the mirror. Only a sheen of it may stay on the doors.
     mirrored/=1.+nightfall*(1.-smoothstep(.02,.16,r.y))*38.*dot(mirrored,vec3(.3,.6,.1));
     // Compress the brightest snow and cloud, or they bleach the colour.
     mirrored/=1.+.18*mirrored;
     // Seen straight on the coat is clear: a low sun's haze must not fog it.
     mirrored*=mix(1.,1./(1.+1.8*dot(mirrored,vec3(.3,.6,.1))),smoothstep(.25,.8,cv));
     vec3 radiance=body*(1.-coat)+mirrored*coat;
     radiance+=key*key*direct*(pow(sunR,2600.)*14.+pow(sunR,420.)*.42+pow(sunR,40.)*.018);
     col=sqrt(radiance);
     vec2 sill=vLocal.zy+vec2(.33,-.43)*abs(vLocal.x);
     float spray=max(1.-smoothstep(.15,.359,vLocal.y),smoothstep(.31,.44,vLocal.z+1.296)*(1.-smoothstep(.46,.79,vLocal.z+1.296))*(1.-smoothstep(.19,.62,vLocal.y)));
     // What the road throws up: sills and arches first, then the tail.
     float tail=smoothstep(1.5,2.15,vLocal.z)*(1.-smoothstep(.45,1.2,vLocal.y));
     spray=max(spray*(.35+.65*sqrt(dirt)),dirt*max(tail,.95*(1.-smoothstep(.26,1.02,vLocal.y+.22*fb(sill*3.1)))));
     if(spray>.001){
       float grit=fb(sill*17.)*.46+.54*noise(floor(sill*284.)),cloud=.55*fb(sill*vec2(2.1,9.)+vLocal.xy*2.)+.45*fb(sill*vec2(9.,31.)+3.);
       float k=spray*(.04+.108*grit+.17*smoothstep(.77,.91,grit)+dirt*(.74*smoothstep(.34,.78,cloud+.42*spray)+.16*grit));
       col=mix(col,mix(vec3(.448,.424,.381),vec3(.37,.305,.225),dirt)*(.30+.52*light)*(.86+.28*grit),sat(k));
     }
     if(vLocal.z< -1.935){
       vec2 insect=(vLocal.xy+vLocal.z*.14)*vec2(16.,21.);
       vec2 d=fract(insect)-.5;
       float speck=(1.-smoothstep(.01,.061,length(d)))*step(.961,noise(floor(insect)));
       col=mix(col,vec3(.195,.145,.074),.51*speck);
     }
   }else if(k==44){
     // Clear optics over bright reflectors: fine flutes, deep shade between.
     float rib=.5+.5*cos(vUV.x*620.),fw=1./(1.+60.*s2(fwidth(vUV.x)*620./6.2832));
     float edge=smoothstep(.5,.36,abs(vUV.y-.5)),centre=1.-smoothstep(.04,.30,abs(vUV.y-.42));
     col=base*(light*(.34+.30*edge)+env*(.42+.28*rib*fw)+.18*centre*light)+keyTint*direct*pow(sunR,24.)*.4;
     col*=.62+.38*edge;
   }else if(k==45){
     // Grained black plastic. Nearly no mirror, a broad sheen at the edge.
     vec2 g=vLocal.xy*900.+vLocal.z*vec2(710.,530.);vec2 dd=fwidth(g);
     float grain=(noise(floor(g))-.5)/(1.+2.*dot(dd,dd));
     vec3 soft=textureLod(panorama,normalize(mix(r,n,.35)),5.).rgb;
     col=base*light*(1.+.10*grain)+soft*(.045+.40*f)*(.25+.75*sqrt(contact))*(.35+.65*airy)*mix(.5,1.,fill)+keyTint*direct*pow(sunR,9.)*.035;
     // Light that the road throws under the tail: fins and rivets stay legible.
     float below=(1.-smoothstep(.27,.38,vLocal.y))*smoothstep(1.5,1.9,vLocal.z)*fill;
     col=sqrt(col*col+below*s2(.75+.25*abs(n.x))*base*base*skyLight(vec3(.80,.82,.84))*skyLight(vec3(.80,.82,.84))*(.55+.45*sat(n.z))*.55);
   }else if(k==46){
     // Brushed steel. Straw and a breath of blue where the gas comes out,
     // soot that creeps over the lip in the course of a drive.
     float brush=noise(vec2(floor(vUV.y*1700.),floor(vUV.x*40.)))-.5;
     float hot=smoothstep(.30,.0,vUV.y);
     vec3 heat=mix(vec3(1.),mix(vec3(.80,.86,1.03),vec3(1.05,.93,.76),smoothstep(.10,.03,vUV.y)),.75*hot);
     vec3 pale=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.45);
     col=base*heat*(pale*(1.15+.5*f+.14*brush)+light*.32)+base*keyTint*direct*(pow(sunR,22.)*.8+pow(sunR,160.)*1.2);
     float dirt_=soot*smoothstep(.10,.012,vUV.y)*(.55+.9*fb(vec2(vUV.x*26.,vUV.y*300.)));
     col=mix(col,vec3(.055,.050,.046)*(.4+light),sat(dirt_));
     col+=vec3(1.,.36,.08)*pipeGlow.x*smoothstep(.05,.015,vUV.y)*.12;
   }else if(k==47){
     // Inside of the pipe: dull and black with soot, lit only near the
     // mouth. It glows for a moment when unburnt fuel goes off.
     float in_=vUV.y;
     col=base*light*exp(-in_*7.)*(1.-.45*soot)*(.8+.4*fb(vUV*vec2(30.,60.)))+env*.10*exp(-in_*14.)*(1.-.6*soot);
     float flick=.85+.3*noise(vec2(floor(t*47.),2.));
     // Burning gas far inside: torn, never centred, no two pipes alike.
     vec2 axis=vec2(abs(vLocal.x)-.061,vLocal.y-.253+.035*(2.157-vLocal.z));
     float beat=floor(t*47.),pipe=vLocal.x>0.?7.3:0.;
     vec2 off=(vec2(noise(vec2(beat,pipe)),noise(vec2(beat+.5,pipe+3.)))-.5)*.030;
     float tear=smoothstep(.25,.75,fb(axis*85.+vec2(beat*3.7,pipe)));
     float core=exp(-dot(axis-off,axis-off)*5200.)*tear;
     flick*=noise(vec2(beat*1.7,pipe+9.));
     col+=mix(vec3(.62,.07,.008),vec3(1.5,.60,.16),smoothstep(.30,.85,core))*pipeGlow.x*flick*(core+.05*tear)*smoothstep(.20,.66,in_)*.85;
     col+=vec3(.30,.03,.003)*exp(-dot(axis,axis)*2600.)*pipeGlow.y*smoothstep(.2,.66,in_);
   }else if(k==2||k==10){
     if(k==10){
       vec2 q=vLocal.xz*235.+vLocal.y*vec2(236.,167.);
       vec2 size=fwidth(q);
       // Two over, two under: the diagonal that everyone knows.
       float weave=step(2.,mod(floor(q.x)+floor(q.y),4.))-.5;
       float near=1./(1.+dot(size,size));
       base*=.985+.33*weave*near;
       // Tows that run one way catch the light where the others do not.
       float along=weave>0.?abs(dot(r,normalize(vec3(carFront.x,0.,carFront.z)))):abs(r.x*carFront.z-r.z*carFront.x);
       base+=near*vec3(.10,.105,.115)*along*along*(.4+.6*light);
     }
     // The flat floor, seen only when the car lies on its back: panels of
     // pressed plastic with their seams, stiffening beads, screws and dirt.
     if(k==2&&vLocal.y<(abs(vLocal.x)<.62?.33:.19)&&abs(vLocal.x)<.86&&vLocal.z>-1.9&&vLocal.z<1.55){
       vec2 q=vLocal.xz,pn=vec2(abs(q.x)-.27,mod(q.y+.35,.74)-.37);
       float seam=min(abs(pn.x),.37-abs(pn.y)),bead=abs(fract(q.x*7.5)-.5),screw=length(vec2(mod(q.x+.09,.18)-.09,abs(pn.y)-.335));
       float w=fwidth(q.x)+fwidth(q.y)+.0008,in_=step(abs(pn.y),.27);
       base=mix(vec3(.15,.155,.165),vec3(.24,.225,.20),.75*fb(q*vec2(5.,2.4)));
       base*=1.-.65*(1.-smoothstep(.003,.004+w,seam))-.22*in_*(smoothstep(.36,.42,bead)-.5);
       base=mix(base,vec3(.36),(1.-smoothstep(.007,.007+w,screw)));
     }
     float undertray=(1.-smoothstep(.119,.155,vLocal.y))*(1.-smoothstep(-1.88,-1.62,vLocal.z));
     // Under the tail the road is in the mirror, not the sky.
     if(k==2)undertray=max(undertray,1.2*(1.-smoothstep(.16,.20,vLocal.y))*smoothstep(1.4,1.6,vLocal.z));
     col=base*light*1.07+.014*up+env*(k==2?.132+.34*f:.161+.47*f)*(1.-.76*undertray)+shine*.21+
          keyTint*direct*pow(sunR,41.)*.13;
   }else if(k==3||k==12||k==21){
     vec2 micro=(vLocal.yz+vLocal.x*vec2(.34,.918))*1724.;
     vec2 dd=fwidth(micro);
     float dust=(noise(floor(micro))-.5)/(1.+.11*dot(dd,dd));
     col=base*light*(.86+.265*dust)+vec3(.021+.012*dust)+env*(.061+.122*f);
     col+=keyTint*.041*direct*pow(sunR,13.);
     if(k==3&&abs(vLocal.x)>.55&&abs(vLocal.z+1.296)<.46){
       float felt=fb(vLocal.yz*121.+vLocal.x*33.);
       col+=vec3(.032,.035,.041)*(.51+felt)*(.42+.58*airy);
     }
     if(k==21){
        bool front=abs(vLocal.x)<.135;
        float mould=front?texture2D(frontSidewall,vUV).r:texture2D(rearSidewall,vUV).r;
        vec2 stepUV=vec2(.00033,.007);
        float reliefDepth=front?texture2D(frontSidewall,vUV-stepUV).r:texture2D(rearSidewall,vUV-stepUV).r;
        float speed=abs(front?axleMotion.x:axleMotion.y);
        float crisp=1.-smoothstep(.75,17.,speed);
        float radius=length(vLocal.yz);
        float shoulder=smoothstep(.004,.027,(front?.34325:.36120)-radius);
        float ribs=sin(6.283185*(vUV.x*109.+vUV.y*.94));
        col*=1.-(1.-shoulder)*crisp*(.071+.12*smoothstep(.62,.95,ribs));
        col*=.608+.84*mix(.434,mould,crisp);
        col+=crisp*(vec3(.113,.12,.128)*max(mould-reliefDepth,0.)+.046*max(0.,mould-.49));
     }else if(k==12){
        float rubber=1.-smoothstep(.75,.99,abs(dot(n,v)));
        float tread=abs(fract(vUV.x*47.+1.06*vUV.y+.155*sin(vUV.y*12.))-.5);
        float taper=smoothstep(.04,.19,abs(vUV.y-.51));
        float r=length(vLocal.yz);
        float outer=r<.349?.34325:.36120;
        float depth=smoothstep(-.0056,-.0012,r-outer);
        col*=mix(.48,.97,depth)*(.71+.29*smoothstep(.018,.056,tread+.051*(1.-taper)));
     }
   }else if(k==22){
     float q=texture2D(hubMap,vUV).r;
     q=mix(q,.074,smoothstep(1.37,18.,abs(axleMotion.x)));
     col=mix(base*(.29+light*.37)+env*.096,vec3(.77,.78,.79),q);
   }else if(k==23){
     float q=texture2D(brakePrint,vUV).r;
     if(q<.18)discard;
     col=mix(base*.74,vec3(.058,.059,.067),q);
   }else if(k==4||k==14||k==13){
     if(k==14&&base.r<.21&&base.r>.13&&base.b-base.r<.06)base=sqrt(rim);
     // The fine line around the rim follows the paint.
     bool line_=k==14&&base.b>.83&&base.r<.06;
     if(line_)base=sqrt(paint)*1.2;
     // Satin black shows the brightness of the sky, hardly its blue.
     if(k==14)env=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.35);
     vec3 metal=env*(.6+.42*f)+light*.45;
     col=base*metal+keyTint*direct*(pow(sunR,k==4?73.:28.)*.33+.45*shine);
     if(k==14){
       // The ventilated rotor's fasteners blend into a silver track during
       // the same exposure as the spokes, visible behind the hub.
       float wheel=step(abs(vLocal.x),.053)*step(length(vLocal.yz),.122)*step(.034,abs(vLocal.x));
       if(wheel>.5&&length(vLocal.yz)>.081){
          float radius=length(vLocal.yz);
          float bolts=abs(radius-(abs(vLocal.x)<.044?.106:.095));
          float smear=1.-smoothstep(.0041,.011,bolts);
          col+=vec3(.132,.137,.151)*smear*smoothstep(1.,5.,abs(axleMotion.x));
       }
       col+=env*.075+base*.107+keyTint*pow(sunR,29.)*.154*direct;
       
     }
     if(k==13){
        // Carbon ceramic: short bundles of fibre lie flat in a grey matrix.
        // Some take the light, some do not, and it never mirrors anything.
        float radius=length(vLocal.yz),speed=abs(abs(vLocal.x)<.0415?axleMotion.x:axleMotion.y);
        float still=1.-smoothstep(.6,4.,speed);
        float near=1./(1.+.8*dot(fwidth(vLocal.yz*400.),fwidth(vLocal.yz*400.)));
        float bundle=.5,strand=.5,craze=0.,worn=.5;
        if(near>.02){
          if(still>.01){
            float a=6.*fb(vLocal.yz*70.);vec2 g=vLocal.yz*mat2(cos(a),-sin(a),sin(a),cos(a));
            bundle=fb(vLocal.yz*190.+7.);strand=fb(g*vec2(2300.,260.));craze=smoothstep(.70,.82,fb(g*vec2(1100.,120.)+31.));
          }
          worn=.5+.5*sin(radius*1900.+3.*fb(vLocal.yz*30.));
        }
        base*=1.+near*still*(.16*(bundle-.5)+.52*(strand-.5)+.12*craze)+.05*(worn-.5)*(1.-.5*still);
        vec3 pale=vec3(dot(env,vec3(.3,.6,.1)));
        col=base*(light*1.12+.07*pale)+base*keyTint*direct*pow(sunR,12.)*.35+pale*f*.06;
        // Rows of holes run together to faint rings at speed.
        float rings=.5+.5*cos((radius-.155)*2.*PI/.0098);
        col*=1.-.10*(1.-still)*rings*step(.142,radius);
        float hot=abs(vLocal.x)<.0415?discHeat.x:discHeat.y;
        hot*=hot*smoothstep(.139,.165,radius)*(.8+.2*worn);
        col+=(vec3(1.35,.20,.015)*hot+vec3(.9,.62,.2)*hot*hot*hot)*(.55+.6*smoothstep(.14,.18,radius));
     }
   }else if(k==41){
     // The lens is clear except at a grazing angle and near the dark
     // perimeter bond. Internal scatter follows the view ray through the
     // four actual projectors. The main beam comes on under cover.
     vec3 eye=normalize(vSurfaceView);
     vec2 st=vLocal.xy-vec2(sign(vLocal.x)*.705,.674);
     vec2 rays=st+eye.xy*(vLocal.z+1.709)/max(.10,-eye.z);
     float dist=length(abs(rays)-vec2(.046,.039));
     float core=length(st+eye.xy*(vLocal.z+1.725)/max(.1,-eye.z));
     float flare=(.047*exp(-2510.*dist*dist)+.58*exp(-1587.*dist*dist))*(.14+.86*pow(sat(-eye.z),5.));
     float beam=(.76*exp(-740.*core*core)+.32*exp(-122.*core*core))*smoothstep(.105,.47,lampsOn);
     float edge=smoothstep(.71,.994,vUV.y);
     float film=sin(14.5*cv+edge*1.91);
     vec3 interference=vec3(.90+.05*film,.95+.03*sin(17.2*cv+.12),1.-.05*film);
     float reflection=.13+.70*f+.16*edge+.12*pow(1.-cv,1.64);
     vec3 pale=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.55);
     vec3 coated=pale*interference*(.84+.52*edge)+keyTint*direct*(shine*2.+.16*pow(sunR,49.));
     col=coated+vec3(.784,.904,1.)*(flare+beam);
     alpha=sat(reflection+.54*flare+.53*beam)*glassFade;
   }else if(k==42){
     float f=vUV.y;
     float notch=sin(vUV.x*6.2832);
     vec3 lens=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.5)*vec3(.20,.24,.29)+vec3(.012,.015,.022);
     lens+=vec3(.021,.035,.055)*pow(1.-f,2.)+.135*shine;
     float rim=smoothstep(.77,1.,f);
     lens+=rim*vec3(.106,.152,.176)*(.56+.44*notch);
     // A bright core and rings of the lens around it, not a white tile.
     col=mix(lens,vec3(1.62,1.68,1.75)*(1.-.52*smoothstep(.25,1.,f))*(.93+.07*cos(f*38.)),smoothstep(.07,.46,lampsOn));
   }else if(k==43){
     vec2 cell=abs(fract(vUV)-.5);
     float grain=dot(cell,vec2(.713,1.));
     float detail=1./(1.+.167*dot(fwidth(vUV),fwidth(vUV)));
     float facet=.7+(.81-grain*1.72)*detail;
     col=(base*.52*light+vec3(.039,.042,.049)+env*.27)*facet;
   }else if(k==5||k==11||k==18){
     if(k==11){
       col=env*.83+base*.04;
       if(hasRear>.5){
         vec2 coord;
         if(vLocal.y>1.05){
           vec2 st=vUV/vec2(226.,57.);
           coord=vec2(.502,.507)+st*vec2(-.713,.51);
         }else{
           float s=sign(vLocal.x);
           vec2 st=(vLocal.xy-vec2(s*.907,.907))/vec2(.185,.103);
           coord=vec2(.5-.284*s,.43)+st*vec2(-.331,.539);
         }
         col=texture2D(behind,clamp(coord,.001,.999)).rgb*vec3(.817,.855,.893)+vec3(.023,.026,.031);
       }
     }else if(k==18){
       // Coated polycarbonate lens. Double internal reflections become
       // more prominent at grazing incidence on the fender.
       col=env*vec3(.9,.98,1.1)+vec3(.027,.033,.049);
       col+=keyTint*direct*(shine*1.6+.18*pow(sunR,39.));
       float edge=pow(abs(vUV.y-.5)*2.,4.);
       col+=vec3(.021,.036,.065)*edge;
       alpha=(.174+.38*f+.13*edge)*glassFade;
     }else{
       vec3 skyGlow=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.72);
       col=mix(base*vec3(.66,.79,.69),skyGlow,.27+.58*f);
       col+=keyTint*shine*.84;
       alpha=(.525+.37*f)*glassFade;
       if(glassFade<.1&&vLocal.z<-.21){
         // Mirror the binnacle, defroster and dash top in the laminated screen.
         vec2 p=vLocal.xy;
         float bowl=length((p-vec2(-.343,.815))*vec2(3.21,6.65));
         float ridge=1.-smoothstep(.011,.059,abs(bowl-1.));
         float vent=(1.-smoothstep(.0,.011,abs(p.y-.939+.027*p.x*p.x)))*smoothstep(.25,.36,p.x+.45);
         // As bright as the light that falls on the dash; a low sun on it veils.
         float lit=.62+.75*fill*(1.-shade)*sat(sun.y*1.8)*(1.-nightfall);
         col=skyTone(.8)*1.15*lit*(.55+.35*ridge)*(1.-.45*vent);
         alpha=(.040+.055*ridge+.10*pow(1.-cv,3.))*mix(1.,.45,nightfall)*(1.-smoothstep(.94,1.14,p.y))*(1.-.91*shade);
       }
     }
   }else if(k==20){
     col=mix(base*(.4+light),env*.9,.12+.80*f)+keyTint*shine*.71;
     float border=1.-smoothstep(.0,.24,min(vUV.y,1.-vUV.y));
     col+=vec3(.02)*border;
     alpha=.12+.70*f+.10*border;
   }else if(k==6){
     float band=smoothstep(0.,.33,vUV.y)*smoothstep(1.,.685,vUV.y);
     col=vec3(.999,.055,.119)*(.731+band*.381+brake*.34)+vec3(.061,.192,.15)*band+vec3(.47,.23,.135)*brake;
   }else if(k==7){
     vec2 ridges=vLocal.xy*vec2(458.,9.);
     float ripple=.206*cos(6.2832*ridges.x)/(1.+dot(fwidth(ridges),fwidth(ridges)));
     col=base*vec3(1.19,1.23,1.33)*(.57+.43*cv+ripple);
   }else if(k==8){
     vec2 grid=vUV;
     vec2 q=vec2(1.,1.7320508);
     vec2 p=grid*vec2(1.,.8660254);
     vec2 a=mod(p,q)-q*.5,b=mod(p+q*.5,q)-q*.5;
     vec2 local=dot(a,a)<dot(b,b)?a:b;
     vec2 diff=abs(local);
     float cell=max(diff.x,dot(diff,vec2(.5,.866)));
     float blur=max(.004,.37*max(fwidth(p.x),fwidth(p.y)));
     float bar=smoothstep(.418-blur,.418+blur,cell);
     float unresolved=smoothstep(.15,.43,blur);
     if(bar<.035&&unresolved<.11)discard;
     float bevel=.6+.48*smoothstep(.40,.49,cell);
     vec3 wire=(base+.029+light*.226+env*.146)*bevel;
     col=mix(wire*bar,vec3(.068,.073,.082)*(.68+.48*direct),unresolved);
   }else if(k==9||k==16){
     float grain=noise(floor(vLocal.xz*1600.+vLocal.y*1800.));
     col=base*(vec3(.36,.395,.452)+.34*up+.21*direct*facing)*(.928+.14*grain);
     col+=vec3(.035)*f;
     col*=cabLight;
   }else if(k==15){
     float prism=.5+.5*cos(vUV.x*207.)*cos(vUV.y*45.);
     float scatter=.92+.17*(prism-.5)/(1.+250.*dot(fwidth(vUV),fwidth(vUV)));
     col=base*(.42+.16*direct+.13*cv)*scatter+vec3(.143,.008,.016)*up+env*.079;
     col+=vec3(.98,.082,.022)*brake*step(.6,vLocal.y);
   }else if(k==19){
     float dust=.048*fb(vLocal.yz*121.)+.09*smoothstep(.183,.224,length(vLocal.yz));
     // Lacquer over yellow: the colour stays full, the coat mirrors a little.
     vec3 pale=vec3(dot(env,vec3(.3,.6,.1)));
     col=(base*(light*.98+vec3(.10))+pale*(.022+.22*f)+shine*.25+base*keyTint*direct*pow(sunR,12.)*.22)*(1.-dust);
   }else if(k==17){
     col=base*(.9+.3*direct)+env*.04;
   }
   // What a crash leaves: scratches along the flanks, bare metal in the
   // folds, dead lamps and cracked glass.
   float flank=k==1||k==2||k==45||k==44?(abs(vLocal.x)>.72?(vLocal.x<0.?rubs.x:rubs.y)*smoothstep(.72,.90,abs(vLocal.x)):0.)+(vLocal.z<-1.75?rubs.z*smoothstep(-1.75,-2.,vLocal.z):vLocal.z>1.8?rubs.w*smoothstep(1.8,2.1,vLocal.z):0.):0.;
   if(flank+vHurt>.01&&(k==1||k==2||k==45)){
     float along=abs(vLocal.x)>.72?vLocal.z:vLocal.x,band=smoothstep(.16,.36,vLocal.y)*(1.-smoothstep(.62,.86,vLocal.y));
     float fine=noise(vec2(along*2.3,floor(vLocal.y*310.)))*.5+noise(vec2(along*.9+7.,floor(vLocal.y*92.)))*.5,wide=fb(vec2(along*3.1,vLocal.y*24.));
     float scar=smoothstep(.80,.86,fine+.42*flank*band+.10*vHurt)*max(band*step(.01,flank),vHurt)+smoothstep(.66,.74,wide+.34*flank*band-.12)*flank*band;
     float chips=smoothstep(.60,.68,fb(vLocal.zy*vec2(11.,13.)+vLocal.x*7.)*.75+.42*vHurt)*smoothstep(.12,.5,vHurt);
     float bare=sat(scar+chips);
     vec3 under=mix(vec3(.30,.31,.32)*(.25+light),vec3(dot(env,vec3(.3,.6,.1)))*.8+.12*light,step(.5,noise(floor(vLocal.zy*140.))*.4+.6*fine));
     col=mix(col,under,bare*(k==1?.85:.45));
   }
   if(vHurt>.12&&(k==41||k==42||k==43||k==44||k==6||k==15||k==5||k==18)){
     // Cells of broken glass: bright along their edges.
     vec2 g=(k==5&&abs(vLocal.x)<.6?vLocal.xy:vLocal.zy)*(k==5?13.:34.),c0=floor(g);float d1=9.,d2=9.;
     for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(i,j)+c0,q=o+vec2(noise(o+3.),noise(o+17.))-g;float e=dot(q,q);if(e<d1){d2=d1;d1=e;}else if(e<d2)d2=e;}
     float crack=(1.-smoothstep(.0,.05+.6*fwidth(g.x),sqrt(d2)-sqrt(d1)))*smoothstep(.12,.4,vHurt);
     if(k!=5&&k!=18)col*=mix(1.,.22,smoothstep(.18,.5,vHurt));
     col=mix(col,vec3(.62,.66,.68)*(.3+light),crack*.7);alpha=max(alpha,crack*.75);
   }
   if(k>=24&&k<41&&k!=38&&k!=33)col*=.785+.215*sqrt(contact);
   if(k==2||k==3||k==4||k==46||k==47||k==10||k==12||k==13||k==14||k==19||k==21||k==22||k==23)col*=mix(.53,1.,fill);
   if(k==2||k==3||k==8||k==10||k==12||k==21)col*=.664+.336*contact;
   #ifdef FORGING_FADE
   alpha=1.-weight;
   #endif
   gl_FragColor=vec4(col*mix(1.,exposure,.61),alpha);
 }`
 const opaque=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
 const glass=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 glass.forceSinglePass=true
 return {opaque,glass,uniforms,vertexShader,fragmentShader}
}

