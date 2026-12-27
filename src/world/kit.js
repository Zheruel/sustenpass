import * as T from 'three'
import {common} from '../graphics.js'
import {Shape} from '../stock.js'
import {tone,tones} from './tone.js'
import {inscriptions} from './inscriptions.js'

export const SNOW=[.8,.8,.77],PINE=[.47,.33,.2],OAK=[.33,.205,.115],ZINC=[.56,.58,.6],INK=[.05,.055,.07]
/** Finishes live in the red channel: 2 per finish plus the colour. */
export const paint=c=>c,wood=c=>[2+c[0],c[1],c[2]],straw=c=>[4+c[0],c[1],c[2]],print=[6.9,.9,.9],metal=c=>[8+c[0],c[1],c[2]],cloth=[16.9,.9,.9],skin=c=>[18+c[0],c[1],c[2]]

/** Dressed granite and what is carved or cast: bronze, sandstone, painted
 * stone and a tablet by lamplight. The picture is its own height. */
export const stone=c=>[10+c[0],c[1],c[2]],BRONZE=[12.9,.1,1],SANDSTONE=[12.9,.4,1],LETTERED=[12.9,.9,1],LAMPLIT=[12.9,.7,1],pool=[14.9,.9,.9]
export const bulb=c=>[20+c[0],c[1],c[2]]
/** Everything with a picture on it, drawn once at load. */
function atlas(){
 const canvas=document.createElement('canvas'),n=256,c=canvas.getContext('2d')
 canvas.width=canvas.height=1024;const at=inscriptions(c)
 c.fillStyle='rgb(196,22,24)';c.fillRect(0,0,n,n);c.fillStyle='rgb(228,227,222)'
 // Arms one sixth longer than wide, as the law has it.
 const w=n*.1875,l=w*7/6;c.fillRect(n/2-w/2,n/2-w/2-l,w,w+2*l);c.fillRect(n/2-w/2-l,n/2-w/2,w+2*l,w)
 const map=new T.CanvasTexture(canvas);map.anisotropy=8;map.colorSpace=T.NoColorSpace
 return {map,at:{...at,swiss:[.002,.752,.246,.246]}}
}

const vertex=`
 attribute vec3 color;
 uniform float t,gusting,gale;
 varying vec3 vC,vP,vN,vL;varying vec2 vUV;
 void main(){
  vec3 p=position,n=normal;
  #ifdef USE_INSTANCING
  mat4 m=modelMatrix*instanceMatrix;
  #else
  mat4 m=modelMatrix;
  #endif
  if(color.x>16.&&color.x<17.98){
   // Cloth: the free edge swings most. color.y holds how free, color.z the size.
   vec3 o=m[3].xyz;
   float k=color.y,ph=dot(o.xz,vec2(.7,.31))+position.y*1.7+position.x*1.1;
   float gust=.42+.55*gusting+.25*gale+.16*sin(t*.61+o.x*.02+o.z*.017);
   float w=sin(t*5.1-k*5.5+ph)*.6+sin(t*8.3-k*9.+ph*1.7)*.25+.5*gust;
   vec3 d=normal*w*k*color.z*gust;
   p+=d;n=normalize(normal-vec3(.55)*k*cos(t*5.1-k*5.5+ph)*vec3(1.,.2,0.));
  }
  vec4 q=m*vec4(p,1.);
  vP=q.xyz;vN=mat3(m)*n;vC=color;vUV=uv;vL=position;
  gl_Position=projectionMatrix*viewMatrix*q;
 }`
const fragment=common+tone+`
 varying vec3 vC,vP,vN,vL;varying vec2 vUV;
 uniform sampler2D prints;
 void main(){
  float style=floor(vC.x*.5+.0001);
  vec3 base=vec3(vC.x-2.*style,vC.yz),e=normalize(cameraPosition-vP),n=normalize(vN);
  bool back=dot(n,e)<0.;if(back)n=-n;
  // Cloth and prints are one sheet thin: ask for shade a hand's width towards the sun.
  float vis=shadeAt(style==3.||style==8.?vP+sun*.09:vP,n),d=length(cameraPosition-vP),wrap=0.,gloss=0.,glow=0.;
  if(style==1.){
   vec2 g=vUV*vec2(1.3,21.);
   float ring=fb(g+vec2(0.,2.6*fb(vUV*vec2(.9,6.)))),fine=fb(vUV*vec2(5.,160.));
   base*=.62+.42*ring+.28*fine;base=mix(base,vec3(dot(base,vec3(.33)))*vec3(1.05,1.02,.98),.22*ring);
  }else if(style==2.){
   vec2 g=abs(vN.y)>.7?vL.zx:vec2(vL.x+vL.z,vL.y);g+=.02*fb(g*9.);
   float a=fb(g*vec2(17.,210.)),b=fb(mat2(.93,.36,-.36,.93)*g*vec2(23.,170.)),c=fb(mat2(.88,-.47,.47,.88)*g*vec2(31.,240.));
   base*=.5+.36*a+.36*max(b,c)+.3*smoothstep(.72,.9,c);base=mix(base,base*vec3(.9,.98,.72),fb(vL.xy*5.+vL.z*3.));wrap=.25;
  }else if(style==3.||style==8.){
   vec4 ink=texture2D(prints,vUV);base=pow(ink.rgb,vec3(1.13));
   if(style==8.){wrap=.55;}else{float f=fb(vL.xy*vec2(2.,60.));base*=.9+.16*f;gloss=.1;}
  }else if(style==4.){
   vec3 r=reflect(-e,n);base*=.86+.22*fb(vL.xz*31.+vL.y*17.);
   gloss=.5;
  }else if(style==5.){
   // Split and pointed granite: a coarse grain, dark mica, rain and lichen.
   vec2 g=abs(vN.y)>.7?vL.xz:vec2(vL.x+.83*vL.z,vL.y+.21*(vL.x-vL.z));
   float a=fb(g*7.3),b=fb(g*41.),c=fb(g*173.),up=smoothstep(.2,.9,n.y);
   base*=.62+.30*a+.26*b+.24*c;base*=1.-.35*smoothstep(.72,.85,fb(g*97.+3.));
   base=mix(base,vec3(.47,.47,.31),.42*smoothstep(.62,.78,fb(g*4.7+9.)*.7+.3*b)*(.35+.65*up));
   n=normalize(n+.55*(vec3(b,c,a)-.5)*(1.-smoothstep(8.,40.,d)));gloss=0.;
  }else if(style==6.){
   vec3 ink=texture2D(prints,vUV).rgb;float h=dot(ink,vec3(.3,.6,.1));
   // Height from the picture, slope from the screen.
   vec3 px=dFdx(vP),py=dFdy(vP),r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1);
   vec2 dh=vec2(dFdx(h),dFdy(h))*.006*(1.-smoothstep(6.,26.,d));
   n=normalize(abs(det)*n-sign(det)*(dh.x*r1+dh.y*r2));
   float grain=fb(vUV*vec2(700.,500.)),stain=fb(vUV*vec2(31.,9.));
   if(vC.y<.2){base=mix(vec3(.20,.165,.13),vec3(.60,.47,.32),h*h);base=mix(base,vec3(.27,.36,.31),.35*stain*(1.-h));gloss=.42;}
   else if(vC.y<.6)base=vec3(.60,.60,.51)*(.40+.72*h)*(.86+.16*grain+.12*stain);
   else base=pow(ink,vec3(1.1))*(.84+.12*grain+.10*stain);
   if(vC.y>.6&&vC.y<.8)glow=2.;
  }else if(style==7.){
   base=vec3(.10,.15,.14);gloss=1.4;
   n=normalize(n+.16*vec3(fb(vP.xz*9.+t*1.7)-.5,0.,fb(vP.zx*11.-t*1.3)-.5));
  }else if(style==9.)wrap=.35;
  else if(style==10.)glow=.05;
  float nl=dot(n,sun),direct=sqrt(clamp((nl+wrap)/(1.+wrap),0.,1.));
  float open=clamp(daylight(vP).b,.45,1.);
  vec3 col=base*sumLight(skyTone(n.y)*open,sunTone()*direct*vis);
  if(style==8.)col+=base*base*sunTone()*vis*.34*max(0.,-dot(e,sun)+.35);
  float fres=pow(1.-max(0.,dot(n,e)),4.);
  if(gloss>0.){
   vec3 r=reflect(-e,n);
   col=mix(col,skyColour(vec3(r.x,abs(r.y),r.z))*(.55+.45*open),gloss*(.18+.6*fres));
   col+=sunTone()*pow(max(0.,dot(r,sun)),60.)*vis*gloss*.8;
  }
  if(style==6.&&glow>1.)col=base*vec3(.40,.335,.25)*(.75+.25*n.y);
  else if(style==10.)col=base*(.5+glow*3.2)+glow*vec3(.5,.36,.16);else col+=base*glow*7.+glow*vec3(2.,2.2,2.5);
  gl_FragColor=vec4(fogged(col,vP,d),1.);
 }`
/** Shared by props and everything festive in the world. One program, one
 * texture. */
export function festive(stage){
 if(stage.festive)return stage.festive
 const {map,at}=atlas();stage.renderer.initTexture(map)
 const material=new T.ShaderMaterial({uniforms:{...tones(stage),prints:{value:map}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
 return stage.festive={material,at,map}
}
/** Shape with pictures and wood grain. */
export class Kit extends Shape{
 constructor(at){super();this.at=at}
 /** A board: the grain runs along its longest side. */
 plank(c,w,h,l,...rest){
  const g=new T.BoxGeometry(w,h,l).toNonIndexed(),p=g.attributes.position,uv=g.attributes.uv,s=[w,h,l],a=s.indexOf(Math.max(...s)),j=this.list.length*.37
  for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)];uv.setXY(i,q[a]+j*3.1,q[(a+1)%3]+q[(a+2)%3]+j)}
  return this.put(g,wood(c),...rest)
 }
 pole(c,p,q,r,r2=r,n=8){
  const n0=this.list.length;this.link(wood(c),p,q,r,r2,n)
  const uv=this.list[n0].attributes.uv,len=Math.hypot(...p.map((v,i)=>v-q[i]))
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*len+n0,uv.getX(i)*r*6);return this
 }
 /** A picture. free: how far the cloth may swing, by u and v from 0 to 1. */
 print(name,w,h,x=0,y=0,z=0,rx=0,ry=0,rz=0,{ink=print,free=null,swing=.1,nu=1,nv=1,flip=false}={}){
  const g=new T.PlaneGeometry(w,h,nu,nv).toNonIndexed(),uv=g.attributes.uv,[u,v,du,dv]=this.at[name],c=[]
  for(let i=0;i<uv.count;i++){const a=uv.getX(i),b=uv.getY(i);c.push(free?[cloth[0],free(a,b),swing]:ink);uv.setXY(i,u+(flip?1-a:a)*du,v+b*dv)}
  let i=0;return this.put(g,()=>c[i++],x,y,z,rx,ry,rz)
 }
 geometry(){
  const out=super.geometry(),a=new Float32Array(out.attributes.position.count*2);let o=0
  for(const g of this.list){if(g.attributes.uv)a.set(g.attributes.uv.array,o);o+=g.attributes.position.count*2}
  out.setAttribute('uv',new T.BufferAttribute(a,2));return out
 }
}
