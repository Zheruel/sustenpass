import * as T from 'three'

/** Clouds with a body. They are marched through a noise volume into a map of
 * the sky, one small tile at a time, so a full sky costs next to nothing and
 * the whole valley can reflect it. Beside the sky the same map holds the
 * shadow the clouds throw on the ground. Both drift between two updates. */
export const SKY=2048,SHADE=512,PAD=8,WIDE=SKY,TALL=SKY+SHADE+2*PAD
export const PERIOD=19200,BASE=3350,TOP=4500
const TILES=8,PARTS=TILES*TILES+4
/** Where the clouds among the mountains keep their shadows: texels in the
 * free corner, metres in the world and the level at which a ray is counted. */
export const BANK={u:804,v:SKY+PAD+2,w:172,h:124,cell:80,x:-6000,z:-5000,level:2500}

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
    float light=textureLod(sky,vec2(${PAD}.+q.x*${SHADE}.,${SKY+PAD}.+q.y*${SHADE}.)/vec2(${WIDE}.,${TALL}.),0.).a;
    // Leave bright windows between clouds, with a deeper penumbra
    // on high, exposed ridges.
    float altitude=smoothstep(1450.,2350.,p.y);
    light=mix(.255-.14*altitude,1.,smoothstep(.13,.86+.075*altitude,light));
    vec2 b=(p.xz+sun.xz/max(.12,sun.y)*(${BANK.level}.-p.y)-vec2(${BANK.x}.,${BANK.z}.))/${BANK.cell}.;
    b=clamp(b,vec2(.5),vec2(${BANK.w-.5},${BANK.h-.5}));
    float bank=textureLod(sky,(vec2(${BANK.u}.,${BANK.v}.)+b)/vec2(${WIDE}.,${TALL}.),0.).a;
    return light*mix(mix(.34,1.,bank),1.,smoothstep(2620.,2900.,p.y));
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
  // An independent curl at the edge of the volume. Reusing the weather
  // field here makes all the clouds taper to the same rounded outline.
  float fray=value(p*9.+3.,9.)*.58+value(p*19.+1.,19.)*.29+value(p*38.+8.,38.)*.13;
  gl_FragColor=vec4(sqrt(clamp(a,0.,1.))*.62+v*.38,b,w,fray);
 }`

const field=`
 uniform highp sampler3D volume;
 uniform float cover,shape;
 uniform vec2 origin;
 // height runs from 0 at the flat base to 1 at the highest top.
 float density(vec3 p,float height,bool fine){
  vec3 q=vec3(p.x,p.y,p.z)/${PERIOD}.;
  // Heaps of one or two kilometres, in loose herds with blue between them.
  vec4 weather=texture(volume,vec3(q.xz,.31));
  // Tops lean with the wind. Their bases vary with the condensation
  // height, but drift with the same air as the moving shadow on the land.
  vec2 xz=q.xz-height*vec2(.014,.007);
  vec4 cell=texture(volume,vec3(xz.yx*3.+.37,.77));
  float c=smoothstep(.566-cover*.42,.803-cover*.42,cell.b*.61+weather.b*.39);
  if(c<=.02)return 0.;
  vec4 billows=texture(volume,vec3(xz*5.,q.y*5.+.13));
  float bottom=.02+.105*weather.a+.092*(billows.b-.5);
  float top=.18+c*(.56+.51*cell.a)+.21*(billows.a-.5);
  float form=smoothstep(bottom-.055,bottom+.085,height)*(1.-smoothstep(.31*top,top,height));
  float d=billows.r-mix(1.02,.413,c*form)*(.55+.45*smoothstep(0.,.25,c))-.22*(1.-form);
  if(d<=0.)return 0.;
  if(fine){
   vec4 swirls=texture(volume,vec3(xz*17.,q.y*18.)+.11*billows.gba);
   vec4 filaments=texture(volume,vec3(xz.yx*49.,q.y*51.)+.057*swirls.abg);
   float e=swirls.g*.61+filaments.g*.27+filaments.a*.12;
   d-=(1.-e)*mix(.154,.36,smoothstep(0.,.56,height))*(1.-smoothstep(.17,.61,d));
   d+=(swirls.a-.5)*.11+.081*(filaments.a-.5);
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
  const int N=48;
  float dt=span/float(N),t=near+dt*(.31+.38*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
  float mu=dot(d,lightFrom),lobe=.61*phase(.64,mu)+.44*phase(-.2,mu)+.052*phase(.93,mu);
  vec3 sum=vec3(0.);float T0=1.,depth=0.,weight=0.;
  for(int i=0;i<N;i++){
   vec3 p=vec3(origin.x,0.,origin.y)+d*t;
   float height=(eyeHeight+t*(d.y+.022)-${BASE}.)/${TOP-BASE}.;
   p.y=height*${TOP-BASE}.;
   float s=density(p,height,true);
   if(s>.001){
    float shadow=0.,step1=25.;vec3 l=p;float up=height;
    for(int j=0;j<6;j++){l+=lightFrom*step1;up+=lightFrom.y*step1/${TOP-BASE}.;if(up>1.||up<-.1)break;shadow+=density(l,up,j<2)*step1;step1*=1.81;}
    // Light that has been scattered often gets further than light that has not.
    float beam=1.31*exp(-shadow*.051)+.29*exp(-shadow*.0091)+.042*exp(-shadow*.0016);
    float lining=smoothstep(.32,.94,mu)*exp(-shadow*.041);
    float powder=(1.-.55*exp(-s*30.))*(1.+.42*lining);
    vec3 glow=sunInk*beam*lobe*powder*.67*mix(.42,1.22,smoothstep(.045,.65,height))+mix(baseInk*.76,skyInk,smoothstep(.04,.77,height)*(.55+.45*exp(-shadow*.02)));
    float a=1.-exp(-s*dt*.036);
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
  w+=(texture(volume,vec3(w*.9,.5)).b-.5)*vec2(.052,.15);
  float veil=smoothstep(.42,.71,texture(volume,vec3(w*vec2(.42,.75)+.21,.12)).b);
  vec4 ice=texture(volume,vec3(w*vec2(1.1,4.7),.63));
  vec4 streaks=texture(volume,vec3(mat2(.96,.28,-.28,.96)*w*vec2(1.7,11.3)+.4,.27));
  float curl=texture(volume,vec3(w*vec2(4.6,31.7)+ice.ba*.32,.56)).a;
  float comb=ice.r*.45+streaks.r*.26+streaks.a*.19+curl*.1;
  float ci=veil*smoothstep(.44,.79,comb)*.116*smoothstep(.09,.34,d.y);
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
  const N=88,volume=new T.WebGL3DRenderTarget(N,N,N,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  volume.texture.wrapS=volume.texture.wrapT=volume.texture.wrapR=T.RepeatWrapping
  const make=screen(noise,{slice:{value:0}})
  for(let i=0;i<N;i++){make.material.uniforms.slice.value=(i+.5)/N;r.setRenderTarget(volume,i);r.render(make,this.camera)}
  r.setRenderTarget(null);make.geometry.dispose();make.material.dispose()
  const type=stage.optics.hdr?T.HalfFloatType:T.UnsignedByteType
  this.maps=[0,1,2].map(()=>{const t=new T.WebGLRenderTarget(WIDE,TALL,{type,depthBuffer:false,minFilter:T.LinearFilter});t.scissorTest=true;return t})
  this.u={volume:{value:volume.texture},cover:{value:.36},shape:{value:1},origin:{value:new T.Vector2()},eyeHeight:{value:1600},
   lightFrom:{value:new T.Vector3()},sunInk:{value:new T.Vector3()},skyInk:{value:new T.Vector3()},baseInk:{value:new T.Vector3()},farInk:{value:new T.Vector3()}}
  this.march=screen(march,this.u);this.cast=screen(cast,this.u)
  this.wind=new T.Vector2(17,9);this.time=0;this.part=0;this.credit=0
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
 update(dt,busy=false){
  const r=this.stage.renderer,{u,camera}=this.stage,auto=r.autoClear
  this.time+=dt;r.autoClear=false
  // A jump takes the sky along, and the next map sets it right unseen.
  const {x,z}=camera.position
  if(this.x!==undefined&&(x-this.x)**2+(z-this.z)**2>9e4){for(const o of this.taken){o.x+=x-this.x;o.z+=z-this.z}if(!this.next)this.begin()}
  this.x=x;this.z=z
  if(this.dirty)this.all()
  else if(dt>0&&!this.next){
   // Wind and parallax still move every frame. Recompute the underlying
   // volume at a fixed cadence, without accumulating debt across a pause.
   this.credit=Math.min(2,this.credit+Math.min(1,dt*48))
   // Defer once on a shadow refresh. Continuous turns must not starve it.
   if(this.credit>=1&&(!busy||this.credit>=2)){
    this.credit--
    this.piece(this.part++)
    if(this.part>=PARTS){this.turn();this.whole=false;this.begin()}
    r.setRenderTarget(null)
   }
  }
  r.autoClear=auto
  const slide=(o,to)=>to.set(this.wind.x*this.time-o.ox-(camera.position.x-o.x),this.wind.y*this.time-o.oz-(camera.position.z-o.z))
  slide(this.taken[0],u.cloudDrift.value);slide(this.taken[1],u.driftBefore.value)
  u.cloudWind.value.set(this.wind.x*this.time%PERIOD,this.wind.y*this.time%PERIOD)
  u.skyFade.value=this.whole?1:Math.min(1,(this.part+Math.min(1,this.credit))/PARTS*1.6)
 }
}
