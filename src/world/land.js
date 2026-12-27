import {trackSurface} from './approaches.js'
import {hardstandingGLSL,trackGLSL} from './hardstanding.js'
import {coverMap,waterLight} from '../water.js'
import {tone} from './tone.js'
import {pageShader} from './pages.js'
import {orthoMap} from './ortho.js'
import {slabShader} from './slabs.js'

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
  float far=distance(p.xz,(cameraPosition+lodShift).xz);
  if(vis>.6||far>150.)return vis;
  float wood=textureLod(canopy,(p.xz+vec2(4608.,2304.))/vec2(7680.,3072.),0.).g;
  if(wood<.03)return vis;
  vec2 q=p.xz-sun.xz/max(.2,sun.y)*p.y;
  // A breeze shifts fine gaps in a crown without moving the whole shadow.
  q+=vec2(.12,.068)*sin(t*1.72+dot(q,vec2(.81,.43)));
  float gap=smoothstep(.54,.64,textureLod(soil,vec3((q*.13+3.)*.0078125,6.),0.).r)*smoothstep(.42,.58,textureLod(soil,vec3((q*.7+11.)*.0078125,6.),0.).r);
  return max(vis,gap*smoothstep(.03,.25,wood)*(1.-smoothstep(90.,150.,far)));
 }
 // The schist and gneiss of the pass stand nearly on end: the layers strike
 // east-north-east and dip 75 degrees to the south-south-east. The limestone
 // north of the valley lies almost flat. This is the normal of the layers.
 vec3 bedding=vec3(.33,.26,.908);
 // The same folded beds cross mountains, road cuttings and fallen blocks.
 // Distances are in world metres. Keep a blurred vein when its edge is
 // smaller than a pixel, then let the larger beds take over on the skyline.
 void foliation(vec3 p,float d,float strength,inout vec3 colour,inout vec3 normal){
  vec3 dip=bedding;
  vec2 section=vec2(dot(p,vec3(.62,.17,.76)),dot(p,dip));
  float warp=nz(section*.044)-.5,vein_=section.y+warp*1.48;
  float outer=sin(vein_*.342+warp*.9);
  float near_=1.-smoothstep(24.,138.,d);
  float fine_=near_*(nz(section*vec2(.91,2.13)+warp)-.5),broken=smoothstep(.45,.75,nz(section*vec2(.13,.41)+3.));
  float seam_=sin(vein_*3.59+fine_+.75*outer);
  float fracture_=(1.-smoothstep(.0,.13+.003*d,abs(seam_+.27*outer+.9*fine_)))*broken;
  float quartz=smoothstep(.71,.97,seam_+.20*fine_)*(.5+.5*outer);
  vec3 patina_=mix(vec3(.91,.952,1.04),vec3(1.09,1.012,.887),smoothstep(-.7,.74,outer));
  colour*=mix(vec3(1.),patina_*(1.+near_*(.18*quartz-.31*fracture_+.14*fine_)),strength);
  vec3 across_=dip-normal*dot(normal,dip);
  normal=normalize(normal+across_*strength*(.12*outer+near_*(.17*seam_+.21*fine_)));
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
const hills=grainy+orthoMap+pageShader+`
 uniform sampler2D valley,slopes;
 const vec3 LUMA=vec3(.2126,.7152,.0722);
 vec3 woodland(vec2 p,float d){
  vec2 uv=(p+vec2(4608.,2304.))/vec2(7680.,3072.);
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>=.497||d>1680.)return vec3(0.);
  // The aerial survey already includes the woods outside the tree LOD.
  return texture2D(canopy,uv).rgb*(1.-smoothstep(.456,.497,edge))*(1.-smoothstep(1020.,1550.,d));
 }
 // Spring snow survives on sheltered shelves and follows the concave
 // drainage lines from the survey down into the cirques.
 float shelf(vec3 p,vec3 n,float cavity,out float broken){
  float shelter=.5-.5*dot(n,normalize(vec3(.33,.19,.92)));
  vec2 bed=p.xz+vec2(.31,-.34)*p.y;
  broken=182.*(nz(bed*.016+3.)-.5)+104.*(nz(bed*.078)-.5);
  float hollow=clamp(-cavity,-.2,.46);
  float drift=p.y+broken+485.*hollow+210.*shelter;
  float lies=smoothstep(2755.,2835.,drift)*smoothstep(.56,.74,n.y+.33*hollow);
  return smoothstep(.36,.58,lies)*smoothstep(2240.,2360.,p.y);
 }
 float sunlight(vec3 p,vec3 n,float d,float sunAccess){
  float direct=d<570.?shadeFor(p,n,sunAccess):smoothstep(.04,.96,sunAccess);
  return direct;
 }`

// The rear-view mirror and the paint share this material. Their pixels
// resolve whole slopes, tree shadows and the verge, but no blades of grass.
export const reflectedLand=tone+coverMap+hills+`
 void main(){
  float d=distance(cameraPosition,vP),edge=vC.y*18.2143-1.143;
  vec2 uv=(vP.xz+vec2(10000.,7000.))/vec2(20000.,16000.);
  vec3 colour=texture2D(valley,uv).rgb;
  vec3 base=d<820.?orthoTone(vP.xz,colour).rgb:measured(colour);
  vec3 face=texture2D(slopes,uv).rgb;
  vec2 q=face.xy*2.-1.;
  vec3 n=normalize(mix(vN,vec3(q.x,sqrt(max(.02,1.-dot(q,q))),q.y),smoothstep(22.,110.,d)));
  float hollow=face.b-.5,snow=smoothstep(.31,.44,dot(base*base,LUMA))*smoothstep(1955.,1985.,vP.y);
  if(vP.y>2240.){
   float broken,lies=shelf(vP,n,hollow,broken);
   snow=max(snow,lies);base=mix(base,vec3(.764,.806,.866)*(.98+.00056*broken),lies);
  }
  vec3 trees=woodland(vP.xz,d),field=daylight(vP);
  float direct=sunlight(vP,n,d,field.g);
  direct*=1.-max(trees.g*.58,(sun.x>0.?trees.r:trees.b)*.87*smoothstep(65.,203.,d));
  float ao=clamp(1.+hollow*1.45,.38,1.14)*(1.-trees.g*.2);
  if(d<330.){
   vec3 marks=coverAt(vP.xz,d).rgb;
   float shoulder=1.-smoothstep(1.,6.,edge);
   vec3 verge=mix(vec3(.232,.28,.126),vec3(.39,.376,.345),max(1.-smoothstep(.3,1.7,edge),smoothstep(1880.,2160.,vP.y)));
   base=mix(base,verge,shoulder*(1.-snow)*smoothstep(.5,.8,n.y));
   base=mix(base,vec3(.404,.399,.38),smoothstep(.15,.55,marks.r)*smoothstep(.78,.97,n.y));
   base=mix(base,vec3(.242,.229,.207),vC.b);
   base=mix(base,vec3(.17,.254,.266),smoothstep(.17,.93,marks.g));
   ao*=1.-marks.b*.3;
  }
  vec3 c=base*sumLight(skyTone(n.y)*sqrt(ao)*field.b,mix(sunTone(),snowSun(),snow)*sqrt(max(0.,dot(n,sun)))*direct);
  gl_FragColor=vec4(fogged(c,vP,d),1.);
 }`
export const classify=hills+hardstandingGLSL+`
 // The side of the land one looks at: nothing is drawn out on a steep slope.
 vec2 sideOf(vec3 p,vec3 n){vec3 a=abs(n);return a.y>.72?p.xz:a.x>a.z?p.zy+17.:p.xy+41.;}
 struct Land{float dry,snow,rock,loose,wood,shade,path,water,tall,edge,hollow,form,high,plant,fine,ice;vec3 aerial,field,raw_;vec4 marks,ground,lies;vec2 apron;};
 Land survey(vec3 p,inout vec3 n,float edge,float d){
  Land g;vec2 uv=(p.xz+vec2(10000.,7000.))/vec2(20000.,16000.);
  g.raw_=texture2D(valley,uv).rgb;
  vec3 slopeData=texture2D(slopes,uv,-.38).rgb;
  detailSurvey(uv,g.raw_,slopeData);
  // A point of the photo is half a metre of soft blur. Its borders are torn
  // the way grass and stones tear them.
  vec2 lie=sideOf(p,n),torn=(vec2(nz(lie*1.7),nz(lie*1.7+37.))-.5)*2.1;
  if(d<220.)torn+=(vec2(nz(lie*5.9+11.),nz(lie*5.9+53.))-.5)*.95;
  vec4 photo=orthoTone(p.xz+torn,g.raw_);
  // Cars stood on the gravel lots when the photo was taken. On level bare
  // ground nothing may be much darker or paler than what lies around it.
  float lot=smoothstep(.93,.975,n.y)*(1.-smoothstep(260.,420.,d));
  if(lot>.01){
   vec3 wide=orthoToneLod(p.xz,g.raw_,5.2).rgb,w2=wide*wide;float lw=max(dot(w2,LUMA),.002);
   lot*=1.-smoothstep(.13,.27,(w2.g-w2.b)/lw);
   if(lot>.01){float l=max(dot(photo.rgb,LUMA),.02),m=dot(wide,LUMA),to=clamp(l,m*.88,m*1.10);photo.rgb=mix(photo.rgb,mix(photo.rgb*to/l,wide*to/max(m,.02),.6),lot);}
  }
  g.aerial=photo.rgb;g.fine=photo.a;g.edge=edge;g.hollow=0.;
  float outside=smoothstep(.467,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 mesh=n;
  if(outside<1.){
   vec3 s=slopeData;g.hollow=(s.b-.5)*(1.-outside);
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
  g.plant=smoothstep(.13,.34,(a.g-a.b)/lum)*(1.-smoothstep(.22,.36,lum))*smoothstep(.34,.5,n.y);
  g.snow=smoothstep(.31,.44,lum)*smoothstep(1955.,1985.,y)*(1.-g.plant);
  // Early July: old snow lies on in the hollows and on the shelves of the peaks.
  if(y>2240.){
   float broken,lies=shelf(p,n,g.hollow,broken);
   g.snow=max(g.snow,lies);g.plant*=1.-lies;
   g.aerial=mix(g.aerial,vec3(.764,.806,.866)*(.98+.00056*broken),lies);
  }
  // Rock, ice, water and snow of the whole map, from tools/geology.mjs.
  vec2 chart=clamp(uv,.001,.999);
  g.ground=textureLod(soil,vec3(chart,13.),0.);g.lies=textureLod(soil,vec3(chart,14.),0.);
  // What slid off the faces above has piled up in gullies and at their foot.
  float piled=smoothstep(.62,.88,g.lies.r+.26*(big-.73))*smoothstep(2300.,2440.,y)*smoothstep(.45,.72,n.y)*(1.-g.plant*.8);
  g.aerial=mix(g.aerial,vec3(.764,.806,.866),piled*(1.-g.snow));g.snow=max(g.snow,piled);g.plant*=1.-piled;
  // Glaciers, with an edge as ragged as melting leaves it.
  float lum_=dot(g.aerial,vec3(.31,.52,.17));
  g.ice=smoothstep(.05,.22,g.ground.b+.09*(nz(p.xz*.031)-.5)+.05*(nz(p.xz*.13)-.5));
  // Where the photo shows rubble, the ice lies hidden under it.
  g.ice*=smoothstep(.26,.50,lum_+.14*(nz(p.xz*.011)-.5));
  if(g.ice>0.){
   float firn=smoothstep(2610.,2870.,y+190.*(nz(p.xz*.0045)-.5)+70.*(g.lies.g-.5));
   // Old snow above, bare ice below it, grey with the grit of the summer.
   vec3 frozen=mix(vec3(.50,.60,.67)*(.62+.6*lum_),vec3(.79,.83,.875)*(.9+.14*lum_),firn);
   g.aerial=mix(g.aerial,frozen,g.ice);g.snow=max(g.snow,g.ice);g.plant*=1.-g.ice;
  }
  float steep=1.-smoothstep(.58,.84,min(n.y,mesh.y+.06));
  g.rock=(1.-g.plant)*(1.-g.snow)*smoothstep(.10,.6,steep+max(0.,g.hollow)*1.3+.25*(big-.7));
  g.rock=max(g.rock,smoothstep(.55,.38,mesh.y)*(1.-g.snow));
  g.loose=(1.-g.plant)*(1.-g.rock)*(1.-g.snow);
  vec3 stand=woodland(p.xz,d);
  g.wood=stand.g;g.shade=sun.x>0.?stand.r:stand.b;
  g.marks=coverAt(p.xz,d);g.water=g.marks.g;
  g.apron=apronCover(p.xz,d);
  g.path=max(g.marks.r,max(g.apron.x,g.apron.y));
  g.dry=clamp(smoothstep(.95,1.12,a.r/max(a.g,.002)),0.,1.)*g.plant;
  if(d>225.){
   g.field=vec3(0.);
   g.tall=.18*g.plant;
   return g;
  }
  g.field=sward(p.xz,g.high);
  // Height of the grass in metres: high where it is green and nobody mows.
  float open=(1.-smoothstep(.1,.34,g.path))*(1.-smoothstep(.02,.1,g.water))*(1.-smoothstep(.8,.95,g.marks.b));
  float clump=nz(p.xz*.36)*.55+nz(p.xz*1.1+7.)*.45;
  g.tall=mix(.46,.20,g.high)*(.40+1.05*clump)*mix(1.,.62,g.field.y)*open*smoothstep(.25,.75,g.plant)*(1.-.45*g.wood)*(1.-.88*smoothstep(.22,.55,g.wood+.16*(clump-.5)))*(1.-smoothstep(.3,.8,g.rock))*smoothstep(.12,.9,edge+(big-.7)*.35);
  // Beside the road it grows, whatever the photo shows under the paint.
  float verge=smoothstep(.15,1.1,edge+(clump-.5)*.8)*(1.-smoothstep(4.,8.,edge))*(1.-smoothstep(2080.,2200.,y))*smoothstep(.55,.7,mesh.y)*open;
  // Under closed crowns only the lit edge of the road stays grassy.
  float closed=smoothstep(.3,.62,g.wood)*smoothstep(1.2,3.2,edge);
  g.tall=max(g.tall,verge*mix(.36,.17,g.high)*(.35+1.1*clump)*(1.-g.snow)*(1.-.8*closed));
  return g;
 }
 // What stands here is as green as the photo says; beside the road nobody
 // photographed grass, so it is painted. b: how far.
 vec4 swardTone(Land k,vec2 p,float y){
  float patchy=nz(p*.31)*.55+nz(p*.093)*.45,road_=(1.-smoothstep(2.2,6.5,k.edge))*(1.-smoothstep(2050.,2200.,y));
  vec3 lush=mix(vec3(.223,.30,.126),vec3(.234,.292,.133),k.high)*(.85+.3*patchy);
  return vec4(mix(k.aerial,lush,road_*.85),road_);
 }`
export const terrainShader=tone+coverMap+waterLight+bloom+classify+trackGLSL+`
uniform sampler2D rock,rockN,crag,cragT,trail;
// Layers of soil, one texture unit for all.
const float LEAFY=0.,NEEDLES=1.,EARTH=2.,GRAVELN=3.,EARTHN=4.,ASPHALT=5.,DRY=7.,GRAVEL=8.,STONY=9.,STRATA=10.,TALUS=11.;
vec4 soilH(float k,vec2 uv){return texture(soil,vec3(uv,k));}
vec3 soilAt(float k,vec2 uv){return texture(soil,vec3(uv,k)).rgb;}
vec3 soilMean(float k){return textureLod(soil,vec3(.5,.5,k),10.).rgb;}
struct Lod{float a,b,f;};
// A scale must keep the same axes and origin when it moves from the
// second sample of one band to the first of the next.
Lod lodAt(float d,float near){float l=max(0.,log2(max(d,1.)/near)*.5),k=floor(l);return Lod(exp2(-2.*k),exp2(-2.*k-2.),smoothstep(.17,.83,l-k));}
vec3 soil2(float k,vec2 uv,Lod l){
 vec2 a=dFdx(uv),b=dFdy(uv);vec3 c=vec3(0.);
 if(l.f<.99)c=textureGrad(soil,vec3(uv*l.a+l.a*.37,k),a*l.a,b*l.a).rgb*(1.-l.f);
 if(l.f>.01)c+=textureGrad(soil,vec3(uv*l.b+l.b*.37,k),a*l.b,b*l.b).rgb*l.f;
 return c;}
vec3 two(sampler2D s,vec2 uv,Lod l){
 vec2 a=dFdx(uv),b=dFdy(uv);vec3 c=vec3(0.);
 if(l.f<.99)c=textureGrad(s,uv*l.a+l.a*.37,a*l.a,b*l.a).rgb*(1.-l.f);
 if(l.f>.01)c+=textureGrad(s,uv*l.b+l.b*.37,a*l.b,b*l.b).rgb*l.f;
 return c;}
const vec3 LUM=vec3(.31,.52,.17);
// The jointed face. Returns its tone, 1 on average, and adds its slope to o.
float joints(vec2 uv,Lod l,inout vec2 o,float w){
 vec3 m=two(crag,uv,l),k=two(cragT,uv,l);
 o+=w*(m.xy*2.-1.)*vec2(1.25,-1.25);
 return (.30+1.55*k.r)*mix(.30,1.10,smoothstep(.1,.9,m.b));
}
// Structure of the stone, 1 on average, from all three sides, and its relief.
${slabShader}
float stoneAt(vec3 p,vec3 n,float d,inout vec3 bump){
 vec3 w=pow(abs(n),vec3(5.));w/=dot(w,vec3(1.));Lod l=lodAt(d,15.),far_=lodAt(d,95.);
 vec2 ux=vec2(p.z*.96+p.x*.14,p.y+p.x*.06)/5.1,uz=vec2(p.x*.96+p.z*.14,p.y+p.z*.06)/5.1,uy=p.xz/5.3;
 float mb=dot(textureLod(rock,vec2(.5),11.).rgb,LUM),a=0.;vec3 b=vec3(0.);
 // Walls break along the joints of the road cuts (tools/crag.py): the same
 // blocks, a good two dozen metres of them, seen from the side. They keep
 // their size to a hundred metres: grown fourfold they melt into a smear.
 const vec2 blocks=vec2(5.1/26.,-5.1/13.);
 if(w.x>.06){a+=w.x*joints(ux*blocks,far_,b.zy,w.x);}
 if(w.z>.06){a+=w.z*joints(uz*blocks+.43,far_,b.xy,w.z);}
 if(w.y>.06){a+=w.y*dot(two(rock,uy,l),LUM)/mb;vec3 t=two(rockN,uy,l)*2.-1.;b+=w.y*vec3(t.x,0.,t.y);}
 if(d<60.){
  vec2 q=(w.y>.55?uy:w.x>w.z?ux:uz).yx*4.7+.31;float k=1.-smoothstep(28.,60.,d);
  a*=mix(1.,dot(texture2D(rock,q).rgb,LUM)/mb,k*.6);vec3 t=texture2D(rockN,q).rgb*2.-1.;b+=k*.6*(w.y>.55?vec3(t.y,0.,t.x):w.x>w.z?vec3(0.,t.x,t.y):vec3(t.y,t.x,0.));
 }
 bump=normalize(n+b*mix(1.,.83,smoothstep(100.,900.,d)));
 return a/max(.2,step(.06,w.x)*w.x+step(.06,w.y)*w.y+step(.06,w.z)*w.z);
}
// A cliff needs a side projection, turf a plan view. Blend by the smooth
// mesh normal, not the much noisier one fetched from the slope map.
vec4 outcrop(vec3 p,vec3 weight,float layer){
 // The fifth-power blend is usually dominated by one or two faces. Drop
 // what hardly shows, without a step, and save its samples.
 weight=max(weight-.08,0.);weight/=dot(weight,vec3(1.));
 // Preserve the original -0.48 mip bias in gradients before branching.
 vec3 dx=dFdx(p)*exp2(-.48),dy=dFdy(p)*exp2(-.48);
 vec3 x=vec3(0.),y=vec3(0.),z=vec3(0.);
 if(weight.x>0.)x=textureGrad(soil,vec3(p.zy+vec2(.13,.21),layer),dx.zy,dy.zy).rgb*2.-1.;
 if(weight.y>0.)y=textureGrad(soil,vec3(p.xz,layer),dx.xz,dy.xz).rgb*2.-1.;
 if(weight.z>0.)z=textureGrad(soil,vec3(p.xy+vec2(.65,.44),layer),dx.xy,dy.xy).rgb*2.-1.;
 return vec4(0.,x.y,x.x,x.z)*weight.x+vec4(y.x,0.,y.y,y.z)*weight.y+vec4(z.x,z.y,0.,z.z)*weight.z;
}
void main(){
 vec3 n=normalize(vN),flat_=n;float away=distance(cameraPosition,vP),d=distance((cameraPosition+lodShift),vP),y=vP.y;vec2 g=vP.xz;
 Land k=survey(vP,n,vC.y*18.2143-1.143,d);
 // Drifts without a gap, drawn by tools/summit.py.
 vec4 marks=k.marks;vec3 photo=k.aerial,bump=n;float edge=k.edge,upper=k.high,light=1.;
 float close=1.-smoothstep(30.,160.,d),clump=nz(g*1.7),patchy=nz(g*.31)*.55+nz(g*.093)*.45;
 // Tufts stand up: seen along the slope they hide the gaps behind them.
 // Paint cannot do that and would be drawn out into streaks, so it fades.
 float facing=smoothstep(.04,.46,dot(flat_,(cameraPosition-vP)/away)),face_=mix(.16,1.,facing);
 Lod gl=lodAt(d,9.);
 // The colour is the photo's. Structure finer than its points comes from
 // scans of the same kind of ground, which leave the colour as it is.
 float grass=k.plant*(1.-k.rock);
 if(facing<.95&&d>25.&&grass>.05&&d<580.)photo=mix(photo,orthoToneLod(g,k.raw_,3.2).rgb,(1.-facing)*.8*grass*smoothstep(25.,90.,d)*(1.-smoothstep(220.,580.,d)));
 // Photographed from above, a steep slope has few points to each metre of
 // height, drawn out downhill. Keep their tone; the clumps are our own.
 float slope_=smoothstep(.90,.70,flat_.y)*max(grass,k.plant*.8)*smoothstep(45.,110.,d)*(1.-smoothstep(1100.,2100.,d));
 if(slope_>.02)photo=mix(photo,orthoToneLod(g,k.raw_,3.).rgb,slope_*.85);
 k.aerial=photo;vec4 own=swardTone(k,g,y);float road_=own.a;photo=own.rgb;grass=max(grass,road_*smoothstep(.55,.72,flat_.y));
 vec3 base=photo,detail=vec3(1.);
 if(d<710.&&grass>.005){
  float leaf=dot(soil2(LEAFY,g/2.3,gl),LUM)/dot(soilMean(LEAFY),LUM),hay=dot(soil2(DRY,g/2.6,gl),LUM)/dot(soilMean(DRY),LUM);
  float s=mix(leaf,hay,clamp(k.dry+.3*upper,0.,1.))*mix(1.,.72+.56*clump,close*.6);
  detail=mix(detail,vec3(s),grass*mix(.35,.95,close)*mix(.35,1.,facing)*(1.-smoothstep(310.,705.,d)));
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
  float seenFromAbove=smoothstep(.24,.76,dot(flat_,(cameraPosition-vP)/away));
  float cover=mix(.25,.52,smoothstep(.6,.9,flat_.y))*(1.-.54*seenFromAbove);
  detail*=1.-grass*cover*smoothstep(.03,.14,k.tall)*(1.-smoothstep(16.,95.,d));
 }
 if(slope_>.02){
  vec2 lie=sideOf(vP,flat_);
  float c0=nz(lie*.115+3.),c1=nz(lie*.37+9.),c2=nz(lie*1.13+17.)-.5,seen_=1.-smoothstep(260.,620.,d);
  float shrubs=smoothstep(.50,.62,c0*.52+c1*.48+.16*c2*seen_);
  detail*=1.+slope_*clamp((c1-.5)*.85+c2*1.05*seen_,-.4,.45)*face_;
  // Alder and alpenrose stand in patches, darker than the grass and with a
  // lit upper rim.
  base*=mix(vec3(1.),vec3(.62,.70,.66),slope_*shrubs*.85);
  bump=normalize(bump+slope_*(.55*(c1-.5)+.7*c2*seen_)*vec3(flat_.x,-.4,flat_.z));
 }
 if(k.wood>.05&&d<420.){
  vec3 f=soil2(NEEDLES,g/2.2,gl)*vec3(.98,1.,.86);
  if(d<48.){
    vec2 p=mat2(.31,-.17,.17,.31)*g;
    vec2 q=abs(fract(p*.5)*2.-1.)*.48+.51;
    vec3 litter=textureGrad(soil,vec3(q,12.),dFdx(p)*.48,dFdy(p)*.48).rgb;
    f=mix(f,litter*vec3(.76,.81,.65),(.29+.46*patchy)*(1.-smoothstep(20.,48.,d)));
  }
  // Closed crowns drop a brown mat of needles; moss takes it in patches.
  f*=mix(vec3(1.),vec3(1.13,1.0,.85),smoothstep(.2,.55,k.wood));
  base=mix(base,mix(f,vec3(.17,.215,.10)*(.6+.8*clump),smoothstep(.47,.68,clump*.5+patchy*.6)),smoothstep(.08,.6,k.wood)*.8*(1.-k.rock)*(1.-smoothstep(120.,420.,d)));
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
 // The survey was photographed straight down. A road cut can be much
 // steeper than the original hillside. Give it its own surface in metres,
 // projecting the scans from the sides as well as from above.
 float bank=(1.-smoothstep(.54,.91,flat_.y))*(1.-smoothstep(42.,122.,d))*(1.-k.snow);
 if(bank>.01){
   vec3 weight=pow(abs(flat_),vec3(3.));
   weight/=dot(weight,vec3(1.));
   vec2 px=vP.zy+vec2(.21,.16)*vP.x,pz=vP.xy+vec2(.17,.13)*vP.z;
   vec2 bed=flat_.y>.72?g:weight.x>weight.z?px:pz;
   float tufts=nz(bed*1.52)*.5+nz(bed*4.4)*.31+nz(bed*11.12)*.19;
   float chips=soilAt(STONY,px/2.63).g*weight.x+soilAt(STONY,pz/2.63).g*weight.z+soilAt(STONY,g/2.63).g*weight.y;
   float grit=chips/max(.05,soilMean(STONY).g);
   float bare=smoothstep(.35,.68,1.-flat_.y+.73*(.48-tufts)+.21*(grit-1.));
   vec3 turf=mix(vec3(.168,.226,.103),vec3(.317,.337,.163),.48*upper+.48*tufts);
   vec3 dirt=mix(turf,vec3(.313,.30,.259),bare);
   float tint=clamp(dot(photo,LUM)/max(.08,dot(dirt,LUM)),.73,1.34);
   base=mix(base,dirt*tint,bank*.83);
   detail=mix(detail,vec3(clamp((.36+1.14*tufts)*(.32+.68*grit),.35,1.58)),bank*.84);
 }
 // Where the water of a whole slope gathers it stains the rock and washes
 // the scree clean.
 float gully=smoothstep(.16,.55,k.ground.a)*(1.-k.snow)*(1.-road_)*smoothstep(30.,120.,d);
 if(gully>.01){
  float steep_=smoothstep(.62,.9,1.-flat_.y+.55);
  base=mix(base,mix(vec3(dot(base,LUM))*vec3(1.16,1.14,1.08),base*vec3(.66,.69,.72),smoothstep(.12,.45,1.-flat_.y)),gully*(1.-k.wood)*.7);
 }
 // Below melting snow the ground stays dark and wet.
 float damp_=smoothstep(.30,.62,k.lies.r)*(1.-smoothstep(.05,.4,k.snow))*smoothstep(2250.,2420.,y);
 base*=1.-.22*damp_*(.6+.8*nz(g*.21));
 float rockFace=1.-smoothstep(.48,.75,flat_.y);
 float stone=max(rockFace*(1.-k.snow),smoothstep(.25,.6,k.rock+(clump-.5)*.2));
 if(stone>.004&&d<1500.){
  float nearRock=stone*(1.-smoothstep(520.,1500.,d))*mix(1.,.8,smoothstep(230.,520.,d));
  vec3 sb;light=stoneAt(vP,n,d,sb);
  // On a wall the photo from above is a smear: keep its tone, not its lines.
  float wall=smoothstep(.62,.42,flat_.y);
  vec3 tint=photo;
  if(wall>.01){vec3 far=orthoToneLod(g,k.raw_,4.5).rgb;float v=dot(far,LUM);tint=mix(photo,mix(vec3(v),far,.45)*clamp(.52/max(v,.05),.8,1.5),wall);
   float seep=smoothstep(.55,.8,nz(vec2(dot(g,vec2(.8,.6))*.5,y*.03))*.7+.3*nz(g*.2));tint*=1.-.38*seep*wall;}
  base=mix(base,tint,nearRock);detail=mix(detail,vec3(mix(1.,light,mix(.55,.92,max(wall,close)))),nearRock);
  bump=normalize(mix(bump,sb,nearRock));
 }
 // Two outcrops measured on this pass (tools/strata.py). Their dip is
 // independent of the top-down aerial. Project the height gradients back
 // onto the actual hillside, so the sun can rake across a vertical face.
 float ridge=smoothstep(43.,187.,d)*(1.-k.wood*.65);
 if(ridge>.01){
  // A frame that lies in the layers: its second axis is their normal.
  vec3 across_=normalize(cross(bedding,abs(bedding.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.)));
  mat3 bed_=mat3(across_,bedding,cross(across_,bedding));
  vec3 plane=flat_*bed_;plane*=plane;plane*=plane;plane/=dot(plane,vec3(1.));
  vec3 rockPos=vP*bed_;
  vec4 beds=outcrop(rockPos/514.,plane,STRATA);
  vec4 chips=outcrop((vP+vec3(.09*vP.z,.13*vP.x,-.12*y))*bed_/217.,plane,TALUS);
  vec3 facets=bed_*(beds.xyz+.78*chips.xyz);
  float recess=beds.w+.67*chips.w;
  float exposed=max(max(stone,1.-smoothstep(.48,.83,n.y)),upper*(1.-grass)*.78);
  float ledge=smoothstep(.42,.82,exposed+.16*recess);
  float drift=k.snow*smoothstep(.39,.77,n.y-.15*recess);
  // A finer band of tilted strata on exposed peaks. Track the screen
  // footprint through the mip chain to avoid glitter at the skyline.
  float seams=smoothstep(280.,930.,d)*exposed*(1.-drift);
  if(seams>.02){
   vec4 stonework=outcrop(rockPos/89.+vec3(.17,.61,.09),plane,STRATA);
   // Narrow erosion chutes fan out under the rock bands. Rock
   // crests stay pale while the underside carries blue skylight.
   float chute=nz(vP.xz*.011+y*.0017+chips.w*.09);
   float runoff=smoothstep(.47,.80,chute-.24*beds.w);
   base*=1.-seams*runoff*vec3(.23,.18,.12);
   facets+=.57*seams*(bed_*stonework.xyz);
   recess+=.48*seams*stonework.w;
   // Water darkens joints below the lip. Iron stains stay on the
   // exposed faces, following the dip of the surveyed rock.
   float joint=smoothstep(.13,.60,-recess);
   float rust=smoothstep(.14,.55,beds.w-.5*chips.w)*(1.-joint);
   base*=1.+seams*(vec3(.095,.023,-.073)*rust-vec3(.33,.25,.18)*joint);
  }
  // The lee side of a slab is cooler and retains small ribbons of snow.
  // Read the same bed on its sunward side to shadow tightly packed ledges.
  if(seams>.04){
   float lip=outcrop((rockPos+sun*bed_*6.)/514.,plane,STRATA).w-beds.w;
   float shadeLip=smoothstep(.08,.51,lip)*seams;
   base*=mix(vec3(1.),vec3(.57,.69,.83),shadeLip);
   drift=max(drift,smoothstep(2580.,2900.,y)*smoothstep(.54,.74,n.y)
          *smoothstep(.31,.62,lip-.38*recess)*(.48+.52*k.snow));
  }
  float weight=ridge*mix(.39,.89,exposed)*(1.-.84*drift);
  bump=normalize(bump+weight*.89*(facets-n*dot(n,facets)));
  detail*=1.+weight*clamp(.49*recess+.27*k.hollow,-.48,.43);
  // The aerial stretches green shelves down the rock face. Leave plants
  // on upward-facing steps and interleave cool grey stone at the breaks.
  float frost=smoothstep(2140.,2530.,y);
  float bare=max(ledge,frost*.95)*smoothstep(116.,384.,d)*(1.-drift);
  float l=dot(base,LUM);
  vec3 gneiss=vec3(1.,.992,.988)*clamp(l*.73+.079,.19,.59);
  base=mix(base,gneiss,bare*.79);
  base*=mix(vec3(1.),vec3(.987,1.017,.956),ridge*grass*(1.-k.dry));
  base*=1.+ridge*clamp(k.hollow*mix(.13,.25,exposed),-.12,.13);
  // They show through the thin, patchy edge of the snowfield.
  k.snow=mix(k.snow,drift,smoothstep(195.,540.,d));
 }
 base*=clamp(detail,.25,2.1);
 float lime=k.ground.r,granite=k.ground.g;
 float bare_=stone*(1.-k.snow);
 if(bare_>.01){
  // Limestone is pale and warm, granite pale and even, gneiss dark and brown.
  base*=mix(vec3(1.),mix(mix(vec3(.95,.93,.915),vec3(1.075,1.05,.99),lime),vec3(1.05,1.028,1.025),granite),bare_);
  float wall_=smoothstep(.72,.42,flat_.y);
  // Water runs down limestone walls and leaves dark stripes.
  if(lime*wall_>.02){
   vec2 along=vec2(dot(g,vec2(.83,-.557)),y);
   float ink=smoothstep(.52,.78,nz(vec2(along.x*.19,along.y*.008))*.62+nz(vec2(along.x*.61,along.y*.021))*.38);
   base*=1.-lime*wall_*ink*vec3(.36,.34,.30)*(1.-smoothstep(1400.,4200.,d)*.6);
  }
  // The bands of the gneiss: darker schist, paler veins, rust.
  float banded=(1.-lime)*(1.-granite);
  if(banded>.02){
   float band=nz(vec2(dot(vP,bedding)*.047,dot(g,vec2(.94,-.34))*.0094))-.5;
   float vein=nz(vec2(dot(vP,bedding)*.19,dot(g,vec2(.94,-.34))*.031+7.))-.5;
   float fade=1.-smoothstep(900.,4600.,d);
   base*=1.+bare_*banded*(band*.26+vein*.10*(1.-smoothstep(140.,620.,d)))*(.45+.55*fade)*mix(vec3(1.),vec3(1.12,.99,.86),smoothstep(.02,.3,band));
  }
 }
 bedding=normalize(mix(mix(vec3(.33,.26,.908),vec3(-.62,.55,-.56),step(.5,granite)),vec3(-.10,.985,.14),step(.5,lime)));
 float open_=1.;
 float bedrock=bare_*(1.-smoothstep(.55,.88,n.y));
 if(bedrock>.03){
  foliation(vP,d,bedrock*.4,base,bump);
  // The same upright slabs as in the road cuts. Their size doubles with the
  // distance, so a far cliff breaks into buttresses, a near one into blocks.
  float cliff=min(1.,bedrock*1.25)*(1.-smoothstep(2200.,5200.,d));
  if(cliff>.03){
   float octave=log2(max(d,34.)/34.),whole=floor(octave),part=octave-whole;
   vec3 along_=normalize(cross(bedding,abs(bedding.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
   mat3 beds=mat3(along_,cross(along_,bedding),bedding);
   vec3 T_=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-4)),B_=cross(n,T_),beam=sun-n*dot(sun,n),id,over;
   float pixel_=d*.0011,rim,rise,clean,slope=max(.12,dot(sun,n));
   for(int i=0;i<2;i++){
    float w=i==0?1.-smoothstep(.66,1.,part):smoothstep(.66,1.,part);if(w<.01)continue;
    float z=exp2(whole+float(i));w*=cliff;
    slabs(vP+(vec3(nz(g*.61/z),nz(vP.zy*.53/z),nz(g*.9/z+5.))-.5)*.3*z,beds,vec3(1.5,2.4,.88)*z,n,id,over,rim,rise,clean);
    float wide=.022*z*(.4+1.2*id.y),strong=mix(.12,1.,smoothstep(.5,.95,clean))*(rise>0.?1.:.35);
    float joint=strong*(1.-smoothstep(wide*.3,wide+pixel_,rim))*min(1.,(wide+.3*pixel_)/(wide*.65+.5*pixel_));
    float dark_=step(0.,rise)*smoothstep(-.012*z-pixel_,.012*z+pixel_,rise*.30*z*dot(beam,over)/slope-rim);
    float worn=strong*(1.-smoothstep(0.,.06*z+pixel_,rim));
    vec3 tilt=(id-.5)*.70;
    bump=normalize(bump+w*(T_*tilt.y+B_*tilt.z+over*worn*(rise<0.?.9:-.3)));
    open_*=1.-.82*w*dark_;
    base*=1.+w*(.24*(id.z-.5)-.6*joint+(rise<0.?.18:-.18)*worn);
   }
  }
  // Side-projected scree collects in the hollows below steep slabs.
  if(d<155.){
   vec2 slopeUV=sideOf(vP,flat_);
   float grit_=soilAt(STONY,slopeUV/2.39).g/max(.04,soilMean(STONY).g);
   float apron=smoothstep(.18,.65,n.y)*smoothstep(.25,.74,clump+.23*k.hollow);
   base*=1.+bedrock*(1.-smoothstep(68.,155.,d))*apron*clamp(grit_-1.,-.51,.48);
  }
 }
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
 float snow=k.snow,iceGlow=0.;
 vec3 grains=vec3(.5);
 if(snow>.003){
  float ragged=nz(g*.61)*.6+nz(g*1.84)*.4;snow=smoothstep(.25,.7,snow+(ragged-.5)*.5*close);
  float w1=nz(g*vec2(.164,.521)+.034*y);grains=soilAt(EARTHN,g/2.95).rgb;
  vec2 rip=(grains.xy*2.-1.)*.10*close+vec2(.03,.14)*(w1-.5);
  bump=normalize(mix(bump,n+vec3(rip.x,0.,rip.y),snow));
  vec3 firn=vec3(1.018,1.,.98);
  // Old snow darkens with dust along its melting edge.
  firn*=1.-.16*(1.-smoothstep(.35,.95,snow))*(1.-k.ice);
  // A glacier breaks where its bed is steep: rows of open cracks across the
  // flow, which is along the contour. Their walls let the light in blue.
  if(k.ice>.01){
   float steep_=length(flat_.xz);
   // They come in fields: thick in icefalls, few and far on a gentle tongue.
   float field=smoothstep(.44,.66,nz(g*.0058+3.)+.55*steep_-.18)*smoothstep(.06,.18,steep_)*smoothstep(.08,.3,k.ground.b+.1);
   if(field>.01){
    // Across a gentle tongue the rows stand further apart for each metre down.
    float wide_=step(.34,steep_);
    float phase=(y+mix(9.,23.,wide_)*nz(g*.017)+mix(2.4,6.,wide_)*nz(g*.061+4.))/mix(5.,12.,wide_),row=floor(phase);
    float soft=max(.02,fwidth(phase));
    // Each row is broken into lenses of its own length, thickest amidships.
    float lens=smoothstep(.47,.74,nz(g*.043+vec2(row*.37,row*.61))*.7+.3*nz(g*.13+row*.29));
    float off=abs(fract(phase)-.5),open_=lens,half_=.03+.13*lens;
    float gap=(1.-smoothstep(half_-soft,half_+soft,off))*open_;
    gap=mix(gap,.12*open_,smoothstep(.22,.6,soft))*field*k.ice;
    float lip=(smoothstep(half_,half_+.06,off)-smoothstep(half_+.06,half_+.17,off))*open_*field*k.ice*(1.-smoothstep(.2,.5,soft));
    firn=mix(firn,vec3(.34,.62,.80),gap);
    firn*=1.+.10*lip;
    vec2 down_=flat_.xz/max(.05,length(flat_.xz));
    bump=normalize(bump+vec3(down_.x,0.,down_.y)*(fract(phase)<.5?-1.:1.)*gap*1.2);
    iceGlow=gap;
   }
   // Lower down the ice itself is glassy and blue between the grit.
   float low=1.-smoothstep(2620.,2880.,y);
   firn*=mix(vec3(1.),vec3(.86,.99,1.09),k.ice*low*smoothstep(.45,.75,nz(g*.041+9.)));
  }
  base=mix(base,photo*(.95+.08*w1)*firn,snow);
 }
 float access=smoothstep(.15,.55,marks.r+(earthC.g-.44)*.14)*smoothstep(.774,.984,n.y),forecourt=0.;
 if(d<840.&&k.path>.01){
  float weather=soilAt(EARTH,g/9.3).g,bay=vUV.x,curb=abs(vUV.y);
  // The hard surface, the verge mask and the tyres use one footprint.
  float lip=k.apron.x+.153*(clump-.5)+.182*(earthC.g-.411);
  float plaza=smoothstep(.217,.738,lip)*smoothstep(.86,.979,flat_.y);
  float loose=smoothstep(.129,.848,k.apron.y+.24*(weather-.46))*smoothstep(.787,.949,flat_.y);
  vec3 lanes=mix(vec3(dot(earthC,LUM))*vec3(.98,.95,.89),vec3(.363,.355,.34)+vec3(.098)*(earthC.g-.47),smoothstep(.41,.89,marks.r));
  if(plaza>.001){
   float chip=soilAt(ASPHALT,g*.47).g,joint=min(abs(fract(.25*bay)-.5),abs(fract(.31*curb)-.5)),tar=1.-smoothstep(.001,.009,joint+.001*(weather-.46));
   float park=abs(fract(bay/2.63)-.5)*2.63,aa=clamp(fwidth(bay)*.43,.008,.38),divider=1.-smoothstep(.044-aa,.044+aa,park);
   float bayDepth=mix(6.11,7.27,step(2100.,y)),corner=1.-smoothstep(.044-aa,.044+aa,abs(curb-bayDepth)),gap=smoothstep(2.4,3.,abs(mod(bay+8.,35.)-17.5));
   if(y>2100.)gap*=1.-smoothstep(102.,105.,bay);
   else gap*=smoothstep(24.,30.,bay)*(1.-smoothstep(11.9,12.7,curb));
   float stall=gap*max(divider*step(bayDepth,curb)*step(curb,bayDepth+4.57),corner*step(park,.394)),stain=nz(vec2(bay*.41,curb*.24));
   vec3 pave=vec3(.333,.34,.351)+.732*(chip-.24)+.067*(weather-.51)-.053*tar*step(.01,bay)-.046*stain;
   pave+=.074*(1.-smoothstep(.25,.931,lip));
   float flake=smoothstep(.122,.313,chip+.091*(clump-.5));
   lanes=mix(lanes,mix(pave,vec3(.766,.749,.701),stall*(.614+.392*flake)),plaza);
   vec3 wear=soilAt(EARTHN,g*1.21);
   bump=normalize(mix(bump,vec3((wear.x-.5)*.233,1.,(wear.y-.5)*.233),plaza));

  }
  if(loose>.001){
   vec3 cut,track=shingle(g,weather,cut);
   float strength=loose*(1.-plaza);
   lanes=mix(lanes,track,strength);
   bump=normalize(bump+vec3(cut.x,0.,cut.y)*strength*.96);
  }
  if(y<1300.&&access>.015){
   float crushed=soilAt(ASPHALT,g*.71).g;
   lanes=mix(lanes,vec3(.454,.442,.424)*(.82+.68*crushed+.11*weather),.78);access*=smoothstep(.835,.974,n.y);
  }
  access=max(max(plaza,loose),access*(1.-smoothstep(1250.,1300.,y)));
  base=mix(base,lanes,access*.98);
  forecourt=(1.-smoothstep(1220.,1270.,y))*smoothstep(.12,.76,marks.r)*smoothstep(.89,.991,n.y);
  if(forecourt>.01){
   // Sand-set pavers. Local coordinates in metres keep the joints the
   // same physical width on the long and short edges of each block.
   mat2 frame=mat2(.938,.346,-.346,.938);
   vec2 size=vec2(.382,.233),q=frame*g/size;
   vec2 aa=fwidth(q)*size;
   q.x+=.5*mod(floor(q.y),2.);
   vec2 side=fract(q)-.5,gap=(.5-abs(side))*size;
   float one=noise(floor(q)),two=noise(floor(q)+71.);
   float grit=soilAt(GRAVEL,g/.91).g,stain=nz(g*.48)+.18*(weather-.5);
   float seam=min(gap.x,gap.y)+.006*(grit-.42);
   float px=min(.039,.44*max(aa.x,aa.y));
   float joint=(1.-smoothstep(.002-px,.005+px,seam))*(1.-smoothstep(.009,.036,px));
   vec2 bevel=(1.-smoothstep(vec2(.001),vec2(.012),gap))*sign(side);
   vec2 lip=(bevel*.54+vec2(one-.5,two-.5)*.11)*frame;
   vec3 slab=mix(vec3(.403,.411,.421),vec3(.496,.482,.455),one);
   slab*=.77+.22*two+.26*grit+.18*(weather-.45);
   slab*=.83+.24*stain;
   vec3 sand=mix(vec3(.188,.182,.153),vec3(.157,.176,.088),smoothstep(.55,.79,stain+.18*grit));
   base=mix(base,mix(slab,sand,joint),forecourt*.91);
   bump=normalize(mix(bump,n+vec3(lip.x,0.,lip.y),forecourt*(1.-smoothstep(.007,.032,px))));
  }
 }
 ${trackSurface}
 // The aerial photograph ends at the deck. Give the bank below it a
 // side projection on the steep faces and darker damp toes in the wash.
 float brook=vC.r*(1.-smoothstep(102.,158.,d));
 if(vC.b+brook>.002){
  float bank=smoothstep(.04,.97,max(vC.b,brook*.88)+(patchy-.5)*.891+(clump-.5)*.31);
  vec3 plane=flat_*flat_;plane*=plane;plane/=dot(plane,vec3(1.));
  vec4 pebbles=soilH(STONY,g*.455)*plane.y+soilH(STONY,vP.zy*.455)*plane.x+soilH(STONY,vP.xy*.455)*plane.z;
  vec4 sand=soilH(GRAVEL,g*.781)*plane.y+soilH(GRAVEL,vP.zy*.781)*plane.x+soilH(GRAVEL,vP.xy*.781)*plane.z;
  float exposed=smoothstep(.18,.69,patchy*.73+pebbles.a*.52+.17*(clump-.5));
  vec3 gn=soilAt(GRAVELN,g*.781)*2.-1.,rn;
  float outcrop_=stoneAt(vP,flat_,d,rn);
  float ledge=1.-smoothstep(.48,.92,flat_.y+.32*(patchy-.5));
  vec3 grit=mix(sand.rgb,pebbles.rgb,exposed);
  grit=mix(grit,vec3(dot(grit,LUM)),.55)*vec3(.866,.86,.814);
  vec3 bed=mix(grit,vec3(.355,.353,.336)*outcrop_,ledge*.86);
  float moss=smoothstep(.436,.72,nz(g*.74+y*.391)*.53+patchy*.47+.19*(pebbles.a-.5));
  bed*=mix(vec3(1.),vec3(.56,.671,.382),moss);
  bed*=.623+.489*pebbles.a+.31*(clump-.5)-.34*marks.g;
  base=mix(base,bed,bank);
  bump=normalize(mix(bump,normalize(rn+vec3(gn.x,0.,gn.y)*.47),bank));
  grass*=1.-bank;
  k.hollow=mix(k.hollow,-.297,bank*vC.b);
 }
 // Light.
 vec3 field=daylight(vP);
 float direct=sunlight(vP,n,d,field.g);
 direct*=1.-max(k.wood*.6*(1.-close*.35),k.shade*.87*smoothstep(65.,203.,d))*(1.-forecourt);
 direct*=1.-smoothstep(.17,.8,marks.b)*smoothstep(27.,67.,d);
 direct*=open_;
 direct=dapple(vP,direct);
 float ao=(1.-.2*k.wood)*(1.-marks.b*.3)*clamp(1.+k.hollow*1.1,.45,1.12);
 ao*=mix(1.,.72,smoothstep(.1,.4,k.tall)*(1.-smoothstep(20.,60.,d)));
 ao=mix(ao,max(.8,ao),forecourt);
 // At close range the atlas holds a signed distance to the foot of
 // each surveyed wall. Keep the wide sky shadow and the narrow line
 // where damp soil and grit collect separate from direct sunlight.
 if(d<155.&&marks.a<.999){
  float wall=max(0.,3.*marks.a-.75);
  float near=1.-smoothstep(70.,155.,d);
  float contact=exp(-wall*2.35)*near;
  float dirt=exp(-wall*7.)*near;
  ao*=1.-.63*contact;
  base*=1.-(.25)*dirt;
  direct*=1.-.22*dirt;
 }
 float nl=max(0.,dot(sun,bump));
 // Exposed rock is cool even when the low sun is warm. Crevices
 // receive less sky than the neighbouring outward faces.
 base*=mix(vec3(1.),vec3(.985,.995,1.),stone);
 ao*=clamp(1.+k.hollow*.83,.68,1.05);
 vec3 sunny=mix(sunTone(),snowSun(),snow*(1.-access)),sky=skyTone(bump.y);
 vec3 c=base*sumLight(sky*sqrt(ao)*field.b,sunny*sqrt(nl)*direct);
 // Sun through grass on a slope that faces it, when the eye looks that way.
 vec3 eye=(cameraPosition-vP)/away;
 float into=pow(max(0.,-dot(eye,sun)),3.);
 c+=base*vec3(1.15,1.1,.6)*sunny*direct*into*.30*grass*(1.-snow)*smoothstep(.03,.15,k.tall);
 // Light that went into the ice comes out again, blue, most of all against
 // the sun.
 if(iceGlow>0.)c+=vec3(.014,.085,.135)*iceGlow*sunny*(.45+1.3*into)*field.g;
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
  if(brook<.994)c=mix(c,water(vP,n,direct,1.-marks.g,0.),mask*shown*(1.-brook));
 }
 float veil_=smoothstep(.34,.66,k.lies.a)*smoothstep(260.,520.,d)*(1.-snow);
 if(veil_>.01){
  float strand=nz(vec2(dot(g,vec2(.6,.8))*.55,y*.047+t*.95))*.6+nz(vec2(dot(g,vec2(-.8,.6))*.9,y*.11+t*1.7))*.4;
  float white=veil_*smoothstep(.44,.72,strand+.16*veil_);
  c=mix(c,vec3(.83,.87,.9)*sumLight(sky*.9,sunny*direct*.8),white*.9);
 }
 gl_FragColor=vec4(fogged(c,vP,away),1.);
}`
