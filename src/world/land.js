import {coverMap,waterLight} from '../water.js'
import {tone} from './tone.js'
import {orthoMap} from './ortho.js'

/** What grows and lies where. The land shader, the grass and the flowers all
 * ask here, so they agree to the pixel. */
/** The noise of the land, from a texture: one fetch where fb() needs forty
 * steps, and filtered, so it stays calm far away. A cell is as wide as in fb(). */
export const grainy=`
 #ifndef GRAINY
 #define GRAINY
 uniform mediump sampler2DArray soil;
 float nz(vec2 p){return texture(soil,vec3(p*.0078125+.0039,6.)).r;}
 uniform sampler2D canopy;
 // Morning sun through a gap in the trees: a few spots on the forest floor.
 // They lie along the ray, so the ground, a fern, a trunk and a bough share
 // the same one. Only for what is in the shade already.
 float dapple(vec3 p,float vis){
  float far=distance(p.xz,cameraPosition.xz);
  if(vis>.6||far>150.||nightfall>.02)return vis;
  float wood=textureLod(canopy,(p.xz+vec2(4096.,2304.))/vec2(6144.,3072.),0.).g;
  if(wood<.03)return vis;
  vec2 q=p.xz-sun.xz/max(.2,sun.y)*p.y;
  float gap=smoothstep(.54,.64,textureLod(soil,vec3((q*.13+3.)*.0078125,6.),0.).r)*smoothstep(.42,.58,textureLod(soil,vec3((q*.7+11.)*.0078125,6.),0.).r);
  return max(vis,gap*smoothstep(.03,.25,wood)*(1.-smoothstep(90.,150.,far)));
 }
 // Fields. x: light or dark, y: mown strips, z: how rich in flowers.
 vec3 sward(vec2 p,float high){
  float big=nz(p*.017+5.),mid=nz(p*.052+vec2(17.,3.)),turn=nz(p*.0031+9.);
  float mown=smoothstep(.55,.6,nz(p*.0125+vec2(31.,7.)))*(1.-high);
  vec2 along=turn>.5?vec2(.83,.557):vec2(-.41,.912);float strip=smoothstep(-.22,.22,sin(dot(p,along)*1.02+.5*mid));
  return vec3(clamp((big*.6+mid*.4-.5)*3.1,-1.,1.),mown*(.35+.65*strip),smoothstep(.4,.66,big*.45+nz(p*.031+71.)*.55)*(1.-mown*.85));
 }
 #endif
`
export {wind} from './wind.js'
export const bloom=grainy+`
 // Drifts of flowers. rgb: colour from afar, a: how many.
 // k: 0 yellow, 1 white, 2 violet, 3 rose or gentian by height.
 float drift(vec2 p,float k){return smoothstep(.56,.8,nz(p*.043+k*31.7)*.72+nz(p*.19+k*11.3)*.36);}
 vec3 flowerTone(float k,float high){
  return k<.5?mix(vec3(.86,.66,.10),vec3(.86,.72,.24),high):k<1.5?vec3(.97,.96,.9):k<2.5?mix(vec3(.52,.38,.66),vec3(.47,.4,.7),high):mix(vec3(.68,.34,.46),vec3(.24,.27,.66),high);
 }
 vec4 bloom(vec2 p,float high,float rich){
  float a=drift(p,0.),b=drift(p,1.)*.85,c=drift(p,2.)*.7,d=drift(p,3.)*.8,n=a+b+c+d;
  n*=.28+1.35*rich;return vec4((flowerTone(0.,high)*a+flowerTone(1.,high)*b+flowerTone(2.,high)*c+flowerTone(3.,high)*d)/max(a+b+c+d,.001),min(1.,n));
 }`
export const classify=grainy+orthoMap+`
 // The side of the land one looks at: nothing is drawn out on a steep slope.
 vec2 sideOf(vec3 p,vec3 n){vec3 a=abs(n);return a.y>.72?p.xz:a.x>a.z?p.zy+17.:p.xy+41.;}
 uniform sampler2D valley,slopes;
 struct Land{float dry,snow,rock,loose,wood,shade,path,water,tall,edge,hollow,form,high,plant,fine;vec3 aerial,field,raw_;vec4 marks;};
 const vec3 LUMA=vec3(.2126,.7152,.0722);
 Land survey(vec3 p,inout vec3 n,float edge,float d){
  Land g;vec2 uv=(p.xz+vec2(10000.,7000.))/vec2(20000.,16000.);
  g.raw_=texture2D(valley,uv).rgb;
  // A point of the photo is half a metre of soft blur. Its borders are torn
  // the way grass and stones tear them.
  vec2 lie=sideOf(p,n),torn=(vec2(nz(lie*1.7),nz(lie*1.7+37.))-.5)*2.1;
  if(d<220.)torn+=(vec2(nz(lie*5.9+11.),nz(lie*5.9+53.))-.5)*.95;
  vec4 photo=orthoTone(p.xz+torn,g.raw_);g.aerial=photo.rgb;g.fine=photo.a;g.edge=edge;g.hollow=0.;
  float outside=smoothstep(.467,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 mesh=n;
  if(outside<1.){
   vec3 s=texture2D(slopes,uv).rgb;g.hollow=(s.b-.5)*(1.-outside);
   vec2 q=(s.rg*2.-1.)*1.02;
   vec4 r=orthoRelief(p.xz);float near=0.;
   // Laser heights know every ledge. Beside the road the land was cut anew.
   if(r.a>.5){near=smoothstep(3.,9.,edge);q=mix(q,(r.rg*2.-1.)*1.02,near);g.hollow=mix(g.hollow,(r.b-.5)*1.25,near);}
   vec3 m=vec3(q.x,sqrt(max(.02,1.-dot(q,q))),q.y);
   n=normalize(mix(n,m,max(near,smoothstep(40.,190.,d))*(1.-outside)));
  }
  float y=p.y,big=nz((p.xz+vec2(.46,-.84)*y)*.021)+nz((p.xz+vec2(.46,-.84)*y)*.072)*.46;
  g.form=big;g.high=smoothstep(1380.,1950.,y);
  // Reflectance, and what it says: plants keep the blue for themselves.
  vec3 a=g.aerial*g.aerial;float lum=max(dot(a,LUMA),.002);
  g.plant=smoothstep(.13,.34,(a.g-a.b)/lum)*(1.-smoothstep(.22,.36,lum))*(1.-smoothstep(.5,.34,n.y));
  g.snow=smoothstep(.31,.44,lum)*smoothstep(1955.,1985.,y)*(1.-g.plant);
  // Early July: old snow lies on in the hollows and on the shelves of the peaks.
  if(y>2480.){
   float lies=smoothstep(2560.,3020.,y+230.*(nz(p.xz*.011+3.)-.5)+260.*(nz(p.xz*.047)-.5)-g.hollow*420.)*smoothstep(.50,.76,n.y);
   lies=smoothstep(.30,.62,lies);g.snow=max(g.snow,lies);g.plant*=1.-lies;g.aerial=mix(g.aerial,vec3(.88,.90,.93),lies);
  }
  float steep=1.-smoothstep(.58,.84,min(n.y,mesh.y+.06));
  g.rock=(1.-g.plant)*(1.-g.snow)*smoothstep(.10,.6,steep+max(0.,g.hollow)*1.3+.25*(big-.7));
  g.rock=max(g.rock,smoothstep(.55,.38,mesh.y)*(1.-g.snow));
  g.loose=(1.-g.plant)*(1.-g.rock)*(1.-g.snow);
  vec2 cuv=(p.xz+vec2(4096.,2304.))/vec2(6144.,3072.);
  vec3 stand=texture2D(canopy,cuv).rgb*(1.-smoothstep(.456,.497,max(abs(cuv.x-.5),abs(cuv.y-.5))));
  g.wood=stand.g;g.shade=stand.b;
  g.marks=coverAt(p.xz,d);g.path=g.marks.r;g.water=g.marks.g;
  g.field=sward(p.xz,g.high);
  g.dry=clamp(smoothstep(.95,1.12,a.r/max(a.g,.002)),0.,1.)*g.plant;
  // Height of the grass in metres: high where it is green and nobody mows.
  float open=(1.-smoothstep(.1,.34,g.path))*(1.-smoothstep(.02,.1,g.water))*(1.-smoothstep(.8,.95,g.marks.b));
  float clump=nz(p.xz*.36)*.55+nz(p.xz*1.1+7.)*.45;
  g.tall=mix(.46,.20,g.high)*(.40+1.05*clump)*mix(1.,.62,g.field.y)*open*smoothstep(.25,.75,g.plant)*(1.-.45*g.wood)*(1.-smoothstep(.3,.8,g.rock))*smoothstep(.12,.9,edge+(big-.7)*.35);
  // Beside the road it grows, whatever the photo shows under the paint.
  float verge=smoothstep(.15,1.1,edge+(clump-.5)*.8)*(1.-smoothstep(4.,8.,edge))*(1.-smoothstep(2080.,2200.,y))*smoothstep(.55,.7,mesh.y)*open;
  g.tall=max(g.tall,verge*mix(.36,.17,g.high)*(.35+1.1*clump)*(1.-g.snow));
  return g;
 }
 // What stands here is as green as the photo says; beside the road nobody
 // photographed grass, so it is painted. b: how far.
 vec4 swardTone(Land k,vec2 p,float y){
  float patchy=nz(p*.31)*.55+nz(p*.093)*.45,road_=(1.-smoothstep(2.2,6.5,k.edge))*(1.-smoothstep(2050.,2200.,y));
  vec3 lush=mix(vec3(.245,.30,.145),vec3(.27,.295,.165),k.high)*(.85+.3*patchy);
  return vec4(mix(k.aerial,lush,road_*.85),road_);
 }`
export const terrainShader=tone+coverMap+waterLight+bloom+classify+`
uniform sampler2D rock,rockN,cliff,cliffN,trail;
// Layers of soil, one texture unit for all.
const float LEAFY=0.,NEEDLES=1.,EARTH=2.,GRAVELN=3.,EARTHN=4.,ASPHALT=5.,DRY=7.,GRAVEL=8.,STONY=9.;
vec4 soilH(float k,vec2 uv){return texture(soil,vec3(uv,k));}
vec3 soilAt(float k,vec2 uv){return texture(soil,vec3(uv,k)).rgb;}
vec3 soilMean(float k){return textureLod(soil,vec3(.5,.5,k),10.).rgb;}
struct Lod{float a,b,f;};
// Two sizes of the same surface, blended by distance: never blurred, never
// a pattern that repeats across a mountain.
Lod lodAt(float d,float near){float l=max(0.,log2(max(d,1.)/near)*.5),k=floor(l);return Lod(exp2(-2.*k),exp2(-2.*k-2.),smoothstep(.32,.68,l-k));}
vec3 soil2(float k,vec2 uv,Lod l){
 vec2 a=dFdx(uv),b=dFdy(uv);vec3 c=vec3(0.);
 if(l.f<.99)c=textureGrad(soil,vec3(uv*l.a+l.a*.37,k),a*l.a,b*l.a).rgb*(1.-l.f);
 if(l.f>.01)c+=textureGrad(soil,vec3((uv*l.b).yx+l.b*.71,k),a.yx*l.b,b.yx*l.b).rgb*l.f;
 return c;}
vec3 two(sampler2D s,vec2 uv,Lod l){
 vec2 a=dFdx(uv),b=dFdy(uv);vec3 c=vec3(0.);
 if(l.f<.99)c=textureGrad(s,uv*l.a+l.a*.37,a*l.a,b*l.a).rgb*(1.-l.f);
 if(l.f>.01)c+=textureGrad(s,(uv*l.b).yx+l.b*.71,a.yx*l.b,b.yx*l.b).rgb*l.f;
 return c;}
const vec3 LUM=vec3(.31,.52,.17);
// Structure of the stone, 1 on average, from all three sides, and its relief.
float stoneAt(vec3 p,vec3 n,float d,inout vec3 bump){
 vec3 w=pow(abs(n),vec3(5.));w/=dot(w,vec3(1.));Lod l=lodAt(d,15.);
 vec2 ux=vec2(p.z*.96+p.x*.14,p.y+p.x*.06)/5.1,uz=vec2(p.x*.96+p.z*.14,p.y+p.z*.06)/5.1,uy=p.xz/5.3;
 float ma=dot(textureLod(cliff,vec2(.5),11.).rgb,LUM),mb=dot(textureLod(rock,vec2(.5),11.).rgb,LUM),a=0.;vec3 b=vec3(0.);
 if(w.x>.06){a+=w.x*dot(two(cliff,ux,l),LUM)/ma;vec3 t=two(cliffN,ux,l)*2.-1.;b+=w.x*vec3(0.,t.y,t.x);}
 if(w.z>.06){a+=w.z*dot(two(rock,uz,l),LUM)/mb;vec3 t=two(rockN,uz,l)*2.-1.;b+=w.z*vec3(t.x,t.y,0.);}
 if(w.y>.06){a+=w.y*dot(two(rock,uy,l),LUM)/mb;vec3 t=two(rockN,uy,l)*2.-1.;b+=w.y*vec3(t.x,0.,t.y);}
 if(d<60.){
  vec2 q=(w.y>.55?uy:w.x>w.z?ux:uz).yx*4.7+.31;float k=1.-smoothstep(28.,60.,d);
  a*=mix(1.,dot(texture2D(rock,q).rgb,LUM)/mb,k*.6);vec3 t=texture2D(rockN,q).rgb*2.-1.;b+=k*.6*(w.y>.55?vec3(t.y,0.,t.x):w.x>w.z?vec3(0.,t.x,t.y):vec3(t.y,t.x,0.));
 }
 bump=normalize(n+b*mix(1.,.65,smoothstep(100.,900.,d)));
 return a/max(.2,step(.06,w.x)*w.x+step(.06,w.y)*w.y+step(.06,w.z)*w.z);
}
void main(){
 vec3 n=normalize(vN),flat_=n;float d=distance(cameraPosition,vP),y=vP.y;vec2 g=vP.xz;
 Land k=survey(vP,n,vC.y*18.2143-1.143,d);
 // Drifts without a gap, drawn by tools/summit.py.
 vec4 marks=k.marks;vec3 photo=k.aerial,bump=n;float edge=k.edge,upper=k.high,light=1.;
 float close=1.-smoothstep(30.,160.,d),clump=nz(g*1.7),patchy=nz(g*.31)*.55+nz(g*.093)*.45;
 // Tufts stand up: seen along the slope they hide the gaps behind them.
 // Paint cannot do that and would be drawn out into streaks, so it fades.
 float facing=smoothstep(.04,.46,dot(flat_,(cameraPosition-vP)/d)),face_=mix(.16,1.,facing);
 Lod gl=lodAt(d,9.);
 // The colour is the photo's. Structure finer than its points comes from
 // scans of the same kind of ground, which leave the colour as it is.
 float grass=k.plant*(1.-k.rock);
 if(facing<.95&&d>25.&&grass>.05)photo=mix(photo,orthoToneLod(g,k.raw_,3.2).rgb,(1.-facing)*.8*grass*smoothstep(25.,90.,d));
 k.aerial=photo;vec4 own=swardTone(k,g,y);float road_=own.a;photo=own.rgb;grass=max(grass,road_*smoothstep(.55,.72,flat_.y));
 vec3 base=photo,detail=vec3(1.);
 if(d<900.){
  float leaf=dot(soil2(LEAFY,g/2.3,gl),LUM)/dot(soilMean(LEAFY),LUM),hay=dot(soil2(DRY,g/2.6,gl),LUM)/dot(soilMean(DRY),LUM);
  float s=mix(leaf,hay,clamp(k.dry+.3*upper,0.,1.))*mix(1.,.72+.56*clump,close*.6);
  detail=mix(detail,vec3(s),grass*mix(.35,.95,close)*mix(.35,1.,facing));
  // Tussocks and small hollows, finer than any survey: they keep the slope
  // across the valley from looking like a carpet.
  float far_=1.-smoothstep(180.,700.,d);
  if(grass*far_>.02){
   vec3 w3=pow(abs(flat_),vec3(4.));w3/=dot(w3,vec3(1.));
   float t0=nz(g*1.35)*w3.y+nz(vP.zy*1.35)*w3.x+nz(vP.xy*1.35)*w3.z,t1=nz(g*.52+4.)*w3.y+nz(vP.zy*.52)*w3.x+nz(vP.xy*.52)*w3.z,hump=(t0-.5)*.30+(t1-.5)*.75;
   float fine_=1.-smoothstep(70.,240.,d),t2=.5,t3=.5;
   if(fine_>.01){vec2 lie=sideOf(vP,flat_);t2=nz(lie*3.7+9.);t3=nz(lie*9.1+21.);hump+=((t2-.5)*.16+(t3-.5)*.05)*fine_;}
   hump*=face_*mix(.42,1.,smoothstep(15.,80.,d));detail*=1.+grass*far_*face_*clamp((t0-.5)*.8+(t1-.5)*.85+((t2-.5)*1.0+(t3-.5)*.8)*fine_,-.42,.5);
   vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,bump),r2=cross(bump,sx);float det=dot(sx,r1);
   bump=normalize(abs(det)*bump-grass*far_*.55*sign(det)*(dFdx(hump)*r1+dFdy(hump)*r2)+bump*1e-9);
  }
  // The dark between the blades.
  detail*=1.-grass*mix(.25,.52,smoothstep(.6,.9,flat_.y))*smoothstep(.03,.14,k.tall)*(1.-smoothstep(16.,95.,d));
 }
 if(k.wood>.05&&d<420.){
  vec3 f=soil2(NEEDLES,g/2.2,gl)*vec3(.98,1.,.86);
  base=mix(base,mix(f,vec3(.17,.215,.10)*(.6+.8*clump),smoothstep(.42,.62,clump*.5+patchy*.6)),smoothstep(.08,.6,k.wood)*.8*(1.-k.rock)*(1.-smoothstep(120.,420.,d)));
 }
 if(k.loose>.03&&d<260.){
  vec3 st=soil2(STONY,g/2.2,gl),rn=soil2(EARTHN,g/2.6,gl)*2.-1.;float w=k.loose*(1.-road_)*(1.-smoothstep(110.,260.,d));
  detail=mix(detail,mix(vec3(dot(st,LUM)),st,.35)/dot(soilMean(STONY),LUM)*.9,w*.85);
  // Gravel of gneiss, not sand of a beach.
  base=mix(base,vec3(dot(base,LUM))*vec3(1.0,.985,.94),w*.8);bump=normalize(mix(bump,n+vec3(rn.x,0.,rn.y)*.7,w));
  // Where cars turn and park on it: crushed stone, pressed flat in lanes,
  // loose between them, damp in the hollows. No shadows of a photo.
  float yard=w*smoothstep(.93,.985,flat_.y)*smoothstep(26.,14.,abs(vUV.y))*step(.02,vUV.x)*(1.-smoothstep(60.,140.,d));
  if(yard>.01){
   // Two sizes of stone: fine grit in the lanes, a coarser spread between.
   vec4 gr=soilH(GRAVEL,g/1.5),big_=soilH(GRAVEL,g.yx/3.7+.3),st=soilH(STONY,g/2.9);vec3 gn=soilAt(GRAVELN,g/1.5)*2.-1.,gN=soilAt(GRAVELN,g.yx/3.7+.3)*2.-1.;
   float n1=nz(g*.35),n2=nz(g*2.3+7.),lane=smoothstep(.44,.58,nz(vec2(vUV.x*.045+3.,abs(vUV.y)*.62))*.6+n1*.3+n2*.1);
   float damp=smoothstep(.56,.66,nz(g*.19+21.)*.55+n1*.2+n2*.13+.12*gr.a),coarse=(1.-lane)*smoothstep(.35,.6,nz(g*.8+5.)*.6+n2*.4);
   vec3 stones=mix(gr.rgb,big_.rgb,.35+.5*coarse);stones=mix(vec3(.42),stones,1.45)*mix(vec3(1.),st.rgb/soilMean(STONY),.45*(1.-lane));
   stones=mix(stones,vec3(dot(stones,LUM)),.45)*vec3(.99,.995,1.)*mix(.80,1.04,lane)*(.80+.34*n1);
   stones*=1.-.26*damp;gn=mix(gn,gN.yxz*1.3,.4+.5*coarse);
   base=mix(base,stones,yard);detail=mix(detail,vec3(1.),yard);
   bump=normalize(mix(bump,n+vec3(gn.x,0.,-gn.y)*mix(1.1,.45,lane),yard));
  }
 }
 float stone=smoothstep(.25,.6,k.rock+(clump-.5)*.2);
 if(stone>.004){
  vec3 sb;light=stoneAt(vP,n,d,sb);
  // On a wall the photo from above is a smear: keep its tone, not its lines.
  float wall=smoothstep(.62,.42,flat_.y);
  vec3 tint=photo;
  if(wall>.01){vec3 far=orthoToneLod(g,k.raw_,4.5).rgb;float v=dot(far,LUM);tint=mix(photo,mix(vec3(v),far,.45)*clamp(.52/max(v,.05),.8,1.5),wall);
   float seep=smoothstep(.55,.8,nz(vec2(dot(g,vec2(.8,.6))*.5,y*.03))*.7+.3*nz(g*.2));tint*=1.-.38*seep*wall;}
  base=mix(base,tint,stone);detail=mix(detail,vec3(mix(1.,light,mix(.55,.92,max(wall,close)))),stone);
  bump=normalize(mix(bump,sb,stone));
 }
 base*=clamp(detail,.25,2.1);
 vec3 earthC=vec3(.5);
 if(d<420.){
  earthC=soilAt(EARTH,g*.62).rgb;
  if(edge<3.){
   // From the asphalt outwards: a hand of grit, thin grass, turf. Higher
   // grains win, so the border is made of stones and tufts.
   vec4 gr=soilH(GRAVEL,g/1.35),st=soilH(STONY,g/2.1);float wave=(nz(g*.23)-.5)*1.1+(clump-.5)*.6,bare=mix(.62,1.15,upper);
   float wGr=smoothstep(.95*bare,.1,edge+wave*.4),wSt=smoothstep(1.7*bare,.4,edge+wave),cut=(1.-smoothstep(14.,60.,d))*.7;
   float holds=smoothstep(.5,.78,flat_.y+(clump-.5)*.25);wGr*=holds;wSt*=holds;
   float a=smoothstep(.5-.5*(1.-cut),.5+.5*(1.-cut)+.04,wSt*1.1+(st.a-.55)*cut*.9*step(.01,wSt)),b=smoothstep(.5-.5*(1.-cut),.5+.5*(1.-cut)+.04,wGr*1.05+(gr.a-.5)*cut*.9*step(.01,wGr));
   base=mix(base,mix(vec3(.40,.37,.29),st.rgb,.72)*(.80+.25*patchy),a*.85);
   base=mix(base,gr.rgb*.92,b*.92);
   vec3 gn=soilAt(GRAVELN,g/1.35)*2.-1.;bump=normalize(mix(bump,n+vec3(gn.x,0.,-gn.y)*.95*cut,max(a*.55,b)));
  }
  vec4 tr=texture2D(trail,fract(g/256.));
  if(abs(tr.g-noise(floor(g/256.)))<.02){float w=smoothstep(.15,.8,tr.r)*smoothstep(.05,.15,k.tall)*(1.-smoothstep(60.,220.,d));base=mix(base,mix(vec3(.25,.3,.14),earthC*vec3(.62,.52,.38),.3+.3*clump),w*.8);}
 }
 float snow=k.snow;
 vec3 grains=vec3(.5);
 if(snow>.003){
  float ragged=nz(g*.61)*.6+nz(g*1.84)*.4;snow=smoothstep(.25,.7,snow+(ragged-.5)*.5*close);
  float w1=nz(g*vec2(.164,.521)+.034*y);grains=soilAt(EARTHN,g/2.95).rgb;
  vec2 rip=(grains.xy*2.-1.)*.10*close+vec2(.03,.14)*(w1-.5);
  bump=normalize(mix(bump,n+vec3(rip.x,0.,rip.y),snow));
  base=mix(base,photo*(.95+.08*w1)*mix(vec3(1.),vec3(1.02,.99,.95),.6),snow);
 }
 float access=smoothstep(.15,.55,marks.r+(earthC.g-.44)*.14)*smoothstep(.774,.984,n.y),forecourt=0.;
 if(d<840.&&marks.r>.01){
  float weather=soilAt(EARTH,g/9.3).g,bay=vUV.x,curb=abs(vUV.y),plaza=step(.02,bay)*smoothstep(.623,.881,marks.r);
  if(bay>.02&&y>2140.&&bay<155.&&curb<16.&&edge<12.5&&marks.r>.08){
   float lotWidth=vUV.y>0.?11.3:10.4,lotStart=vUV.y>0.?66.:70.;
   float ramp=smoothstep(lotStart-2.,lotStart+7.,bay)*(1.-smoothstep(143.,151.,bay)),end=3.12+ramp*(lotWidth-3.12);
   if(bay<68.&&vUV.y<0.)end+=8.3*smoothstep(18.,26.,bay)*(1.-smoothstep(55.,63.,bay));
   float margin=curb-end+.248*(clump-.5);
   plaza=1.-smoothstep(-.09,.19,margin);
   // Only a cleared, nearly level surface can carry paint.
   float cleared=smoothstep(.957,.994,n.y)*(1.-smoothstep(-.63,-.07,margin));
   plaza*=cleared;access=max(plaza,access*.14*cleared);
   base=mix(base,vec3(.49,.485,.48)*(.72+.42*weather),.64*(1.-smoothstep(.05,.87,abs(margin))));
  }
  access*=1.-(1.-plaza)*smoothstep(1910.,2224.,y)*smoothstep(5.,12.5,edge)*.883;
  vec3 lanes=mix(vec3(dot(earthC,LUM))*vec3(.98,.95,.89),vec3(.363,.355,.34)+vec3(.098)*(earthC.g-.47),smoothstep(.41,.89,marks.r));
  if(plaza>.001){
   float chip=soilAt(ASPHALT,g*.47).g,joint=min(abs(fract(.25*bay)-.5),abs(fract(.31*curb)-.5)),tar=1.-smoothstep(.001,.009,joint+.001*(weather-.46));
   float park=abs(fract(bay/2.63)-.5)*2.63,aa=clamp(fwidth(bay)*.43,.008,.38),divider=1.-smoothstep(.044-aa,.044+aa,park);
   float bayDepth=mix(6.11,7.27,step(2100.,y)),corner=1.-smoothstep(.044-aa,.044+aa,abs(curb-bayDepth)),gap=smoothstep(2.4,3.,abs(mod(bay+8.,35.)-17.5));
   float stall=gap*max(divider*step(bayDepth,curb)*step(curb,bayDepth+4.57),corner*step(park,.394)),stain=nz(vec2(bay*.41,curb*.24));
   vec3 pave=vec3(.333,.34,.351)+.732*(chip-.24)+.067*(weather-.51)-.053*tar-.046*stain;
   lanes=mix(lanes,mix(pave,vec3(.766,.749,.701),stall*(.76+.31*smoothstep(.091,.32,chip))),plaza);
   bump=normalize(mix(bump,vec3((grains.x-.5)*.28,1.,(grains.y-.5)*.28),plaza));
  }
  if(y<1300.&&access>.015){
   float crushed=soilAt(ASPHALT,g*.71).g;
   lanes=mix(lanes,vec3(.454,.442,.424)*(.82+.68*crushed+.11*weather),.78);access*=smoothstep(.835,.974,n.y);
  }
  access*=max(plaza,smoothstep(1300.,1250.,y));base=mix(base,lanes,access*.98);
  forecourt=(1.-smoothstep(1220.,1270.,y))*smoothstep(.12,.76,marks.r)*smoothstep(.89,.991,n.y);
  if(forecourt>.01){
   vec2 q=vec2(dot(g,vec2(.938,-.346)),dot(g,vec2(.346,.938)))*vec2(2.6,4.35);q.x+=.5*mod(floor(q.y),2.);
   vec2 e=abs(fract(q)-.5);float joint=smoothstep(.452,.498,max(e.x,e.y))/(1.+length(fwidth(q)));
   base=mix(base,vec3(.485,.493,.5)*(.82+.21*noise(floor(q))+.21*weather-.215*joint),forecourt*.81);
  }
 }
 // Light.
 vec3 field=daylight(vP);
 float vis=shadeAt(vP,n),direct=vis;
 direct*=1.-max(k.wood*.6*(1.-close*.35),k.shade*smoothstep(12.,69.,d))*(1.-forecourt);
 direct*=1.-smoothstep(.17,.8,marks.b)*smoothstep(27.,67.,d);
 direct=dapple(vP,direct);
 // At dusk only the summits still see the sun.
 if(nightfall>.3)direct+=texture2D(relief,(g+vec2(10000.,7000.))/vec2(20000.,16000.)).g*cloudShade(vP)*smoothstep(.3,1.,nightfall)*smoothstep(2250.,2950.,y)*8.5;
 float ao=(1.-.2*k.wood)*(1.-marks.b*.3)*clamp(1.+k.hollow*1.1,.45,1.12);
 ao*=mix(1.,.72,smoothstep(.1,.4,k.tall)*(1.-smoothstep(20.,60.,d)));
 ao=mix(ao,max(.8,ao),forecourt);
 float nl=max(0.,dot(sun,bump));
 vec3 sunny=mix(sunTone(),snowSun(),snow*(1.-access)),sky=skyTone(bump.y);
 vec3 c=base*sumLight(sky*sqrt(ao)*field.b,sunny*sqrt(nl)*direct);
 // Sun through grass on a slope that faces it, when the eye looks that way.
 vec3 eye=(cameraPosition-vP)/d;
 float into=pow(max(0.,-dot(eye,sun)),3.);
 c+=base*vec3(1.15,1.1,.6)*sunny*direct*into*.30*grass*(1.-snow)*smoothstep(.03,.15,k.tall);
 if(snow>.003){
  float glint=max(0.,dot(bump,normalize(sun+eye))),facet=smoothstep(.71,.88,grains.r);
  c+=snow*direct*sunny*(.1*pow(glint,18.)+.31*facet*pow(glint,6.))/(1.+.041*d);
  c+=snow*(1.-access)*direct*sunny*5.*sparkle(vP,bump,eye,d);
 }
 if(marks.g>.012&&d<1117.){
  float rockWet=nz(g*1.72+y*.63),mask=smoothstep(.194,.906,marks.g+(rockWet-.5)*.73);
  vec3 bed=(vec3(.158,.165,.161)+.277*texture2D(rock,g*.522).rgb)*(sky+sunny*direct*.5)*.8;
  float shown=1.-smoothstep(531.,1117.,d);
  c=mix(c,bed,smoothstep(.016,.413,marks.g)*.883*shown);
  c=mix(c,water(vP,n,direct,1.-marks.g,0.),mask*shown);
 }
 gl_FragColor=vec4(fogged(c,vP,d),1.);
}`
