import * as T from 'three'
import {binary} from '../assets.js'
import {SKY,SHADE,PAD,WIDE,TALL} from './sky.js'
import * as probes from '../world/probes.js'

/** The atmosphere, computed instead of painted: small molecules scatter blue
 * light, dust and moisture scatter white light forwards, ozone takes a little
 * orange out. Computed once per time of day into a small picture of the clear
 * sky. A second small map says how much light the slopes around a place throw
 * back, and up to which height the air there lies in shadow (tools/air.py).
 * Both lie in the free corner of the cloud map, so no shader needs another
 * texture unit. */
const LW=256,LH=128,MW=440,MH=352,X0=SHADE+3*PAD,Y0=SKY+PAD,Y1=Y0+LH+PAD,X1=X0+MW+PAD
if(X1+probes.PW>WIDE||Y0+probes.PH>TALL)throw Error('No room for the probes beside the sky')
export const probeLight=probes.probeLight(X1,Y0,WIDE,TALL)
/** Heights of the eye the clear sky is computed for. */
const FROM=[1150,2350]
const f=x=>x.toFixed(1)
export const skyView=`
  uniform vec3 skyTint,sunTint,airHaze,airSun,glowTint;
  uniform float airThick,airMist;
  uniform vec4 airLayer;
  uniform sampler2D sky;
  // Clear air, without clouds and without the disc of the sun.
  vec3 openSky(vec3 d){
    float el=asin(clamp(d.y,0.,1.));
    float turn=acos(clamp(dot(normalize(d.xz+1e-5),normalize(sun.xz)),-1.,1.));
    vec2 q=sqrt(vec2(turn*.3183099,el*.6366198));
    return textureLod(sky,(vec2(${f(X0+.5)},${f(Y0+.5)})+q*vec2(${f(LW-1)},${f(LH-1)}))/vec2(${f(WIDE)},${f(TALL)}),0.).rgb;
  }
  // rgb: light thrown back by the land around a place. a: from this height on
  // the air is in the sun.
  vec4 landAt(vec2 p){
    vec2 q=clamp((p+vec2(10000.,7000.))/vec2(20000.,16000.),0.,1.);
    return textureLod(sky,(vec2(${f(X0+.5)},${f(Y1+.5)})+q*vec2(${f(MW-1)},${f(MH-1)}))/vec2(${f(WIDE)},${f(TALL)}),0.);
  }
  // How much air lies on a way, for air that thins out with height.
  float column(float eyeY,float dy,float dist,float H){
    float x=clamp(dy/H,-12.,60.);
    return dist*exp(-(max(eyeY,900.)-1000.)/H)*(abs(x)>.001?(1.-exp(-x))/x:1.);
  }
  // Fog that fills the valley up to a height, and cloud that hides the
  // mountains above another. Neither has a flat edge.
  float rolling(vec2 p){
    vec2 q=p*.0011+vec2(t*.0021,t*.0009);
    return sin(q.x*3.1+1.7*sin(q.y*2.3))*.5+sin(q.y*5.3+1.3*sin(q.x*4.1+t*.007))*.3+sin(q.x*11.+q.y*7.+2.*sin(q.y*9.))*.14;
  }
  float layers(vec3 from,vec3 view,float dist){
    vec3 there=from+view*dist;float roll=rolling(from.xz+view.xz*min(dist,5200.));
    float low=min(from.y,there.y),high=max(from.y,there.y),tall=max(high-low,1.);
    float fog=airLayer.x+70.*roll,top=airLayer.z+130.*roll;
    return airLayer.y*dist*(clamp((fog-low)/max(tall,40.),0.,1.)*.75+.25*clamp((fog+120.-low)/max(tall,240.),0.,1.))
      +airLayer.w*dist*(.8*clamp((high-top)/max(tall,60.),0.,1.)+.2*clamp((high-top+260.)/max(tall,400.),0.,1.));
  }
  // The same in front of the open sky.
  vec3 skyBehind(vec3 L,vec3 from,vec3 view,float veil){
    float tau=layers(from,view,8900.)*1.08,mu=dot(view,sun),g=1.58-1.5*mu,pass=1.-veil*(1.-exp(-tau));
    vec3 J=airSun*airSun*(.62*.109/(g*sqrt(g))+.095)+airHaze*airHaze;
    float heap=rolling(view.xz/max(.18,view.y+.12)*2600.);
    return L*pass+J*(1.+.16*heap*smoothstep(.0,.4,view.y))*(1.-pass);
  }
  // Light that arrives through the air, and light the air adds. Linear.
  // lit: which part of the way lies in the sun.
  vec3 throughAir(vec3 L,vec3 from,vec3 view,float dist,float lit,float veil){
    float dy=view.y*dist,mu=dot(view,sun);
    vec3 small=vec3(5.1,12.,29.2)*1e-6*airThick*column(from.y,dy,dist,8000.);
    float large=.7e-5*airThick*column(from.y,dy,dist,700.)+airMist*column(from.y,dy,dist,150.);
    if(airLayer.y+airLayer.w>0.){
      large+=layers(from,view,dist);
      // Cold air settles near the bottom of the gorge. Sample the
      // sheltered valley mid-ray so that crests stay clear above the mist.
      if(airLayer.y>0.&&dist>40.){
        vec3 mid=from+view*min(dist*.52,2100.);
        float hollow=smoothstep(2.,76.,landAt(mid.xz).a-mid.y);
        float bank=1.-smoothstep(1220.,1480.,mid.y);
        large+=airLayer.y*min(dist,1100.)*.29*hollow*bank;
      }
    }
    // Low, sheltered air scatters more light than the clear crests.
    if(dist>420.&&airLayer.y==0.){
      vec3 middle=from+view*min(dist*.56,3100.);
      float pocket=smoothstep(-48.,120.,landAt(middle.xz).a-middle.y);
      large+=pocket*.000045*min(3700.,dist-420.)*(1.-smoothstep(1500.,2350.,middle.y));
    }
    vec3 tau=small+large*1.12,pass=exp(-tau);
    float g=1.58-1.5*mu;
    float ahead=.62*.109/(g*sqrt(g))+.38*.25;
    vec3 beam=airSun*airSun*lit,all=airHaze*airHaze;
    vec3 J=(small*(beam*.1875*(1.+mu*mu)+all)+large*(beam*ahead+all))/max(tau,vec3(1e-9));
    L=L*pass+J*(1.-pass)*veil;
    // The map ends somewhere. Before that, everything is sky.
    float end=smoothstep(9000.,16500.,dist);
    if(end>0.){vec3 s=openSky(vec3(view.x,max(view.y,.004),view.z));L=mix(L,s*s,end*veil);}
    return L;
  }`

const model=`
 varying vec2 vUV;
 uniform float mie;
 const float RG=6360000.,RT=6460000.,PI=3.1415926536;
 float hit(vec3 p,vec3 d,float R){float b=dot(p,d),c=dot(p,p)-R*R,h=b*b-c;if(h<0.)return -1.;h=sqrt(h);return -b-h>0.?-b-h:-b+h;}
 bool ground(vec3 p,vec3 d){float b=dot(p,d);return b<0.&&b*b-dot(p,p)+RG*RG>0.;}
 void matter(float h,out vec3 small,out float large,out vec3 gone){
  small=vec3(5.802,13.558,33.1)*1e-6*exp(-h/8000.);large=3.996e-6*mie*exp(-h/1200.);
  gone=small+large*1.11+vec3(.65,1.881,.085)*1e-6*max(0.,1.-abs(h-25000.)/15000.);
 }
 vec3 reach(vec3 p,vec3 d){
  if(ground(p,d))return vec3(0.);
  float s=hit(p,d,RT);vec3 sum=vec3(0.);
  for(int i=0;i<16;i++){float a=float(i)/16.,b=float(i+1)/16.,t0=s*a*a,t1=s*b*b;vec3 r,g;float m;matter(length(p+d*(t0+t1)*.5)-RG,r,m,g);sum+=g*(t1-t0);}
  return exp(-sum);
 }`
// Light that has been scattered more than once, after Hillaire (2020).
const often=model+`
 void main(){
  float mu=vUV.x*2.-1.;vec3 p=vec3(0.,RG+max(1.,vUV.y*vUV.y*60000.),0.),s=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.),two=vec3(0.),again=vec3(0.);
  for(int i=0;i<64;i++){
   float y=1.-2.*(float(i)+.5)/64.,a=float(i)*2.39996323,q=sqrt(1.-y*y);vec3 d=vec3(cos(a)*q,y,sin(a)*q);
   bool g=ground(p,d);float len=g?hit(p,d,RG):hit(p,d,RT);vec3 T0=vec3(1.),L=vec3(0.),F=vec3(0.);
   for(int k=0;k<20;k++){
    float t=len*(float(k)+.5)/20.,dt=len/20.;vec3 x=p+d*t,r,e;float m;matter(length(x)-RG,r,m,e);
    vec3 st=exp(-e*dt),sc=(r+m)*(1.-st)/max(e,vec3(1e-12));
    L+=T0*sc*reach(x,s)*.0795775;F+=T0*sc;T0*=st;
   }
   if(g){vec3 x=p+d*len,u=normalize(x);L+=T0*reach(u*(RG+2.),s)*max(0.,dot(u,s))*.3/PI;}
   two+=L/64.;again+=F/64.;
  }
  gl_FragColor=vec4(sqrt(two/(1.-min(again,.95))),1.);
 }`
const clear=model+`
 uniform sampler2D many;
 uniform vec2 low;uniform float power,high;uniform vec3 filter_,lowFilter;
 void main(){
  vec2 q=(gl_FragCoord.xy-.5)/vec2(${f(LW-1)},${f(LH-1)});q*=q;
  float el=q.y*1.5707963,a=q.x*PI;
  vec3 d=vec3(cos(el)*cos(a),sin(el),cos(el)*sin(a)),s=vec3(low.x,low.y,0.),p=vec3(0.,RG+high,0.);
  float len=hit(p,d,RT),mu=dot(d,s),pr=.0596831*(1.+mu*mu),g=.76,k=1.+g*g-2.*g*mu,pm=.0795775*(1.-g*g)/(k*sqrt(k));
  vec3 L=vec3(0.),T0=vec3(1.);
  for(int i=0;i<48;i++){
   float t0=len*pow(float(i)/48.,2.),t1=len*pow(float(i+1)/48.,2.),dt=t1-t0;
   vec3 x=p+d*(t0+t1)*.5,r,e;float m;float h=length(x)-RG;matter(h,r,m,e);
   vec3 sunny=reach(x,s),psi=texture2D(many,vec2(dot(normalize(x),s)*.5+.5,sqrt(clamp(h/60000.,0.,1.)))).rgb;psi*=psi;
   vec3 S=sunny*(r*pr+m*pm)+psi*(r+m),st=exp(-e*dt);
   L+=T0*S*(1.-st)/max(e,vec3(1e-12));T0*=st;
  }
  gl_FragColor=vec4(sqrt(max(L*power*mix(lowFilter,filter_,smoothstep(.02,.42,d.y+.10*(1.-d.x)*.5)),0.)),1.);
 }`
const stamp=`
 uniform sampler2D skyA,skyB,upA,upB,mapA,mapB,giA,giB;uniform float blend,climb;
 void main(){
  if(gl_FragCoord.x>${f(X1-PAD/2)}){
   ivec2 c=clamp(ivec2(gl_FragCoord.xy)-ivec2(${X1},${Y0}),ivec2(0),ivec2(${probes.PW-1},${probes.PH-1}));
   gl_FragColor=mix(texelFetch(giA,c,0),texelFetch(giB,c,0),blend);return;
  }
  vec2 p=gl_FragCoord.xy-vec2(${f(X0)},${f(Y0)});
  if(p.y<${f(LH+PAD/2)}){vec2 q=clamp(p,vec2(.5),vec2(${f(LW-.5)},${f(LH-.5)}))/vec2(${f(LW)},${f(LH)});gl_FragColor=vec4(mix(mix(texture2D(skyA,q).rgb,texture2D(upA,q).rgb,climb),mix(texture2D(skyB,q).rgb,texture2D(upB,q).rgb,climb),blend),1.);return;}
  p.y-=${f(LH+PAD)};vec2 q=clamp(p,vec2(.5),vec2(${f(MW-.5)},${f(MH-.5)}))/vec2(${f(MW)},${f(MH)});
  gl_FragColor=mix(texture2D(mapA,q),texture2D(mapB,q),blend);
 }`
const pass=(fragmentShader,uniforms)=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:'varying vec2 vUV;void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position,1.);}',depthTest:false,depthWrite:false,blending:T.NoBlending}))
 m.frustumCulled=false;return m
}
/** What the land gives back, as a texture of four numbers. */
export async function landMap(name){
 const raw=await binary('air-'+name),n=MW*MH,top=new Uint16Array(raw,0,n),c=new Uint8Array(raw,n*2),a=new Uint16Array(n*4),h=T.DataUtils.toHalfFloat
 const root=new Uint16Array(256);for(let i=0;i<256;i++)root[i]=h((i/255)**2*.5)
 for(let i=0;i<n;i++){a[i*4]=root[c[i*3]];a[i*4+1]=root[c[i*3+1]];a[i*4+2]=root[c[i*3+2]];a[i*4+3]=h(top[i]/10)}
 const t=new T.DataTexture(a,MW,MH,T.RGBAFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
}
export class Air{
 constructor(stage){
  this.stage=stage;this.camera=new T.OrthographicCamera();this.skies={}
  this.u={high:{value:1800},mie:{value:4},many:{value:null},low:{value:new T.Vector2()},power:{value:6},filter_:{value:new T.Vector3(1,1,1)},lowFilter:{value:new T.Vector3(1,1,1)}}
  this.often=pass(often,this.u);this.clear=pass(clear,this.u)
  this.s={skyA:{value:null},skyB:{value:null},upA:{value:null},upB:{value:null},climb:{value:0},mapA:{value:null},mapB:{value:null},giA:{value:null},giB:{value:null},blend:{value:0}}
  this.stamp_=pass(stamp,this.s)
 }
 target(w,h){return new T.WebGLRenderTarget(w,h,{type:this.stage.optics.hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,minFilter:T.LinearFilter})}
 draw(mesh,to){const r=this.stage.renderer,was=r.getRenderTarget(),auto=r.autoClear;r.autoClear=false;r.setRenderTarget(to);r.render(mesh,this.camera);r.setRenderTarget(was);r.autoClear=auto}
 /** The clear sky of a time of day, seen from the bottom of the valley and
  * from above the pass. Most of the dust lies between the two, so the road
  * climbs out of a milky sky into a deep blue one. */
 sky(name,m){
  if(this.skies[name])return this.skies[name].map(t=>t.texture)
  const {u}=this,up=Math.sin(m.height*Math.PI/180),many=this.target(32,32),to=FROM.map(()=>this.target(LW,LH))
  u.mie.value=m.mie;u.low.value.set(Math.sqrt(1-up*up),up);u.power.value=m.power;u.filter_.value.set(...(m.filter||[1,1,1]));u.lowFilter.value.set(...(m.low||m.filter||[1,1,1]))
  this.draw(this.often,many);u.many.value=many.texture;FROM.forEach((h,i)=>{u.high.value=h;this.draw(this.clear,to[i])});many.dispose()
  this.skies[name]=to;return to.map(t=>t.texture)
 }
 /** From one time of day to another, 0 to 1. */
 set(a,b,blend){Object.assign(this,{ready:true});const {s}=this;[s.skyA.value,s.upA.value]=a.sky;s.mapA.value=a.map;[s.skyB.value,s.upB.value]=b.sky;s.mapB.value=b.map;s.giA.value=a.probes;s.giB.value=b.probes;s.blend.value=blend;this.evening=a.evening+(b.evening-a.evening)*blend}
 stamp(target){
  if(!this.ready)return
  this.s.climb.value=Math.max(0,Math.min(1,(this.stage.camera.position.y-FROM[0])/(FROM[1]-FROM[0])))
  target.viewport.set(0,0,WIDE,TALL);target.scissor.set(X0-PAD/2,Y0-PAD/2,WIDE-X0+PAD/2,TALL-Y0+PAD/2);this.draw(this.stamp_,target)
  this.stage.banks_?.stamp(target)
 }
}
