import * as T from 'three'
import {wheelUniforms} from './coach/wheels.js'
import {PDLS} from './coach/optics.js'
import {common} from './graphics.js'
import {legendMap} from './cabin/legends.js'
import {vehicleLight} from './vehicle-light.js'
import {grainMap} from './cabin/grain.js'
import {cabinLight} from './cabin/light.js'
import {mirrorRay} from './mirrorView.js'
import {blades,tilt,run} from './coach/sweep.js'

// The sector each blade wipes, for the clean fan in a dusty windscreen.
const wiped=blades.map(({pin:[x,y],centre:[a,b],start,travel,length},i)=>{
 const end=k=>[a-x+k*length*.5*Math.cos(start),b-y+k*length*.5*Math.sin(start)],[p,q]=[end(-1),end(1)],f=v=>v.toFixed(4)
 const least=Math.atan2(...[...q].reverse())
 return `vec2 d${i}=q-vec2(${f(x)},${f(y)});float r${i}=length(d${i}),a${i}=atan(d${i}.y,d${i}.x);
   clean=max(clean,smoothstep(${f(Math.hypot(...p))},${f(Math.hypot(...p)+9)},r${i})*(1.-smoothstep(${f(Math.hypot(...q)-9)},${f(Math.hypot(...q))},r${i}))*smoothstep(${f(least-.03)},${f(least+.01)},a${i})*(1.-smoothstep(${f(least+travel)},${f(least+travel+.03)},a${i})));`
}).join('\n   ')

/** What a paint shop needs to know. Colours are light, not screen values. */
const linear=hex=>{const c=new T.Color(hex);return new T.Vector3(c.r,c.g,c.b)}
export function pigment(hex,metal){
 const p=linear(hex),most=Math.max(p.x,p.y,p.z),least=Math.min(p.x,p.y,p.z),vivid=(most-least)/Math.max(.001,most)
 // Solid white, black, yellow and red. Metallic greys, blues and greens.
 const plain=most>.72&&vivid<.25||most<.03||p.x>.45&&p.z<.12
 return {paint:p,flake:metal??(plain?.06:vivid<.25?.8:.42)}
}
export const SHARK='#0089fa'
export const skin=()=>{const {paint,flake}=pigment(SHARK,.055);return {paint:{value:paint},flake:{value:flake},rim:{value:new T.Vector3(.0205,.0212,.0232)},dirt:{value:0},wear:{value:0},discHeat:{value:new T.Vector2()},soot:{value:.25},pipeGlow:{value:new T.Vector2()},wingLoad:{value:new T.Vector2()}}}
// A test for one of several materials as a bit mask. Written as a chain of
// comparisons, the Metal compiler copies the end of the shader once for every
// material, until it fails on the size of it.
const among=(...kinds)=>{const m=[0,0];for(const k of kinds)m[k>>5]|=1<<(k&31);return '(((bit.x&'+m[0]+')|(bit.y&'+m[1]+'))!=0)'}
export function finish(stage){
 const uniforms={...stage.u,...wheelUniforms(),inkMap:{value:legendMap()},grainMap:{value:grainMap(stage.renderer)},...skin(),dents:{value:0},rubs:{value:new T.Vector4()},dentA:{value:Array.from({length:10},()=>new T.Vector4())},dentB:{value:Array.from({length:10},()=>new T.Vector4())},braking:{value:0},glassFade:{value:1},cabLight:{value:1},...stage.reflections}
 uniforms.motionPart={value:0}
 uniforms.backing={value:0}
 uniforms.patina={value:new T.Vector2()}
 uniforms.reflectionClip={value:stage.optics.last}
 uniforms.screenLight={value:null}
 uniforms.screenWeight={value:0}
 const vertexShader=`
 uniform vec3 roadUp;
 uniform vec2 tyreContact;
 uniform float tyreShear;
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
     float load=tyreContact.x;
     float heightToGround=dot(roadUp,mat3(modelMatrix)*position)+height+.003;
     float patchWeight=1.-smoothstep(.0,.087,heightToGround);
     float bulge=(1.-smoothstep(.0,.076,heightToGround))*smoothstep(.076,.124,abs(position.x));
     float push=sign(position.x)*bulge*(.0016+.0062*load);
     vec3 offset=mat3(modelMatrix)*vec3(push+.0085*tyreContact.y*patchWeight,0.,0.);
     // The belt winds up under braking and unwinds under acceleration.
     offset+=cross(roadUp,mat3(modelMatrix)[0])*(.0065*tyreShear*patchWeight);
     // Extend the footprint into the shoulders without lifting the hub.
     heightToGround+=.006*(1.-load)*patchWeight;
     offset+=roadUp*.006*(1.-load)*patchWeight;
     offset+=roadUp*.5*min(1.,load*3.)*(sqrt(heightToGround*heightToGround+.000012)-heightToGround);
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
 uniform float velocity,motionPart;
 varying vec3 vC,vP,vN,vLocal;
 varying vec2 vUV,vVisibility;
 varying float vKind,vHurt;
 uniform vec4 rubs;
 varying vec3 vSurfaceView;
 uniform float braking,backing,glassFade,cabLight,flake,dirt,wear;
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
   // Depth cannot be filtered. Look it up a texel or so beside the ray, elsewhere
   // each frame, and the edge of a rail or trunk settles into a smooth one.
   float grain_=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+t*37.7)*6.2832;
   vec3 aside=vec3(cos(grain_),sin(grain_*1.7),sin(grain_))*.0055;
   float d=faceDepth(r+aside);
   if(d>105.)return projected;
   float signR=sign(r[axis]);
   float t=(signR*d-p[axis])/r[axis];
   vec3 first=normalize(p+r*max(.05,t));
   float d2=faceDepth(first+aside);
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
 // Mirror the binnacle, defroster and dash top in the laminated screen.
 // The windscreen from the driver's seat: the dash mirrored in it, the grey
 // band along the top, and what a low sun does to dust, to the haze a cloth
 // leaves and to the fine arcs that years of wiping have scratched.
 vec4 screenVeil(vec3 v,vec3 n,float fill){
   vec2 p=vLocal.xy;float cv=abs(dot(v,n));
   float bowl=length((p-vec2(-.343,.815))*vec2(3.21,6.65));
   float ridge=1.-smoothstep(.011,.059,abs(bowl-1.));
   float vent=(1.-smoothstep(.0,.011,abs(p.y-.939+.027*p.x*p.x)))*smoothstep(.25,.36,p.x+.45);
   // As bright as the light that falls on the dash; a low sun on it veils.
   float lit=.62+.75*fill*(1.-shade)*sat(sun.y*1.8);
   vec3 col=skyTone(.8)*1.15*lit*(.55+.35*ridge)*(1.-.45*vent);
   float a=(.062+.085*ridge+.13*pow(1.-cv,3.))*(1.-smoothstep(.94,1.14,p.y))*(1.-.91*shade);
   // In a tunnel the lit dials hang faintly in the glass.
   vec2 g=(p-vec2(-.343,.985))*vec2(1.,2.1);
   float dials=shade*(.030*(1.-smoothstep(.030,.052,length(g)))+.020*(1.-smoothstep(.045,.060,length(g-vec2(.115,0.))))+.020*(1.-smoothstep(.045,.060,length(g+vec2(.115,0.)))));
   vec3 light_=col*col*a+vec3(.62,.60,.55)*dials;a+=dials*.5;
   // Grey wedge, laid between the panes, and the dots around the mirror foot.
   float band=smoothstep(1.092,1.14,p.y);
   float dim=.26*band;
   vec2 d_=(p-vec2(0.,1.128))*vec2(1.,1.35);float foot=length(max(abs(d_)-vec2(.060,.018),0.));
   vec2 dot_=fract(p/vec2(.0062,.0054)+vec2(.5*step(1.,mod(p.y/.0054,2.)),0.))-.5;
   dim=max(dim,.93*(1.-smoothstep(-.1,.1,length(dot_)-(.62-foot*30.)))*step(foot,.019)*(1.-smoothstep(.25,.6,fwidth(p.x)/.0062)));
   // Too fine to draw as dots from here: the grey they add up to.
   dim=max(dim,.42*(1.-smoothstep(0.,.019,foot))*smoothstep(.25,.6,fwidth(p.x)/.0062));
   float mu=dot(-v,sun);
   if(mu>.35&&shade<.95){
     float reached=shadeAt(vP+n*.03,n)*(1.-shade);
     if(reached>.01){
       vec2 q=vec2(p.x*1000.,(p.y*1000.-882.)*${tilt}+(vLocal.z*1000.+965.)*${run.toFixed(5)});
       float cloth_=.55+.9*fb(q*.011+vec2(.004*q.y,0.))*fb(q.yx*.037+3.);
       vec3 toSun=sun*mat3(modelMatrix)+normalize(vSurfaceView);vec2 s_=normalize(vec2(toSun.x,toSun.y*1.35)+1e-5);
       float arcs=0.;
       ${blades.map(({pin:[x,y]},i)=>`{vec2 e=q-vec2(${x.toFixed(2)},${y.toFixed(2)});float R_=length(e);e/=R_;float across_=dot(vec2(-e.y,e.x),s_);
       arcs+=exp(-across_*across_*260.)*(.35+.65*noise(vec2(R_*.9,${i}.5)))*smoothstep(90.,170.,R_)*(1.-smoothstep(560.,700.,R_));}`).join(' ')}
       float far_=1.-mu,film=(.6+4.*dirt)*cloth_;
       float glow=film*(.0022*exp(-far_*9.)+.020*exp(-far_*70.)+.16*exp(-far_*900.))+arcs*(.010*exp(-far_*60.)+.05*exp(-far_*500.));
       vec3 key=sunTone();light_+=key*key*reached*glow*2.2;
     }
   }
   a=min(.96,1.-(1.-a)*(1.-dim));
   return vec4(sqrt(light_/max(a,.004)),max(a,.004));
 }
 // What the road throws at the car, by place: fans behind both wheels, the
 // sill, the wake that curls back onto the tail, a little on the nose, and
 // dust that settles from above. x how much, y how it is grouped.
 vec2 thrown(vec3 p,vec3 ln){
   float side=smoothstep(.50,.80,abs(p.x));
   vec2 behind=vec2(p.z+1.296,p.z-1.161);
   vec2 fan=smoothstep(vec2(.24),vec2(.40),behind)*exp(-1.15*max(behind-.38,0.))*(1.-smoothstep(vec2(.03),vec2(.36)+.10*behind,vec2(p.y-.20)));
   float sill=(1.-smoothstep(.13,.42,p.y))*.75;
   float wake=smoothstep(1.45,2.05,p.z)*smoothstep(-.25,.55,ln.z)*(1.-.72*smoothstep(.40,1.05,p.y));
   float nose=.42*smoothstep(-1.75,-2.15,p.z)*(1.-smoothstep(.28,.72,p.y));
   float settled=.34*smoothstep(.25,.96,ln.y);
   float much=max(max(side*max(fan.x,fan.y),sill),max(wake,max(nose,settled)));
   // Streaks run back along the flanks and down the tail.
   // What settles from above, and what hits the nose, has no direction.
   // This slanted plane keeps two dimensions on the flank, the roof and the nose.
   vec2 flat_=vec2(p.x+.8*p.y,p.z-.6*p.y);
   float cloud=.40*fb(flat_*5.3)+.33*fb(flat_.yx*13.+3.)+.27*fb(flat_*vec2(37.,41.));
   vec2 along=ln.z>.5?vec2(p.x*61.,p.y*3.4):vec2(p.z*2.6,p.y*57.+p.x*3.);
   float drawn=.55*fb(along)+.45*fb(along*vec2(2.7,2.9)+7.);
   float group=mix(cloud,drawn,.42*(1.-smoothstep(.35,.8,abs(ln.y)))*step(-.5,ln.z));
   return vec2(much,group);
 }
 // Where the two blades keep the windscreen clean, on its developed plane.
 float swept(vec3 p){
   vec2 q=vec2(p.x*1000.,(p.y*1000.-882.)*${tilt}+(p.z*1000.+965.)*${run.toFixed(5)});float clean=0.;
   ${wiped}
   return clean;
 }
 // Light of hot ceramic: nothing below some 550 degrees, dull red, orange.
 vec3 embers(float h){float x=sat((h-.30)/.70);return vec3(.62,.052,.003)*x*x+vec3(.34,.16,.018)*x*x*x*x;}
 // How much of the surface is covered. Fine grains and dried drops show close by.
 float covered(vec3 p,vec3 ln){
   vec2 q=thrown(p,ln);float d=q.x*pow(dirt,.72);
   if(d<.02)return 0.;
   vec2 g=vec2(p.x+.8*p.y,p.z-.6*p.y)*260.;float seen=1./(1.+dot(fwidth(g),fwidth(g)));
   float film=d*(.16+1.25*smoothstep(.12,.88,q.y+.24*(d-.4)));
   if(seen<.03)return sat(film);
   vec2 c=g*.32,id=floor(c),o=fract(c)-.5-.5*(vec2(noise(id+3.),noise(id+11.))-.5);
   float drop=smoothstep(.36,.20,length(o)/(.35+.9*noise(id+29.)))*step(1.-.55*d*d,noise(id+41.));
   return sat(film*(1.+.5*(noise(floor(g))-.5)*seen)+.5*drop*(.25+.75*seen)*d);
 }
 // Pale dust of the road, darker and browner where it is thick.
 float gapShade(float px){return mix(.28,.58,smoothstep(.0005,.0032,px));}
 vec3 soiled(vec3 light,float cover){return mix(vec3(.545,.515,.465),vec3(.44,.385,.315),cover)*light*.94;}
 // ---- lamps: everything below is traced per pixel, in millimetres and car axes
 vec3 worldward(vec3 d){return mat3(modelMatrix)*d;}
 vec3 around(vec3 d,float lod){vec3 c=textureLod(panorama,worldward(d),lod).rgb;return c*c*mix(1.,.41,shade);}
 float fresnel2(float c,float ior){
   float t=sqrt(1.-(1.-c*c)/(ior*ior));
   return .5*(s2((c-ior*t)/(c+ior*t))+s2((t-ior*c)/(t+ior*c)));
 }
 // Projector: thick plano-convex glass, a shield edge near its focus and a
 // chrome bowl with LED chips behind. Past the focus the image is inverted.
 vec3 projector(vec3 o,vec3 eye,float px,float fill,float direct,vec3 key){
   const float R=48.,T=27.,N=1.52;
   vec3 d=-eye,oc=o-vec3(0.,0.,R),sunL=sun*mat3(modelMatrix);
   float b=dot(oc,d),h=b*b-dot(oc,oc)+R*R;
   vec3 p=o-d*(b+sqrt(max(h,0.))),n=normalize(p-vec3(0.,0.,R));
   float aa=.35+px,c=sat(dot(n,eye));
   // The lens is round with its top and bottom ground flat.
   float rimAt=max(abs(p.y)-26.1,length(p.xy)-37.6);
   float ground=smoothstep(-aa,aa,rimAt)*min(1.,.55/max(px,.01));
   vec3 g=refract(d,n,1./N);g.z=max(g.z,.2);
   vec3 q=p+g*((T-p.z)/g.z);
   float wall=smoothstep(-2.5,1.5,max(abs(q.y)-27.,length(q.xy)-38.5));
   vec3 e=refract(g,vec3(0.,0.,-1.),N);
   float inner=step(.5,dot(e,e));
   if(inner<.5)e=normalize(vec3(g.xy,.35));
   e.z=max(e.z,.12);
   vec3 room=skyLight(vec3(.82,.86,.94))*fill*mix(1.,.35,shade);room*=room;
   // Chrome bowl, one bounce. What comes back out through the glass is the
   // world in front of the car, the rest is a dim second reflection.
   vec3 centre=vec3(0.,4.,86.),ax=vec3(38.,31.,52.),a=(q-centre)/ax,w=e/ax;
   float A=dot(w,w),B=dot(a,w),C=dot(a,a)-1.;
   vec3 hit=q+e*((-B+sqrt(max(B*B-A*C,0.)))/A);
   vec3 m=-normalize((hit-centre)/(ax*ax));
   // Pressed facets: each one is a small flat mirror.
   float turn=atan(m.x,m.y)*3.1831,cut=fract(turn)-.5,seen=1./(1.+s2(px*.9));
   m=normalize(m+vec3(m.y,-m.x,0.)*cut*.30*seen);
   vec3 rb=reflect(e,m),out_=hit+rb*((T-hit.z)/min(rb.z,-.05));
   float open=step(rb.z,-.05)*(1.-smoothstep(25.,38.,length(out_.xy)));
   vec3 bowl=room*(.05+.12*sat(m.y+.4))+open*around(normalize(vec3(-rb.xy*.6,-1.)),2.2)*(.10+.34*step(.62,fract(floor(turn)*.381)));
   bowl*=.62+.38*smoothstep(.0,.09,.5-abs(cut));
   // Shield: a black blade with a bright stepped edge, dispersed by the glass.
   vec3 s=q+e*(56./e.z);
   float step_=1.9*(smoothstep(-2.6,2.6,s.x)-.5)-2.2;
   vec3 rise=vec3(s.y-step_)+vec3(-.5,0.,.55)*length(p.xy)*.045;
   vec3 clear_=smoothstep(vec3(-.45),vec3(.45),rise);
   float lip=exp(-1.6*s2(rise.g+.7));
   vec3 blade=room*(.004+.20*lip+.075*s2(smoothstep(-7.,-34.,s.y))*(.6+.4*cos(s.x*.11)));
   // Focused sunlight wanders over the blade as the car turns.
   vec2 spot=s.xy+38.*sunL.xy/max(.35,-sunL.z);
   blade+=key*direct*step(sunL.z,-.05)*(.9*exp(-.5*dot(spot,spot))+.05*exp(-.02*dot(spot,spot)));
   vec3 inside=mix(blade,bowl,clear_);
   // The matrix in front of it: clear silicone fingers over a row of chips.
   // The thick lens bends the row into an arc and smears its ends.
   vec3 mt=q+e*(30./e.z);float off_=dot(p.xy,p.xy)/1440.;
   mt.xy*=1.+.55*off_;mt.y+=.013*mt.x*mt.x-1.5;
   float low=0.,pitch=2.5,tall=4.3,blur_=.35+1.5*off_;
   vec2 fg=vec2((fract(mt.x/pitch)-.5)*pitch,mt.y-mix(2.4,-4.6,low));
   float body=mix(1.-smoothstep(-.3,.3,abs(fg.x)-pitch*.5+.35),.72,sat(blur_*.7))*(1.-smoothstep(-blur_*2.,blur_*2.,abs(fg.y)-tall))*(1.-smoothstep(-4.,4.,abs(mt.x)-17.));
   vec2 root=fg-e.xy/e.z*7.;
   float chip=exp(-1.9*dot(root,root));
   // Rounded silicone: a short streak where a finger faces the opening, a dot
   // at its foot, hardly any outline. Every finger stands a little apart.
   float own=fract(sin(floor(mt.x/pitch)*12.99+low*4.1)*437.5),ox=fg.x-pitch*(.27+.45*e.x);
   float glint=exp(-22.*ox*ox-.9*s2(fg.y-tall*.35))*(.35+.9*own)+.5*exp(-20.*s2(fg.x+pitch*.30)-9.*s2(fg.y+tall*.72))*own;
   float outline=smoothstep(.75,.25,min(pitch*.5-.35-abs(fg.x),tall-abs(fg.y)));
   vec3 finger=room*(.012+.17*glint*(1.-.8*sat(off_))+.02*outline);
   finger=mix(finger,room*vec3(.15,.12,.05),chip*(1.-sat(off_)));
   // Too small for the pixels: only the mean of the row is left.
   float tiny=smoothstep(.55,1.7,px);
   finger=mix(finger,room*.045,tiny);body=mix(body,.70*(1.-smoothstep(15.,20.,abs(mt.x)))*(1.-smoothstep(4.5,8.,abs(mt.y+.9))),tiny);
   inside=mix(inside,inside*.35+finger,body);
   // Black baffle ring right behind the lens, seen upright.
   vec2 f=(q+e*(12./e.z)).xy;
   float baffle=smoothstep(-.6,.6,max(abs(f.y)-24.5,length(f)-34.));
   inside=mix(inside,room*(.006+.16*exp(-1.6*s2(max(abs(f.y)-24.5,length(f)-34.)-.6))*sat(.35-.65*f.y/24.)),baffle);
   // Low beam: the light that leaves the focus towards the eye.
   float lobe=exp(-.0032*dot(s.xy*vec2(.6,1.),s.xy*vec2(.6,1.)));
   vec3 lit=vec3(1.,.985,.95)*(.04+1.15*lobe*(.62+.38*smoothstep(-6.,6.,s.y)))*(1.-.75*baffle)*(1.+1.1*body*(chip+.35*glint)-.45*body*outline);
   lit*=.93+.07*cos(length(p.xy)*1.35)/(1.+s2(px*1.4));
   lit+=vec3(.03,.05,.11)*smoothstep(26.,38.,length(p.xy));
   inside=mix(inside,lit,smoothstep(.07,.46,shade));
   vec3 side=room*(.012+.10*smoothstep(-.2,.9,-q.y/27.)*wall);
   inside=mix(inside,side,wall);
   inside*=vec3(.93,.965,.95);
   // Front face: a sharp small sky with the coating's cool tint, and a second
   // one, inverted, from the flat side.
   float F=fresnel2(c,N);
   vec3 rf=reflect(d,n),coat=mix(vec3(.17,.19,.36),vec3(1.),sat(F*2.-.1));
   float lod=clamp(log2(1.+px*11.),.3,4.);
   vec3 col=inside*(1.-F)+around(rf,lod)*F*coat*(1.5+1.2*smoothstep(.35,1.,off_));
   vec3 gb=vec3(g.xy,-g.z),nb=normalize(vec3(q.xy-gb.xy*(q.z-p.z)/g.z*1.,0.)*-1.+vec3(0.,0.,R));
   vec3 rb2=normalize(vec3(gb.xy*1.9+nb.xy*.75,-.9));
   col+=around(rb2,1.8)*.016*vec3(1.15,1.,.80)*(1.-wall);
   float wide=.00012+s2(px*.018);
   float hs=1.-s2(sat(dot(n,normalize(sunL+eye))));
   col+=key*direct*F*22.*s2(.0006/(hs+.0006+wide));
   col+=key*direct*.5*pow(sat(dot(rb2,sunL)),260.);
   // The ground edge: matt glass that gathers light and shines as a line.
   vec3 edge=room*(.20+.42*sat(.5+.5*n.y)+.25*smoothstep(.2,.9,abs(n.x)))+key*direct*.22*sat(dot(n,sunL)+.3);
   return mix(col,edge+smoothstep(.07,.46,shade)*vec3(.5),ground);
 }
 // Daytime light: a moulded collimator. The view ray runs through the ribbed
 // face, off a paraboloid and past the chip; how near it passes is how
 // bright it looks, so the light follows the axis and leaves in crescents.
 vec3 daylightLamp(vec2 q,vec3 eye,float px,float fill,float direct,vec3 key,float on){
   float r=length(q),aa=px/13.2;
   vec3 d=refract(-eye,vec3(q*.10,-1.)/sqrt(1.+.01*r*r),1./1.5);
   d.z=max(d.z,.3);
   // Fine vertical ribs on the face, gone before they could shimmer.
   float rib=q.x*11.,ribs=1./(1.+s2(aa*11.*2.2)*2.);
   d=normalize(d+vec3((fract(rib)-.5)*.17*ribs,0.,0.));
   const float D=1.12,f=.2232;
   float a=dot(d.xy,d.xy),b=2.*dot(q,d.xy)+4.*f*d.z,c=min(0.,r*r-1.);
   float t_=-2.*c/(b+sqrt(max(b*b-4.*a*c,0.)));
   vec3 hit=vec3(q,0.)+d*t_;
   // Steps and flutes pressed into the wall.
   float ang=atan(hit.y,hit.x)*3.8197,ring=length(hit.xy)*6.5;
   float fine=1./(1.+s2(aa*20.)+s2(s2(aa*17.)));
   vec2 facet=vec2(fract(ang)-.5,fract(ring)-.5);
   vec3 n=vec3(2.*hit.xy,4.*f);
   n=normalize(n+vec3(-hit.y,hit.x,0.)*facet.x*.34*fine+vec3(hit.xy,0.)*facet.y*.34*fine);
   vec3 rd=reflect(d,n),w=vec3(0.,0.,D-f)-hit;
   float miss=dot(w,w)-s2(dot(w,rd));
   float wall=.80*exp(-miss*11.)+.34*exp(-miss*2.1);
   // Lens in the middle that shows the chip itself, magnified.
   vec2 chip=(d.xy*1.15+q*(.10+.55*r*r));
   float square=max(abs(chip.x),abs(chip.y));
   float core=1.45*(1.-smoothstep(.15,.34,square))+.62*exp(-7.*dot(chip,chip));
   float middle=1.-smoothstep(.36-aa,.40+aa,r);
   float seam=exp(-s2((r-.39)/(.022+aa)))*.5/(1.+aa*9.);
   float groove=1.-.55*fine*smoothstep(.30,.5,max(abs(facet.x),abs(facet.y)));
   float glow=mix(wall*groove,core,middle)*(1.-seam);
   vec3 tone=mix(vec3(.80,.90,1.10),vec3(1.05,1.,.93),sat(glow*1.1));
   // From afar only the sum counts: a point as bright as the beam it sends.
   float axis=sat(eye.z<0.?-eye.z:0.);
   float far=smoothstep(.13,.55,aa);
   vec3 col=tone*mix(glow*1.0+(.22+.20*wall)*groove*(1.-.5*seam)*axis,(.55+2.6*pow(axis,7.)),far)*on;
   vec3 room=skyLight(vec3(.75,.84,1.))*fill;room*=room;
   col+=room*(.05+.09*(1.-groove)+.10*smoothstep(.78,1.,r));
   vec3 face=normalize(vec3(q*.30,-1.));
   float F=fresnel2(sat(dot(face,eye)),1.5);
   col=col*(1.-F)+around(reflect(-eye,face),clamp(log2(1.+px*14.),1.,4.))*F;
   // Moulded rim: dark gap, then a bright bead.
   col*=1.-.72*smoothstep(.86,.93,r)*(1.-smoothstep(.95,.99,r))*(1.-smoothstep(.03,.09,aa));
   // The last pixel towards the dark barrel is partly barrel.
   col*=1.-.72*smoothstep(1.-1.6*aa,1.,r)*smoothstep(.02,.07,aa)*(1.-far);
   return col;
 }
 void main(){
   vec3 v=normalize(cameraPosition-vP);
   vec3 n=normalize(vN);
   #if !defined(PLAYER_BODY)&&!defined(MIRROR_FOREGROUND)&&!defined(FORGING_FADE)
   // From the driver's seat whole panes are clear and the windscreen shows
   // only the dash. Nothing below would change that.
   if(glassFade<=0.&&vHurt<=.02&&(abs(vKind-5.)<.5||abs(vKind-18.)<.5)){
     if(vKind>10.||vLocal.z>=-.21)discard;
     vec4 veil_=screenVeil(v,n,roadFill(vP));
     gl_FragColor=vec4(veil_.rgb*mix(1.,exposure,.61),veil_.a);return;
   }
   #endif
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
   vec3 keyTint=vec3(1.015,.968,.885)*sunTint;
   float lampsOn=shade;
   int k=int(vKind+.5);
   ivec2 bit=k<32?ivec2(1<<k,0):ivec2(0,1<<(k-32));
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
     // No pigment throws back all the light it colours. What it swallows
     // leaves room for the clear coat above it.
     float richest=max(paint.r,max(paint.g,paint.b)),pure=1.-min(paint.r,min(paint.g,paint.b))/max(richest,.001);
     vec3 P=accent?base*base:paint*mix(1.,mix(.38,.95,smoothstep(.15,.62,dot(paint,vec3(.3,.6,.1)))),pure*smoothstep(.2,.8,richest));
     // The probe holds the sky as the picture shows it, graded down so that
     // clouds keep their form. A mirror needs the light it really sheds.
     float shed=mix(1.12,3.1,smoothstep(-.06,.14,r.y)*(1.-shade));
     // The body stands in the light of the road under it. Open sky from
     // above, asphalt and verge from below, less of both beside a wall.
     vec3 surround=textureLod(panorama,normalize(n+vec3(0,.35,0)),6.72).rgb;
     float skyOpen=smoothstep(.04,.67,dot(surround,vec3(.26,.64,.1)));
     float panelFill=mix(pow(fill,1.16),1.,(.24*sat(n.y)+.14*skyOpen)*(1.-shade));
     vec3 around=skyTone(n.y)*(.36+.76*up)*panelFill;
     around+=(vec3(.15,.14,.115)*sunTint*fill+vec3(.03,.036,.042)*skyTint)*(1.-up)*(1.-shade);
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
     skyE*=1.-.51*bankLight.a;
     skyE+=bankLight.rgb*(.22+.43*(1.-up))*fill*ao*ao*(.23*skyTint*skyTint+.77*sunTint*sunTint);
     vec3 sunE=key*key*direct*facing;
     // Orange peel: a breath of unevenness in the last coat, seen only close.
     vec2 pq=vec2(vLocal.x*.8+vLocal.z,vLocal.y*1.1+vLocal.x*.6-vLocal.z*.3)*620.;
     vec2 pd=fwidth(pq);float peelSeen=1./(1.+4.*dot(pd,pd));
     vec3 peel=vec3(0.);
     if(peelSeen>.02)peel=vec3(sin(pq.x*1.13+1.7*sin(pq.y*.61)),sin(pq.x*.71-pq.y*.83),sin(pq.y*1.07+1.6*sin(pq.x*.53)));
     // Flakes: a broad mirror. Dark towards the edge, bright towards sun and sky.
     float flop=mix(1.,.42,pow(1.-cv,1.6));
     vec3 soft=textureLod(panorama,normalize(mix(r,n,.18)),4.3).rgb*sqrt(shed);
     float lower=smoothstep(-.42,.12,r.y);
     vec3 metal=soft*soft*mix(.55,1.15,lower)*mix(fill,1.,.35+.4*sat(r.y))*(.55+.6*airy);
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
     light2=mix(light2,vec3(dot(light2,vec3(.3,.6,.1)))*vec3(.955,1.05,1.19),.84*(1.-smoothstep(.0,.25,pure))*smoothstep(.45,.8,richest));
     light2/=(1.+.34*lum)*sqrt(1.+s2(lum/mix(2.5,2.1,warmth)));
     metal/=1.+.9*dot(metal,vec3(.3,.6,.1))*eye*eye;
     // Film gives up colour in warm light; the eye does not, for a paint it knows.
     P=mix(P,P*P/max(max(P.r,P.g),max(P.b,.02)),.27*warmth);
     vec3 body=P*light2*depth*(1.-.78*flake)+tone*metal*flake*flop*1.5;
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
     mirrored*=(.86+.47*smoothstep(.045,.72,lumR))*shed;
     mirrored/=1.+.03*mirrored;
     // Seen straight on the coat is clear: a low sun's haze must not fog it.
     mirrored*=mix(1.08,1.31/(1.+.32*dot(mirrored,vec3(.3,.6,.1))),smoothstep(.35,.91,cv));
     // Pigment viewed across a shoulder sees a wider spread of flake
     // angles than a flat door. Use the filtered probe for that lobe.
     float veil=flake*(.024+.075*(1.-cv))*smoothstep(-.4,.33,r.y);
     // The resin disperses blue slightly more than red. Its three Fresnel
     // terms converge to the same white reflection at grazing incidence.
     vec3 resin=vec3(.0403,.0417,.0436);
     vec3 spec=coat+(resin-.0417)*(1.-pow(1.-cv,5.));
     vec3 radiance=body*(1.-spec-veil)+soft*soft*veil*tone;
     radiance+=mirrored*spec*(.94+.37*smoothstep(-.24,.32,r.y));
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
     if(resolve_>.04){
       float fleckLight=pow(noise(floor(grainUV)),9.);
       float swirl=sin(1870.*length(vLocal.zy+vec2(.17,.61))+.64*sin(wav.x));
       radiance+=key*direct*sqrt(facing)*resolve_*(.014+.58*flake*fleckLight)*pow(sunR,27.);
       radiance*=1.+.024*swirl*resolve_*(1.-cv);
     }
     // Wash marks: arcs of uneven spacing, length and strength round the sun.
     float arc=length(vLocal.zy+vec2(.17,.61))*330.,fine_=1./(1.+12.*s2(fwidth(arc)));
     if(direct>.01&&fine_>.04&&sunR>.93){
       float wander=noise(vLocal.zy*23.+7.),ring=arc+5.*wander;
       radiance+=key*key*direct*.075*pow(max(0.,cos(ring)),18.)*s2(noise(vec2(floor(ring/6.2832+.5),wander*3.)))*fine_*pow(sunR,64.);
     }
     col=sqrt(max(radiance,vec3(0.)));
     // Stone chips: down to the grey primer or the metal, a few millimetres
     // wide, on whatever faces forward and low, and behind the wheels.
     vec3 ln=n*mat3(modelMatrix);
     if(wear>.02){
       float struck=max(smoothstep(.25,.85,-ln.z)*(1.-smoothstep(.62,1.02,vLocal.y)),smoothstep(.72,.86,abs(vLocal.x))*(1.-smoothstep(.20,.52,vLocal.y))*.8);
       vec2 g=(abs(ln.z)>.5?vLocal.xy:vLocal.zy)*95.;float seen=1./(1.+1.6*dot(fwidth(g),fwidth(g)));
       if(struck>.02&&seen>.12&&noise(floor(g)+61.)>=1.-.30*(wear-.02)*struck){
         vec2 id=floor(g),o=fract(g)-.5-.44*(vec2(noise(id),noise(id+5.))-.5);
         float size=.10+.24*s2(noise(id+17.));
         float chip=(1.-smoothstep(size*.72,size,length(o*vec2(1.,.8+.5*noise(id+31.)))));
         col=mix(col,mix(vec3(.47,.48,.49),vec3(.13,.135,.14),step(.72,noise(id+83.)))*light,chip*.85*seen);
       }
     }
     if(vLocal.z< -1.935){
       vec2 insect=(vLocal.xy+vLocal.z*.14)*vec2(16.,21.);
       vec2 d=fract(insect)-.5;
       float speck=(1.-smoothstep(.01,.061,length(d)))*step(1.-.055*smoothstep(.08,.6,dirt),noise(floor(insect)));
       col=mix(col,vec3(.195,.145,.074),.51*speck);
     }
     // The gap to the next panel, from the distance that tools/coach.mjs stores
     // in the paint's UV. Light enters it from both sides and comes back in the
     // colour of the paint: from afar a gap is a soft, darker shade of the panel,
     // and only close up does it have a dark core.
     float gapPixel=length(vec2(dFdx(vUV.x),dFdy(vUV.x)))+1e-6,gapHalf=max(max(.0018,min(.0036,1.6*gapPixel)),.7*gapPixel);
     col*=1.-(1.-gapShade(gapPixel))*min(1.,.004/gapHalf)*(1.-smoothstep(gapHalf-.7*gapPixel,gapHalf+.7*gapPixel,vUV.x));
   }else if(k==44){
     // Clear bars: a moulded rod with flutes in front and a dark channel
     // behind. The back row lies deeper and is seen bent through the front.
     vec3 eye=normalize(vSurfaceView),nl=normalize(n*mat3(modelMatrix)),key=sunTone();
     vec3 along=normalize(cross(vec3(0.,1.,0.),nl)),in_=refract(-eye,nl,1./1.49);
     bool rear=vLocal.z>1.5;
     float down=max(.35,-dot(in_,nl)),len=rear?1500.:1100.;
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     float x=vUV.x*len,y=(vUV.y-.5)*2.;
     float slipX=dot(in_,along)*sign(vLocal.x)/down,slipY=in_.y/down;
     float s1=1./(1.+s2(px*2.6)),s2_=1./(1.+s2(px*1.1));
     float flute=.5+.5*cos(6.2832*x/2.4)*s1,cell=(x+slipX*9.)/7.5;
     float web=fract(cell)-.5,yb=y-slipY*.9;
     // Rod: sky along its upper shoulder, road along the lower one.
     vec3 room=skyLight(vec3(.80,.85,.92))*fill;room*=room;
     float upper=exp(-26.*s2(y-(vLocal.z>0.?-.52:.52))),lower=exp(-40.*s2(y+(vLocal.z>0.?-.66:.66)));
     float glass_=.030+.42*upper*(.62+.38*flute)+.12*lower*(.6+.4*flute);
     // Prisms on the back wall, each with one bright side.
     float prism=mix(.32,smoothstep(-.42,.30,web)*(1.-smoothstep(.33,.44,web)),s2_)*exp(-2.2*yb*yb);
     glass_+=.20*prism*(rear?1.:.75);
     vec3 E=env*env;
     col=room*glass_*(.45+.55*sqrt(contact))*vec3(.92,.96,1.)+E*(.07+.75*f)*(.35+.65*(1.-abs(y)));
     col+=key*key*direct*(.10*pow(sunR,18.)+1.2*pow(sunR,240.)*(.4+.6*flute));
     col*=1.-.55*smoothstep(.80,1.,abs(y));
     col=sqrt(col);
     if(rear&&vUV.x<.069&&vLocal.y>.72){
       float lens=smoothstep(.004,.012,vUV.x)*(1.-smoothstep(.059,.068,vUV.x))*(1.-smoothstep(.36,.5,abs(vUV.y-.5)));
       col+=vec3(1.38,1.42,1.41)*backing*lens*(.72+.28*flute+.25*prism);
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
     // The dark resin over the carbon shows brightness, hardly any colour.
     if(k==10)env=mix(vec3(dot(env,vec3(.3,.6,.1))),env,.3);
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
        // Read both: choosing the texture in a branch crashes the Metal compiler.
        float mould=mix(texture2D(rearSidewall,vUV).r,texture2D(frontSidewall,vUV).r,float(front));
        vec2 stepUV=vec2(.00031,.0066);
        float reliefDepth=mix(texture2D(rearSidewall,vUV-stepUV).r,texture2D(frontSidewall,vUV-stepUV).r,float(front));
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
     // The fine line around the rim follows the paint. It is drawn by radius,
     // never thinner than a pixel, so it stays whole when the camera swings.
     float ring_=length(vLocal.yz)-mix(.2871,.2701,wheelState.y),ringPx=length(vec2(dFdx(ring_),dFdy(ring_)))+1e-6,ringHalf=max(.0019,.62*ringPx);
     bool line_=k==14&&abs(vLocal.x)>.11&&abs(ring_)<ringHalf+ringPx;
     if(line_)base=mix(base,sqrt(paint)*1.2,min(1.,.0021/ringHalf)*(1.-smoothstep(ringHalf-.5*ringPx,ringHalf+.5*ringPx,abs(ring_))));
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
        float trackRadius=radius+(1.-wheelState.y)*.01;
        float ring=1.-smoothstep(.006,.026,abs(trackRadius-.168));
        // Hot bands grow from the middle of the track. Slow discs show spots.
        float spots=mix(.5,fb(st*31.+3.),still);
        hot=sat(hot*(.80+.30*ring+.16*bed+.22*(spots-.5)))*smoothstep(.137,.158,trackRadius);
        // Oxide greys the ring before anything glows.
        col*=mix(vec3(1.),vec3(.80,.76,.74),smoothstep(.12,.5,hot));
        col+=embers(hot);
     }
   }else if(k==41){
     // Clear polycarbonate shell, three millimetres thick. Both faces mirror
     // the surroundings; at the bond it bends over and shows the seal.
     vec3 eye=normalize(vSurfaceView);
     float s=sign(vLocal.x),px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     float F=fresnel2(max(cv,.03),1.585),R=2.*F/(1.+F);
     vec3 key=sunTone(),E=env*env;
     if(px<2.6){
       // The inner face is a little flatter, so its picture sits beside.
       vec3 r2=normalize(r+.055*(roadUp-n*dot(roadUp,n))+.03*(vUV.y-.4)*n);
       vec3 E2=textureLod(panorama,r2,max(1.5,probeLod)).rgb;E2*=E2*mix(1.,.41,shade);
       E=mix(E,(E+E2*s2(1.-F))/(1.+s2(1.-F)),1.-smoothstep(1.6,2.6,px));
     }
     E=E*R+key*key*direct*(R*18.*pow(sunR,1500.)+F*2.2*pow(sunR,90.));
     // Stress colours of the moulding, only in grazing light.
     float fringe=exp(-60.*s2(vUV.y-.80))*smoothstep(.4,.9,1.-cv);
     E*=1.+fringe*.16*cos(18.*cv+vec3(.4,2.,4.));
     // The glass adds light to a dark lamp: solve the blend for that ground.
     float ground=.15,seal=0.;vec3 under=vec3(ground);
     float v_=vUV.y;
     if(v_>.80){
       // Trace to the bezel rings under the shell. Where the shell curls
       // into the bond it is a prism and pushes the picture outwards.
       vec3 pad=vec3(.263*s,.77,-.584),w=vLocal-vec3(.7*s,.676,-1.789);
       pad*=1.00138;w-=pad*dot(w,pad);
       float size=length(w)/v_,curl=smoothstep(.84,1.,v_);
       float lean=dot(eye,w)/(v_*size*max(.16,dot(eye,pad)));
       float x=v_-(.004+.037*(1.-v_*v_))*lean/size+.05*curl*curl-.012*curl*lean;
       float aa=fwidth(x)+.0012;
       #define LINE(c,w) (smoothstep(c-w-aa,c-w+aa,x)-smoothstep(c+w-aa,c+w+aa,x))
       float light_=(.42+.58*sat(.5+.5*dot(w,vec3(0.,1.,0.))/size))*fill;
       float bezel=.055+.045*smoothstep(.90,.93,x)-.03*smoothstep(.95,.97,x);
       bezel+=.62*LINE(.907,.0045)+.34*LINE(.959,.0032)+.10*LINE(.984,.006);
       // Ceramic print: fine dots that fade before the shell is black.
       vec2 dots=vec2(atan(w.y,w.x*s)*66.,v_*150.);vec2 fd=fwidth(dots);
       float print_=length(fract(dots+vec2(.5*step(1.,mod(dots.y,2.)),0.))-.5);
       print_=mix(smoothstep(.30,.42,print_),.55,sat(max(fd.y,min(fd.x,1.))*1.6));
       float band=smoothstep(.925,.95,v_);
       bezel*=mix(1.,mix(.35,1.,print_),smoothstep(.89,.93,v_)*(1.-band));
       under=mix(vec3(ground),skyLight(vec3(.93,.97,1.))*bezel*light_,smoothstep(.80,.88,v_));
       seal=smoothstep(.80,.885,v_);
       // The bond line itself: black, with light caught in the cut edge.
       under*=1.-.75*smoothstep(.965,.985,v_);
       under+=vec3(.20,.24,.25)*fill*(smoothstep(.945,.955,v_)-smoothstep(.958,.97,v_))*(.3+.7*sat(1.-cv));
     }
     float clearA=max(R,.05),target=max(clearA,seal);
     vec3 sum=sqrt(under*under*(1.-R)+E);
     col=max(vec3(0.),sum-under*(1.-target)*(1.-seal))/target;
     // Haze of the four lights and of the beam in the shell.
     vec2 st=vLocal.xy-vec2(s*${PDLS.x/1000},${PDLS.y/1000}),slope=eye.xy/max(.10,-eye.z);
     vec2 top=st+slope*(vLocal.z+${-PDLS.top/1000}),lower=st+slope*(vLocal.z+${-PDLS.lower/1000}),off=vec2(${PDLS.dx/1000},${PDLS.dy/1000});
     float dist=min(length(vec2(abs(top.x),top.y)-off),length(vec2(abs(lower.x),-lower.y)-off));
     float core=length(st+slope*(vLocal.z+${-PDLS.core/1000})),axis=sat(-eye.z);
     float away=smoothstep(.7,9.,px);
     float haze=(mix(.05,.12,away)*exp(-820.*dist*dist)+.42*away*exp(-3400.*dist*dist))*(.2+.8*pow(axis,5.));
     haze+=(.09*exp(-740.*core*core)+.045*exp(-122.*core*core))*smoothstep(.105,.47,lampsOn);
     col=(col*target+vec3(1.,.985,.95)*haze*1.3)/(target+.4*haze);
     alpha=sat(target+.4*haze)*glassFade;
   }else if(k==42){
     vec3 key=sunTone();
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     vec3 o=1000.*(vLocal-vec3(sign(vLocal.x)*${PDLS.x/1000},${PDLS.y/1000},${PDLS.core/1000}));
     col=sqrt(projector(o,normalize(vSurfaceView),px,fill,direct,key*key));
   }else if(k==43){
     vec3 key=sunTone(),nl=n*mat3(modelMatrix);
     float resolved=1./(1.+1.6*dot(fwidth(vUV),fwidth(vUV)));
     if(vLocal.y>.70){
       // Satin silver bridge between the upper lights, with slots below.
       float v_=vUV.y/12.,u_=vUV.x/23.;
       vec3 soft=textureLod(panorama,normalize(r+.25*n),4.2).rgb;
       float slot=smoothstep(.30,.42,abs(fract(vUV.x)-.5))*(1.-smoothstep(.16,.20,v_));
       float sheen=.32+.68*smoothstep(.16,.62,v_)-.35*smoothstep(.86,1.,v_);
       col=mix(vec3(.8),skyLight(vec3(.80,.82,.84)),.6)*sheen*(.22+.32*fill)*(.55+.45*sqrt(contact))+vec3(dot(soft,vec3(.3,.6,.1)))*.30*sheen;
       col*=1.-.55*smoothstep(.34,.5,abs(u_-.5));
       col=mix(col,vec3(.03),(1.-smoothstep(.13,.17,v_))*(.55+.35*mix(.4,slot,resolved)));
       col+=key*direct*.35*pow(sunR,24.);
     }else{
       // Moulded pyramids, gloss black: each has four faces and one of them
       // finds the sky. Beyond a pixel only their mean is left.
       vec2 g=fract(vUV)-.5;
       vec3 side=abs(g.x)>abs(g.y)?vec3(sign(g.x),0.,.12):vec3(0.,sign(g.y)*.8,-sign(g.y)*.6);
       vec3 m=normalize(nl+.55*side),rl=reflect(-normalize(vSurfaceView),m);
       float bright=smoothstep(-.05,.75,rl.y)*.30+.55*resolved*pow(sat(dot(rl,normalize(vec3(sign(vLocal.x)*.35,.80,-.48)))),14.);
       float ridge=smoothstep(.40,.48,max(abs(g.x),abs(g.y)));
       float cellular=mix(.17,bright*(1.-.8*ridge),resolved);
       col=skyLight(vec3(.90,.94,1.))*fill*cellular*(.35+.65*sqrt(contact))+base*.10*light;
       col+=key*direct*.5*pow(sat(dot(rl,sun*mat3(modelMatrix))),60.)*resolved;
     }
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
       // Green edge absorption doubles on the internally reflected ray.
       vec3 laminate=exp(-vec3(.96,.57,.76)/ct);
       vec3 through=(base+.095*transmission)*laminate;
       skyGlow*=mix(vec3(1.),laminate*laminate,.19*faces);
       col=mix(through,skyGlow,.29+.71*faces);
       col+=keyTint*shine*(.68+.54*faces);
       alpha=min(1.,.628+.41*faces)*glassFade;
       if(glassFade<.1&&vLocal.z<-.21){
         vec4 veil_=screenVeil(v,n,fill);col=veil_.rgb;alpha=veil_.a;
       }
     }
   }else if(k==20){
     // Tail cover: clear or red, thick, with both faces mirroring.
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     float F=fresnel2(max(cv,.03),1.585),R=2.*F/(1.+F),edgeY=min(vUV.y,1.-vUV.y);
     float border=1.-smoothstep(.0,.20,edgeY),bend=1.-smoothstep(.02,.10,edgeY);
     vec3 key=sunTone(),E=textureLod(panorama,r,max(.3,probeLod)).rgb;E*=E*mix(1.,.41,shade);
     // The rolled edge turns towards sky above and road below.
     if(px<3.){vec3 r2=normalize(r+roadUp*(vUV.y<.5?.30:-.30)*bend+.03*n);vec3 E2=textureLod(panorama,r2,max(1.2,probeLod)).rgb;E=mix(E,E2*E2*mix(1.,.41,shade),.5*bend+.12);}
     E*=mix(1.,.35+.65*fill,1.-smoothstep(-.3,.1,r.y));
     E=E*R*.62+key*key*direct*(R*16.*pow(sunR,900.)+F*1.6*pow(sunR,60.));
     float ground=vLocal.y>.60?.16:.24,a=max(R,.05)+.10*border;
     vec3 body_=vLocal.y>.60?vec3(.02,.022,.025):base*(.5+.6*light);
     vec3 sum=sqrt(ground*ground*(1.-a)+E+a*body_*body_);
     col=max(vec3(0.),sum-ground*(1.-a))/a;
     alpha=a;
     if(vLocal.y>.60){
       // Red light caught between the faces around the two stop lamps.
       float x=abs(vUV.x-.6165),side=1.-smoothstep(.075,.15,x);
       float beam=exp(-2300.*s2(vLocal.y-.732))*brake*side*.30;
       float run=exp(-3400.*s2(vLocal.y-.757))*(1.-smoothstep(.77,.81,vUV.x))*.07;
       col=(col*alpha+vec3(1.05,.012,.016)*(beam+run))/(alpha+.45*(beam+run));
       alpha=sat(alpha+.45*(beam+run));
     }
   }else if(k==6){
     // Light guide, seen into: a clear red rod over a white channel. Soft hot
     // spots sit deeper than the face and slide as the eye moves.
     vec3 nl=normalize(n*mat3(modelMatrix)),eye=normalize(vSurfaceView);
     vec3 along=normalize(cross(vec3(0.,1.,0.),nl)),in_=refract(-eye,nl,1./1.49);
     float down=max(.35,-dot(in_,nl)),reach=970.*vUV.x*sign(vLocal.x);
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     float x=reach+dot(in_,along)/down*7.,y=(.5-vUV.y)*11.2+in_.y/down*7.,face=(.5-vUV.y)*2.;
     float cell=x/14.5,aa=px/14.5,spot=fract(cell)-.5,seen=1./(1.+s2(aa*3.));
     // Hot spots spread sideways in the diffuser; far away their mean stays.
     float hot=mix(.42,exp(-19.*spot*spot),seen),line_=exp(-.085*y*y);
     float ribs=1.+.07*cos(6.2832*reach/2.1)/(1.+s2(px*2.2));
     float wall=smoothstep(.52,1.,abs(face));
     float power=mix(.86,1.,lampsOn);
     float glow=(.20+.50*line_+.62*line_*hot)*ribs*(1.-.72*wall);
     vec3 E=env*env;
     col=vec3(1.18,.020,.026)*glow*glow*1.5+vec3(1.,.17,.075)*s2(line_*hot)*.55+vec3(.10,.001,.003);
     // Edge of the rod: total reflection keeps a thin line of light there.
     col+=vec3(.55,.006,.012)*exp(-190.*s2(abs(face)-.90))*.55;
     col*=power;
     col+=E*(.045+.6*f)*.8;
     col=sqrt(col);
   }else if(k==7){
     vec3 key=sunTone();
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     vec2 l=vLocal.xy-vec2(sign(vLocal.x)*${PDLS.x/1000},${PDLS.y/1000});
     vec2 q=(l-sign(l)*vec2(${PDLS.dx/1000},${PDLS.dy/1000}))/.01345;
     col=sqrt(daylightLamp(q,normalize(vSurfaceView),px,fill,direct,key*key,mix(1.,.62,lampsOn)));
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
     vec3 eye=normalize(vSurfaceView),nl=normalize(n*mat3(modelMatrix)),key=sunTone();
     float px=1000.*max(length(dFdx(vLocal)),length(dFdy(vLocal)));
     vec3 along=normalize(cross(vec3(0.,1.,0.),nl)),in_=refract(-eye,nl,1./1.49);
     float down=max(.35,-dot(in_,nl));
     vec2 slip=vec2(dot(in_,along)*sign(vLocal.x),in_.y)/down;
     vec3 E=env*env;
     if(vLocal.y>.60){
       bool high=vLocal.y>.88;
       bool stop=high||abs(vLocal.x)>.48&&vLocal.y<.738;
       if(stop){
         // Reflector cups behind a flat lens: chip, cup wall, dark web. The cups
         // lie nine millimetres deep, so they shift against the frame.
         vec2 size=high?vec2(300.,9.):vec2(112.,11.6);float n_=high?20.:7.;
         vec2 p=vec2(vUV.x,vUV.y-.5)*size+slip*vec2(1.,-1.)*(high?3.:8.),frame=abs(vUV-.5)*2.;
         float w=size.x/n_;vec2 c=vec2((fract(p.x/w)-.5)*w,p.y);
         float seen=1./(1.+s2(px*.32)),d=length(c*vec2(.72,1.));
         float web=smoothstep(.36,.49,abs(c.x)/w)*seen;
         float chip=mix(.12,exp(-.75*d*d),seen),cup=mix(.52,exp(-.050*d*d)*(.80+.20*cos(d*3.4)),seen);
         float rim_=smoothstep(.72,.98,max(frame.x*frame.x,frame.y));
         vec3 off=vec3(.022,.0045,.0055)+(vec3(.060,.013,.015)*(1.-web)*sat(.55+.10*c.y)+vec3(.10,.062,.064)*exp(-1.1*s2(d-3.3))*seen)*fill*light;
         vec3 on=vec3(2.9,.050,.032)*(.36+.86*cup)*(1.-.55*web)+vec3(3.2,.62,.30)*chip;
         on*=(1.-.60*rim_)*(high?.70:1.);
         col=mix(off,off*.4+on,brake)+vec3(.16,.02,.02)*exp(-60.*s2(rim_-.55))*(.25+brake);
         col+=E*(.05+.5*f)*(1.-.5*web);
       }else{
         // The dark red strip under the guide catches a little of its light.
         col=base*base*(.4+light)+vec3(.075,.0012,.002)*smoothstep(1.,.0,vUV.y)*(.7+.3*cos(vUV.x*414.)/(1.+s2(fwidth(vUV.x)*414.)))+E*(.03+.3*f);
       }
       col+=key*key*direct*.12*pow(sunR,40.);
     }else{
       // Reflex reflector: corner cubes send light back in small bright cells.
       vec2 g=vec2(vUV.x*72.,vUV.y*11.)+slip*vec2(.5,-.5);g.x+=.5*step(1.,mod(g.y,2.));
       vec2 fw=fwidth(g);float seen=1./(1.+2.*dot(fw,fw));
       vec2 id=floor(g),h=fract(g)-.5;
       float third=floor(fract(atan(h.y,h.x)/6.2832+.25)*3.),tilt=fract(sin(dot(id,vec2(3.1,7.7))+third*2.4+3.*slip.x+5.*slip.y)*43.7);
       float cube=mix(.42,.18+.62*tilt*tilt+.16*third*.5,seen),rim_=smoothstep(.36,.5,abs(vUV.y-.5));
       col=vec3(.36,.006,.010)*cube*(.25+.85*dot(light,vec3(.3,.6,.1)))*(1.-.6*rim_)+vec3(.05,.001,.002)*fill+E*(.045+.3*f);
     }
     col=sqrt(col);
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
     col+=base*embers(wheelState.y>.5?discHeat.x:discHeat.y)*.34;
   }else if(k==17){
     col=base*(.9+.3*direct)+env*.04;
     if(vLocal.z>2.)col+=lampsOn*vec3(.873,.895,.92);
   }
   // The film of the road lies on everything outside, whatever it is made of.
   if(dirt>.03&&(${among(1,45,44,20,15,18,46)}||${among(5,41)}&&glassFade>.1||${among(2,10)}&&(vLocal.y<.36||vLocal.z>1.5))){
     float cover=covered(vLocal,n*mat3(modelMatrix));
     if(k==5&&vLocal.z<-.2)cover=max(cover,.34*dirt)*mix(1.,.10,swept(vLocal));
     if(${among(5,41,20,18,44,15)})cover*=.62;
     if(${among(2,10)})cover*=.45;
     col=mix(col,soiled(light,cover),cover*.92);alpha=max(alpha,cover*.92);
   }
   if(dirt>.03&&${among(14,21,12,22)}){
     // Wheels turn: their dust has no up or down, only rings.
     float ring_=length(vLocal.yz),lay=dirt*(k==12?.30:.52)*(.45+.75*fb(vec2(ring_*61.,abs(vLocal.x)*40.))*(.6+.8*fb(vLocal.yz*23.)));
     col=mix(col,soiled(light,.5)*.8,sat(lay));
   }
   // What a crash leaves: scratches along the flanks, bare metal in the
   // folds, dead lamps and cracked glass.
   float flank=${among(1,2,45,44)}?(abs(vLocal.x)>.72?(vLocal.x<0.?rubs.x:rubs.y)*smoothstep(.72,.90,abs(vLocal.x)):0.)+(vLocal.z<-1.75?rubs.z*smoothstep(-1.75,-2.,vLocal.z):vLocal.z>1.8?rubs.w*smoothstep(1.8,2.1,vLocal.z):0.):0.;
   if(flank+vHurt>.01&&${among(1,2,45)}){
     float along=abs(vLocal.x)>.72?vLocal.z:vLocal.x,band=smoothstep(.16,.36,vLocal.y)*(1.-smoothstep(.62,.86,vLocal.y));
     float fine=noise(vec2(along*2.3,floor(vLocal.y*310.)))*.5+noise(vec2(along*.9+7.,floor(vLocal.y*92.)))*.5,wide=fb(vec2(along*3.1,vLocal.y*24.));
     float scar=smoothstep(.80,.86,fine+.42*flank*band+.10*vHurt)*max(band*step(.01,flank),vHurt)+smoothstep(.66,.74,wide+.34*flank*band-.12)*flank*band;
     float chips=smoothstep(.60,.68,fb(vLocal.zy*vec2(11.,13.)+vLocal.x*7.)*.75+.42*vHurt)*smoothstep(.12,.5,vHurt);
     float bare=sat(scar+chips);
     vec3 under=mix(vec3(.30,.31,.32)*(.25+light),vec3(dot(env,vec3(.3,.6,.1)))*.8+.12*light,step(.5,noise(floor(vLocal.zy*140.))*.4+.6*fine));
     col=mix(col,under,bare*(k==1?.85:.45));
   }
   if(vHurt>.12&&${among(41,42,43,44,6,15,5,18)}){
     // Cells of broken glass: bright along their edges.
     vec2 g=(k==5&&abs(vLocal.x)<.6?vLocal.xy:vLocal.zy)*(k==5?13.:34.),c0=floor(g);float d1=9.,d2=9.;
     for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(i,j)+c0,q=o+vec2(noise(o+3.),noise(o+17.))-g;float e=dot(q,q);if(e<d1){d2=d1;d1=e;}else if(e<d2)d2=e;}
     float crack=(1.-smoothstep(.0,.05+.6*fwidth(g.x),sqrt(d2)-sqrt(d1)))*smoothstep(.12,.4,vHurt);
     if(k!=5&&k!=18)col*=mix(1.,.22,smoothstep(.18,.5,vHurt));
     col=mix(col,vec3(.62,.66,.68)*(.3+light),crack*.7);alpha=max(alpha,crack*.75);
   }
   if((k==2||k==3)&&all(lessThan(abs(vC*255.-vec3(8.,9.,11.)),vec3(.4)))){
     // Lit the same all round, or a cord of 3 mm shows a light and a dark side.
     vec3 even=sumLight(skyLight(vec3(.468,.512,.556))*.85,keyTint*direct*.62)*ao*tint;
     col=sqrt(paint)*even*gapShade(length(fwidth(vLocal)));
   }
   if(k>=24&&k<41&&k!=38&&k!=33)col*=.785+.215*sqrt(contact);
   if(${among(2,3,4,46,47,10,12,13,14,19,21,22,23)})col*=mix(.53,1.,fill);
   if(${among(2,3,8,10,12,21)})col*=.664+.336*contact;
   #ifdef FORGING_FADE
   alpha=1.-weight;
   #endif
   // Reserve negative HDR alpha for visible opaque bodywork. Transparent
   // glazing keeps its blend factor and the background's motion.
   #ifdef PLAYER_BODY
   alpha=-2.-motionPart;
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

