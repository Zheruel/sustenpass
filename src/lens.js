import * as T from 'three'

// A camera in front of the picture: the thin lens and its iris, what bright
// points do at the edges of the blades, and what glass and film add. Sizes are
// physical: a 36 by 24 mm frame, focal length in millimetres, f-stops.
const FRAME=24
/** Radius of the blur of a far point, as part of the height of the picture,
 * for a lens focused at a distance in metres. */
export const blur=(mm,stop,distance)=>stop?mm*mm/(2*stop*Math.max(.2,distance*1000-mm)*FRAME):0
/** Exposure value of sunlit ground, at ISO 100. Tunnels are nine stops darker. */
export const DAYLIGHT=14.6
/** What a camera would have to do for a well exposed picture. */
export function exposure(stop,seconds,scene=DAYLIGHT){
 const set=Math.log2((stop||16)**2/(seconds||1/1000)),iso=100*2**(set-scene)
 // Too much light even for the slowest film: a grey filter takes it away.
 return iso<80?{iso:100,filter:Math.round(Math.log2(100/iso))}:{iso:Math.round(iso/(iso>800?100:iso>200?20:10))*(iso>800?100:iso>200?20:10),filter:0}
}
/** Grain grows with the square root of the speed of the film. */
export const grainOf=iso=>Math.min(3.4,.62*Math.sqrt(Math.max(64,iso)/100))
const BLADES=8
const iris=`
// Eight blades, straight when stopped down and nearly a circle wide open.
vec2 aperture(float r,float turn){
  float half_=3.14159265/${BLADES}.,edge=cos(half_)/cos(mod(turn,2.*half_)-half_);
  return vec2(cos(turn+.21),sin(turn+.21))*r*mix(1.,edge,iris.x);
}`
const lensOf=`
uniform vec2 focus;
uniform vec4 iris;
// Circle of confusion in parts of the height: far positive, near negative.
float circle(float logz){return clamp(focus.y*(1.-focus.x*exp2(-logz)),-.045,.045);}`
/** The fastest thing in every tile of the picture, then in the nine around it. */
const fastest=`
layout(location=0) out vec4 most;
uniform sampler2D travel;
uniform vec2 sweepTexel,pixel;
uniform float shutter,grain;
in vec2 vScreen;
void main(){
  vec2 v=vec2(0.);float m=0.;
  for(int x=0;x<8;x++)for(int y=0;y<8;y++){
    vec3 e=texture(travel,vScreen+sweepTexel*((vec2(x,y)+.5)/8.-.5)).xyz;
    // Turning wheels stay inside the car.
    if(e.z>.8)continue;
    vec2 g=e.xy*shutter,q=g/pixel;float d=dot(q,q);if(d>m){m=d;v=g;}
  }
  m=sqrt(m);most=vec4(v*min(1.,64.*grain/max(m,.001)),0.,1.);
}`
const around=`
layout(location=0) out vec4 most;
uniform sampler2D swept;
uniform vec2 sweepTexel,pixel;
in vec2 vScreen;
void main(){
  vec2 v=vec2(0.);float m=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=texture(swept,vScreen+sweepTexel*vec2(x,y)).xy,q=g/pixel;float d=dot(q,q);if(d>m){m=d;v=g;}}
  most=vec4(v,0.,1.);
}`
/** What an open shutter sees. Things that pass in front spread over what stands
 * still behind them, and what they cover shows through where they were not. */
export const smear=`
uniform sampler2D swept;
uniform vec2 sweepTexel;
// Something else in front, not the same slope a little closer.
float nearer(float a,float b){float z=exp2(b);return smoothstep(.25,.9,(z-exp2(a))/max(1.,z*.012));}
vec3 smear(vec2 at,vec4 mine,float most,float noise){
  vec3 go=textureLod(travel,at,0.).xyz;vec2 V=go.xy*shutter;
  float own=length(V/pixel);
  // What stands here and what lies behind it, along its own way.
  vec3 back=mine.rgb;
  if(own>.75){
    V*=min(1.,64.*grain/own);own=min(own,64.*grain);
    float taps=clamp(ceil(own*.5),3.,most),a=.25;back*=.25;
    for(float i=0.;i<taps;i++){
      vec2 q=at+V*((i+noise)/taps-.5);
      if(any(greaterThan(abs(q-.5),vec2(.5))))continue;
      vec4 s=textureLod(image,q,0.);
      float k=(1.-nearer(s.a,mine.a))*(1.-smoothstep(.05,.18,abs(textureLod(travel,q,0.).z-go.z)));
      back+=min(s.rgb*s.rgb,vec3(49.))*k;a+=k;
    }
    back/=a;
  }
  // What passes in front, along the way of the fastest thing near by.
  vec2 N=textureLod(swept,at+sweepTexel*(noise-.5)*.5,0.).xy;
  float reach=length(N/pixel);
  if(reach<.75)return back;
  vec3 front=vec3(0.);float b=0.,cover=0.,taps=clamp(ceil(reach*.5),4.,most),stride=reach/taps;
  for(float i=0.;i<taps;i++){
    float t=(i+noise)/taps-.5,d=abs(t)*reach;
    vec2 q=at+N*t;
    if(any(greaterThan(abs(q-.5),vec2(.5))))continue;
    vec4 s=textureLod(image,q,0.);
    float closer=nearer(s.a,mine.a);if(closer<=0.)continue;
    vec3 there=textureLod(travel,q,0.).xyz;
    float its=min(length(there.xy*shutter/pixel),64.*grain)*.5*step(there.z,.8);
    float k=closer*clamp(its-d+.5,0.,1.);
    front+=min(s.rgb*s.rgb,vec3(49.))*k;b+=k;cover+=k*stride/max(2.*its,stride);
  }
  return b>0.?mix(back,front/b,min(1.,cover)):back;
}`
/** Half size: the picture in light, already moved by the shutter, and its circle. */
const gatherLight=`
layout(location=0) out vec4 light;
uniform sampler2D image,travel;
uniform vec2 pixel,halfTexel;
uniform float shutter,grain;
in vec2 vScreen;
${lensOf}
${smear}
void main(){
  vec4 sum=vec4(0.);float w=0.,tall=halfTexel.y;
  // Of four pixels, keep to the surface nearest to the lens.
  float near=1e9;
  for(int i=0;i<4;i++)near=min(near,texture(image,vScreen+pixel*(vec2(i&1,i>>1)-.5)).a);
  for(int i=0;i<4;i++){
    vec4 c=texture(image,vScreen+pixel*(vec2(i&1,i>>1)-.5));
    float k=1.-smoothstep(.02,.2,c.a-near);sum+=vec4(min(c.rgb*c.rgb,vec3(49.)),c.a)*k;w+=k;
  }
  sum/=w;
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  sum.rgb=smear(vScreen,sum,6.,n);
  light=vec4(sum.rgb,circle(sum.a)/tall);
}`
/** The largest near circle in reach, so a blurred thing can spread outside itself. */
const tiles=`
layout(location=0) out vec4 most;
uniform sampler2D soft;
uniform vec2 tileTexel;
in vec2 vScreen;
void main(){
  float a=0.,b=0.;
  for(int x=0;x<8;x++)for(int y=0;y<8;y++){
    float c=texture(soft,vScreen+tileTexel*((vec2(x,y)+.5)/8.-.5)).a;a=max(a,-c);b=max(b,abs(c));
  }
  most=vec4(a,b,0.,1.);
}`
const widen=`
layout(location=0) out vec4 most;
uniform sampler2D tile;
uniform vec2 tileTexel;
in vec2 vScreen;
void main(){
  vec2 m=vec2(0.);
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)m=max(m,texture(tile,vScreen+tileTexel*vec2(x,y)).rg);
  most=vec4(m,0.,1.);
}`
const spread=`
layout(location=0) out vec4 behind;
layout(location=1) out vec4 before;
uniform sampler2D soft,tile;
uniform vec2 halfTexel;
uniform float moment;
in vec2 vScreen;
${lensOf}
${iris}
const int TAPS=52;
void main(){
  vec4 mid=textureLod(soft,vScreen,0.);
  vec2 reach=texture(tile,vScreen).rg;
  float R=max(max(mid.a,0.),reach.x);
  if(R<.6){behind=vec4(mid.rgb,1.);before=vec4(0.);return;}
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 far=mid.rgb*.02,close=vec3(0.);float a=.02,b=0.,cover=0.;
  // Towards the corners the barrel of the lens cuts the disc to a cat's eye.
  vec2 off=(vScreen-.5)*vec2(halfTexel.y/halfTexel.x,1.)*iris.y;
  for(int i=0;i<TAPS;i++){
    float u=sqrt((float(i)+.5)/float(TAPS));
    vec2 at=aperture(u,float(i)*2.3999632+n*6.2831853);
    vec2 cut=at+off;if(dot(cut,cut)>1.)continue;
    vec4 s=textureLod(soft,vScreen+at*R*halfTexel,0.);
    float d=u*R,c=abs(s.a);
    // A point gives its light to its whole disc. Ask which discs reach here.
    float k=smoothstep(d-.8,d+.5,c)/max(1.,c*c);
    if(s.a<0.){close+=s.rgb*k;b+=k;cover+=k*R*R/float(TAPS);}
    else if(mid.a>0.){k*=smoothstep(-.5,1.,s.a-.15*mid.a);far+=s.rgb*k;a+=k;}
  }
  behind=vec4(far/a,1.);
  before=vec4(close/max(b,1e-5),min(1.,cover*1.25)*smoothstep(.6,1.6,reach.x));
}`
/** Light bends around the edges of the blades: a bright point draws a ray at
 * right angles to every edge, longer and redder the farther out. */
const rays=`
uniform sampler2D glow;
uniform vec2 rayTexel;
uniform vec4 iris;
in vec2 vScreen;
void main(){
  vec3 sum=vec3(0.);
  float aspect=rayTexel.x/rayTexel.y;
  for(int k=0;k<${BLADES};k++){
    float a=(float(k)+.5)*${(2*Math.PI/BLADES).toFixed(6)}+.21;
    vec2 d=vec2(cos(a)*aspect,sin(a))*iris.z;
    for(int i=1;i<8;i++){
      float t=float(i)/7.;
      vec3 c=textureLod(glow,vScreen+d*t*t,.3+1.7*t).rgb;
      // Only what is far brighter than white. Snow and cloud have no rays.
      float l=dot(c,vec3(.26,.64,.1));
      vec3 tint=mix(vec3(.85,1.,1.18),vec3(1.32,.86,.62),t);
      sum+=c*tint*smoothstep(1.6,5.5,l)*(1.-t)*(1.-t)/(.12+t);
    }
  }
  gl_FragColor=vec4(min(sum/${BLADES}.,vec3(20.)),1.);
}`

/** What one bright point becomes behind this iris, colour by colour. The
 * pattern is the power spectrum of the opening, and grows with wavelength. */
function pattern(){
 const N=256,re=new Float32Array(N*N),im=new Float32Array(N*N);let seed=11
 const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 const half=Math.PI/BLADES,R=30
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let sum=0
  // Soft edges, or the grid itself would draw a cross.
  for(let k=0;k<4;k++){
   const u=x-N/2+(k&1)*.5-.25,v=y-N/2+(k>>1)*.5-.25,r=Math.hypot(u,v),a=Math.atan2(v,u)-.21
   const m=((a%(2*half))+2*half)%(2*half)-half;if(r*Math.cos(m)<R*Math.cos(half))sum+=.25
  }
  re[y*N+x]=sum
 }
 // A little dust on the front element makes the fine fibres between the rays.
 for(let i=0;i<46;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*R*.95,x=N/2+Math.cos(a)*r|0,y=N/2+Math.sin(a)*r|0,w=rnd()<.2?2:1;for(let p=0;p<w;p++)for(let q=0;q<w;q++)re[(y+q)*N+x+p]*=.35}
 const cs=new Float32Array(N/2),sn=new Float32Array(N/2);for(let i=0;i<N/2;i++){cs[i]=Math.cos(2*Math.PI*i/N);sn[i]=-Math.sin(2*Math.PI*i/N)}
 const line=(o,step)=>{
  for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const p=o+i*step,q=o+j*step;let t=re[p];re[p]=re[q];re[q]=t;t=im[p];im[p]=im[q];im[q]=t}}
  for(let len=2;len<=N;len<<=1)for(let i=0;i<N;i+=len)for(let k=0,h=len>>1,g=N/len;k<h;k++){
   const p=o+(i+k)*step,q=p+h*step,c=cs[k*g],s=sn[k*g],a=re[q]*c-im[q]*s,b=re[q]*s+im[q]*c
   re[q]=re[p]-a;im[q]=im[p]-b;re[p]+=a;im[p]+=b
  }
 }
 for(let y=0;y<N;y++)line(y*N,1)
 for(let x=0;x<N;x++)line(x,N)
 const power=new Float32Array(N*N),top=re[0]*re[0]
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=((y+N/2)%N)*N+(x+N/2)%N;power[y*N+x]=(re[i]**2+im[i]**2)/top}
 const at=(x,y)=>{if(x<0||y<0||x>=N-1||y>=N-1)return 0;const i=x|0,j=y|0,f=x-i,g=y-j,o=j*N+i;return (power[o]*(1-f)+power[o+1]*f)*(1-g)+(power[o+N]*(1-f)+power[o+N+1]*f)*g}
 // Enough wavelengths that the fringes along a ray melt into one another, as
 // in white light, and roughly what red, green and blue see of them.
 const out=new Uint16Array(N*N*4),W=[];for(let i=0;i<41;i++){const l=420+i*6.5,g=(c,w)=>Math.exp(-(((l-c)/w)**2));W.push([l/550,g(612,46)+.10*g(440,24),g(548,42),g(462,30)])}
 const all=W.reduce((s,w)=>s.map((x,i)=>x+w[i+1]),[0,0,0])
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x-N/2,v=y-N/2,c=[0,0,0]
  for(const [s,...w] of W){const p=at(N/2+u/s,N/2+v/s)/(s*s);for(let k=0;k<3;k++)c[k]+=p*w[k]/all[k]}
  // Fade before the edge of the table, and keep the middle for the disc itself.
  const r=Math.hypot(u,v)/(N/2),f=Math.max(0,1-r)**1.2
  for(let k=0;k<3;k++)out[(y*N+x)*4+k]=T.DataUtils.toHalfFloat(Math.min(8,c[k]*f*(400+9000*r*r)))
  out[(y*N+x)*4+3]=T.DataUtils.toHalfFloat(1)
 }
 const t=new T.DataTexture(out,N,N,T.RGBAFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
/** For the developer: where the sun is in the picture and how much of it. */
export const sunVertex=`
uniform sampler2D image;
uniform vec4 sunAt;
uniform vec2 pixel;
out vec2 vScreen;
flat out float sunSeen;
void main(){
  vScreen=position.xy*.5+.5;gl_Position=vec4(position,1.);
  sunSeen=0.;
  if(sunAt.w>0.){
    for(int i=0;i<16;i++){
      float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/16.)*sunAt.z;
      vec2 q=sunAt.xy+vec2(cos(a)*pixel.x/pixel.y,sin(a))*r;
      if(any(greaterThan(abs(q-.5),vec2(.5))))continue;
      vec4 s=textureLod(image,q,0.);
      sunSeen+=step(12.5,s.a)*smoothstep(1.3,2.3,max(s.r,max(s.g,s.b)))/16.;
    }
    sunSeen*=sunAt.w;
  }
}`
export const cinema=`
#define CINEMA
${smear}
flat in float sunSeen;
uniform sampler2D behind,before,starMap;
uniform vec4 sunAt,glass,iris;
uniform vec2 halfTexel;
uniform float filmGrain;
// Light that bounces between the elements comes back as pictures of the iris,
// strung along the line from the sun through the middle of the frame.
vec3 ghosts(vec2 at,float aspect){
  vec2 s=(sunAt.xy-.5)*vec2(aspect,1.),p=(at-.5)*vec2(aspect,1.);vec3 sum=vec3(0.);
  const vec4 list[6]=vec4[6](vec4(-.36,.055,.9,0.),vec4(-.62,.022,1.5,1.),vec4(-1.12,.115,.45,2.),vec4(.42,.030,1.1,3.),vec4(-1.65,.19,.30,4.),vec4(.71,.013,1.7,5.));
  for(int i=0;i<6;i++){
    vec4 g=list[i];vec2 d=p-s*g.x;float a=atan(d.y,d.x)-.21,h=${(Math.PI/BLADES).toFixed(6)};
    float r=length(d)*mix(1.,cos(mod(a,2.*h)-h)/cos(h),iris.x)/g.y;
    float body=1.-smoothstep(.90,1.04,r),rim=body*smoothstep(.55,1.,r);
    // Every coating lets another colour back.
    vec3 c=.5+.5*cos(vec3(0.,2.1,4.2)+g.w*1.9);
    sum+=mix(c,vec3(.8,.9,1.),.35)*(body*.45+rim*.75)*g.z;
  }
  return sum;
}
// Clumps of silver: two sizes, strongest in the middle greys.
float clump(vec2 p,float seed){
  vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);i+=seed;
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y)-.5;
}`
export class Lens{
 constructor(optics,pass){
  this.optics=optics;this.pass=pass;const {type}=optics,flat={type,depthBuffer:false}
  const target=(o={})=>new T.WebGLRenderTarget(1,1,{...flat,...o})
  this.soft=target();this.tile=target({minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.wide=target()
  this.spread=target({count:2});this.rays=target()
  this.fast=target({minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.sweep=this.fast.clone()
  Object.assign(optics.u,{iris:{value:new T.Vector4(.5,.55,.07,0)},glass:{value:new T.Vector4()},sunAt:{value:new T.Vector4()},filmGrain:{value:1},spot:{value:new T.Vector3()},
   swept:{value:null},sweepTexel:{value:new T.Vector2()},halfTexel:{value:new T.Vector2()},tileTexel:{value:new T.Vector2()},rayTexel:{value:new T.Vector2()},soft:{value:this.soft.texture},tile:{value:null},behind:{value:this.spread.textures[0]},before:{value:this.spread.textures[1]},rayMap:{value:this.rays.texture},starMap:{value:null}})
  this.at=new T.Vector4()
 }
 make(){
  const u=this.optics.u,{pass}=this
  this.a=pass(gatherLight,u,T.GLSL3);this.b=pass(tiles,u,T.GLSL3);this.c=pass(widen,u,T.GLSL3);this.d=pass(spread,u,T.GLSL3)
  this.e=pass(fastest,u,T.GLSL3);this.f=pass(around,u,T.GLSL3)
  this.ray=pass(rays,u);u.starMap.value=pattern();this.ready=true
 }
 /** Rays around lamps and glints. Every view has them, on a small target. */
 glints(r,bloom,strength){
  const {u}=this.optics,w=bloom.width,h=bloom.height;this.ray||=this.pass(rays,u)
  if(this.rays.width!==w||this.rays.height!==h){this.rays.setSize(w,h);u.rayTexel.value.set(1/w,1/h)}
  u.iris.value.z=strength
  r.setRenderTarget(this.rays);r.render(this.ray,this.optics.draw)
 }
 /** Settings of the camera: {mm,stop,focus,grain,spot,glass} from film.js or photo.js. */
 set(stage,lens){
  const {u,at}=this.optics,{camera}=stage,mm=lens.mm
  if(!this.ready)this.make()
  u.focus.value.set(lens.focus,lens.sharp?0:blur(mm,lens.stop,lens.focus))
  // Straight blades stopped down, round wide open, and the barrel only shades
  // the corners of a wide opening.
  const open=lens.stop?Math.min(1,Math.max(0,1-Math.log2(lens.stop/1.4)/4.5)):0
  u.iris.value.set(1-.8*open,1.05*open,.052+.05*(1-open),0)
  const wide=Math.max(0,Math.min(1,(50-mm)/30))
  // Barrel of a short lens, colour fringes, dark corners, light in the film.
  u.glass.value.set(.045*wide-.012*Math.max(0,Math.min(1,(mm-85)/115)),.0011+.0013*wide,.38+.42*open+.30*wide,1)
  u.filmGrain.value=lens.grain??1
  if(lens.spot){this.at.set(lens.spot.x,lens.spot.y,lens.spot.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
   const {x,y,w}=this.at,inside=w>0&&Math.abs(x)<w&&Math.abs(y)<w;u.spot.value.set(.5+.5*x/w,.5+.5*y/w,inside?.7:0)}
  else u.spot.value.z=0
  // The sun, when it is in front of the lens.
  const s=stage.u.sun.value;this.at.set(s.x,s.y,s.z,0).applyMatrix4(camera.matrixWorldInverse);const z=-this.at.z
  this.at.applyMatrix4(camera.projectionMatrix)
  const x=this.at.x/Math.max(.001,z),y=this.at.y/Math.max(.001,z),seen=z>.05&&Math.abs(x)<1.02&&Math.abs(y)<1.02
  u.sunAt.value.set(.5+.5*x,.5+.5*y,Math.max(.0022,.00466*.5*camera.projectionMatrix.elements[5]),seen&&stage.u.sunDisc.value>.2&&stage.u.shade.value<.5?1:0)
 }
 off(){const {u}=this.optics;u.focus.value.set(0,0);u.spot.value.z=0;u.sunAt.value.w=0}
 /** How far the shutter draws things out, tile by tile. */
 drag(r,w,h,still){
  const {u,draw}=this.optics,k=33*Math.max(1,h/1080),W=Math.ceil(w/k),H=Math.ceil(h/k)
  if(this.fast.width!==W||this.fast.height!==H){this.fast.setSize(W,H);this.sweep.setSize(W,H);u.sweepTexel.value.set(1/W,1/H)}
  if(still){r.setRenderTarget(this.sweep);r.setClearColor(0,0);r.clear();u.swept.value=this.sweep.texture;return}
  r.setRenderTarget(this.fast);r.render(this.e,draw);u.swept.value=this.fast.texture
  r.setRenderTarget(this.sweep);r.render(this.f,draw);u.swept.value=this.sweep.texture
 }
 /** Half-size blur of everything out of focus. */
 defocus(r,w,h){
  const {u,draw}=this.optics,W=Math.ceil(w/2),H=Math.ceil(h/2),k=Math.max(8,Math.round(H/33.75)),tw=Math.ceil(W/k),th=Math.ceil(H/k)
  if(this.soft.width!==W||this.soft.height!==H){this.soft.setSize(W,H);this.spread.setSize(W,H);this.tile.setSize(tw,th);this.wide.setSize(tw,th);u.halfTexel.value.set(1/W,1/H);u.tileTexel.value.set(1/tw,1/th)}
  r.setRenderTarget(this.soft);r.render(this.a,draw)
  r.setRenderTarget(this.tile);r.render(this.b,draw);u.tile.value=this.tile.texture
  r.setRenderTarget(this.wide);r.render(this.c,draw);u.tile.value=this.wide.texture
  r.setRenderTarget(this.spread);r.render(this.d,draw)
 }
}
