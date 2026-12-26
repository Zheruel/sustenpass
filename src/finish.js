import * as T from 'three'
import {wheelUniforms} from './coach/wheels.js'
import {PDLS} from './coach/optics.js'
import {common} from './graphics.js'
import {legendMap} from './cabin/legends.js'
import {vehicleLight} from './vehicle-light.js'
import {cabinLight} from './cabin/light.js'
import {mirrorRay} from './mirrorView.js'

/** What a paint shop needs to know. Colours are light, not screen values. */
const linear=hex=>{const c=new T.Color(hex);return new T.Vector3(c.r,c.g,c.b)}
export function pigment(hex,metal){
 const p=linear(hex),most=Math.max(p.x,p.y,p.z),least=Math.min(p.x,p.y,p.z),vivid=(most-least)/Math.max(.001,most)
 // Solid white, black, yellow and red. Metallic greys, blues and greens.
 const plain=most>.72&&vivid<.25||most<.03||p.x>.45&&p.z<.12
 return {paint:p,flake:metal??(plain?.06:vivid<.25?.8:.42)}
}
export const SHARK='#0089fa'
export const skin=()=>{const {paint,flake}=pigment(SHARK,.055);return {paint:{value:paint},flake:{value:flake},rim:{value:new T.Vector3(.0205,.0212,.0232)},dirt:{value:0},discHeat:{value:new T.Vector2()},soot:{value:.25},pipeGlow:{value:new T.Vector2()},wingLoad:{value:new T.Vector2()}}}
export function finish(stage){
 const uniforms={...stage.u,...wheelUniforms(),inkMap:{value:legendMap()},...skin(),dents:{value:0},rubs:{value:new T.Vector4()},dentA:{value:Array.from({length:10},()=>new T.Vector4())},dentB:{value:Array.from({length:10},()=>new T.Vector4())},braking:{value:0},glassFade:{value:1},cabLight:{value:1},...stage.reflections}
 uniforms.backing={value:0}
 uniforms.patina={value:new T.Vector2()}
 uniforms.reflectionClip={value:stage.optics.last}
 uniforms.screenLight={value:null}
 uniforms.screenWeight={value:0}
 const vertexShader=`
 uniform vec3 roadUp;
 uniform vec2 wheelState;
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
   // Project from car space. The world origin is kilometres away, so
   // multiplying a rounded world position by the combined projection
   // loses the millimetres between a lens, its backing and the paint.
   vec4 local=vec4(shape,1.),p=modelMatrix*local;
   vec4 eye=modelViewMatrix*local;
   // Static loaded radius and a continuous contact patch. The tread spins
   // through the deformation while the flat remains aligned with the road.
   if(abs(kind-21.)<.1||abs(kind-12.)<.1){
     float height=wheelState.y>.5?.329:.347;
     float heightToGround=dot(roadUp,mat3(modelMatrix)*position)+height+.003;
     float bulge=(1.-smoothstep(.0,.076,heightToGround))*smoothstep(.076,.124,abs(position.x));
     vec3 offset=mat3(modelMatrix)*vec3(.004*sign(position.x)*bulge,0.,0.);
     offset+=roadUp*.5*(sqrt(heightToGround*heightToGround+.000012)-heightToGround);
     p.xyz+=offset;
     eye.xyz+=mat3(viewMatrix)*offset;
   }
   vP=p.xyz;
   vN=mat3(modelMatrix)*bent;
   vC=color;
   vUV=uv;
   vLocal=position;
   vKind=kind;
   vSurfaceView=-eye.xyz*mat3(modelViewMatrix);
   vVisibility=ambient;
   gl_Position=projectionMatrix*eye;
 }`
 const fragmentShader=common+`
 uniform float velocity;
 varying vec3 vC,vP,vN,vLocal;
 varying vec2 vUV,vVisibility;
 varying float vKind,vHurt;
 uniform vec4 rubs;
 varying vec3 vSurfaceView;
 uniform float braking,backing,glassFade,cabLight,flake,dirt;
 uniform vec3 paint,rim;
 uniform vec2 patina;
 uniform sampler2D screenLight;
 uniform mat4 reflectionClip;
 uniform float screenWeight;
 uniform vec2 discHeat,pipeGlow;
 uniform float soot;
 #ifdef FORGING_FADE
 uniform float weight;
 #endif
 uniform vec2 wheelState;
 uniform sampler2D frontSidewall,rearSidewall,hubMap,brakePrint;
 uniform samplerCube panorama;
 uniform mat4 modelMatrix;
 uniform highp samplerCube probeDepth;
 uniform vec3 probeOrigins[6];
 uniform vec2 probeRange;
 uniform sampler2D behind,nearMirror;
 uniform float hasRear;
 ${vehicleLight}
 ${cabinLight}
 int probeFace(vec3 r){
   vec3 a=abs(r);
   if(a.x>=max(a.y,a.z))return r.x>0.?0:1;
   if(a.y>=a.z)return r.y>0.?2:3;
   return r.z>0.?4:5;
 }
 // Find the plane of a texel on the cube, then intersect that plane
 // with the reflected ray from the actual panel. A second lookup
 // refines sloping walls and rejects a different layer behind a branch.
 float faceDepth(vec3 d){
   float z=textureLod(probeDepth,d,0.).x;
   return probeRange.x/max(.00001,1.-z*(1.-probeRange.x/probeRange.y));
 }
 vec3 panelRay(vec3 r,float gloss){
   int face=probeFace(r),axis=face/2;
   vec3 p=vP-probeOrigins[face];
   float down=-dot(r,roadUp);
   vec3 projected=r;
   if(down>.06){
     vec3 hit=p+r*max(.04,dot(vP-carPos,roadUp))/down;
     projected=normalize(mix(r,normalize(hit),smoothstep(.062,.44,down)));
   }
   if(gloss>1.5||down>.43)return projected;
   float d=faceDepth(r);
   if(d>105.)return projected;
   float signR=sign(r[axis]);
   float t=(signR*d-p[axis])/r[axis];
   vec3 first=normalize(p+r*max(.05,t));
   float d2=faceDepth(first);
   float agreement=1.-smoothstep(.12,.59,abs(d-d2)/max(.5,d));
   float confidence=smoothstep(.23,1.87,t)*(1.-smoothstep(50.,105.,d))*(1.-smoothstep(.07,.43,down));
   float refine=probeFace(first)==face?.87*agreement:0.;
   vec3 next=normalize(p+r*max(.05,t+(d2-d)*refine/abs(r[axis])));
   return normalize(mix(projected,next,confidence*(.20+.80*agreement)));
 }
 // Intersect a world-space reflection with the previous resolved depth.
 // Off-screen rays, discontinuities and hits on the car keep the roof probe.
 vec3 onScreen(vec3 env,vec3 r,float lod){
   if(screenWeight<=0.||lod>1.8)return env;
   vec4 a=reflectionClip*vec4(vP,1.),b=reflectionClip*vec4(r,0.);
   float last=0.,gap=0.;
   for(int i=1;i<=8;i++){
     float t=.31*float(i*i);
     vec4 q=a+t*b;
     if(q.w<.4)break;
     vec2 uv=.5+.5*q.xy/q.w;
     float edge=max(abs(uv.x-.5),abs(uv.y-.5));
     if(edge>.49)break;
     vec4 sample_=textureLod(screenLight,uv,0.);
     float d=q.w-exp2(sample_.a);
     if(last>0.&&gap<0.&&d>=0.&&d-gap<5.){
       float hit=mix(last,t,-gap/(d-gap));
       vec3 localHit=vP+hit*r-carPos;
       if(length(localHit)<2.65)break;
       q=a+hit*b;
       sample_=textureLod(screenLight,.5+.5*q.xy/q.w,0.);
       float valid=1.-smoothstep(.06,.27,abs(q.w-exp2(sample_.a)));
       float blend=valid*(1.-smoothstep(.38,.49,edge))*(1.-smoothstep(.2,1.8,lod));
       return mix(env,min(sample_.rgb,vec3(2.)),screenWeight*blend);
     }
     last=t;gap=d;
   }
   return env;
 }
 vec3 refl(vec3 r,float gloss,float lod){
   vec3 finalR=textureLod(panorama,panelRay(r,gloss),max(gloss,lod)).rgb;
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
 // The roof camera must omit the car. Trace the two shapes that project
 // over the glass and clear coat in the local reference frame instead.
 vec3 closeReflection(vec3 env,vec3 r,float fill){
   vec3 d=r*mat3(modelMatrix);
   float side=sign(vLocal.x);
   if(abs(vLocal.x)>.52&&vLocal.z<.87){
     // Taper of the mirror housing towards its nose.
     vec3 o=vec3(abs(vLocal.x),vLocal.yz)-vec3(.906,.905,-.397);
     vec3 axis=vec3(.097,.066,.132),dir=vec3(side*d.x,d.yz);
     o.x-=.206*o.z;dir.x-=.206*dir.z;
     o/=axis;dir=normalize(dir/axis);
     float t=-dot(o,dir);
     vec3 nearest=o+dir*t;
     float h=1.-dot(nearest,nearest);
     if(t>0.&&h>-.12&&dot(o,o)>1.55){
       vec3 hit=nearest-dir*sqrt(max(h,0.));
       vec3 cap=sqrt(paint)*(.41+.23*max(hit.y,0.));
       vec3 mirror=mix(vec3(.066,.073,.085),cap,smoothstep(-.04,.09,hit.y));
       mirror=mix(mirror,.39*env,smoothstep(.70,.77,hit.z));
       env=mix(env,mirror*fill,smoothstep(-.12,.08,h));
     }
   }
   if(vLocal.z>.43&&vLocal.y<1.035&&d.y>.084){
     // Inverted aerofoil, with the same sweep and incidence as wing.js.
     float t=(1.07-vLocal.y+.106*(vLocal.z-1.83))/max(.05,d.y-.106*d.z);
     vec3 hit=vLocal+t*d;
     float span=abs(hit.x)/.7;
     float chord=hit.z+.112*span*span;
     float band=max(abs(chord-1.971)-.141,abs(hit.x)-.699);
     float edge=1.-smoothstep(-.006,.007,band);
     vec3 blade=mix(vec3(.085,.096,.117),.53*sqrt(paint),smoothstep(.113,.14,abs(chord-1.973)));
     env=mix(env,blade*fill,edge);
   }
   return env;
 }
 void main(){
   vec3 v=normalize(cameraPosition-vP);
   vec3 n=normalize(vN);
   if(vHurt>.02)n=normalize(n+.45*min(1.,vHurt*1.5)*(normalize(cross(dFdx(vP),dFdy(vP)))*sign(dot(cross(dFdx(vP),dFdy(vP)),n))-n));
   if(dot(v,n)<0.)n=-n;
   float cv=sat(dot(v,n));
   vec3 r=reflect(-v,n);
   // Reflections can cross many probe texels per pixel on curved panels.
   // Measure the undistorted ray before branches for different materials.
   vec3 dxR=dFdx(r),dyR=dFdy(r);
   float footprint=256.*max(length(dxR),length(dyR));
   float probeLod=clamp(log2(max(1.,footprint))-.5,0.,2.55);
   vec3 dxN=dFdx(n),dyN=dFdy(n);
   float variance=min(.0018,.06*(dot(dxN,dxN)+dot(dyN,dyN)));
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
   float lampsOn=shade;
   int k=int(vKind+.5);
   vec3 base=vC;
   vec3 env=k==1?vec3(0.):refl(r,k==11?.04:k==5||k==18||k==41?.17:k==3?3.5:k==14?3.2:k==4?.47:k==2?2.36:k==42?3.4:1.26,probeLod);
   if(k!=5&&k!=11&&k!=18&&k!=41&&k!=42)env*=.093+.416*contact+.491*airy;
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
     vec3 surround=textureLod(panorama,normalize(n+vec3(0,.35,0)),6.72).rgb;
     float skyOpen=smoothstep(.04,.67,dot(surround,vec3(.26,.64,.1)));
     float panelFill=mix(pow(fill,1.16),1.,(.24*sat(n.y)+.14*skyOpen)*(1.-shade));
     vec3 around=skyTone(n.y)*(.62+.5*up)*panelFill;
     around+=(vec3(.17,.16,.13)*sunTint*fill+vec3(.05,.06,.07)*skyTint)*(1.-up)*(1.-shade);
     // The eye takes most of the warmth out of what it knows to be white.
     vec3 key=sunTone();float warmth=sat((key.r/max(key.b,.01)-1.12)*1.6);float keyLum=dot(key,vec3(.3,.6,.1));key=mix(key,vec3(keyLum),.44);
     vec3 skyE=around*around*tint*tint*ao*ao*(.56+.44*skyOpen);
     // Broad indirect light from the actual walls, trees and ground.
     // Keep the integrated skylight in the valleys where the probe is dark.
     vec3 bounce=surround*surround;
     bounce*=.72/(.46+dot(bounce,vec3(.26,.64,.10)));
     skyE=mix(skyE,(skyE*.66+.32*bounce*tint*tint*ao*ao),(.65+.25*up)*(1.-shade));
     skyE=mix(skyE,vec3(dot(skyE,vec3(.25,.6,.15))),.37);
     vec4 bankLight=roadside(vP,n);
     skyE*=1.-.38*bankLight.a;
     skyE+=bankLight.rgb*(.18+.36*(1.-up))*fill*ao*ao*(.23*skyTint*skyTint+.77*sunTint*sunTint);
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
     float depth=mix(.57,1.,pow(cv,.74));
     // The flakes mirror broadly: what faces the road is deeper than what
     // faces the sky, with the horizon between them, and the sill deepest.
     float skyline=smoothstep(-.10,.09,r.y+.035*(soft.g-.5));
     float upright=1.-smoothstep(.45,.85,abs(n.y));
     depth*=mix(1.,mix(.74,1.,skyline)*mix(.55,1.,smoothstep(.15,.73,vLocal.y)),upright);
     vec3 light2=skyE*1.03+sunE*1.06;
     // Film turns bright blue to milk. The pigment stays on the part of its
     // curve that keeps the colour, whatever the eye has opened to.
     float eye=mix(1.,exposure,.61),lum=dot(light2,vec3(.3,.6,.1))*eye*eye;
     light2/=(1.+.86*lum)*sqrt(1.+s2(lum/mix(2.5,2.1,warmth)));
     metal/=1.+.9*dot(metal,vec3(.3,.6,.1))*eye*eye;
     // Film gives up colour in warm light; the eye does not, for a paint it knows.
     P=mix(P,P*P/max(max(P.r,P.g),max(P.b,.02)),.27*warmth);
     vec3 body=P*light2*depth*(1.-.38*flake)+tone*metal*flake*flop*.8;
     // Yellow without sun goes to olive under a blue sky. Paint it as the
     // eye remembers it, a little towards orange.
     float yolk=sat((min(P.r,P.g)-P.b)*2.2)*(1.-sat(1.1*dot(light2,vec3(.3,.6,.1))));
     body*=mix(vec3(1.),vec3(1.62,1.16,.9),yolk);
     // Clear coat. A sharp mirror that grows towards grazing angles.
     float coat=.0426+.9574*pow(1.-cv,5.);
     // A longer path through the tinted base at grazing angles.
     body*=exp(-.10*(1.-cv)*(1.-sqrt(clamp(P,0.,1.))));
     // Long-wave variations in the clear layer distort a reflected
     // window frame slightly without adding noise to the diffuse paint.
     vec2 wav=vec2(vLocal.z+.63*vLocal.x,vLocal.y-.26*vLocal.x)*57.;
     vec3 ripple=vec3(sin(wav.x+.47*sin(wav.y)),sin(wav.y+sin(wav.x*.739)),cos(wav.x*.64-wav.y*.71));
     float close=1./(1.+dot(fwidth(wav),fwidth(wav)));
     vec3 reflected=normalize(r+peel*.0023*peelSeen+.00105*ripple*close);
     vec3 reflectedSky=onScreen(refl(reflected,.39,probeLod),reflected,probeLod);
     vec3 mirrored=closeReflection(reflectedSky,reflected,fill);
     mirrored*=mirrored;
     float roadFacing=1.-smoothstep(-.36,.10,r.y);
     mirrored*=mix(1.,(.16+.64*fill),.9*roadFacing)*(.16+.84*sqrt(contact)*(.45+.55*airy));
     // Compress the brightest snow and cloud, or they bleach the colour.
     float lumR=dot(mirrored,vec3(.3,.6,.1));
     mirrored*=.86+.47*smoothstep(.045,.72,lumR);
     mirrored/=1.+.062*mirrored;
     // Seen straight on the coat is clear: a low sun's haze must not fog it.
     mirrored*=mix(1.08,1.31/(1.+.32*dot(mirrored,vec3(.3,.6,.1))),smoothstep(.35,.91,cv));
     vec3 radiance=body*(1.-coat)+mirrored*coat;
     // Two microfacet lobes. The top layer carries a sharp sun disk,
     // the base coat a much wider, weaker highlight around it.
     float halfSun=sat(dot(n,normalize(sun+v)));
     float delta=1.-halfSun*halfSun;
     // Widen the disk on tight curves while preserving its energy.
     float radius=.00017+variance;
     float sparkle=18.*(.00017/radius)*s2(radius/(delta+radius))+.58*s2(.0024/(delta+.0024));
     radiance+=key*key*direct*sqrt(facing)*(sparkle+.009*pow(sunR,31.));
     // Pigment fixed to the panel, filtered to its mean before a grain
     // becomes smaller than the pixel. Fine wash marks spread the sun.
     vec2 grainUV=vec2(vLocal.z+.62*vLocal.x,vLocal.y-.76*vLocal.x)*942.;
     vec2 footprint_=fwidth(grainUV);
     float resolve_=1./(1.+dot(footprint_,footprint_));
     float fleckLight=pow(noise(floor(grainUV)),9.);
     float swirl=sin(1870.*length(vLocal.zy+vec2(.17,.61))+.64*sin(wav.x));
     radiance+=key*direct*sqrt(facing)*resolve_*(.014+.58*flake*fleckLight)*pow(sunR,27.);
     radiance*=1.+.024*swirl*resolve_*(1.-cv);
     col=sqrt(max(radiance,vec3(0.)));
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
     float edge=1.-smoothstep(.36,.5,abs(vUV.y-.5)),centre=1.-smoothstep(.04,.30,abs(vUV.y-.42));
     col=base*(light*(.34+.30*edge)+env*(.42+.28*rib*fw)+.18*centre*light)+keyTint*direct*pow(sunR,24.)*.4;
     // Smoked prism cavities behind the clear outer cover.
     float flute=.5+.5*cos(vUV.x*294.);
     float web=(flute-.5)*(vLocal.z>1.5?.104:.071)/(1.+s2(fwidth(vUV.x)*38.));
     if(vLocal.z< -1.97){
       float prism=smoothstep(.03,.118,vUV.x);
       col*=.59+.33*prism+.11*cos(vUV.y*PI*4.);
     }
     col*=vec3(.77,.80,.85)*(.36+.64*edge+web);
     col+=env*(.047+.15*f)+.065*centre*edge;
     if(vLocal.z>1.5){
       float turn=smoothstep(.62,.95,vUV.x);
       float cell=.5+.5*cos(6.2832*(vUV.x*59.+vUV.y*.32));
       col*=.92+turn*(.08-.31*cell/(1.+s2(fwidth(vUV.x)*96.)));
       if(vUV.x<.069&&vLocal.y>.72){
         float lens=smoothstep(.004,.012,vUV.x)*(1.-smoothstep(.059,.068,vUV.x))*edge;
         col+=vec3(1.38,1.42,1.41)*backing*lens*(.94+.14*rib*fw);
       }
     }
   }else if(k==45){
     // Grained black plastic. Nearly no mirror, a broad sheen at the edge.
     vec2 g=vLocal.xy*900.+vLocal.z*vec2(710.,530.);vec2 dd=fwidth(g);
     float grain=(noise(floor(g))-.5)/(1.+2.*dot(dd,dd));
     vec3 soft=textureLod(panorama,normalize(mix(r,n,.35)),5.).rgb;
     vec3 bounce=mix(light,vec3(dot(light,vec3(.3,.6,.1))),.60);
     col=base*bounce*(1.+.10*grain)+soft*(.056+.40*f)*(.25+.75*sqrt(contact))*(.35+.65*airy)*mix(.5,1.,fill)+keyTint*direct*pow(sunR,9.)*.035;
     if(vLocal.z< -1.85&&vLocal.y>.13){
       float apron=smoothstep(.13,.21,vLocal.y)*(1.-smoothstep(-2.01,-1.85,vLocal.z));
       float reveal=smoothstep(.026,.38,contact)*(.37+.63*airy)*apron;
       // The radiator recess faces into its own matte black surround.
       // Limit the sky it sees across the lip and down the return.
       float cavity=1.-smoothstep(.085,.126,base.r);
       vec3 liner=base*bounce+skyLight(vec3(.037,.038,.041))*(.32+.68*airy)*fill;
       col=mix(col,liner,apron*(.19+.81*cavity));
       col+=vec3(.046,.048,.052)*reveal*(.35+.65*up)*skyLight(vec3(1.))*fill*(1.-cavity);
     }
     // Light that the road throws under the tail: fins and rivets stay legible.
     float tail=smoothstep(1.5,1.9,vLocal.z);
     float below=(1.-smoothstep(.27,.38,vLocal.y))*tail*fill;
     float rimlight=pow(1.-cv,1.8);
     vec3 under=skyLight(vec3(.81,.83,.85));
     col=sqrt(col*col+below*base*base*under*under*(.11+.30*up+.32*rimlight)*(.22+.78*sqrt(contact)));
     // Grazing light picks out the returned edge above the shadow gap.
     col+=tail*skyLight(vec3(.096,.099,.105))*smoothstep(.23,.36,vLocal.y)
       *smoothstep(.45,.99,n.y)*mix(.19,1.,fill)*airy;
     if(vLocal.y>.86&&vLocal.z>1.52&&vLocal.z<1.90){
       float dist=max(.0,abs(vLocal.x)-.185);
       float halo=exp(-1340.*s2(dist)-600.*s2(vLocal.z-1.693)-470.*s2(vLocal.y-.955));
       col+=vec3(.232,.003,.008)*brake*halo;
     }
     if(wheelState.x>1.8&&abs(vLocal.x)<.05){
       // The bright spring seats lie on the rotating bell. Integrate their
       // circular sections over the same shutter interval as the spokes.
       float boltRadius=wheelState.y>.5?.119:.121;
       float dy=abs(length(vLocal.yz)-boltRadius);
       if(dy<.01045){
         float arc=sqrt(max(0.,.01045*.01045-dy*dy))/boltRadius;
         float phase=abs(mod(atan(vLocal.z,vLocal.y)+PI*.1,PI*.2)-PI*.1);
         float w=wheelState.x/(wheelState.y>.5?.336:.351)/mix(332.,122.,smoothstep(5.,26.,wheelState.x))*.83;
         float mask=smoothstep(-w,w,phase+arc)-smoothstep(-w,w,phase-arc);
         mask=mix(mask,arc*10./PI,smoothstep(.15,.38,w));
         col=mix(col,vec3(.74,.725,.68)*(.59*light+.19*env+.12),mask*smoothstep(1.8,5.55,wheelState.x));
       }
     }
   }else if(k==46){
     // Brushed steel. Straw and a breath of blue where the gas comes out,
     // soot that creeps over the lip in the course of a drive.
     float brush=noise(vec2(floor(vUV.y*1700.),floor(vUV.x*40.)))-.5;
     float hot=smoothstep(.30,.0,vUV.y);
     vec3 heat=mix(vec3(1.),mix(vec3(.80,.86,1.03),vec3(1.05,.93,.76),smoothstep(.10,.03,vUV.y)),.75*hot);
     vec3 pale=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.55);
     col=base*heat*(pale*(1.15+.5*f+.14*brush)+light*.32)+base*keyTint*direct*(pow(sunR,22.)*.8+pow(sunR,160.)*1.2);
     // The rolled, polished lip sees the road even when shaded by
     // the bumper. The deeper wall stays black.
     float lip=1.-smoothstep(.006,.039,vUV.y);
     float horizon=exp(-19.*s2(r.y+.15))+.38*exp(-22.*s2(r.y-.6));
     float occluded=smoothstep(.259,.315,vLocal.y);
     vec3 reflectance=textureLod(panorama,r,1.62).rgb;
     col+=base*heat*(.069+.18*up+.34*horizon)*skyLight(vec3(.86,.90,.96))*lip;
     col+=base*reflectance*mix(.59,1.29,lip)*(.97-.72*occluded)*fill;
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
     vec2 axis=vec2(abs(vLocal.x)-.062,vLocal.y-.257+.035*(2.176-vLocal.z));
     float beat=floor(t*47.),pipe=vLocal.x>0.?7.3:0.;
     vec2 off=(vec2(noise(vec2(beat,pipe)),noise(vec2(beat+.5,pipe+3.)))-.5)*.030;
     float tear=smoothstep(.25,.75,fb(axis*85.+vec2(beat*3.7,pipe)));
     float core=exp(-dot(axis-off,axis-off)*5200.)*tear;
     flick*=noise(vec2(beat*1.7,pipe+9.));
     col+=mix(vec3(.62,.07,.008),vec3(1.5,.60,.16),smoothstep(.30,.85,core))*pipeGlow.x*flick*(core+.05*tear)*smoothstep(.20,.66,in_)*.85;
     col+=vec3(.30,.03,.003)*exp(-dot(axis,axis)*2600.)*pipeGlow.y*smoothstep(.2,.66,in_);
   }else if(k==2||k==10){
     if(k==10){
       vec2 q=(vLocal.zy+vLocal.x*vec2(.73,.46))*235.;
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
     if(k==21||k==12){
       float scrub=patina.y*smoothstep(.03,.13,abs(vLocal.x));
       col=mix(col,col*vec3(.76,.79,.83)+.025*env,scrub);
     }
     if(k==21){
        bool front=wheelState.y>.5;
        float mould=front?texture2D(frontSidewall,vUV).r:texture2D(rearSidewall,vUV).r;
        vec2 stepUV=vec2(.00031,.0066);
        float reliefDepth=front?texture2D(frontSidewall,vUV-stepUV).r:texture2D(rearSidewall,vUV-stepUV).r;
        float speed=wheelState.x;
        float crisp=1.-smoothstep(.75,12.5,speed);
        float radius=length(vLocal.yz);
        float shoulder=smoothstep(.004,.027,(front?.34325:.36120)-radius);
        float ribs=sin(6.283185*(vUV.x*109.+vUV.y*.94));
        col*=1.-(1.-shoulder)*crisp*(.071+.12*smoothstep(.62,.95,ribs));
        col*=.631+.831*mix(.434,mould,crisp);
        col+=crisp*(vec3(.128,.134,.139)*max(mould-reliefDepth,0.)+.039*max(0.,mould-.49));
        col*=1.-crisp*.56*max(reliefDepth-mould,0.);
     }else if(k==12){
        // Variable-pitch shoulder slots stop short of the three drainage
        // grooves. The inner land carries more, narrower cuts. The central
        // sipes meet the channels at an angle and taper to a point.
        float x=vUV.y,q=vUV.x*2.*PI;
        float outer=step(.612,x),centre=step(.238,x)-outer;
        float edge=mix((.187-x)/.18,(x-.776)/.218,outer);
        float lane=(x-.238)/.187,dx=fract(lane);
        float toe=max(1.-dx*2.7,(dx-.58)*2.38);
        float reach=sat(mix(edge,toe,centre));
        float count=mix(mix(78.,54.,outer),82.,centre);
        float phase=vUV.x*count+.11*sin(q*9.)+.078*sin(q*5.);
        phase+=mix((2.*outer-1.)*.3*reach,(dx-.5)*.84+step(.42,x)*.58,centre);
        float width=mix(mix(.063,.053,outer),.042,centre)*sqrt(reach);
        float mark=fract(phase+.5)-.5;
        float blur=min(.5,.008+count*fwidth(vUV.x)*.46+wheelState.x*.032);
        float cuts=(1.-smoothstep(width-blur,width+blur,abs(mark)))*smoothstep(.0,.08,reach);
        cuts=mix(cuts,2.*width,smoothstep(.145,.5,blur));
        float lip=(1.-smoothstep(0.,blur+.017,abs(mark+width)))*reach*(1.-smoothstep(.018,.19,blur));
        float depth=length(vLocal.yz)-(wheelState.y>.5?.34325:.36120);
        float land=smoothstep(.17,.24,x)*(1.-smoothstep(.61,.68,x));
        float bed=(1.-smoothstep(-.0058,-.002,depth))*land;
        float worn=.059*fb(vLocal.yz*121.+vec2(352.,94.)*vLocal.x)*(1.-smoothstep(.1,6.,wheelState.x));
        if(x>.001)col*=mix(1.,.29,bed)*(1.02-.832*cuts+.28*lip+worn);
     }
   }else if(k==22){
     float q=texture2D(hubMap,vUV).r;
     q=mix(q,.074,smoothstep(1.37,18.,wheelState.x));
     col=mix(base*(.29+light*.37)+env*.096,vec3(.77,.78,.79),q);
   }else if(k==23){
     float q=texture2D(brakePrint,vUV).r;
     if(q<.18)discard;
     if(base.r>.5)col=mix(vec3(.085),vec3(.78,.765,.718)*(.52+light),q);
     else col=mix(base*.74,vec3(.058,.059,.067),q);
   }else if(k==4||k==14||k==13){
     if(k==14&&base.r<.21&&base.r>.13&&base.b-base.r<.06)base=sqrt(rim);
     // The fine line around the rim follows the paint.
     bool line_=k==14&&base.b>.83&&base.r<.06;
     if(line_)base=sqrt(paint)*1.2;
     // Satin black shows the brightness of the sky, hardly its blue.
     if(k==14)env=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.35)*1.24;
     vec3 metal=env*(.6+.42*f)+light*.45;
     col=base*metal+keyTint*direct*(pow(sunR,k==4?73.:28.)*.33+.45*shine);
     if(k==14){
       col+=env*.075+base*.107+keyTint*pow(sunR,29.)*.154*direct;
       float brakeDust=patina.x*(.47+.53*(1.-smoothstep(.10,.29,length(vLocal.yz))));
       col=mix(col,vec3(.18,.151,.124)*light,brakeDust*.55);
       // The bevels of the forged spokes carry a thin line of reflected sky.
       if(abs(vLocal.x)<.17&&length(vLocal.yz)<.29&&!line_){
         float edge=pow(1.-cv,2.4);
         col+=env*(.045+.21*edge)*airy+(.13+.12*up)*base*skyLight(vec3(.71,.74,.8));
       }
       
     }
     if(k==13){
        // PCCB friction ring. Fibre bundles and fine, irregular boundaries
        // in the ceramic layer rotate with the disc and integrate at speed.
        float radius=length(vLocal.yz),speed=wheelState.x;
        float still=1.-smoothstep(.6,4.,speed);
        vec2 st=vLocal.yz;
        float pixel=max(length(dFdx(st)),length(dFdy(st)));
        float detail=still*(1.-smoothstep(.0008,.003,pixel));
        float patchiness=fb(st*54.)-.5;
        float grain=0.;
        if(detail>.001){
          float a=6.*fb(st*92.);
          vec2 fibre=st*mat2(cos(a),-sin(a),sin(a),cos(a));
          grain=.24*(fb(st*240.+7.)-.5)+.47*(fb(fibre*vec2(1800.,260.))-.5);
          vec2 cell=st*182.+.26*vec2(fb(st*509.),fb(st*443.+16.));
          vec2 nearest=vec2(5.);
          for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
            vec2 k=vec2(float(i),float(j)),id=floor(cell)+k;
            vec2 delta=k+.12+.76*vec2(noise(id),noise(id+65.))-fract(cell);
            float ds=dot(delta,delta);
            nearest=vec2(min(ds,nearest.x),min(nearest.y,max(ds,nearest.x)));
          }
          float seam=1.-smoothstep(0.,.062+pixel*108.,nearest.y-nearest.x);
          grain-=seam*(.32-.16*smoothstep(.0001,.001,pixel));
        }
        float bed=fb(vec2(radius*281.,5.))-.5;
        float texture_=1.+.71*detail*grain+.136*patchiness*still+.089*bed;
        vec3 neutral=vec3(dot(light,vec3(.27,.58,.15)));
        vec3 soft=textureLod(panorama,r,4.7).rgb;
        float reflection=dot(soft,vec3(.29,.55,.16));
        col=base*texture_*(mix(light,neutral,.64)*1.06+.056+.17*reflection*fill);
        col+=vec3(.13,.116,.103)*pow(sunR,19.)*direct+base*reflection*f*.31;
        // Projected area of the rotating bores across the friction tracks.
        float drilled=smoothstep(.139,.15,radius)*(1.-smoothstep(.176,.196,radius+(1.-wheelState.y)*.01));
        col*=1.-.04*(1.-still)*drilled;
        col*=1.-.94*smoothstep(0.,.26,vUV.x)*(1.-smoothstep(1.8,4.2,speed));
        float hot=wheelState.y>.5?discHeat.x:discHeat.y;
        hot*=hot*smoothstep(.139,.165,radius)*(.9+.2*bed);
        col+=(vec3(1.35,.20,.015)*hot+vec3(.9,.62,.2)*hot*hot*hot)*(.55+.6*smoothstep(.14,.18,radius));
     }
   }else if(k==41){
     // The lens is clear except at a grazing angle and near the dark
     // perimeter bond. Internal scatter follows the view ray through the
     // four actual projectors. The main beam comes on under cover.
     vec3 eye=normalize(vSurfaceView);
     vec2 st=vLocal.xy-vec2(sign(vLocal.x)*${PDLS.x/1000},${PDLS.y/1000});
     vec2 slope=eye.xy/max(.10,-eye.z);
     vec2 top=st+slope*(vLocal.z+${-PDLS.top/1000});
     vec2 lower=st+slope*(vLocal.z+${-PDLS.lower/1000});
     vec2 offset=vec2(${PDLS.dx/1000},${PDLS.dy/1000});
     float dist=min(length(vec2(abs(top.x),top.y)-offset),length(vec2(abs(lower.x),-lower.y)-offset));
     float core=length(st+slope*(vLocal.z+${-PDLS.core/1000}));
     float flare=(.14*exp(-630.*dist*dist)+.86*exp(-3010.*dist*dist))*(.14+.86*pow(sat(-eye.z),5.))*(.65+.35*lampsOn);
     float beam=(.76*exp(-740.*core*core)+.32*exp(-122.*core*core))*smoothstep(.105,.47,lampsOn);
     float edge=smoothstep(.71,.994,vUV.y);
     float reflection=.148+.56*f+.117*edge+.42*pow(1.-cv,1.73);
     vec3 pale=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.68);
     vec3 coated=pale*(1.18+.45*edge)+keyTint*direct*(shine*2.7+.13*pow(sunR,49.));
     // Stress colour in polycarbonate only shows in grazing, bright light.
     float fringe=exp(-47.*s2(vUV.y-.821))*smoothstep(.36,.86,1.-cv);
     coated*=1.+fringe*(.109*cos(18.*cv+vec3(.4,2.,4.))+.046);
     coated+=vec3(.034,.051,.081)*fill*(1.-edge);
     coated*=1.-.71*smoothstep(.91,.985,vUV.y);
     col=coated+vec3(1.,.988,.942)*flare+vec3(.834,.929,1.)*beam;
     alpha=sat(reflection+.54*flare+.53*beam)*glassFade;
   }else if(k==42){
     float f=vUV.y;
     float notch=sin(vUV.x*6.2832);
     vec3 lens=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.5)*vec3(.192,.225,.266)+vec3(.021,.025,.033);
     vec3 eye=normalize(vSurfaceView);
     vec2 aperture=(vLocal.xy-vec2(sign(vLocal.x)*${PDLS.x/1000},${PDLS.y/1000}))/vec2(.0388,.0273)+.53*eye.xy;
     float horizon=exp(-38.*s2(aperture.y+.52-.18*s2(aperture.x)));
     // Multiple images of the upper reflectors in the convex projector.
     float ghost=length((aperture-vec2(.035,.22))*vec2(1.,.79));
     float twin=length((vec2(abs(aperture.x),aperture.y)-vec2(.65,.11))*vec2(1.7,.76));
     float caustic=(.14*exp(-113.*s2(ghost-.30))+.109*exp(-123.*s2(twin-.25))+.104*exp(-24.*ghost*ghost))
        *(.49+.54*smoothstep(-.095,.256,aperture.y)+.16*cos(13.*aperture.x+5.*eye.x));
     float glints=exp(-880.*s2(aperture.y+.79))*exp(-174.*s2(abs(aperture.x)-.38));
     lens+=skyLight(vec3(.74,.82,.97))*fill*(.168*horizon+.32*exp(-52.*s2(f-.95))*horizon+.062*pow(1.-f,2.));
     lens+=skyLight(vec3(.93,.90,.81))*fill*(caustic+glints)+.31*shine;
     float rim=smoothstep(.77,1.,f);
     lens+=rim*vec3(.106,.152,.176)*(.56+.44*notch);
     // A bright core and rings of the lens around it, not a white tile.
     col=mix(lens,vec3(1.62,1.68,1.75)*(1.-.52*smoothstep(.25,1.,f))*(.93+.07*cos(f*38.)),smoothstep(.07,.46,lampsOn));
   }else if(k==43){
     vec2 cell=abs(fract(vUV)-.5);
     float grain=dot(cell,vec2(.713,1.));
     float detail=1./(1.+.167*dot(fwidth(vUV),fwidth(vUV)));
     float facet=.76+(.702-grain*1.54)*detail;
     col=(base*(.68*light+.32*fill)+env*.181)*facet;
   }else if(k==5||k==11||k==18){
     if(k==11){
       col=env*.83+base*.04;
       if(hasRear>.5){
         // Map each pane to its own slice of car geometry and the
         // matching angular window on the shared rear-facing view.
         vec2 st,ray,part;
         if(vLocal.y>1.05){
           st=vUV/vec2(-226.,57.);
           ray=${mirrorRay(0)};
           part=vec2(.5,.5)+st*vec2(.5,1.);
         }else{
           float s=sign(vLocal.x);
           st=clamp((vLocal.xy-vec2(s*.915,.904))/vec2(-.163,.118),-.49,.49);
           ray=${mirrorRay(1)};
           part=vec2(.5+.375*s,.5)+st*vec2(.25,1.);
         }
         vec3 road=texture2D(behind,vec2(.5)+ray*vec2(.9375,2.5)).rgb;
         vec4 rimView=texture2D(nearMirror,part);
         col=(road*(1.-rimView.a)+rimView.rgb)*vec3(.773,.812,.857)+vec3(.016,.019,.023);
       }
     }else if(k==18){
       // Coated polycarbonate lens. Double internal reflections become
       // more prominent at grazing incidence on the fender.
       col=env*vec3(.84,.88,.91)+vec3(.017,.021,.028);
       col+=keyTint*direct*(shine*1.6+.18*pow(sunR,39.));
       float edge=pow(abs(vUV.y-.5)*2.,4.);
       col+=vec3(.021,.036,.065)*edge;
       alpha=(.127+.36*f+.09*edge)*glassFade;
       if(vLocal.z< -1.97&&vLocal.y<.46)alpha*=.54;
     }else{
       env=closeReflection(onScreen(env,r,probeLod),r,fill);
       vec3 skyGlow=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.63);
       // Transmitted cabin light falls quickly into the roof shadow.
       // Two unpolarised air/glass interfaces (n=1.52). Oblique
       // transmission has a longer path through the green laminate.
       float ct=sqrt(1.-(1.-cv*cv)/2.3104);
       float fr=.5*(s2((cv-1.52*ct)/(cv+1.52*ct))+s2((ct-1.52*cv)/(ct+1.52*cv)));
       float faces=2.*fr/(1.+fr);
       vec3 refracted=refract(-v,n,1./1.52);
       // A 5 mm laminate displaces the transmitted ray parallel to the pane.
       vec3 offset=.005*(refracted/max(.25,ct)+v/max(.18,cv));
       vec3 transmission=textureLod(panorama,normalize(-v+offset/.62),2.6).rgb;
       vec3 through=(base+.085*transmission)*exp(-vec3(.93,.59,.79)/ct);
       col=mix(through,skyGlow,.29+.71*faces);
       col+=keyTint*shine*(.68+.54*faces);
       alpha=min(1.,.628+.41*faces)*glassFade;
       if(glassFade<.1&&vLocal.z<-.21){
         // Mirror the binnacle, defroster and dash top in the laminated screen.
         vec2 p=vLocal.xy;
         float bowl=length((p-vec2(-.343,.815))*vec2(3.21,6.65));
         float ridge=1.-smoothstep(.011,.059,abs(bowl-1.));
         float vent=(1.-smoothstep(.0,.011,abs(p.y-.939+.027*p.x*p.x)))*smoothstep(.25,.36,p.x+.45);
         // As bright as the light that falls on the dash; a low sun on it veils.
         float lit=.62+.75*fill*(1.-shade)*sat(sun.y*1.8);
         col=skyTone(.8)*1.15*lit*(.55+.35*ridge)*(1.-.45*vent);
         alpha=(.040+.055*ridge+.10*pow(1.-cv,3.))*(1.-smoothstep(.94,1.14,p.y))*(1.-.91*shade);
       }
     }
   }else if(k==20){
     col=mix(base*(.4+light),env*.97,.28+.69*f)+keyTint*shine*.95;
     float border=1.-smoothstep(.0,.24,min(vUV.y,1.-vUV.y));
     col+=vec3(.02)*border;
     alpha=.162+.68*f+.083*border;
     // Scatter in the outer lens gives the brake lights a red fringe.
     if(vLocal.y>.60){
       float side=smoothstep(.495,.52,vUV.x)*(1.-smoothstep(.711,.736,vUV.x));
       float beam=exp(-2900.*s2(vLocal.y-.732))*brake*side;
       col+=vec3(.83,.006,.017)*beam;
       alpha=sat(alpha+.34*beam);
     }
   }else if(k==6){
     float band=1.-smoothstep(.16,.50,abs(vUV.y-.5));
     float guide=1.-smoothstep(.015,.23,abs(vUV.y-.48));
     float cells=cos(vUV.x*530.)/(1.+s2(fwidth(vUV.x)*92.));
     col=vec3(1.,.037,.061)*(.39+.62*band+.26*guide+.044*cells)+vec3(.063,.112,.094)*guide;
     // Only the two outboard modules and the high-mounted stop lamp
     // brighten with the pedal. The light bar stays at running intensity.
     col*=.83+.17*lampsOn;
     col+=env*.074;
   }else if(k==7){
     vec2 ridges=vLocal.xy*vec2(798.,702.);
     vec2 wave=cos(6.2832*ridges);
     float ripple=.14*(wave.x+wave.y)/(1.+dot(fwidth(ridges),fwidth(ridges)));
     float intensity=mix(1.49,1.18,smoothstep(.05,.81,lampsOn));
     float lens=1.-.26*smoothstep(.73,.97,vUV.y);
     col=base*intensity*(.46+.54*cv*cv+ripple)*lens;
   }else if(k==8){
     if(vLocal.z< -1.96||vLocal.y>.8){
       // Expanded metal across the radiator and ducts. Two diagonal strands at
       // different depths form a flat diamond, with a folded bright edge.
       vec2 grid=vec2(vUV.x+vUV.y,vUV.x-vUV.y);
       vec2 line=abs(fract(grid+.5)-.5);
       vec2 aa=clamp(.53*fwidth(grid),vec2(.002),vec2(.54));
       vec2 wire=1.-smoothstep(.078-aa,.078+aa,line);
       float cover=1.-(1.-wire.x)*(1.-wire.y);
       float unresolved=smoothstep(.22,.48,max(aa.x,aa.y));
       if(cover<.025&&unresolved<.02)discard;
       vec3 strand=(base*(.64+.47*fill)+.155*light+.099*env)*(.73+.37*wire.x+.11*wire.y);
       strand+=vec3(.071,.077,.081)*smoothstep(.018,.068,min(line.x,line.y));
       vec3 diffuse=base*(.31+.25*fill)+light*.052;
       col=mix(cover*strand,diffuse,unresolved);
     }else{
       vec2 q=vec2(1.,1.7320508);
       vec2 p=vUV*vec2(1.,.8660254);
       vec2 a=mod(p,q)-q*.5,b=mod(p+q*.5,q)-q*.5;
       vec2 diff=abs(dot(a,a)<dot(b,b)?a:b);
       float cell=max(diff.x,dot(diff,vec2(.5,.866)));
       float blur=max(.004,.37*max(fwidth(p.x),fwidth(p.y)));
       float bar=smoothstep(.418-blur,.418+blur,cell);
       float unresolved=smoothstep(.15,.43,blur);
       if(bar<.035&&unresolved<.11)discard;
       float bevel=.6+.48*smoothstep(.40,.49,cell);
       vec3 wire=(base+.029+light*.226+env*.146)*bevel;
       col=mix(wire*bar,vec3(.068,.073,.082)*(.68+.48*direct),unresolved);
     }
   }else if(k==9||k==16){
     float grain=noise(floor(vLocal.xz*1600.+vLocal.y*1800.));
     col=base*(vec3(.36,.395,.452)+.34*up+.21*direct*facing)*(.928+.14*grain);
     col+=vec3(.035)*f;
     col*=cabLight;
   }else if(k==15){
     float prism=.5+.5*cos(vUV.x*207.)*cos(vUV.y*45.);
     float scatter=.92+.17*(prism-.5)/(1.+250.*dot(fwidth(vUV),fwidth(vUV)));
     col=base*(.42+.16*direct+.13*cv)*scatter+vec3(.143,.008,.016)*up+env*.079;
     if(vLocal.y>.60){
       bool high=vLocal.y>.88;
       float stop=high?1.:step(.48,abs(vLocal.x))*step(vLocal.y,.738);
       if(stop>.5&&!high)col=base*(light+.64*fill)+env*.16;
       float edge=1.-smoothstep(.24,.5,abs(vUV.y-.5));
       col+=vec3(2.24,.088,.071)*brake*stop*(.62+.38*edge)*scatter*(high?.80:1.);
     }else{
       float flutes=cos(vUV.x*398.+.49*cos(vUV.y*63.));
       float rim=smoothstep(.36,.5,abs(vUV.y-.5));
       col=base*(.28+.32*light+.11*cv)*(.94-.49*rim+.13*flutes/(1.+s2(87.*fwidth(vUV.x))));
       col+=vec3(.066,.003,.006)*pow(cv,4.)*fill+env*.044;
     }
   }else if(k==19){
     float dust=.029*fb(vLocal.yz*121.)+.047*smoothstep(.183,.224,length(vLocal.yz));
     // Lacquer on the casting. Broad, warm bounce from the barrel and
     // cool highlights along the radiused name pad and the bridge edges.
     vec3 pale=vec3(dot(env,vec3(.3,.6,.1)));
     float coat=pow(1.-cv,2.25);
     vec3 bounce=vec3(.186,.18,.141)*(.52+.48*sqrt(contact));
     col=base*(light*1.16+bounce)*(1.-dust);
     col+=mix(pale,env,.31)*(.066+.47*coat)+shine*.48+keyTint*direct*pow(sunR,42.)*.235;
     col+=skyLight(vec3(.113,.124,.135))*smoothstep(.41,.96,n.y)*(.24+.76*airy);
   }else if(k==17){
     col=base*(.9+.3*direct)+env*.04;
     if(vLocal.z>2.)col+=lampsOn*vec3(.873,.895,.92);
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
   // Reserve negative HDR alpha for visible opaque bodywork. Transparent
   // glazing keeps its blend factor and the background's motion.
   #ifdef PLAYER_BODY
   alpha=-2.;
   #elif defined(MIRROR_FOREGROUND)
   alpha=1.;
   #endif
   gl_FragColor=vec4(col*mix(1.,exposure,.61),alpha);
 }`
 const opaque=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,defines:{PLAYER_BODY:1}})
 const glass=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 glass.forceSinglePass=true
 return {opaque,glass,uniforms,vertexShader,fragmentShader}
}

