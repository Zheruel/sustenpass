import * as T from 'three'

/** Clouds with a body. They are marched through a noise volume into a map of
 * the sky, a small tile every frame, so a full sky costs next to nothing and
 * the whole valley can reflect it. Beside the sky the same map holds the
 * shadow the clouds throw on the ground. Both drift between two updates. */
export const SKY=2048,SHADE=512,PAD=8,WIDE=SKY,TALL=SKY+SHADE+2*PAD
export const PERIOD=19200,BASE=3350,TOP=4500
const TILES=8,PARTS=TILES*TILES+4

/** For the shared shader code: where a direction and a place are in the map. */
export const skyMap=`
  uniform vec2 cloudDrift,cloudWind;
  vec2 domeAt(vec3 d){vec2 q=d.xz/(1.+d.y);return (q*.496+.5)*vec2(1.,${(SKY/TALL).toFixed(6)});}
  vec4 cloudAt(sampler2D map,vec3 d,vec2 moved){
    // Slide the layer: a cloud overhead crosses the sky faster than a far one.
    d.y=max(d.y,.012);
    d.xz-=moved*d.y*${(1/1900).toFixed(7)};d=normalize(d);
    return textureLod(map,domeAt(d),0.);
  }
  float cloudShade(vec3 p){
    vec2 q=p.xz+sun.xz/max(.12,sun.y)*(${BASE}.-p.y)-cloudWind;
    q=fract(q/${PERIOD}.);
    // Only the thick heart of a cloud takes the sun away: patches of shade on
    // sunny slopes, not a grey day.
    return mix(.26,1.,smoothstep(.02,.5,textureLod(sky,vec2(${PAD}.+q.x*${SHADE}.,${SKY+PAD}.+q.y*${SHADE}.)/vec2(${WIDE}.,${TALL}.),0.).a));
  }`

const noise=`
 uniform float slice;varying vec2 vUV;
 float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
 vec3 h3(vec3 p){return vec3(h(p),h(p+37.),h(p+71.));}
 float value(vec3 p,float n){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  #define H(o) h(mod(i+o,n))
  return mix(mix(mix(H(vec3(0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),
   mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z);}
 float cell(vec3 p,float n){vec3 i=floor(p),f=fract(p);float d=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);d=min(d,length(o+h3(mod(i+o,n))-f));}
  return 1.-min(1.,d);}
 void main(){
  vec3 p=vec3(vUV,slice);
  float v=value(p*4.,4.)*.5+value(p*8.,8.)*.27+value(p*16.,16.)*.15+value(p*32.,32.)*.08;
  float a=cell(p*4.,4.)*.6+cell(p*8.,8.)*.28+cell(p*16.,16.)*.12;
  float b=cell(p*6.,6.)*.55+cell(p*12.,12.)*.3+cell(p*24.,24.)*.15;
  float w=value(p*3.+5.,3.)*.6+value(p*6.+9.,6.)*.3+value(p*12.,12.)*.1;
  gl_FragColor=vec4(sqrt(sat(a))*.62+v*.38,b,w,1.);
 }`.replace(/sat\(a\)/,'clamp(a,0.,1.)')

const field=`
 uniform highp sampler3D volume;
 uniform float cover,shape;
 uniform vec2 origin;
 // height runs from 0 at the flat base to 1 at the highest top.
 float density(vec3 p,float height,bool fine){
  vec3 q=vec3(p.x,p.y,p.z)/${PERIOD}.;
  // Heaps of one or two kilometres, in loose herds with blue between them.
  float herd=texture(volume,vec3(q.xz,.31)).b,heap=texture(volume,vec3(q.zx*3.+.37,.77)).b;
  float c=smoothstep(.60-cover*.42,.80-cover*.42,heap*.62+herd*.38);
  if(c<=.0)return 0.;
  float a=texture(volume,vec3(q.xz*5.,q.y*5.+.13)).r;
  // Flat below, heaped above, taller where there is more of it.
  float form=smoothstep(0.,.07,height)*smoothstep(.14+.90*c,.04+.36*c,height);
  float d=a-mix(1.02,.40,c*form)*(.55+.45*smoothstep(0.,.25,c))-.22*(1.-form);
  if(d<=0.)return 0.;
  if(fine){
   float e=texture(volume,vec3(q.xz*21.,q.y*21.)).g*.65+texture(volume,vec3(q.zx*52.,q.y*52.)).g*.35;
   d-=(1.-e)*mix(.16,.40,smoothstep(0.,.5,height))*(1.-smoothstep(.16,.60,d));
  }
  return max(0.,d)*shape;
 }`
const march=field+`
 uniform vec3 lightFrom,sunInk,skyInk,baseInk,farInk;
 uniform vec2 tile;
 uniform float eyeHeight,jitter;
 float phase(float g,float m){float k=1.+g*g-2.*g*m;return (1.-g*g)/(k*sqrt(k));}
 void main(){
  vec2 q=(gl_FragCoord.xy/${SKY}.-.5)/.496;
  float r=dot(q,q);
  vec3 d=vec3(2.*q.x,1.-r,2.*q.y)/(1.+r);
  if(d.y<-.02){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  d.y=max(d.y,.012);d=normalize(d);
  // The layer follows the round earth, so it meets the horizon.
  float near=(${BASE}.-eyeHeight)/(d.y+.022),far=(${TOP}.-eyeHeight)/(d.y+.022);
  float span=min(far-near,5200.);
  const int N=44;
  float dt=span/float(N),t=near+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float mu=dot(d,lightFrom),lobe=.62*phase(.62,mu)+.42*phase(-.18,mu)+.09*phase(.93,mu);
  vec3 sum=vec3(0.);float T0=1.,depth=0.,weight=0.;
  for(int i=0;i<N;i++){
   vec3 p=vec3(origin.x,0.,origin.y)+d*t;
   float height=(eyeHeight+t*(d.y+.022)-${BASE}.)/${TOP-BASE}.;
   p.y=height*${TOP-BASE}.;
   float s=density(p,height,true);
   if(s>.001){
    float shadow=0.,step1=42.;vec3 l=p;float up=height;
    for(int j=0;j<5;j++){l+=lightFrom*step1;up+=lightFrom.y*step1/${TOP-BASE}.;if(up>1.||up<-.1)break;shadow+=density(l,up,j<2)*step1;step1*=1.75;}
    // Light that has been scattered often gets further than light that has not.
    float beam=1.25*exp(-shadow*.042)+.27*exp(-shadow*.0085)+.05*exp(-shadow*.0016);
    float powder=1.-.55*exp(-s*30.);
    vec3 glow=sunInk*beam*lobe*powder*.60*mix(.42,1.18,smoothstep(.05,.7,height))+mix(baseInk,skyInk,smoothstep(.05,.95,height)*(.55+.45*exp(-shadow*.02)));
    float a=1.-exp(-s*dt*.030);
    sum+=T0*a*glow;depth+=T0*a*t;weight+=T0*a;T0*=1.-a;
    if(T0<.02)break;
   }
   t+=dt;
  }
  float away=weight>0.?depth/weight:0.;
  float haze=1.-exp(-max(0.,away-2500.)*.000052);
  sum=mix(sum,farInk*(1.-T0),haze);
  // Cirrus far above: ice drawn out by the wind, in a few loose veils.
  vec2 v=d.xz*(9200./(d.y+.03))/${PERIOD}.+origin/${PERIOD}.*.4,w=mat2(.86,.51,-.51,.86)*v;
  w+=(texture(volume,vec3(w*.9,.5)).b-.5)*vec2(.05,.16);
  float veil=smoothstep(.44,.74,texture(volume,vec3(w*vec2(.42,.75)+.21,.12)).b),comb=texture(volume,vec3(w*vec2(.9,3.1),.63)).r*.62+texture(volume,vec3(mat2(.96,.28,-.28,.96)*w*vec2(1.7,7.3)+.4,.27)).r*.38;
  float ci=veil*smoothstep(.36,.92,comb)*.34*smoothstep(.05,.30,d.y);
  sum+=T0*ci*(sunInk*(.30+.55*phase(.55,mu))+skyInk*.8);T0*=1.-ci;
  float edge=smoothstep(.012,.05,d.y);
  sum=mix(farInk*(1.-T0)*.0,sum,edge);T0=mix(1.,T0,edge);
  // The scene is kept as the square root of light, and so is this.
  gl_FragColor=vec4(sqrt(max(sum,0.)),T0);
 }`
const cast=field+`
 void main(){
  vec2 q=(gl_FragCoord.xy-vec2(${PAD}.,${SKY+PAD}.))/${SHADE}.*${PERIOD}.;
  float s=0.;
  for(int i=0;i<7;i++){float h=(float(i)+.5)/7.;s+=density(vec3(q.x,h*${TOP-BASE}.,q.y),h,false);}
  gl_FragColor=vec4(0.,0.,0.,mix(.10,1.,exp(-s*1.9)));
 }`

const screen=(fragmentShader,uniforms)=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:'varying vec2 vUV;void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position,1.);}',depthTest:false,depthWrite:false,blending:T.NoBlending}))
 m.frustumCulled=false;return m
}
export class Clouds{
 constructor(stage){
  this.stage=stage;const r=stage.renderer,{u}=stage
  this.camera=new T.OrthographicCamera()
  const N=64,volume=new T.WebGL3DRenderTarget(N,N,N,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  volume.texture.wrapS=volume.texture.wrapT=volume.texture.wrapR=T.RepeatWrapping
  const make=screen(noise,{slice:{value:0}})
  for(let i=0;i<N;i++){make.material.uniforms.slice.value=(i+.5)/N;r.setRenderTarget(volume,i);r.render(make,this.camera)}
  r.setRenderTarget(null);make.geometry.dispose();make.material.dispose()
  const type=stage.optics.hdr?T.HalfFloatType:T.UnsignedByteType
  this.maps=[0,1,2].map(()=>{const t=new T.WebGLRenderTarget(WIDE,TALL,{type,depthBuffer:false,minFilter:T.LinearFilter});t.scissorTest=true;return t})
  this.u={volume:{value:volume.texture},cover:{value:.36},shape:{value:1},origin:{value:new T.Vector2()},eyeHeight:{value:1600},
   lightFrom:{value:new T.Vector3()},sunInk:{value:new T.Vector3()},skyInk:{value:new T.Vector3()},baseInk:{value:new T.Vector3()},farInk:{value:new T.Vector3()}}
  this.march=screen(march,this.u);this.cast=screen(cast,this.u)
  this.wind=new T.Vector2(17,9);this.time=0;this.part=0
  this.taken=[0,1,2].map(()=>({x:0,z:0,ox:0,oz:0}))
  u.cloudWind={value:new T.Vector2()};u.sky={value:null};u.cloudDrift={value:new T.Vector2()};u.skyBefore={value:null};u.driftBefore={value:new T.Vector2()};u.skyFade={value:1}
  this.dirty=true
 }
 /** Remember where the eye and the wind were when a map is begun. */
 begin(){
  const {position:p}=this.stage.camera,o=this.taken[2]
  o.ox=this.wind.x*this.time;o.oz=this.wind.y*this.time;o.x=p.x;o.z=p.z
  this.u.origin.value.set(p.x-o.ox,p.z-o.oz);this.u.eyeHeight.value=Math.min(2400,p.y)
  this.stage.moods.ink(this.u,this.next);this.part=0
 }
 piece(i){
  const r=this.stage.renderer,t=this.maps[2],s=SKY/TILES
  if(i<TILES*TILES){t.viewport.set(0,0,WIDE,TALL);t.scissor.set((i%TILES)*s,Math.floor(i/TILES)*s,s,s);r.setRenderTarget(t);r.render(this.march,this.camera)}
  else{const k=i-TILES*TILES,h=(SHADE+2*PAD)/4;t.viewport.set(0,0,WIDE,TALL);t.scissor.set(0,SKY+k*h,SHADE+2*PAD,h);r.setRenderTarget(t);r.render(this.cast,this.camera)}
 }
 turn(){
  this.maps=[this.maps[2],this.maps[0],this.maps[1]].slice();const [c,a,b]=this.taken;this.taken=[b,c,a]
  // maps[0] is the newest, maps[1] the one before, maps[2] is free again.
  const {u}=this.stage;this.stage.air.stamp(this.maps[0]);u.sky.value=this.maps[0].texture;u.skyBefore.value=this.maps[1].texture
 }
 /** The sky of another time of day, painted a few tiles per frame on the
  * spare map while the old one is still shown. Then it takes over at once. */
 async paint(mood){
  this.next=mood;this.begin()
  // A page in the background has no frames.
  while(this.part<PARTS&&this.next===mood){
   await new Promise(f=>{let done=false;const go=()=>{if(!done){done=true;f()}};requestAnimationFrame(go);setTimeout(go,60)})
   if(this.next!==mood)return false
   const r=this.stage.renderer,auto=r.autoClear,to=r.getRenderTarget();r.autoClear=false
   for(let k=0;k<6&&this.part<PARTS;k++)this.piece(this.part++)
   r.setRenderTarget(to);r.autoClear=auto
  }
  return this.next===mood
 }
 /** Show what paint() has made. */
 show(){this.next=null;this.turn();this.whole=true;this.dirty=false;this.begin()}
 all(){
  this.begin();for(let i=0;i<PARTS;i++)this.piece(i);this.turn()
  this.dirty=false;this.whole=true;this.begin();this.stage.renderer.setRenderTarget(null)
 }
 update(dt){
  const r=this.stage.renderer,{u,camera}=this.stage,auto=r.autoClear
  this.time+=dt;r.autoClear=false
  // A jump takes the sky along, and the next map sets it right unseen.
  const {x,z}=camera.position
  if(this.x!==undefined&&(x-this.x)**2+(z-this.z)**2>9e4){for(const o of this.taken){o.x+=x-this.x;o.z+=z-this.z}if(!this.next)this.begin()}
  this.x=x;this.z=z
  if(this.dirty)this.all()
  else if(dt>0&&!this.next){this.piece(this.part++);if(this.part>=PARTS){this.turn();this.whole=false;this.begin()}r.setRenderTarget(null)}
  r.autoClear=auto
  const slide=(o,to)=>to.set(this.wind.x*this.time-o.ox-(camera.position.x-o.x),this.wind.y*this.time-o.oz-(camera.position.z-o.z))
  slide(this.taken[0],u.cloudDrift.value);slide(this.taken[1],u.driftBefore.value)
  u.cloudWind.value.set(this.wind.x*this.time%PERIOD,this.wind.y*this.time%PERIOD)
  u.skyFade.value=this.whole?1:Math.min(1,this.part/PARTS*1.6)
 }
}
