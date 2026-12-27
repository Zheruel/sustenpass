import * as T from 'three'
import {SKY,SHADE,PAD,WIDE,TALL,BANK} from './sky.js'

/** Clouds among the mountains: caps on the summits, banks that lie along a
 * flank and, in the early mist, shreds that climb out of the woods. Each one
 * has a body of its own that is marched through the same noise as the sky, at
 * the size of the light in the air, up to whatever stands in front of it. The
 * envelope stays where the mountain makes it; the air streams through.
 *
 * x, z: middle. a, b: half length and width in metres, turned by yaw.
 * base, thick: metres above the sea. hug: how far it reaches from the slope.
 * The last three numbers: how full in the morning, golden light and mist. */
const LIST=[
 // Around the pass: Sustenspitz, Heuberg and the ridge to the north.
 [4330,1720,980,560,.35,2590,430,300,.86,.93,.95],[3790,-660,760,430,-.3,2455,290,230,.62,.80,.95],
 [3290,-2280,1150,650,.5,2640,430,320,.90,.86,1],[3900,-2750,1000,600,1.1,2720,400,300,.60,.93,.9],
 [4250,-3700,1100,620,.2,2650,400,300,.74,.6,.9],
 // Over the Steingletscher: Sustenhorn, Gwaechtenhorn, Tierberge.
 [4500,2650,1200,620,1.35,2830,460,280,.80,.94,1],[4500,3700,1250,700,1.0,2900,480,300,.64,.86,.9],
 [3150,4650,1350,760,.1,2740,430,300,.72,.88,.95],[640,4500,1400,700,-.2,2800,500,320,.93,.86,1],
 [-300,3350,1050,560,.15,2610,430,300,.76,.92,1],[1750,4350,1000,620,.0,2690,360,260,.45,.72,.9],
 // South of the Gadmertal.
 [-860,2300,1100,560,.12,2500,420,300,.86,.80,1],[-2900,1800,1150,560,-.1,2310,380,280,.80,.62,1],
 [-4300,1650,1000,560,.2,2200,360,280,.55,.7,1],
 // The limestone wall of the Gadmerflue and what lies behind it.
 [-1650,-2900,1500,560,.32,2650,420,300,.93,.88,1],[-300,-3450,1200,600,.2,2630,430,300,.68,.9,1],
 [900,-3850,1200,640,.1,2690,440,320,.88,.74,.95],[-4300,-2050,1300,520,.25,2300,380,280,.84,.9,1],
 [-5500,-1500,1100,560,.4,2260,390,280,.62,.8,1],[2100,-3500,900,520,.4,2600,330,260,.5,.66,.9],
 // Uri, beyond the pass.
 [7300,1750,1500,800,.3,2800,480,320,.86,.92,1],[6700,-4200,1500,760,.3,2620,440,320,.80,.86,1],
 // Early: the night's damp leaves the forest in shreds.
 [-2700,520,620,230,.1,1560,210,150,0,.0,.97],[-1500,760,560,220,.2,1660,230,160,0,0,.95],
 [-700,-1050,640,240,.15,1720,220,150,0,0,.97],[600,900,600,250,-.3,1780,240,170,0,0,.94],
 [1500,1500,620,260,.6,1980,240,170,0,0,.92],[-3300,-1250,700,240,.2,1600,230,150,0,0,.97],
 [2600,1250,560,240,.5,2170,230,160,0,0,.95],[1200,-1500,640,260,.3,2010,250,170,0,0,.96],
]
const MOOD={morning:8,golden:9,mist:10},N=LIST.length
const X=[-10000,-7000],SPAN=[20000,16000]
/** Shared by the picture and the shadow. */
export const field=`
 uniform highp sampler3D volume;uniform sampler2D heights;
 varying vec4 vA,vB;varying vec3 vC,vP;
 vec2 inward(vec2 p){float c=cos(vB.z),s=sin(vB.z);return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);}
 float cloud(vec3 p,bool fine){
  float h=(p.y-vA.z)/vA.w;
  if(h<-.12||h>1.)return 0.;
  vec2 q=inward(p.xz-vA.xy)/vB.xy;float e=1.-dot(q,q);
  if(e<=0.)return 0.;
  // Air climbs the slope and slides over the top.
  vec3 w=(p-vec3(7.5,1.3,4.)*t)/2300.+vec3(vB.w,vB.w*.37,vB.w*.61);
  vec4 n=texture(volume,w);
  float up=p.y-textureLod(heights,(p.xz-vec2(${X[0]}.,${X[1]}.))/vec2(${SPAN[0]}.,${SPAN[1]}.),0.).r;
  // Flat below, where the damp condenses. Uneven above.
  float form=smoothstep(-.10,.13,h+.16*(n.b-.5))*(1.-smoothstep(.22+.36*n.a,1.,h));
  float near=1.-smoothstep(.25*vC.x,vC.x*(1.+.9*(n.b-.35)),up);
  float cover=min(1.,e*2.4)*form*mix(.42,1.,near)*vC.y;
  float d=(n.r-.5)*1.3+.5-mix(1.08,.12,cover);
  if(d<=0.)return 0.;
  if(fine){
   vec4 f=texture(volume,w*2.7+.09*n.gba);
   vec4 g=texture(volume,w*7.9+.05*f.abg);
   float k=(f.r+f.g)*.31+g.g*.26+g.a*.12;
   d-=smoothstep(.72,.25,k)*.72*(1.-smoothstep(.45,1.,d));
  }
  return max(0.,d);
 }`
const vertex=`
 attribute vec4 iA,iB;attribute vec3 iC;
 varying vec4 vA,vB;varying vec3 vC,vP;
 void main(){
  vA=iA;vB=iB;vC=iC;
  float c=cos(iB.z),s=sin(iB.z);vec2 q=position.xz*iB.xy;
  vP=vec3(iA.x+c*q.x-s*q.y,iA.z+iA.w*(position.y*.5+.5)*1.12-iA.w*.12,iA.y+s*q.x+c*q.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`
export const look=common=>common+field+`
 uniform vec2 lens,airPixel,pixel;uniform sampler2D zmap,beams;
 uniform float turnOf,steps;
 uniform mat4 toWorld;uniform vec3 eyeAt,eyeDir,sunInk,skyInk,baseInk;
 float phase(float g,float m){float k=1.+g*g-2.*g*m;return (1.-g*g)/(k*sqrt(k));}
 void main(){
  vec2 at=gl_FragCoord.xy*airPixel;
  // The same point of the depth as the light in the air stands for.
  vec2 here=(floor((at+.25*pixel)/pixel)+.5)*pixel;
  float depth=texture2D(zmap,here).r,z=lens.x/(lens.y-depth);
  vec4 far=toWorld*vec4(here*2.-1.,1.,1.);
  vec3 ray=far.xyz;ray/=dot(ray,eyeDir);float slant=length(ray);vec3 d=ray/slant;
  float end=depth>=1.?1e5:z*slant;
  // Where the ray is inside the elliptic column.
  vec2 o=inward(eyeAt.xz-vA.xy)/vB.xy,v=inward(d.xz)/vB.xy;
  float a=dot(v,v),b=dot(o,v),c=dot(o,o)-1.,q=b*b-a*c;
  if(q<=0.)discard;q=sqrt(q);
  float t0=(-b-q)/a,t1=(-b+q)/a,low=vA.z-vA.w*.12,high=vA.z+vA.w;
  float k0=(low-eyeAt.y)/d.y,k1=(high-eyeAt.y)/d.y;
  t0=max(max(t0,min(k0,k1)),0.);t1=min(min(t1,max(k0,k1)),end);
  if(t1<=t0+1.)discard;
  ivec2 cell=ivec2(gl_FragCoord.xy)&3;
  int j=((cell.x^cell.y)&1)*8+((cell.y&1)*4)+(((cell.x^cell.y)>>1)&1)*2+((cell.y>>1)&1);
  float jitter=fract((float(j)+.5)/16.+turnOf);
  float count=clamp(ceil((t1-t0)/62.),5.,steps),dt=(t1-t0)/count,s=t0+dt*jitter;
  float mu=dot(d,sun),lobe=.61*phase(.62,mu)+.44*phase(-.2,mu)+.05*phase(.92,mu);
  vec3 sum=vec3(0.);float T0=1.,deep=0.,weight=0.;
  for(float i=0.;i<count;i++){
   vec3 p=eyeAt+d*s;float r=cloud(p,true);
   if(r>.002){
    float shadow=0.;
    shadow+=cloud(p+sun*38.,true)*70.;shadow+=cloud(p+sun*105.,false)*96.;shadow+=cloud(p+sun*250.,false)*190.;
    shadow*=4.;
    float height=clamp((p.y-vA.z)/vA.w,0.,1.);
    float beam=1.31*exp(-shadow*.051)+.29*exp(-shadow*.0091)+.042*exp(-shadow*.0016);
    float lining=smoothstep(.32,.94,mu)*exp(-shadow*.041);
    // In the shadow of a mountain a cloud is as grey as the slope behind it.
    vec4 land=landAt(p.xz);float day=smoothstep(-40.,45.,p.y-land.a);
    // How much of the sky the heaps above and in front leave open.
    float open=exp(-(cloud(p+vec3(0.,58.,0.)-d*24.,false)*230.)*.03);
    vec3 glow=sunInk*beam*lobe*(1.-.6*exp(-r*15.))*(1.+.42*lining)*.62*day
      +mix(baseInk*.95,skyInk*1.1,.35+.65*height)*(.42+.58*open)+land.rgb*.42*(1.-height);
    float gone=1.-exp(-r*dt*.13);
    sum+=T0*gone*glow;deep+=T0*gone*s;weight+=T0*gone;T0*=1.-gone;
    if(T0<.03)break;
   }
   s+=dt;
  }
  if(weight<.004)discard;
  vec3 c_=throughAir(sum/weight,eyeAt,d,deep/weight,texture2D(beams,at).a,1.);
  gl_FragColor=vec4(c_*weight,weight);
 }`
// The way of the light through one bank, seen from the sun.
const shadeV=`
 attribute vec4 iA,iB;attribute vec3 iC;uniform vec3 sun;
 varying vec4 vA,vB;varying vec3 vC,vP;
 void main(){
  vA=iA;vB=iB;vC=iC;
  float c=cos(iB.z),s=sin(iB.z);vec2 q=position.xz*iB.xy*1.3+vec2(0.);
  vec2 p=vec2(iA.x+c*q.x-s*q.y,iA.y+s*q.x+c*q.y);
  // Everything is measured where its ray of sun crosses one level.
  p+=sun.xz/max(.12,sun.y)*(${BANK.level}.-iA.z-.4*iA.w);
  vP=vec3(p.x,0.,p.y);
  gl_Position=vec4((p-vec2(${BANK.x}.,${BANK.z}.))/vec2(${BANK.w*BANK.cell}.,${BANK.h*BANK.cell}.)*2.-1.,0.,1.);
 }`
const shadeF=`uniform vec3 sun;uniform float t;`+field+`
 void main(){
  vec2 slope=sun.xz/max(.12,sun.y);float s=0.;
  for(int i=0;i<7;i++){float y=vA.z+vA.w*(float(i)+.5)/7.;s+=cloud(vec3(vP.x+slope.x*(y-${BANK.level}.),y,vP.z+slope.y*(y-${BANK.level}.)),false);}
  gl_FragColor=vec4(exp(-s*vA.w/7./max(.3,sun.y)*.028));
 }`
export class Banks{
 constructor(stage){
  this.stage=stage;this.camera=new T.OrthographicCamera();this.scene=new T.Scene();this.casts=new T.Scene();this.fill=[0,0,0];this.count=0
  const box=new T.BoxGeometry(2,2,2),flat=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
  const at=this.at={iA:4,iB:4,iC:3}
  for(const k in at){at[k]=new T.InstancedBufferAttribute(new Float32Array(N*at[k]),at[k]);at[k].setUsage(T.DynamicDrawUsage)}
  const make=(g,m)=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',g.attributes.position);q.setIndex(g.index);for(const k in at)q.setAttribute(k,at[k]);const o=new T.Mesh(q,m);o.frustumCulled=false;o.matrixAutoUpdate=false;return o}
  this.u={volume:stage.clouds.u.volume,heights:{value:null},steps:{value:18}}
  const {sunInk,skyInk,baseInk}=stage.clouds.u
  this.make=(common,u)=>{
   this.mesh=make(box,new T.ShaderMaterial({uniforms:{...stage.u,...u,...this.u,sunInk,skyInk,baseInk},vertexShader:vertex,fragmentShader:look(common),side:T.BackSide,depthTest:false,depthWrite:false,transparent:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}))
   this.scene.add(this.mesh)
  }
  this.cast=make(flat,new T.ShaderMaterial({uniforms:{...this.u,sun:stage.u.sun,t:stage.u.t},vertexShader:shadeV,fragmentShader:shadeF,side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true,
   blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.SrcAlphaFactor}))
  this.casts.add(this.cast);this.order=LIST.map((_,i)=>i);this.ink=new T.Color()
 }
 /** The whole land from above, once: 20 metres a texel. */
 survey(tiles){
  const r=this.stage.renderer,[w,h]=SPAN
  const target=new T.WebGLRenderTarget(1000,800,{type:T.HalfFloatType,format:T.RedFormat,minFilter:T.LinearFilter,depthBuffer:true})
  const cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,1,6000);cam.position.set(X[0]+w/2,5000,X[1]+h/2);cam.up.set(0,0,1);cam.lookAt(X[0]+w/2,0,X[1]+h/2);cam.updateMatrixWorld()
  // Seen from above with south at the top the picture is mirrored. Undo it.
  cam.projectionMatrix.elements[0]*=-1
  const scene=new T.Scene(),m=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying float y;void main(){gl_FragColor=vec4(y,0.,0.,1.);}'})
  scene.matrixWorldAutoUpdate=false
  for(const g of tiles){const o=new T.Mesh(g,m);o.frustumCulled=false;scene.add(o)}
  r.getClearColor(this.ink);const a=r.getClearAlpha();r.setClearColor(0,1);r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.setClearColor(this.ink,a)
  m.dispose();this.u.heights.value=target.texture
 }
 /** a and b: names of the moods, blend from one to the other. */
 weather(a,b=a,f=1){this.mix=[MOOD[a]??8,MOOD[b]??8,f];this.last=null}
 update(){
  const {position:p}=this.stage.camera,[ka,kb,f]=this.mix||[8,8,1]
  if(this.last&&(p.x-this.last.x)**2+(p.z-this.last.z)**2<400)return
  this.last={x:p.x,z:p.z}
  const full=i=>LIST[i][ka]*(1-f)+LIST[i][kb]*f,far=i=>(LIST[i][0]-p.x)**2+(LIST[i][1]-p.z)**2,{iA,iB,iC}=this.at
  this.order.sort((a,b)=>far(b)-far(a));let n=0
  for(const i of this.order){
   const [x,z,a,b,yaw,base,thick,hug]=LIST[i],k=full(i);if(k<.3)continue
   iA.array.set([x,z,base-60,thick*1.25],n*4);iB.array.set([a*1.3,b*1.45,yaw,i*.6180339%1],n*4);iC.array.set([hug*1.35,k,0],n*3);n++
  }
  for(const q of [iA,iB,iC])q.needsUpdate=true
  this.count=this.cast.geometry.instanceCount=n;if(this.mesh)this.mesh.geometry.instanceCount=n
 }
 /** Shadows, into the free corner beside the map of the sky. */
 stamp(target){
  if(!this.u.heights.value)return
  const r=this.stage.renderer,was=r.getRenderTarget(),auto=r.autoClear,a=r.getClearAlpha();r.getClearColor(this.ink);this.update()
  target.viewport.set(BANK.u,BANK.v,BANK.w,BANK.h);target.scissor.set(BANK.u-2,BANK.v-2,BANK.w+4,BANK.h+4)
  r.autoClear=false;r.setRenderTarget(target);r.setClearColor(0xffffff,1);r.clear(true,false,false)
  target.scissor.set(BANK.u+1,BANK.v+1,BANK.w-2,BANK.h-2);r.setRenderTarget(target);r.render(this.casts,this.camera)
  target.viewport.set(0,0,WIDE,TALL);r.setClearColor(this.ink,a);r.setRenderTarget(was);r.autoClear=auto
 }
 draw(target){
  const r=this.stage.renderer,a=r.getClearAlpha();r.getClearColor(this.ink);this.update()
  this.u.steps.value=this.stage.thrift?11:18
  r.setClearColor(0,0);r.setRenderTarget(target);r.render(this.scene,this.stage.camera);r.setClearColor(this.ink,a)
 }
}
