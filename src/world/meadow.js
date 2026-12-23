import * as T from 'three'
import {common} from '../graphics.js'
import {coverMap} from '../water.js'
import {classify,bloom,wind} from './land.js'
import {tone,tones} from './tone.js'

// Real blades of grass around the camera, wherever it goes. A map drawn from
// above tells every blade how high the ground is and how tall it may grow.
const WINDOW=224,TEXELS=896,CELLS=56,TRACE=256
const mapV=`attribute vec3 color;varying vec3 vP,vN,vC;uniform vec3 origin;
 void main(){vP=position;vN=normal;vC=color;gl_Position=vec4((position.xz-origin.xz)/${(WINDOW/2).toFixed(1)},.5-position.y*.0001,1.);}`
const mapF='layout(location=1) out highp vec4 dye;\n'+common+coverMap+classify+`varying vec3 vP,vN,vC;uniform vec3 origin;
 void main(){vec3 n=normalize(vN);Land k=survey(vP,n,vC.y*18.2143-1.143,30.);gl_FragColor=vec4(vP.y-origin.y,k.tall,n.x,n.z);dye=vec4(swardTone(k,vP.xz,vP.y).rgb,k.dry);}`
// The rounded edge above a cut in the rock carries turf too.
const bankF='layout(location=1) out highp vec4 dye;\n'+common+coverMap+classify+`varying vec3 vP,vN,vC;uniform vec3 origin;
 void main(){vec3 n=normalize(vN);Land k=survey(vP,n,4.,30.);float on=smoothstep(1.12,1.45,vC.x);gl_FragColor=vec4(vP.y-origin.y,k.tall*on,n.x,n.z);dye=vec4(swardTone(k,vP.xz,vP.y).rgb,k.dry);}`
const field=`
 uniform sampler2D ground,dyes,trail;uniform vec3 origin;
 bool plot(vec2 p,out vec4 m){vec2 uv=(p-origin.xz)/${WINDOW.toFixed(1)}+.5;if(any(greaterThan(abs(uv-.5),vec2(.497)))){m=vec4(0.);return false;}m=textureLod(ground,uv,0.);
  // At an edge the map jumps: stand on top or below, never half way down.
  ivec2 i=ivec2(uv*${TEXELS.toFixed(1)});vec4 q=texelFetch(ground,i,0);
  if(abs(q.r-m.r)>.22){vec2 o=(uv*${TEXELS.toFixed(1)}-vec2(i)-.5)*${(WINDOW/TEXELS).toFixed(4)};m=q;m.r-=clamp(dot(q.ba,o)/sqrt(max(.2,1.-dot(q.ba,q.ba))),-.2,.2);}
  return true;}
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
  float h1=fract(blade.z+offset.w*.731),h2=fract(blade.w+offset.w*.397),t=position.z;
  vec4 m;vec3 eye=vec3(p.x,0.,p.y);
  gl_Position=vec4(3.,3.,3.,1.);
  if(!plot(p,m)||m.g<.018)return;
  vec3 o=vec3(p.x,m.r+origin.y-.015,p.y);
  float d=distance(cameraPosition,o)*grass;
  // Each blade leaves at its own distance, so nothing ends at a line.
  float in0=smoothstep(ring.x,ring.y,d+h1*(ring.y-ring.x)*.6),out0=1.-smoothstep(ring.z,ring.w,d+h2*(ring.w-ring.z)*.5);
  float k=in0*out0;if(k<.02)return;
  float tuft=nz(p*1.35),field=nz(p*.21+3.),arid=nz(p*.043+vec2(2.,11.))*.6+nz(p*.19)*.4;
  float h=m.g*1.12*(1.-.32*smoothstep(.55,.8,arid))*(.42+.62*h1)*(.5+.95*tuft)*(.78+.44*field)*k*form.z;
  float flat0=flattened(p);
  vec3 air=breeze(p,t*0.+clock());
  float a=blade.y+offset.w*3.;
  vec2 lean=vec2(cos(a),sin(a))*(.22+.42*h2)+air.xy*(.75+.5*h2)*smoothstep(.02,.3,h);
  if(flat0>.01){float side=sign(h2-.5);lean=mix(lean,normalize(carFront.xz+vec2(-carFront.z,carFront.x)*side*.5*h1)*2.6,flat0);h*=1.-.35*flat0;}
  float l=length(lean),s=min(1.,1./(.55+l*.75));
  vec2 c=lean*s*h;
  vec3 at=o+vec3(c.x*position.z*position.z,h*(position.z-.42*min(1.3,l)*s*position.z*position.z)*mix(1.,.38,flat0),c.y*position.z*position.z);
  vec3 to=normalize(cameraPosition-at),face=normalize(vec3(-sin(a),0.,cos(a))+cross(vec3(0.,1.,0.),to)*(.9*sign(dot(cross(vec3(0.,1.,0.),to),vec3(-sin(a),0.,cos(a)))+.001)));
  float w=max(form.y*(.7+.6*h2),d*.00062)*(1.-position.z*position.z*.86);
  at+=face*blade.x*w;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  // Beside the picture nobody asks for its colour.
  if(max(abs(gl_Position.x),abs(gl_Position.y))>1.3*gl_Position.w+.6)return;
  float up=smoothstep(1380.,1950.,o.y);
  vec3 n0=vec3(m.b,sqrt(max(.05,1.-m.b*m.b-m.a*m.a)),m.a);
  vec3 bn=normalize(cross(face,vec3(c.x,h,c.y)));if(dot(bn,to)<0.)bn=-bn;
  vec3 n=normalize(n0+bn*.55);
  vec4 dye=dyeAt(p);
  vec3 col=dye.rgb*mix(.62,1.34+.3*(h2-.5),smoothstep(-.05,1.,position.z))*mix(vec3(1.),vec3(1.05,1.04,.86),position.z);
  // Last year's straw.
  col=mix(col,vec3(.47,.42,.27),step(.93-.12*dye.a,h1)*.7);
  float vis=dapple(o,shadeAt(o+vec3(0.,h*position.z+.03,0.),n0)),ao=mix(.56,1.,smoothstep(0.,.7,position.z+(1.-min(1.,m.g*4.))*.5));
  float nl=dot(n,sun),into=pow(max(0.,-dot(to,sun)),2.);
  float open=clamp(daylight(o).b,.4,1.);
  col*=sumLight(skyTone(n.y)*ao*open,sunTone()*vis*(sqrt(max(0.,nl))*.82*ao+.16+into*.75*position.z));
  vC=fogged(col,at,distance(cameraPosition,at));
 }`
const bladeF=`varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}`
// Strips of scanned turf, clover, seed heads and flowers (tools/blender/turf.py)
// stand among the blades and carry the meadow into the distance. The ground
// lends them its colour, so near and far are one field.
const cardV=common+tone+wind+bloom+field+`
 attribute vec4 blade;attribute vec4 offset;uniform vec4 ring;uniform vec3 form;uniform float grass;
 varying vec2 vU;varying vec3 vP,vTint,vSky,vSun,vN,vX;varying float vH,vF;
 float clock(){return t;}
 void main(){
  vec2 q=position.xy-.5;float r=offset.z;
  if(r>.5)q=vec2(-q.y,q.x);if(r>1.5)q=vec2(-q.y,q.x);if(r>2.5)q=vec2(-q.y,q.x);
  vec2 p=offset.xy+(q+.5)*form.x;float h1=fract(blade.z+offset.w*.731),h2=fract(blade.w+offset.w*.397),h3=fract(h1*17.3+h2*5.1);
  vec4 m;gl_Position=vec4(3.,3.,3.,1.);if(!plot(p,m)||m.g<.03)return;
  float d=distance(cameraPosition,vec3(p.x,m.r+origin.y,p.y))*grass;
  float k=smoothstep(ring.x,ring.y,d+h1*(ring.y-ring.x)*.6)*(1.-smoothstep(ring.z,ring.w,d+h2*(ring.w-ring.z)*.6));if(k<.03)return;
  float high=smoothstep(1380.,1950.,m.r+origin.y);
  #ifdef SHRUB
  // Shrubs stand where the photo is green and dark, in thickets.
  vec3 sw=vec3(0.);vec4 seen=dyeAt(p);float lum=dot(seen.rgb,vec3(.3,.55,.15)),thick=nz(p*.075+9.)*.6+nz(p*.31+2.)*.4;
  if(h3>(.10+.9*smoothstep(.32,.23,lum))*smoothstep(.42,.62,thick)*(1.-smoothstep(2150.,2350.,m.r+origin.y)))return;
  for(int i=0;i<4;i++){vec4 e;vec2 o=vec2(i<2?1.5:0.,i<2?0.:1.5)*(i==0||i==2?1.:-1.);if(!plot(p+o,e)||e.g<.05)return;}
  float w0=fract(h3*37.7)+.35*(nz(p*.05+60.)-.5),kind=high<.35?(w0<.5?0.:w0<.8?3.:2.):w0<.18?3.:w0<.42?1.:w0<.60?0.:2.;
  #else
  // Which strip: mostly plain turf, flowers in drifts.
  vec3 sw=sward(p,high);float rich=sw.z*(1.-sw.y),wild=nz(p*.11+40.),kind=h3<.55?0.:1.;
  float fa=drift(p,0.),fb_=drift(p,1.),fc=drift(p,2.),fd=drift(p,3.),pick=fract(h3*7.7),much=.03+.36*rich;
  if(pick<.22+.3*wild)kind=2.;
  if(fract(h3*13.1)<(.06+.5*smoothstep(.5,.75,wild))*(1.-sw.y))kind=3.;
  if(pick<fa*much)kind=4.;else if(pick<(fa+fb_*(1.-.75*high))*much&&m.g>.16)kind=5.;else if(pick<(fa+fb_+fc*(1.-.4*high))*much)kind=6.;else if(pick<(fa+fb_+fc+fd*high)*much)kind=7.;
  #endif
  float a=blade.y+offset.w*6.283;
  // From above a strip would be a line. There it lies down, away from the
  // eye, and turns its face up.
  vec3 toEye=normalize(cameraPosition-vec3(p.x,m.r+origin.y,p.y));float over=smoothstep(.34,.85,dot(toEye,vec3(m.b,sqrt(max(.05,1.-m.b*m.b-m.a*m.a)),m.a)));vec2 to2=normalize(cameraPosition.xz-p);
  #ifdef SHRUB
  vec2 dir=vec2(cos(a),sin(a));
  #else
  vec2 across=vec2(-to2.y,to2.x),dir=vec2(cos(a),sin(a));
  dir=normalize(mix(dir,across*(dot(dir,across)<0.?-1.:1.),max(over*.85,mix(.35,.75,smoothstep(20.,70.,d)))));
  #endif
  float u=blade.x,v=position.z,W=form.y*(.8+.45*h2),H=.5*clamp(m.g/.21,.3,1.45)*(.78+.42*h1)*form.z;
  #ifdef SHRUB
  H=(.62+.5*h1)*mix(1.15,.8,high)*(kind<.5?mix(1.,.7,high):1.);
  #else
  if(kind>2.5)H=max(H,.36+.2*h1);
  #endif
  vec2 g=p+dir*u*W;vec4 e;if(!plot(g,e))return;
  float reach=abs(u)*W*1.35+.04;if(abs(e.r-m.r)>reach){e.r=clamp(e.r,m.r-reach,m.r+reach);e.g=0.;}
  float stand=smoothstep(.0,.6,e.g/m.g),flat0=flattened(g);
  vec3 n0=vec3(m.b,sqrt(max(.05,1.-m.b*m.b-m.a*m.a)),m.a);
  H*=k*stand*mix(.5,1.,smoothstep(.55,.8,n0.y))*(1.-.75*flat0);
  vec3 up=normalize(mix(vec3(0.,1.,0.),n0,mix(.35,.85,smoothstep(.88,.6,n0.y)))),air=breeze(g,clock());
  up=normalize(up-vec3(to2.x,0.,to2.y)*over*1.15);
  vec3 o=vec3(g.x,e.r+origin.y-.012-.03*(1.-stand),g.y);
  vP=o+up*H*.91*v+vec3(air.x,0.,air.y)*v*v*H*.3+vec3(dir.y,0.,-dir.x)*(h2-.5)*.5*H*v;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  // The strip above in the picture must not show at the top.
  vU=vec2((h1>.5?u:-u)*.49+.5,mix(.998,.09,v));vU=(vU+vec2(mod(kind,2.),floor(kind*.5)))*vec2(.5,ROWS);
  vX=vec3(dir.x,0.,dir.y)*(h1>.5?1.:-1.);vN=n0;vH=v*H;vF=d;
  vec4 dye=dyeAt(p);vTint=dye.rgb*(1.02+.22*(h2-.5));vTint=mix(vTint,vec3(dot(vTint,vec3(.3,.55,.15)))*vec3(1.12,1.02,.66),(.14+.3*dye.a)*h3);
  float open=clamp(daylight(o).b,.4,1.);
  vSky=skyTone(n0.y)*open;vSun=sunTone()*dapple(o,shadeAt(o+n0*.12,n0));
 }`
const cardF=common+tone+`
 uniform sampler2D turf,turfN,shrub,shrubN;varying vec2 vU;
 #ifdef SHRUB
 #define turf shrub
 #define turfN shrubN
 #endif
varying vec3 vP,vTint,vSky,vSun,vN,vX;varying float vH,vF;
 void main(){
  vec4 c=texture2D(turf,vU,-.4);vec2 px=vU*2048.;float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.4);
  float a=c.a*(1.+.3*level);if(a<.18)discard;
  float solid=sat((a-.42)/max(fwidth(a),.12)+.5);if(solid<.04)discard;
  vec3 m=texture2D(turfN,vU).rgb,to=normalize(cameraPosition-vP),face=normalize(cross(vX,vec3(0.,1.,0.)));if(dot(face,to)<0.)face=-face;
  vec2 q=m.xy*2.-1.;vec3 n=normalize(vX*q.x+vec3(0.,1.,0.)*q.y+face*sqrt(max(.05,1.-dot(q,q))));
  // Blades take the colour of the field; petals keep their own.
  vec3 ratio=c.rgb/vec3(.23,.249,.122);float grey=dot(ratio,vec3(.31,.52,.17));
  float petal=smoothstep(.35,.7,m.z);
  #ifdef SHRUB
  vec3 base=mix(c.rgb*1.16*mix(vec3(1.),vTint*vec3(3.7,3.4,6.),.3),c.rgb*.95,petal);
  #else
  vec3 base=mix(vTint*mix(vec3(grey),ratio,.5),c.rgb*.97,petal);
  #endif
  n=normalize(mix(vN,n,mix(.62,.3,smoothstep(10.,60.,vF))));
  float ao=mix(mix(.70,1.,smoothstep(.0,.12,vH)),.92,smoothstep(25.,90.,vF)),nl=dot(n,sun),into=pow(max(0.,-dot(to,sun)),3.);
  float front=max(0.,nl),through=(.10+.55*into)*smoothstep(.02,.16,vH);
  vec3 col=base*sumLight(vSky*ao,vSun*ao*sqrt(vec3(front)*.86+vec3(1.05,1.12,.45)*through));
  gl_FragColor=vec4(fogged(col,vP,distance(cameraPosition,vP)),solid);
 }`
const LODS=[
 // size of a tile, blades in it, segments, half width, height factor, rings
 {size:2.5,count:2025,seg:3,width:.0036,tall:.85,ring:[-2,-1,7,13]}
]
const CARDS=[
 // size of a tile, strips in it, half width, height factor, rings
 {size:3,count:196,width:.40,tall:1,ring:[-2,-1,13,21]},
 {size:6,count:169,width:.56,tall:1.03,ring:[12,19,40,56]},
 {size:14,count:196,width:.86,tall:1.1,ring:[36,52,80,108]},
 {size:9,count:64,width:.95,tall:1,ring:[-2,-1,120,168],shrub:true}
]
function tileGeometry(count,seg,rnd){
 const pos=[],blade=[],index=[]
 // Jittered grid: even cover without rows.
 const n=Math.ceil(Math.sqrt(count))
 for(let i=0;i<n*n;i++){
  const x=(i%n+rnd())/n,z=((i/n|0)+rnd())/n,a=rnd()*6.283,h1=rnd(),h2=rnd(),k=pos.length/3
  for(let j=0;j<seg;j++)for(const s of [-1,1]){pos.push(x,z,j/seg);blade.push(s,a,h1,h2)}
  pos.push(x,z,1);blade.push(0,a,h1,h2)
  for(let j=0;j<seg-1;j++)index.push(k+2*j,k+2*j+1,k+2*j+2,k+2*j+2,k+2*j+1,k+2*j+3)
  index.push(k+2*seg-2,k+2*seg-1,k+2*seg)
 }
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('blade',new T.Float32BufferAttribute(blade,4));g.setIndex(index);return g
}
function cardGeometry(count,rnd,pair=1){
 const pos=[],blade=[],index=[],n=Math.ceil(Math.sqrt(count))
 for(let i=0;i<n*n;i++){
  const x=(i%n+rnd())/n,z=((i/n|0)+rnd())/n,a=rnd()*6.283,h1=rnd(),h2=rnd()
  for(let j=0;j<pair;j++){const k=pos.length/3
   for(const u of [-1,0,1])for(const v of [0,1]){pos.push(x,z,v);blade.push(u,a+j*1.4,h1,h2)}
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
 build(stage,tiles){
  const u=stage.u,{renderer}=stage;let s=91;const rnd=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296
  // The map, drawn from above.
  const scene=this.scene=new T.Scene(),mat=new T.ShaderMaterial({uniforms:u,vertexShader:mapV,fragmentShader:mapF,side:T.DoubleSide,blending:T.NoBlending});scene.matrixWorldAutoUpdate=false
  this.bank=new T.ShaderMaterial({uniforms:u,vertexShader:mapV,fragmentShader:bankF,side:T.DoubleSide,blending:T.NoBlending});this.banked=0
  this.tiles=tiles.map(({geometry:g})=>{const m=new T.Mesh(g,mat);m.frustumCulled=false;scene.add(m);return {m,c:g.boundingSphere.center,r:g.boundingSphere.radius}})
  // Where anything grows, in cells of 4 m, read back a few frames later.
  this.few=new T.WebGLRenderTarget(CELLS,CELLS,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const full=new T.BufferGeometry();full.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
  const sum=new T.Mesh(full,new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,blending:T.NoBlending,vertexShader:'void main(){gl_Position=vec4(position,1.);}',
   fragmentShader:`uniform sampler2D ground;void main(){ivec2 a=ivec2(gl_FragCoord.xy)*${TEXELS/CELLS};float m=0.;for(int i=0;i<${TEXELS/CELLS};i+=2)for(int j=0;j<${TEXELS/CELLS};j+=2)m=max(m,texelFetch(ground,a+ivec2(i,j),0).g);gl_FragColor=vec4(m*3.,0.,0.,1.);}`}))
  sum.frustumCulled=false;this.sum=new T.Scene();this.sum.add(sum)
  // Where wheels have been. World space, repeats every 256 m, each square signed.
  const quad=new T.BufferGeometry();quad.setAttribute('position',new T.BufferAttribute(new Float32Array(3*6*64),3));quad.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*6*64),2))
  this.tracks=new T.Mesh(quad,new T.ShaderMaterial({depthTest:false,depthWrite:false,blending:T.NoBlending,side:T.DoubleSide,
   vertexShader:'varying vec2 k;void main(){k=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 k;void main(){gl_FragColor=vec4(k,0.,1.);}'}))
  this.tracks.frustumCulled=false;this.trackScene=new T.Scene();this.trackScene.add(this.tracks);this.queue=[];this.last=null
  renderer.setRenderTarget(this.trace);renderer.setClearColor(0,1);renderer.clear();renderer.setRenderTarget(null)
  const uniforms=l=>({...u,ring:{value:new T.Vector4(...l.ring)},form:{value:new T.Vector3(l.size,l.width,l.tall)}})
  const clock=x=>x.replace('attribute vec4 blade;','float clock(){return t;}\n attribute vec4 blade;').replace('t*0.+clock()','clock()').replace(',t=position.z;',';')
  this.layers=LODS.map(l=>({l,g:tileGeometry(l.count,l.seg,rnd),mat:new T.ShaderMaterial({uniforms:uniforms(l),vertexShader:clock(bladeV),fragmentShader:bladeF,side:T.DoubleSide})}))
  for(const l of CARDS)this.layers.push({l,g:cardGeometry(l.count,rnd,l.shrub?2:1),mat:new T.ShaderMaterial({uniforms:uniforms(l),vertexShader:cardV,fragmentShader:cardF,defines:l.shrub?{SHRUB:1,ROWS:.5}:{ROWS:.25},side:T.DoubleSide,alphaToCoverage:true})})
  for(const x of this.layers){
   x.a=new T.InstancedBufferAttribute(new Float32Array(4*1400),4).setUsage(T.DynamicDrawUsage);x.g.setAttribute('offset',x.a);x.g.instanceCount=0
   x.mesh=new T.Mesh(x.g,x.mat);x.mesh.frustumCulled=false;x.mesh.renderOrder=5;x.mesh.userData.meadow=true;stage.scene.add(x.mesh)
  }
  this.stage=stage;stage.meadow=this;this.frustum=new T.Frustum();this.m=new T.Matrix4();this.sphere=new T.Sphere();this.dir=new T.Vector3();this.dummy=new T.Camera()
  stage.world.press=(x,z,yaw,w=.3,l=.5,k=1)=>this.queue.length<60&&this.queue.push([x,z,yaw,w,l,k])
  ;(stage.alive||=[]).push((dt,c)=>this.update(c))
 },
 update(c){
  const {stage,dir}=this,{camera,renderer,world,u}=stage,o=u.origin.value,cam=camera.position
  camera.updateMatrixWorld();camera.getWorldDirection(dir);const f=Math.hypot(dir.x,dir.z)||1,ahead=68
  const cx=cam.x+dir.x/f*ahead,cz=cam.z+dir.z/f*ahead
  const seen=stage.ortho?.count||0
  if((cx-o.x)**2+(cz-o.z)**2>49||seen!==this.seen&&!stage.ortho.missing){
   this.seen=seen
   const px=WINDOW/TEXELS;o.set(Math.round(cx/px)*px,cam.y,Math.round(cz/px)*px)
   for(const g of (stage.banks||[]).slice(this.banked)){const m=new T.Mesh(g,this.bank);m.frustumCulled=false;m.updateMatrixWorld();this.scene.add(m);this.tiles.push({m,c:g.boundingSphere.center,r:g.boundingSphere.radius});this.banked++}
   for(const t of this.tiles)t.m.visible=Math.abs(t.c.x-o.x)<t.r+WINDOW/2&&Math.abs(t.c.z-o.z)<t.r+WINDOW/2
   renderer.setRenderTarget(this.map);renderer.setClearColor(0,0);renderer.render(this.scene,this.dummy);renderer.setRenderTarget(this.few);renderer.render(this.sum,this.dummy);renderer.setRenderTarget(null)
   const x=o.x-WINDOW/2,z=o.z-WINDOW/2;renderer.readRenderTargetPixelsAsync(this.few,0,0,CELLS,CELLS,new Uint8Array(CELLS*CELLS*4)).then(a=>{this.grown={x,z,a}}).catch(()=>{})
  }
  // Wheels off the tarmac leave a trail.
  const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
  if(c.away&&!(c.hop>.05)&&Math.abs(c.u)+Math.abs(c.v||0)>.4){
   const step=this.last?Math.min(3,Math.hypot(c.x-this.last[0],c.z-this.last[1])):0
   for(const [a,b] of [[1.3,-.78],[1.3,.78],[-1.2,-.78],[-1.2,.78]])world.press(c.x+cs*a-sn*b-cs*step*.5*Math.sign(c.u||1),c.z+sn*a+cs*b-sn*step*.5*Math.sign(c.u||1),c.yaw,.2,.3+step*.5)
  }
  this.last=[c.x,c.z]
  if(this.queue.length)this.draw()
  this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix,this.m.copy(camera.matrixWorld).invert()))
  const thin=u.grass.value
  for(const {l,a,g,mesh} of this.layers){
   const far=l.ring[3]/thin,near=Math.max(0,l.ring[0]/thin),s=l.size,r=s*.71+1;let n=0
   for(let i=Math.floor((cam.x-far)/s);i<=(cam.x+far)/s;i++)for(let j=Math.floor((cam.z-far)/s);j<=(cam.z+far)/s;j++){
    const x=(i+.5)*s,z=(j+.5)*s,d=Math.hypot(x-cam.x,z-cam.z);if(d>far+r||d<near-r||n>=1400||!this.grows(x-s/2,z-s/2,s))continue
    const y=this.height(i,j,s,x,z);if(y===null)continue
    this.sphere.center.set(x,y,z);this.sphere.radius=r+s*.35+1;if(!this.frustum.intersectsSphere(this.sphere))continue
    const h=Math.imul(i*73856093^j*19349663,83492791)>>>0
    a.array[n*4]=i*s;a.array[n*4+1]=j*s;a.array[n*4+2]=h&3;a.array[n*4+3]=(h>>>8&1023)/1024;n++
   }
   g.instanceCount=n;mesh.visible=n>0;a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true
  }
 },
 /** False only when it is known that no blade stands in this square. */
 grows(x,z,s){
  const g=this.grown;if(!g)return true
  const c=WINDOW/CELLS,a=Math.floor((x-g.x)/c),b=Math.floor((x+s-g.x)/c),d=Math.floor((z-g.z)/c),e=Math.floor((z+s-g.z)/c)
  if(a<0||d<0||b>=CELLS||e>=CELLS)return true
  for(let j=d;j<=e;j++)for(let i=a;i<=b;i++)if(g.a[(j*CELLS+i)*4]>8)return true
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
