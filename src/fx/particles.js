import * as T from 'three'

/** Particles that are written once and then live on the graphics chip.
 * A particle is where it started, how fast, and when. The vertex shader
 * solves drag and gravity for its age, so nothing is uploaded per frame but
 * the newborn, and time may stand still or run slowly. */
const quad=()=>{
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
 g.setIndex([0,1,2,2,1,3])
 return g
}
class Ring{
 constructor(count,material,order){
  this.count=count;this.head=0;this.from=0;this.fresh=0;this.until=-1
  const g=this.geometry=quad()
  this.a=['start','speed','form','tint'].map(name=>{
   const at=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
   at.setUsage(T.DynamicDrawUsage);g.setAttribute(name,at);return at
  })
  this.a[0].array.fill(-1e6)
  g.instanceCount=count
  this.mesh=new T.Mesh(g,material)
  this.mesh.frustumCulled=false;this.mesh.renderOrder=order
  this.mesh.matrixAutoUpdate=false
 }
 put(x,y,z,birth,vx,vy,vz,life,f0,f1,f2,f3,r,g,b,a){
  const i=this.head*4,[p,v,f,c]=this.a
  p.array[i]=x;p.array[i+1]=y;p.array[i+2]=z;p.array[i+3]=birth
  v.array[i]=vx;v.array[i+1]=vy;v.array[i+2]=vz;v.array[i+3]=life
  f.array[i]=f0;f.array[i+1]=f1;f.array[i+2]=f2;f.array[i+3]=f3
  c.array[i]=r;c.array[i+1]=g;c.array[i+2]=b;c.array[i+3]=a
  this.head=(this.head+1)%this.count
  this.fresh=Math.min(this.count,this.fresh+1)
  this.until=Math.max(this.until,birth+life)
 }
 flush(clock){
  this.mesh.visible=clock<this.until
  // Nothing is sent while nothing is drawn, so remember what is still due.
  if(!this.fresh||!this.mesh.visible)return
  for(const at of this.a){
   at.clearUpdateRanges()
   if(this.fresh<this.count){
    const end=this.head||this.count,n=Math.min(end,this.fresh)
    at.addUpdateRange((end-n)*4,n*4)
    if(n<this.fresh)at.addUpdateRange((this.count-this.fresh+n)*4,(this.fresh-n)*4)
   }
   at.needsUpdate=true
  }
  this.fresh=0
 }
 clear(){
  this.a[0].array.fill(-1e6);this.fresh=this.count;this.until=-1
 }
}

/** Four lumps of cloud in one texture. Red is density, green a finer
 * structure that eats the edges as the puff grows old. */
function lumps(renderer){
 const target=new T.WebGLRenderTarget(512,512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 q;void main(){q=uv*2.;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 q;
  float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
  float cells(vec3 p){float d=1.;vec3 i=floor(p);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 c=i+vec3(x,y,z),o=vec3(h(c),h(c+17.3),h(c+41.7));d=min(d,length(c+o-p));}return 1.-d;}
  void main(){
   vec2 cell=floor(q),p=fract(q)*2.-1.;float s=7.3*cell.x+19.1*cell.y+3.;
   // March through a ball of billows. The sum is a thickness, not a picture.
   float sum=0.,fine=0.;
   for(int i=0;i<18;i++){
    vec3 w=vec3(p*1.06,(float(i)-8.5)/9.);
    float r=length(w);
    float b=.62*cells(w*2.1+s)+.30*cells(w*4.6+s*2.)+.16*cells(w*9.7+s);
    float d=smoothstep(.0,.42,b*1.25-.18-r*.86);
    sum+=d;fine+=d*n3(w*13.+s);
   }
   float edge=1.-smoothstep(.72,.97,length(p));
   gl_FragColor=vec4(1.-exp(-sum*.34)*1.,sum>0.?fine/sum:0.,0.,1.)*vec4(edge,1.,1.,1.);
  }`}))
 mesh.frustumCulled=false
 renderer.setRenderTarget(target);renderer.render(mesh,new T.OrthographicCamera());renderer.setRenderTarget(null)
 mesh.geometry.dispose();mesh.material.dispose()
 return target.texture
}

const fall=`
 attribute vec4 start,speed,form,tint;
 uniform float clock;
 uniform vec3 wind;
 vec3 travel(vec3 p,vec3 v,float drag,vec3 pull,float t){
   vec3 limit=wind+pull/drag;
   return p+(v-limit)*(1.-exp(-drag*t))/drag+limit*t;
 }`

/** Smoke, dust, mist: big, soft, lit, and drawn at half size after the scene.
 * form is size at birth, size at the end, drag and buoyancy. */
export function vapour(stage,common,uniforms,count){
 const material=new T.ShaderMaterial({
  uniforms:{...stage.u,...uniforms,lumps:{value:lumps(stage.renderer)}},
  transparent:true,depthTest:false,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
  vertexShader:common+fall+`
  uniform float guard;
  varying vec2 vUV,q;
  varying vec3 vP,vTint,vSide,vRise;
  varying vec4 vLife;
  varying float vSun,vDepth,vSize,vLow;
  void main(){
   gl_Position=vec4(3.,3.,3.,1.);
   float age=clock-start.w,f=age/speed.w;
   if(f<0.||f>=1.)return;
   float seed=fract(start.w*7.31+start.x*3.17+start.z*1.93);
   vec3 p=travel(start.xyz,speed.xyz,form.z,vec3(0.,form.w,0.),age);
   // Slow eddies, larger with age.
   float w=age*1.3+seed*40.;
   p+=vec3(sin(w+p.z*.5),.35*sin(w*.7+p.x),cos(w*.83+p.x*.4))*.17*age;
   float size=mix(form.x,form.y,1.-exp(-2.6*f)+.079*f)*(.8+.4*fract(seed*13.7));
   p.y=max(p.y,start.y-.12+size*.42);
   // The camera flies through the cloud without a wall in front of it.
   float ahead=-(viewMatrix*vec4(p,1.)).z,near=smoothstep(.35,2.3,ahead-size*.12);
   // From behind the car the largest ones, right at the lens, are the ones
   // that cost most and only take the view.
   near*=mix(1.,smoothstep(.5,3.,ahead),guard);
   if(near<.02)return;
   vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
   vec3 rise=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
   float turn=seed*6.283+(seed-.5)*1.1*age,c=cos(turn),s=sin(turn);
   q=position.xy;
   vSide=side*c+rise*s;vRise=rise*c-side*s;
   vec3 world=p+(vSide*q.x+vRise*q.y)*size;
   vUV=(vec2(floor(mod(seed*29.,2.)),floor(mod(seed*53.,2.)))+q*.496+.5)*.5;
   vP=world;vLow=(world.y-start.y)/(.5+.55*size);vTint=tint.rgb*(.95+.1*fract(seed*7.7));vSize=size;
   vLife=vec4(f,tint.a*near*smoothstep(0.,.05,f)*pow(1.-f,1.25),seed,age);
   // Light from a wide area: the edge of a shadow never cuts through smoke.
   vec3 high=p+vec3(0.,.35+size*.5,0.),across=normalize(cross(sun,vec3(0.,1.,0.)))*(.5+.6*size);
   vSun=(shadeAt(high,sun)+shadeAt(high+across,sun)+shadeAt(high-across,sun))*.3333*(1.-shade);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   vDepth=gl_Position.w;
  }`,
  fragmentShader:common+`
  uniform sampler2D lumps,zmap;
  uniform vec2 lens,halfPixel;
  uniform float tailGlow,guard;
  varying vec2 vUV,q;
  varying vec3 vP,vTint,vSide,vRise;
  varying vec4 vLife;
  varying float vSun,vDepth,vSize,vLow;
  void main(){
   float r=dot(q,q);
   if(r>1.)discard;
   vec2 k=texture2D(lumps,vUV,1.).rg;
   // A soft ball first, billows on top, and holes only once it is old.
   float ball=(1.-r)*(1.-r),old=smoothstep(.12,.85,vLife.x);
   float thick=ball*mix(1.1,.22+1.36*k.r,.55+.37*old)-(.05+.24*old)*k.g*(1.-ball);
   if(thick<.004)discard;
   float behind=lens.x/(lens.y-texture2D(zmap,gl_FragCoord.xy*halfPixel).r);
   float a=sat(thick)*vLife.y*smoothstep(-.03,.35+.45*vSize,behind-vDepth+.12*vSize);
   vec3 view=(vP-cameraPosition)/max(vDepth,.1);
   if(guard>.01){
    // Behind the car the driver has to see the car. What hangs between the
    // two is thinned, most in the middle, and what is close to the lens too.
    vec3 car=carPos+vec3(0.,.62,0.)-cameraPosition,ray=normalize(view);
    float reach=dot(car,ray),off=length(car-ray*reach);
    float front=1.-smoothstep(reach-1.2,reach+1.6,length(vP-cameraPosition));
    a*=1.-guard*front*(1.-smoothstep(.85,2.15,off))*.84;
   }
   if(a<.003)discard;
   vec3 n=normalize(vSide*q.x+vRise*q.y-normalize(view)*sqrt(max(.04,1.-r))+vec3(0.,.25,0.));
   float mu=dot(normalize(view),sun);
   // Bright where the sun meets it, brighter still where it shines through.
   // How much smoke lies between here and the sun, two steps into the puff.
   vec2 to=vec2(dot(sun,vSide),dot(sun,vRise));
   float deep=texture2D(lumps,vUV+to*.05,1.5).r+.7*texture2D(lumps,vUV+to*.11,2.).r;
   float through=exp(-.95*deep),wrap=sat(.5+.5*dot(n,sun));
   float glow=vSun*((.16+.84*wrap)*(.44+.80*through)+.75*pow(sat(.5+.5*mu),9.)*through);
   // What lies low in a thick cloud gets its light through the rest of it.
   float cover=mix(1.,smoothstep(-1.1,1.9,vLow),.34*sat(vLife.y*2.6));
   glow*=cover;
   vec3 light=skyLight(vec3(.47,.495,.535))*(.84+.16*cover)*(.70+.24*n.y+.20*(1.-deep*.5))+sunLight(vec3(.59,.56,.51))*glow;
   light=mix(light,vec3(.34,.31,.27)+pool(chainage,travelSide)*vec3(.62,.5,.36),shade);
   vec3 rear=vP-carPos+carFront*2.4-vec3(0.,.6,0.);
   light+=vec3(.030,.004,.003)*tailGlow*shade*exp(-dot(rear,rear)*2.4);
   gl_FragColor=vec4(fogged(vTint*light,vP,vDepth)*a,a);
  }`
 })
 return new Ring(count,material,1)
}

/** Gravel, grass, petals, snow, drops and sparks: small, hard, in the scene.
 * form is size, length, drag and kind. tint.w is the ground they fall on. */
export const SHAPES={grit:0,blade:1,petal:2,flake:3,drop:4,spark:5,chip:6,paper:7}
export function debris(stage,common,uniforms,count){
 const material=new T.ShaderMaterial({
  uniforms:{...stage.u,...uniforms},side:T.DoubleSide,alphaToCoverage:true,
  vertexShader:common+fall+`
  uniform float shutter;
  varying vec2 q;
  varying vec3 vP,vTint,vN;
  varying float vKind,vSun,vHeat,vSeed,vFade;
  void main(){
   float age=clock-start.w;
   if(age<0.||age>=speed.w){gl_Position=vec4(3.,3.,3.,1.);return;}
   float seed=fract(start.w*7.31+start.x*3.17+start.z*1.93),kind=form.w;
   float weight=kind<.5?9.8:kind<2.5?2.1:kind<3.5?3.4:kind<5.5?9.8:kind<6.5?9.8:1.5;
   vec3 pull=vec3(0.,-weight,0.);
   vec3 p=travel(start.xyz,speed.xyz,form.z,pull,age);
   vec3 v=mix(speed.xyz,wind+pull/form.z,1.-exp(-form.z*age));
   if(kind>.5&&kind<2.5||kind>6.5){
     float w=age*(4.+3.*seed)+seed*30.;
     p+=vec3(sin(w),.3*sin(w*1.7),cos(w*.9))*.11*min(1.,age*2.);
   }
   float rest=smoothstep(.05,-.0,p.y-tint.w);
   // One bounce for what is heavy.
   if(p.y<tint.w&&(kind<.5||kind>5.5))p.y=tint.w+.10*seed*abs(sin((tint.w-p.y)*5.))*exp(-(tint.w-p.y)*2.5);
   p.y=max(p.y,tint.w+.006);
   v*=1.-rest;
   vFade=smoothstep(1.,.72,age/speed.w);
   vec3 eye=normalize(cameraPosition-p);
   vec3 x,y;
   float far=distance(cameraPosition,p);
   // Never thinner than a pixel: fade instead of flicker.
   float grow=max(1.,far*.0011/form.x);
   // Nothing right in front of the lens.
   vFade*=smoothstep(.8,2.4,far)/grow;
   if(kind>3.5&&kind<5.5||kind<.5){
     float pace=length(v);
     vec3 dir=pace>.01?v/pace:vec3(0.,1.,0.);
     x=normalize(cross(dir,eye)+1e-5);
     y=dir*(form.y+(kind<.5?.0:pace*shutter)*.5);
     if(kind<.5)y=cross(x,eye)*form.y;
     x*=form.x*grow;
   }else{
     vec3 spin=vec3(seed*17.+age*(6.+9.*seed)*(1.-rest),seed*41.+age*(4.+8.*fract(seed*7.))*(1.-rest),seed*71.);
     vec3 c=cos(spin),s=sin(spin);
     x=vec3(c.y*c.z,s.x*s.y*c.z+c.x*s.z,-c.x*s.y*c.z+s.x*s.z)*form.x*grow;
     y=vec3(-c.y*s.z,-s.x*s.y*s.z+c.x*c.z,c.x*s.y*s.z+s.x*c.z)*form.y*max(1.,grow*.5);
   }
   vN=normalize(cross(x,y));
   vec3 world=p+x*position.x+y*position.y;
   q=position.xy;vP=world;vTint=tint.rgb;vKind=kind;vSeed=seed;
   vHeat=1.-age/speed.w;
   vSun=shadeAt(p,vec3(0.,1.,0.))*(1.-shade);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:common+`
  varying vec2 q;
  varying vec3 vP,vTint,vN;
  varying float vKind,vSun,vHeat,vSeed,vFade;
  void main(){
   float r=length(q),a=1.;
   vec3 base=vTint;
   if(vKind<.5){float e=.72+.28*sin(atan(q.y,q.x)*(3.+floor(vSeed*3.))+vSeed*20.);a=1.-smoothstep(e-.12,e,r);base*=.8+.45*q.y;}
   else if(vKind<1.5){a=1.-smoothstep(.55,1.,abs(q.x)/(1.02-abs(q.y)));base*=.8+.3*q.y;}
   else if(vKind<2.5){a=1.-smoothstep(.8,1.,length(q*vec2(1.,.92)+vec2(0.,.25*q.x*q.x)));base*=.82+.2*q.y;}
   else if(vKind<3.5)a=1.-smoothstep(.35,1.,r);
   else if(vKind<4.5)a=(1.-smoothstep(.4,1.,r))*.62;
   else if(vKind<5.5)a=1.-smoothstep(.5,1.,r);
   if(a*vFade<max(.03,coverageCut))discard;
   if(vKind>4.5&&vKind<5.5){
     vec3 hot=mix(vec3(1.5,.32,.05),vec3(3.4,2.5,1.5),smoothstep(.25,.95,vHeat));
     gl_FragColor=vec4(hot*mix(.25,1.,vHeat)*vTint,a*vFade);return;
   }
   float facing=abs(dot(normalize(vN),sun));
   if(vKind<.5||vKind>2.5&&vKind<4.5)facing=.7;
   vec3 view=normalize(vP-cameraPosition);
   float glow=pow(sat(dot(view,sun)),6.);
   vec3 light=skyLight(vec3(.43,.5,.58))+sunLight(vec3(1.1,.94,.73))*vSun*(.25+.75*sqrt(facing)+(vKind>.5?1.1:.2)*glow);
   light=mix(light,vec3(.26,.23,.2)+pool(chainage,travelSide)*vec3(.62,.5,.36),shade);
   gl_FragColor=vec4(fogged(base*light,vP,length(vP-cameraPosition)),a*vFade);
  }`
 })
 return new Ring(count,material,7)
}
