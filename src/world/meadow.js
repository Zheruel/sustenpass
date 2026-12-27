import * as T from 'three'
import {rosettes,leavesVertex,leavesFragment} from './rosettes.js'
import {habitat,planting,stems} from './planting.js'
import {willowherb,herbVertex,herbFragment} from './willowherb.js'
import {common,rand} from '../graphics.js'
import {coverMap} from '../water.js'
import {classify,bloom,wind,grainy} from './land.js'
import {wake} from './wind.js'
import {tone,tones} from './tone.js'

// Real blades of grass around the camera, wherever it goes. A map drawn from
// above tells every blade how high the ground is and how tall it may grow.
const WINDOW=224,TEXELS=896,CELLS=WINDOW,TRACE=256
const mapV=`attribute vec3 color;varying vec2 vTrack;varying vec3 vP,vN,vC;uniform vec3 origin;
 void main(){vP=position;vN=normal;vC=color;vTrack=uv;gl_Position=vec4((position.xz-origin.xz)/${(WINDOW/2).toFixed(1)},.5-position.y*.0001,1.);}`
const mapF='layout(location=1) out highp vec4 dye;\n'+common+coverMap+classify+`varying vec3 vP,vN,vC;varying vec2 vTrack;uniform vec3 origin;
 void main(){vec3 n=normalize(vN);Land k=survey(vP,n,vC.y*18.2143-1.143,30.);
   if(vTrack.x<0.){
     float lane=abs(vTrack.y),edge=smoothstep(.82,1.24,lane);
     float centre=1.-smoothstep(.061,.32,lane);
     float straw=smoothstep(.34,.72,nz(vP.xz*1.52)*.64+.42*nz(vP.xz*5.2))*smoothstep(.72,1.56,k.edge);
     k.tall=mix(k.tall,max(k.tall*edge,(.14*centre+.21*edge)*straw),min(1.,-vTrack.x*1.51));
   }
   k.tall*=1.-smoothstep(.17,.95,max(vC.b,vC.r*.94));
   // Use the cut slope under the roots for planting, retaining the survey for colour.
   vec3 root=normalize(cross(dFdy(vP),dFdx(vP)));
   gl_FragColor=vec4(vP.y-origin.y,k.tall*smoothstep(.33,.64,root.y),root.x,root.z);dye=vec4(swardTone(k,vP.xz,vP.y).rgb,k.dry);}`
// The rounded edge above a cut in the rock carries turf too.
const bankF='layout(location=1) out highp vec4 dye;\n'+common+coverMap+classify+`varying vec3 vP,vN,vC;uniform vec3 origin;
 void main(){vec3 n=normalize(vN);Land k=survey(vP,n,4.,30.);float on=smoothstep(1.12,1.45,vC.x);if(n.y<0.)n=-n;
   // However steep it rolls over: tufts hang from the edge in uneven bunches.
   float hang=mix(.13,.34,smoothstep(.3,.7,nz(vP.xz*.9)))*(1.-smoothstep(2150.,2350.,vP.y));
   gl_FragColor=vec4(vP.y-origin.y,max(k.tall,hang)*on,n.x,n.z);dye=vec4(swardTone(k,vP.xz,vP.y).rgb,k.dry);}`
export const plot=`
#ifndef LENS_EYE
#define LENS_EYE
uniform vec3 lodShift;
#endif
 uniform sampler2D ground,dyes,trail;uniform vec3 origin;
 bool plot(vec2 p,out vec4 m){vec2 uv=(p-origin.xz)/${WINDOW.toFixed(1)}+.5;if(any(greaterThan(abs(uv-.5),vec2(.497)))){m=vec4(0.);return false;}m=textureLod(ground,uv,0.);
  // At an edge the map jumps: stand on top or below, never half way down.
  ivec2 i=ivec2(uv*${TEXELS.toFixed(1)});vec4 q=texelFetch(ground,i,0);
  // A hard edge is signed. Interpolation across it cannot put a flower
  // part way up a wall, or leave seed heads poking through a pavement.
  if(q.g<0.)return false;
  if(abs(q.r-m.r)>.22){vec2 o=(uv*${TEXELS.toFixed(1)}-vec2(i)-.5)*${(WINDOW/TEXELS).toFixed(4)};m=q;m.r-=clamp(dot(q.ba,o)/sqrt(max(.2,1.-dot(q.ba,q.ba))),-.2,.2);}
  return true;}`
export const field=plot+wake+`
 vec4 dyeAt(vec2 p){vec4 c=textureLod(dyes,(p-origin.xz)/${WINDOW.toFixed(1)}+.5,0.);c.b=min(c.b,c.g*.66);c.r=min(c.r,c.g*1.04);return c;}
 float flattened(vec2 p){
  vec4 q=textureLod(trail,fract(p/${TRACE.toFixed(1)}),0.);
  float old=abs(q.g-noise(floor(p/${TRACE.toFixed(1)})))<.02?q.r:0.;
  vec2 d=p-carPos.xz,f=normalize(carFront.xz);vec2 l=vec2(dot(d,f),dot(d,vec2(-f.y,f.x)));
  float under=smoothstep(.35,-.1,max(abs(l.x)-2.25,abs(l.y)-.92));
  return max(old,under);
 }`
const bladeV=common+tone+wind+bloom+field+`
 attribute vec4 blade;attribute vec4 offset;
 uniform vec4 ring;uniform vec3 form;uniform float grass;
 varying vec3 vC;varying float vT;
 void main(){
  vec2 q=position.xy-.5;float r=offset.z;
  if(r>.5)q=vec2(-q.y,q.x);if(r>1.5)q=vec2(-q.y,q.x);if(r>2.5)q=vec2(-q.y,q.x);
  vec2 p=offset.xy+(q+.5)*form.x;
  float h1=fract(blade.z+offset.w*.731),h2=fract(blade.w+offset.w*.397);
  vec4 m;
  gl_Position=vec4(3.,3.,3.,1.);
  if(!plot(p,m)||m.g<.018)return;
  vec3 o=vec3(p.x,m.r+origin.y-.015,p.y);
  float d=distance((cameraPosition+lodShift),o)*grass;
  // Each blade leaves at its own distance, so nothing ends at a line.
  float in0=smoothstep(ring.x,ring.y,d+h1*(ring.y-ring.x)*.6),out0=1.-smoothstep(ring.z,ring.w,d+h2*(ring.w-ring.z)*.5);
  float k=in0*out0;if(k<.02)return;
  #ifdef BANK
  // Extend individual blades across inclines where the profile of every
  // tussock is visible against the hillside beyond it.
  float bank=smoothstep(.085,.56,dot(m.ba,m.ba));
  float over=smoothstep(.19,.62,((cameraPosition+lodShift).y-o.y)/max(1.,d));
  k*=max(bank,over*(1.-smoothstep(16.,28.,d)));
  if(k<.04)return;
  #endif
  float tuft=nz(p*1.35),field=nz(p*.21+3.),arid=nz(p*.043+vec2(2.,11.))*.6+nz(p*.19)*.4;
  float h=m.g*1.12*(1.-.32*smoothstep(.55,.8,arid))*(.44+.63*h1)*(.52+.92*tuft)*(.78+.44*field)*k*form.z;
  #ifdef TUSSOCK
  // Tufts fan out around a common crown. The older blades curl back
  // towards the ground while the youngest stand nearly vertical.
  h*=(.73+.43*blade.w)*mix(1.33,1.,smoothstep(.15,.43,m.g));
  #endif
  #ifdef BANK
  h*=.86+1.23*smoothstep(.35,.76,tuft);
  #endif
  // Taller blades form small clumps of seed heads in uncut fields.
  float ripe=smoothstep(.65,.8,field*.74+tuft*.26)*smoothstep(.15,.31,m.g);
  float seedHead=ripe*step(.81,h2);
  // Scattered buttercups below the tree line, cooler gentian drifts above.
  float blossom=step(.93,h1)*smoothstep(.4,.55,tuft)*(1.-smoothstep(.62,.72,tuft))*smoothstep(.085,.18,m.g);
  h*=1.+.41*seedHead+.24*blossom;
  #ifdef FAN
  h*=mix(.53,1.19,smoothstep(.31,.77,field*.55+tuft*.45));
  #endif
  // All these together make giants of a few. Alpine grass ends at the knee.
  float cap=.27+.30*h1;h=min(h,cap+.12*(1.-exp(-max(0.,h-cap)*4.)));
  float flat0=flattened(p);
  vec3 air=breeze(p,t);air.xy+=wake(p);
  float a=blade.y+offset.w*3.;
  vec2 lean=vec2(cos(a),sin(a))*(.22+.53*h2)+air.xy*(.14+.66*h1)*smoothstep(.02,.32,h);
  vec3 n0=vec3(m.b,sqrt(max(.05,1.-dot(m.ba,m.ba))),m.a);
  lean+=n0.xz*.57;
  #ifdef TUSSOCK
  lean+=vec2(cos(a),sin(a))*(.41-.56*blade.w);
  #endif
  if(flat0>.01){float side=sign(h2-.5);lean=mix(lean,normalize(carFront.xz+vec2(-carFront.z,carFront.x)*side*.5*h1)*2.6,flat0);h*=1.-.35*flat0;}
  float l=length(lean),s=min(1.,1./(.55+l*.75));
  vec2 c=lean*s*h;
  // Follow the plane of the bank as a gust pushes the tip uphill.
  float lift=max(0.,-dot(n0.xz,c)/n0.y);
  float y=h*(position.z-.42*min(1.3,l)*s*position.z*position.z)*mix(1.,.38,flat0);
  vec3 at=o+vec3(c.x*position.z*position.z,y+lift*position.z*position.z,c.y*position.z*position.z);
  vec3 to=normalize(cameraPosition-at),face=normalize(vec3(-sin(a),0.,cos(a))+cross(vec3(0.,1.,0.),to)*(.9*sign(dot(cross(vec3(0.,1.,0.),to),vec3(-sin(a),0.,cos(a)))+.001)));
  float w=max(form.y*(.7+.6*h2),d*.00062)*(1.-position.z*position.z*.86);
  w*=1.+(1.37*seedHead+2.35*blossom)*smoothstep(.55,.71,position.z);
  at+=face*blade.x*w;
  gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
  // Beside the picture nobody asks for its colour.
  if(max(abs(gl_Position.x),abs(gl_Position.y))>1.3*gl_Position.w+.6)return;
  vec3 bn=normalize(cross(face,vec3(c.x,h,c.y)));if(dot(bn,to)<0.)bn=-bn;
  vec3 n=normalize(n0+bn*.55);
  #ifdef TUSSOCK
  n=normalize(n+face*blade.x*.37);
  #endif
  vec4 dye=dyeAt(p);
  vec3 col=dye.rgb*mix(.51,1.28+.47*(h2-.5),smoothstep(-.05,1.,position.z))*mix(vec3(1.),vec3(1.05,1.04,.86),position.z);
  col=mix(col,vec3(.633,.513,.268),seedHead*smoothstep(.5,.83,position.z));
  vec3 petal=mix(vec3(.94,.72,.16),vec3(.38,.47,.94),smoothstep(1480.,1830.,o.y));
  col=mix(col,petal,blossom*smoothstep(.69,.87,position.z));
  // Last year's straw.
  col=mix(col,vec3(.444,.393,.249),step(.94-.12*dye.a,fract(h1*5.9+h2))*.73);
  vec3 fieldLight=daylight(o);
  float vis=dapple(o,shadeFor(o+vec3(0.,h*position.z+.03,0.),n0,fieldLight.g)),ao=mix(.56,1.,smoothstep(0.,.7,position.z+(1.-min(1.,m.g*4.))*.5));
  float nl=dot(n,sun),into=pow(max(0.,-dot(to,sun)),2.);
  float open=clamp(fieldLight.b,.4,1.);
  col*=sumLight(skyTone(n.y)*ao*open,sunTone()*vis*(sqrt(max(0.,nl))*.82*ao+.16+into*.75*position.z));
  col*=1.+.24*(air.z-.4)*position.z;
  vC=fogged(col,at,distance(cameraPosition,at));
 }`
const bladeF=`varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}`
// Strips of scanned turf, clover, seed heads and flowers (tools/blender/turf.py)
// stand among the blades and carry the meadow into the distance. The ground
// lends them its colour, so near and far are one field.
const cardV=common+tone+wind+bloom+field+`
 attribute vec4 blade;attribute vec4 offset;uniform vec4 ring;uniform vec3 form;uniform float grass;
 varying vec2 vU;varying vec3 vP,vTint,vSky,vSun,vN,vX;varying float vH,vF;
 void main(){
  vec2 q=position.xy-.5;float r=offset.z;
  if(r>.5)q=vec2(-q.y,q.x);if(r>1.5)q=vec2(-q.y,q.x);if(r>2.5)q=vec2(-q.y,q.x);
  vec2 p=offset.xy+(q+.5)*form.x;float h1=fract(blade.z+offset.w*.731),h2=fract(blade.w+offset.w*.397),h3=fract(h1*17.3+h2*5.1);
  vec4 m;gl_Position=vec4(3.,3.,3.,1.);if(!plot(p,m)||m.g<.03)return;
  float d=distance((cameraPosition+lodShift),vec3(p.x,m.r+origin.y,p.y))*grass;
  float k=smoothstep(ring.x,ring.y,d+h1*(ring.y-ring.x)*.6)*(1.-smoothstep(ring.z,ring.w,d+h2*(ring.w-ring.z)*.6));if(k<.03)return;
  float high=smoothstep(1380.,1950.,m.r+origin.y);
  #ifdef SHRUB
  // Shrubs stand where the photo is green and dark, in thickets. Above the
  // trees the alpenrose heath takes the slopes, most of all those that face
  // north and keep their damp; higher still only juniper and dwarf willow creep.
  vec3 sw=vec3(0.);vec4 seen=dyeAt(p);float lum=dot(seen.rgb,vec3(.3,.55,.15)),thick=nz(p*.075+9.)*.6+nz(p*.31+2.)*.4;
  float alt=m.r+origin.y+110.*(nz(p*.011+19.)-.5),north=smoothstep(.12,-.3,m.a);
  float rose=smoothstep(1600.,1780.,alt)*(1.-smoothstep(2150.,2290.,alt));
  float heath=rose*(.22+.4*north)*smoothstep(.45,.64,nz(p*.043+31.)*.6+nz(p*.19+5.)*.4)*smoothstep(.45,.3,lum);
  if(h3>max((.10+.9*smoothstep(.32,.23,lum))*smoothstep(.42,.62,thick),heath)*(1.-smoothstep(2250.,2400.,alt)))return;
  for(int i=0;i<4;i++){vec4 e;vec2 o=vec2(i<2?1.5:0.,i<2?0.:1.5)*(i==0||i==2?1.:-1.);if(!plot(p+o,e)||e.g<.05)return;}
  float w0=fract(h3*37.7)+.35*(nz(p*.05+60.)-.5),kind;
  // Which shrub: 0 alder, 1 alpenrose, 2 juniper, 3 willow.
  if(w0<rose*(.64+.24*north))kind=1.;
  else{float w1=fract(h3*91.3);kind=alt<1900.?(w1<.55?0.:w1<.8?3.:2.):alt<2150.?(w1<.2?0.:w1<.45?3.:2.):(w1<.35?3.:2.);}
  // Alpenrose and juniper close by are built leaf by leaf (heath.js); only
  // their far thickets are cards.
  float afar=kind==1.||kind==2.?smoothstep(68.,94.,distance((cameraPosition+lodShift),vec3(p.x,m.r+origin.y,p.y))):1.;
  if(afar<.03)return;
  #else
  // Which strip: mostly plain turf, flowers in drifts.
  vec3 sw=sward(p,high);float rich=sw.z*(1.-sw.y),wild=nz(p*.11+40.),kind=h3<.55?0.:1.;
  float fa=drift(p,0.),fb_=drift(p,1.),fc=drift(p,2.),fd=drift(p,3.),pick=fract(h3*7.7),much=.04+.31*rich;
  if(pick<.22+.3*wild)kind=2.;
  if(fract(h3*13.1)<(.06+.5*smoothstep(.5,.75,wild))*(1.-sw.y))kind=3.;
  // Yellow climbs highest, white umbels stay in the valley meadows, pink
  // bistort thins out above the trees and blue bells come in higher up.
  float alt=m.r+origin.y;much*=1.-smoothstep(2250.,2450.,alt);
  if(pick<fa*much)kind=4.;else if(pick<(fa+fb_*(1.-smoothstep(1500.,1750.,alt)))*much&&m.g>.16)kind=5.;else if(pick<(fa+fb_+fc*(1.-.5*smoothstep(1900.,2150.,alt)))*much)kind=6.;else if(pick<(fa+fb_+fc+fd*smoothstep(1400.,1800.,alt))*much)kind=7.;
  #endif
  // Broken drifts of growth at three scales. A common field drives height,
  // seed density and colour across tile boundaries and all grass LODs.
  float colony=.54*nz(p*.118+vec2(35.,7.))+.31*nz(p*.46)+.15*nz(p*1.64);
  float pasture=smoothstep(.29,.70,colony);
  float a=abs(blade.y)+offset.w*6.283;
  // A tuft curves in plan as well as in elevation. It keeps its own
  // azimuth from above, otherwise every tussock turns as the car passes.
  vec3 n0=normalize(vec3(m.b,sqrt(max(.05,1.-dot(m.ba,m.ba))),m.a));
  vec3 toEye=normalize(cameraPosition-vec3(p.x,m.r+origin.y,p.y));
  float over=smoothstep(.16,.71,dot(toEye,n0)),bank=1.-smoothstep(.59,.94,n0.y);
  vec2 to2=normalize(cameraPosition.xz-p+vec2(.0001));
  #ifdef SHRUB
  vec2 dir=vec2(cos(a),sin(a));
  // Fan three sprays around one root instead of making a hedge of crosses.
  float spray=step(blade.y,0.);
  #else
  vec2 across=vec2(-to2.y,to2.x),dir=vec2(cos(a),sin(a));
  float facing=(.06+.21*smoothstep(15.,70.,d))*(1.-.91*over);
  dir=normalize(mix(dir,across*(dot(dir,across)<0.?-1.:1.),facing));
  #endif
  float u=blade.x,v=position.z,W=form.y*(.59+.69*h2),H=.5*clamp(m.g/.21,.3,1.45)*(.62+.73*h1)*form.z;
  #ifdef SHRUB
  H=(.29+.97*h1)*mix(1.04,.8,high)*(kind<.5?mix(1.,.7,high):1.);
  // Alpenrose stands knee to waist high; above its belt all shrubs creep.
  if(kind==1.)H*=.78;
  H*=mix(1.,.6,smoothstep(2150.,2350.,alt));
  H*=mix(.76,1.15,nz(p*.87+4.));
  H*=1.-.19*spray;
  W*=mix(.78+.18*h1,.72,spray);
  // Keep the eye clear of the large cards when the photo camera
  // crosses a thicket. Shrink around the root before it passes the lens.
  float enter=smoothstep(.41,.96+.52*h1,d);
  W*=enter;H*=enter;
  #else
  if(kind>2.5)H=max(H,.27+.31*h1);
  H*=mix(1.,.71,sw.y);
  #endif
  // Measure clump width along the slope. Across a steep bank a strip
  // otherwise rises a metre at one end and shears all its stems sideways.
  float grade=dot(dir,n0.xz)/max(.25,n0.y);
  // Long diagonals of aligned grass on a hillside read as stripes.
  // Align some sprays along a contour, with upright shoots above them.
  vec2 contour=normalize(vec2(-n0.z,n0.x)+vec2(.0001));
  float turn=bank*(.04+.13*h2)*smoothstep(.28,.92,abs(grade));
  dir=normalize(mix(dir,contour*sign(dot(dir,contour)),turn));
  grade=dot(dir,n0.xz)/max(.25,n0.y);
  W*=inversesqrt(1.+grade*grade)*mix(1.,.51+.21*h1,bank);
  #ifndef SHRUB
  float middle=smoothstep(8.,34.,d);
  float bare=(1.-pasture)*middle;
  float edgeOn=1.-smoothstep(.04,.27,abs(dot(n0,toEye)));
  W*=mix(1.,.55+.18*h1,middle)*mix(1.,.75,edgeOn)*mix(1.,.67,bank);
  // A low strip from the atlas contains plenty of air over short grass.
  // Limit its aspect ratio on slopes so it reads as stems, not brush lines.
  W=min(W,H*mix(1.02,.58,bank)+.086);
  H*=mix(.74,1.29,pasture)*mix(1.,1.16,bank)*mix(1.,1.08,edgeOn);
  H*=1.-bare*.33*smoothstep(.34,.91,h3);
  float local=1.-smoothstep(3.,11.,d);
  W*=mix(1.-.38*over,.43+.14*h3,local);
  H*=mix(1.-.24*over,kind<2.5?.71:.92,local);
  #endif
  vec2 crosswise=vec2(-dir.y,dir.x);
  float sweep=(h3-.5)*1.13;
  vec2 span=dir*u+crosswise*sweep*abs(u);
  vec2 g=p+span*W;vec4 e;
  // Stop a strip at the last patch of soil. Pulling one vertex down
  // to a pavement or a lower bank stretches the entire leaf texture.
  if(!plot(g,e)||e.g<.012){g=p;e=m;}
  float rise=-dot(span,n0.xz)*W/max(.25,n0.y),reach=.12+min(.21,W*.55);
  if(abs(e.r-m.r-rise)>reach){g=p;e=m;}
  float stand=smoothstep(.0,.6,e.g/m.g),flat0=flattened(g);
  #ifndef SHRUB
  H*=mix(1.,.76+.4*h2,bank);
  #else
  W*=mix(.66,1.,pasture)*mix(1.,.76,bank);
  W*=mix(.69,1.,smoothstep(7.,23.,d));
  H*=mix(.84,1.47,pasture)*(1.+.45*bank);
  if(kind==2.){W*=.72;H*=1.33;}
  W*=afar;H*=afar;
  #endif
  H*=k*stand*mix(.5,1.,smoothstep(.55,.8,n0.y))*(1.-.75*flat0);
  // Stems turn upright as they emerge. Tilting the whole spray away
  // from the eye on steep ground exposed parallel bands of vegetation.
  vec3 up=normalize(mix(vec3(0.,1.,0.),n0,.23+.17*h1)),air=breeze(g,t);air.xy+=wake(g);
  vec2 fan=dir*(u*.43+.39*(h2-.5))+crosswise*(.65+.65*h1)*sign(h3-.5);
  up.xz+=over*(fan-.36*to2)*(.89-.68*bank);
  // Keep the shoots upright on banks with a small windward bias.
  up=mix(up,vec3(.11*(h3-.5),1.,.18*(h1-.5)),.64*bank);
  up=normalize(up);
  vec3 o=vec3(g.x,e.r+origin.y-.012-.03*(1.-stand)-.041*H,g.y);
  vP=o+up*H*.91*v+vec3(air.x,0.,air.y)*v*v*H*(.11+.17*h1)+vec3(dir.y,0.,-dir.x)*(h2-.5)*.5*H*v;
  vP.y+=clamp(-dot(n0.xz,vP.xz-o.xz)/max(.33,n0.y),0.,.06+.4*H);
  // Vary the two tips of even a distant quad independently.
  vP.y+=v*H*u*.19*(h1-.5);
  #ifdef SHRUB
  vec2 outDir=vec2(dir.y,-dir.x);
  vP.xz+=outDir*H*(.07+.24*spray)*v;
  vP.y-=H*(.08+.16*h2)*abs(u)*v;
  // Seen from above, three upright sprays make a cross. There they lie out
  // from the root instead, tips raised, and close into a dome.
  float top=smoothstep(.3,.85,over)*(.75+.25*spray);
  vec2 lie=dir*u*W*1.25+outDir*H*(v-.3)*1.15;
  vP=mix(vP,o+vec3(lie.x,H*(.22+.45*v-.12*abs(u))-dot(n0.xz,lie)/max(.33,n0.y),lie.y),top);
  #else
  vP.y+=v*H*(u*(h3-.5)*.53-abs(u)*.135);
  #endif
  gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
  // The strip above in the picture must not show at the top.
  vU=vec2((h1>.5?u:-u)*.49+.5,mix(.998,.09,v));vU=(vU+vec2(mod(kind,2.),floor(kind*.5)))*vec2(.5,ROWS);
  vX=vec3(dir.x,0.,dir.y)*(h1>.5?1.:-1.);vN=n0;vH=v*H;vF=d;
  vX.xz+=crosswise*sweep*u*(h1>.5?1.:-1.);
  vec4 dye=dyeAt(p);vTint=dye.rgb*(.996+.38*(h2-.5));
  vTint=mix(vTint,vec3(dot(vTint,vec3(.3,.55,.15)))*vec3(1.18,1.02,.69),(.18+.43*dye.a)*h3);
  vTint*=mix(vec3(1.09,1.002,.86),vec3(.88,.97,1.06),pasture);
  vec3 fieldLight=daylight(o);
  float open=clamp(fieldLight.b,.4,1.);
  vSky=skyTone(n0.y)*open;vSun=sunTone()*dapple(o,shadeFor(o+n0*.12,n0,fieldLight.g));
  vSun*=1.+.3*(air.z-.4)*v;vSky*=1.+.14*(air.z-.4)*v;
 }`
const cardF=common+tone+`
 uniform sampler2D turf,turfN,shrub,shrubN;varying vec2 vU;
 #ifdef SHRUB
 #define turf shrub
 #define turfN shrubN
 #endif
varying vec3 vP,vTint,vSky,vSun,vN,vX;varying float vH,vF;
 void main(){
  vec4 c=texture2D(turf,vU,-.4);vec2 px=vU*vec2(2048.,512./ROWS);float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.4);
  float a=c.a*(1.+.3*level);
  // Blend the edges of the scanned root mat into the live blades.
  // Otherwise its straight cut is visible from above on a steep slope.
  vec2 edge=abs(fract(vU*vec2(2.,1./ROWS))-.5);
  a*=1.-smoothstep(.356,.493,max(edge.x,edge.y));
  #ifndef SHRUB
  // The actual blades take over at walking distance. Retain taller
  // blossom and seed heads above them without revealing the cut base.
  float tip=smoothstep(.088,.209,vH);
  a*=smoothstep(2.4,6.8,vF)*mix(smoothstep(6.7,11.8,vF),1.,tip*.83);
  #endif
  float solid=sat((a-.42)/max(fwidth(a),.12)+.5);
  if(a<.18||solid<max(.04,coverageCut))discard;
  vec3 m=texture2D(turfN,vU).rgb,to=normalize(cameraPosition-vP),face=normalize(cross(vX,vec3(0.,1.,0.)));if(dot(face,to)<0.)face=-face;
  vec2 q=m.xy*2.-1.;vec3 n=normalize(vX*q.x+vec3(0.,1.,0.)*q.y+face*sqrt(max(.05,1.-dot(q,q))));
  // Blades take the colour of the field; petals keep their own.
  vec3 ratio=c.rgb/vec3(.23,.249,.122);float grey=dot(ratio,vec3(.31,.52,.17));
  float petal=smoothstep(.35,.7,m.z);
  #ifdef SHRUB
  // Leaf clusters shade the inside and the roots of each bush.
  // Keep the normal from the scanned spray down to individual leaves.
  vec3 base=mix(c.rgb*mix(vec3(.97,.945,1.14),vTint*vec3(3.6,3.26,5.1),.43),c.rgb*.95,petal);
  vec2 branch=vP.xz*4.5+vec2(.73,.41)*vP.y*6.;
  float exposed=smoothstep(.04,.77,vH+.24*(fb(branch)-.5));
  // A knee-high alpenrose is all sunlit top, not the shaded foot of a bush.
  if(vU.x>.5&&vU.y<ROWS)exposed=.45+.55*exposed;
  base*=mix(.48,1.17,exposed)*(.78+.42*fb(branch*2.7));
  base=mix(base,vec3(.39,.397,.179),.09*exposed);
  // Alpenrose in bloom. Its flower heads are small and a mipmap soon melts
  // them into the leaves, so read their share of the card and keep the pink.
  if(vU.x>.5&&vU.y<ROWS){
   // Its own leaves are so dark that a bush in shade reads as a hole.
   base*=1.5;
   float flower=smoothstep(.06,.42,m.z)*smoothstep(.28,.62,exposed);
   base=mix(base,vec3(.66,.22,.37)*(.82+.36*fb(branch*5.1)),flower*.85);
  }
  #else
  vec3 base=mix(vTint*mix(vec3(grey),ratio,.5),c.rgb*.97,petal);
  // Blend mipped root mats into the ground in the distance.
  base=mix(base,vTint,(1.-petal)*smoothstep(17.,77.,vF)*.46);
  #endif
  #ifdef SHRUB
  n=normalize(mix(vN,n,.89));
  #else
  n=normalize(mix(vN,n,mix(.69,.37,smoothstep(10.,60.,vF))));
  #endif
  float ao=mix(mix(.70,1.,smoothstep(.0,.12,vH)),.92,smoothstep(25.,90.,vF)),nl=dot(n,sun),into=pow(max(0.,-dot(to,sun)),3.);
  float front=max(0.,nl),through=(.10+.55*into)*smoothstep(.02,.16,vH);
  // Thin petals transmit their own pigment when seen against the sun.
  base*=1.+petal*vec3(.12,.08,.105)*(.42+.58*into);
  vec3 col=base*sumLight(vSky*ao,vSun*ao*sqrt(vec3(front)*.86+vec3(1.05,1.12,.45)*through));
  gl_FragColor=vec4(fogged(col,vP,distance(cameraPosition,vP)),leafCoverage(solid));
 }`
const LODS=[
 // size of a tile, blades in it, segments, half width, height factor, rings
 {size:1.5,count:576,seg:3,width:.0041,tall:.85,ring:[-2,-1,7,13]}
]
const CARDS=[
 // size of a tile, strips in it, half width, height factor, rings
 {size:3,count:196,width:.40,tall:1,ring:[-2,-1,13,21]},
 {size:6,count:169,width:.56,tall:1.03,ring:[12,19,40,56]},
 {size:14,count:196,width:.86,tall:1.1,ring:[36,52,80,108]},
 {size:9,count:64,width:.95,tall:1,ring:[-2,-1,120,168],shrub:true}
]
function tileGeometry(count,seg,rnd,tuft=1){
 const pos=[],blade=[],index=[]
 // Jittered grid: even cover without rows.
 const n=Math.ceil(Math.sqrt(count))
 for(let i=0;i<n*n;i++){
  const u=(i%n+rnd())/n,v=((i/n|0)+rnd())/n
  for(let b=0;b<tuft;b++){
   const x=tuft===1?u:u+(rnd()-.5)*.019,z=tuft===1?v:v+(rnd()-.5)*.019
   const a=rnd()*6.283,h1=rnd(),h2=rnd(),k=pos.length/3
   for(let j=0;j<seg;j++)for(const s of [-1,1]){pos.push(x,z,j/seg);blade.push(s,a,h1,h2)}
   pos.push(x,z,1);blade.push(0,a,h1,h2)
   for(let j=0;j<seg-1;j++)index.push(k+2*j,k+2*j+1,k+2*j+2,k+2*j+2,k+2*j+1,k+2*j+3)
   index.push(k+2*seg-2,k+2*seg-1,k+2*seg)
  }
 }
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('blade',new T.Float32BufferAttribute(blade,4));g.setIndex(index);return g
}
function cardGeometry(count,rnd,pair=1){
 const pos=[],blade=[],index=[],n=Math.ceil(Math.sqrt(count))
 for(let i=0;i<n*n;i++){
  const x=(i%n+rnd())/n,z=((i/n|0)+rnd())/n,a=rnd()*6.283,h1=rnd(),h2=rnd()
  for(let j=0;j<pair;j++){const k=pos.length/3
   for(const u of [-1,0,1])for(const v of [0,1]){pos.push(x,z,v);blade.push(u,(a+j*1.18)*(j===2?-1:1),h1,h2)}
   index.push(k,k+2,k+1,k+1,k+2,k+3,k+2,k+4,k+3,k+3,k+4,k+5)}
 }
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('blade',new T.Float32BufferAttribute(blade,4));g.setIndex(index);return g
}
export const meadow={
 prepare(stage){
  const type=T.HalfFloatType,make=(n,wrap)=>new T.WebGLRenderTarget(n,n,{count:wrap?1:2,type,depthBuffer:!wrap,minFilter:T.LinearFilter,magFilter:T.LinearFilter,wrapS:wrap?T.RepeatWrapping:T.ClampToEdgeWrapping,wrapT:wrap?T.RepeatWrapping:T.ClampToEdgeWrapping})
  this.map=make(TEXELS,false);this.trace=make(1024,true)
  tones(stage);stage.u.trail={value:this.trace.texture};stage.u.ground={value:this.map.textures[0]};stage.u.dyes={value:this.map.textures[1]};stage.u.origin={value:new T.Vector3(1e6,0,0)}
 },
 // Rasterise paving into the same height map as the verges. Its surface
 // remains the ground for the surrounding roots but nothing grows through it.
 exclude(g){
  const m=new T.Mesh(g,this.paving)
  m.renderOrder=2;m.frustumCulled=false;this.scene.add(m)
  this.tiles.push({m,c:g.boundingSphere.center,r:g.boundingSphere.radius})
 },
 build(stage,tiles){
  const u=stage.u,{renderer}=stage;let s=91;const rnd=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296
  // The map, drawn from above.
  const scene=this.scene=new T.Scene(),mat=new T.ShaderMaterial({uniforms:u,vertexShader:mapV,fragmentShader:mapF,side:T.DoubleSide,blending:T.NoBlending});scene.matrixWorldAutoUpdate=false
  this.paving=new T.ShaderMaterial({uniforms:u,vertexShader:mapV,side:T.DoubleSide,depthTest:false,
   fragmentShader:`layout(location=1) out highp vec4 dye;
    uniform vec3 origin;varying vec3 vP;
    void main(){gl_FragColor=vec4(vP.y-origin.y,-.67,0.,0.);dye=vec4(.25,.28,.14,0.);}`})
  this.bank=new T.ShaderMaterial({uniforms:u,vertexShader:mapV,fragmentShader:bankF,side:T.DoubleSide,blending:T.NoBlending});this.banked=0
  this.tiles=tiles.map(({geometry:g})=>{const m=new T.Mesh(g,mat);m.frustumCulled=false;scene.add(m);return {m,c:g.boundingSphere.center,r:g.boundingSphere.radius}})
  // Where wheels have been. World space, repeats every 256 m, each square signed.
  const quad=new T.BufferGeometry();quad.setAttribute('position',new T.BufferAttribute(new Float32Array(3*6*64),3));quad.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*6*64),2))
  this.tracks=new T.Mesh(quad,new T.ShaderMaterial({depthTest:false,depthWrite:false,blending:T.NoBlending,side:T.DoubleSide,
   vertexShader:'varying vec2 k;void main(){k=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 k;void main(){gl_FragColor=vec4(k,0.,1.);}'}))
  this.tracks.frustumCulled=false;this.trackScene=new T.Scene();this.trackScene.add(this.tracks);this.queue=[];this.last=null
  renderer.setRenderTarget(this.trace);renderer.setClearColor(0,1);renderer.clear();renderer.setRenderTarget(null)
  const uniforms=l=>({...u,ring:{value:new T.Vector4(...l.ring)},form:{value:new T.Vector3(l.size,l.width,l.tall)}})
  this.layers=LODS.map(l=>({l,g:tileGeometry(l.count,l.seg,rnd),mat:new T.ShaderMaterial({uniforms:uniforms(l),vertexShader:bladeV,fragmentShader:bladeF,side:T.DoubleSide})}))
  for(const l of CARDS)this.layers.push({l,g:cardGeometry(l.count,rnd,l.shrub?3:1),mat:new T.ShaderMaterial({uniforms:uniforms(l),vertexShader:cardV,fragmentShader:cardF,defines:l.shrub?{SHRUB:1,ROWS:.5}:{ROWS:.25},side:T.DoubleSide,alphaToCoverage:true})})
  const bank={size:2.5,count:400,width:.0085,tall:1.28,ring:[4,9,21,32]}
  this.layers.push({l:bank,g:tileGeometry(bank.count,2,rand(32)),mat:new T.ShaderMaterial({
   uniforms:uniforms(bank),defines:{BANK:1},vertexShader:bladeV,fragmentShader:bladeF,side:T.DoubleSide
  })})
  const clumps={size:1.125,count:81,width:.0038,tall:1,ring:[-2,-1,4.7,8.5]}
  this.layers.push({l:clumps,g:tileGeometry(clumps.count,3,rand(701),7),mat:new T.ShaderMaterial({
   uniforms:uniforms(clumps),defines:{TUSSOCK:1},vertexShader:bladeV,fragmentShader:bladeF,side:T.DoubleSide
  })})
  // Irregular fans around shared roots replace the wide scanned strips
  // under the camera. Two segments keep their tips above inclined ground.
  const fans={size:2.4,count:49,seg:2,width:.0058,tall:1.41,ring:[-2,-1,9,16]}
  this.layers.push({l:fans,g:tileGeometry(fans.count,2,rand(184),8),mat:new T.ShaderMaterial({
   uniforms:uniforms(fans),defines:{TUSSOCK:1,FAN:1},vertexShader:bladeV,fragmentShader:bladeF,side:T.DoubleSide
  })})
  const herbs={size:4.5,width:1,tall:1,ring:[-2,-1,12,23]}
  this.layers.push({l:herbs,g:rosettes(rnd),mat:new T.ShaderMaterial({uniforms:uniforms(herbs),vertexShader:common+wind+grainy+field+habitat+leavesVertex,fragmentShader:leavesFragment,side:T.DoubleSide})})
  const fireweed={size:4,width:1,tall:1,willow:true,ring:[-2,-1,21,35]}
  this.layers.push({l:fireweed,g:willowherb(rand(708)),mat:new T.ShaderMaterial({uniforms:uniforms(fireweed),vertexShader:common+wind+grainy+field+habitat+herbVertex,fragmentShader:herbFragment,side:T.DoubleSide})})
  const {rows,seeds,shader}=planting(this.layers,CELLS)
  this.rows=rows
  // One-metre cells of maximum growth, slope and terrain height range.
  // Read every ground texel, including narrow strips between road and walk.
  this.few=new T.WebGLRenderTarget(CELLS,rows,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const full=new T.BufferGeometry();full.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
  const sum=new T.Mesh(full,new T.ShaderMaterial({uniforms:{...u,seed:{value:seeds}},depthTest:false,depthWrite:false,blending:T.NoBlending,vertexShader:'void main(){gl_Position=vec4(position,1.);}',
   fragmentShader:`
    ${plot}
    ${shader}
    void main(){
      ivec2 cell=ivec2(gl_FragCoord.xy);
      if(cell.y>=${CELLS}){
        gl_FragColor=sites((cell.y-${CELLS})*${CELLS}+cell.x);
        return;
      }
      ivec2 start=ivec2(gl_FragCoord.xy)*${TEXELS/CELLS};
      float growth=0.,slope=0.,lo=1.e4,hi=-1.e4;
      for(int i=0;i<${TEXELS/CELLS};i++)for(int j=0;j<${TEXELS/CELLS};j++){
        vec4 m=texelFetch(ground,start+ivec2(i,j),0);
        growth=max(growth,m.g);
        slope=max(slope,dot(m.ba,m.ba));
        lo=min(lo,m.r);hi=max(hi,m.r);
      }
      gl_FragColor=vec4(growth*2.,slope,(floor(lo)+128.)/255.,(ceil(hi)+128.)/255.);
    }`}))
  sum.frustumCulled=false;this.sum=new T.Scene();this.sum.add(sum)
  for(const x of this.layers){
   x.l.threshold=Math.floor(510*(x.l===fireweed ? .123 : x.l===herbs ? .092 : CARDS.includes(x.l) ? .03 : .018))
   x.l.bank=x.l===bank
   // Keep the roots, tips and seed positions fixed across both meshes.
   // Distant clusters need fewer intermediate vertices along the bend.
   if(x.mat.vertexShader===bladeV){
    const g=new T.InstancedBufferGeometry(),ids=[],seg=x.l.seg|| (x.l.bank?2:3)
    for(const key of ['position','blade'])g.setAttribute(key,x.g.attributes[key])
    for(let i=0;i<g.attributes.position.count;i+=seg*2+1){
     if(seg===3)ids.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+6)
     else ids.push(i,i+1,i+4)
    }
    g.setIndex(ids)
    x.bands=[x,{g}]
    if(seg===3){
     // Subpixel blades in the fade keep the exact tip and both roots.
     // The missing two bend vertices never move the edge of a cluster.
     const tip=new T.InstancedBufferGeometry(),outline=[]
     for(const key of ['position','blade'])tip.setAttribute(key,x.g.attributes[key])
     for(let i=0;i<g.attributes.position.count;i+=7)outline.push(i,i+1,i+6)
     tip.setIndex(outline);x.bands.push({g:tip})
    }
   }
   // Past the bend of a blade, the silhouette and tip survive on a
   // single quad. Keep all roots, random seeds and habitat tests.
   if(x.mat.vertexShader===cardV){
    const g=new T.InstancedBufferGeometry(),ids=[]
    for(const key of ['position','blade'])g.setAttribute(key,x.g.attributes[key])
    for(let i=0;i<g.attributes.position.count;i+=6)ids.push(i,i+4,i+1,i+1,i+4,i+5)
    g.setIndex(ids);x.bands=[x,{g}]
   }
   for(const p of x.parts||x.bands||[x]){
    p.a=new T.InstancedBufferAttribute(new Float32Array(4*1400),4).setUsage(T.DynamicDrawUsage)
    p.g.setAttribute('offset',p.a)
    p.g.instanceCount=0
    p.mesh=new T.Mesh(p.g,x.mat)
    p.mesh.frustumCulled=false;p.mesh.renderOrder=5;p.mesh.userData.meadow=true
    stage.scene.add(p.mesh)
   }
  }
  this.stage=stage;stage.meadow=this;this.frustum=new T.Frustum();this.m=new T.Matrix4();this.sphere=new T.Sphere();this.dir=new T.Vector3();this.dummy=new T.Camera()
  stage.world.press=(x,z,yaw,w=.3,l=.5,k=1)=>this.queue.length<60&&this.queue.push([x,z,yaw,w,l,k])
  ;(stage.alive||=[]).push((dt,c)=>this.update(c))
 },
 update(c){
  const {stage,dir}=this,{camera,renderer,world,u}=stage,o=u.origin.value,cam=stage.eye
  camera.updateMatrixWorld();camera.getWorldDirection(dir);const f=Math.hypot(dir.x,dir.z)||1,ahead=68
  const cx=cam.x+dir.x/f*ahead,cz=cam.z+dir.z/f*ahead
  const seen=stage.ortho?.count||0
  if((cx-o.x)**2+(cz-o.z)**2>49||seen!==this.seen&&!stage.ortho.missing){
   if(seen!==this.seen)this.grown=null
   this.seen=seen
   const px=WINDOW/TEXELS;o.set(Math.round(cx/px)*px,cam.y,Math.round(cz/px)*px)
   for(const g of (stage.banks||[]).slice(this.banked)){const m=new T.Mesh(g,this.bank);m.frustumCulled=false;m.updateMatrixWorld();this.scene.add(m);this.tiles.push({m,c:g.boundingSphere.center,r:g.boundingSphere.radius});this.banked++}
   for(const t of this.tiles)t.m.visible=Math.abs(t.c.x-o.x)<t.r+WINDOW/2&&Math.abs(t.c.z-o.z)<t.r+WINDOW/2
   renderer.setRenderTarget(this.map);renderer.setClearColor(0,0);renderer.render(this.scene,this.dummy);renderer.setRenderTarget(this.few);renderer.render(this.sum,this.dummy);renderer.setRenderTarget(null)
   const x=o.x-WINDOW/2,y=o.y,z=o.z-WINDOW/2,revision=this.revision=(this.revision||0)+1
   this.planted=renderer.readRenderTargetPixelsAsync(this.few,0,0,CELLS,this.rows,new Uint8Array(CELLS*this.rows*4)).then(a=>{
    if(revision===this.revision)this.grown={x,y,z,a,revision}
   }).catch(()=>{})
  }
  // Wheels off the tarmac leave a trail.
  const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
  if(c.away&&!(c.hop>.05)&&Math.abs(c.u)+Math.abs(c.v||0)>.4){
   const step=this.last?Math.min(3,Math.hypot(c.x-this.last[0],c.z-this.last[1])):0
   for(const [a,b] of [[1.3,-.78],[1.3,.78],[-1.2,-.78],[-1.2,.78]])world.press(c.x+cs*a-sn*b-cs*step*.5*Math.sign(c.u||1),c.z+sn*a+cs*b-sn*step*.5*Math.sign(c.u||1),c.yaw,.2,.3+step*.5)
  }
  this.last=[c.x,c.z]
  this.trail?.(c)
  if(this.queue.length)this.draw()
  this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix,this.m.copy(camera.matrixWorld).invert()))
  const thin=u.grass.value
  for(const layer of this.layers){
   const {l,parts}=layer
   const far=l.ring[3]/thin,near=Math.max(0,l.ring[0]/thin),s=l.size
   // Actual blades are rooted inside a square. Do not send the whole
   // patch to the GPU if even the nearest corner is beyond the fade.
   const blades=layer.g.attributes.blade&&layer.mat.vertexShader===bladeV
   const r=s*.71+(blades?.05:1)
   const batches=parts||layer.bands||[layer]
   const detail=(l.shrub?28:blades?(l.bank?14:4.5):12)*Math.max(.7,Math.min(1.42,camera.projectionMatrix.elements[5]*stage.optics.main.height/2100))
   for(const b of batches)b.count=0
   for(let i=Math.floor((cam.x-far)/s);i<=(cam.x+far)/s;i++)for(let j=Math.floor((cam.z-far)/s);j<=(cam.z+far)/s;j++){
    const x=(i+.5)*s,z=(j+.5)*s,dx=x-cam.x,dz=z-cam.z,d=Math.sqrt(dx*dx+dz*dz)
    if(d>far+r||d<near-r)continue
    if(d>far-s){
     const extent=s*.5+(blades?.035:1)
     const x0=Math.max(0,Math.abs(dx)-extent),z0=Math.max(0,Math.abs(dz)-extent)
     if(x0*x0+z0*z0>far*far)continue
    }
    const y=this.height(i,j,s,x,z);if(y===null)continue
    this.sphere.center.set(x,y,z);this.sphere.radius=r+s*.35+1;if(!this.frustum.intersectsSphere(this.sphere))continue
    if(!this.grows(x-s/2,z-s/2,s,l.threshold,l.bank,cam.y,Math.max(0,d-r)*thin))continue
    const h=Math.imul(i*73856093^j*19349663,83492791)>>>0
    const fading=batches.length===3&&d*thin>Math.max(l.ring[2],detail+2.25)+r
    const mask=parts?stems(layer,i,j,this.grown,CELLS):fading?4:layer.bands&&d*thin>detail+r?2:1
    for(let k=0;k<batches.length;k++){
     if(!(mask&(1<<k)))continue
     const b=batches[k]
     if(b.count>=b.a.count)continue
     b.a.setXYZW(b.count++,i*s,j*s,h&3,(h>>>8&1023)/1024)
    }
   }
   for(const {a,g,mesh,count} of batches){
    g.instanceCount=count;mesh.visible=count>0
    if(!count)continue
    a.clearUpdateRanges();a.addUpdateRange(0,count*4);a.needsUpdate=true
   }
  }
 },
 /** The ground is sampled bilinearly by each plant. Include a half
  * texel all around, plus each tuft's small scatter outside its tile.
  * Leaving a map or waiting for the first readback must stay conservative. */
 grows(x,z,s,threshold,bank,eye,dist){
  const g=this.grown
  if(!g)return true
  const apron=.15
  const a=Math.floor(x-apron-g.x),b=Math.floor(x+s+apron-g.x)
  const d=Math.floor(z-apron-g.z),e=Math.floor(z+s+apron-g.z)
  if(a<0||d<0||b>=CELLS||e>=CELLS)return true
  const pixels=g.a
  let dense=false,steep=false
  for(let j=d;j<=e;j++){
   const end=4*(j*CELLS+b)
   for(let p=4*(j*CELLS+a);p<=end;p+=4){
    if(!bank){
     if(pixels[p]>=threshold)return true
     continue
    }
    dense ||=pixels[p]>=threshold
    steep ||=pixels[p+1]>=20||pixels[p+2]===0||g.y+pixels[p+2]-128<eye+.27-.19*dist
    if(dense&&steep)return true
   }
  }
  return false
 },
 /** Height in the middle of a tile, remembered. null: nothing can grow. */
 height(i,j,s,x,z){
  const seen=(this.heights||=new Map()),k=s*1e8+(i+5000)*1e4+(j+5000);let y=seen.get(k)
  if(y===undefined){if(seen.size>30000)seen.clear();y=this.stage.world.land(x,z);seen.set(k,y=y<-1e3?null:y)}
  return y
 },
 draw(){
  const {renderer}=this.stage,g=this.tracks.geometry,p=g.attributes.position.array,uv=g.attributes.uv.array;let n=0
  const sign=(x,z)=>{const a=Math.floor(x/TRACE),b=Math.floor(z/TRACE);return this.noise(a,b)}
  for(const [x,z,yaw,w,l,k] of this.queue){
   const cs=Math.cos(yaw),sn=Math.sin(yaw),wrap=v=>(v/TRACE-Math.floor(v/TRACE))*2-1,X=wrap(x),Z=wrap(z),id=sign(x,z)
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p[n*3]=X+(cs*a*l-sn*b*w)*2/TRACE;p[n*3+1]=Z+(sn*a*l+cs*b*w)*2/TRACE;uv[n*2]=k;uv[n*2+1]=id;n++}
  }
  g.setDrawRange(0,n);g.attributes.position.needsUpdate=g.attributes.uv.needsUpdate=true;this.queue.length=0
  const auto=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(this.trace);renderer.render(this.trackScene,this.dummy);renderer.setRenderTarget(null);renderer.autoClear=auto
 },
 /** The same hash as noise() in the shaders. */
 noise(x,y){
  const fr=v=>v-Math.floor(v),f=Math.fround;let a=fr(f(x*.1031)),b=fr(f(y*.1031)),c=a
  const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fr((a+b)*c)
 }
}
