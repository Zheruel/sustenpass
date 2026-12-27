import * as T from 'three'

/** Colour of the picture: a film negative and its print, worked out once per
 * light and kept as a table of 48 by 48 by 48 colours. The developer reads two
 * texels instead of doing the sums for every pixel, so they may be long ones.
 *
 * In: light in the primaries of sRGB after exposure. Out: display values. */
const N=48,LOW=-10,STOPS=16
const table=`
uniform vec4 grade;
uniform float wide;
// How the three layers see. Leaves send red to the green layer and turn
// olive, the sky sends green to the blue one and stays clear of violet.
const mat3 layers=mat3(.823,.034,.0, .170,.910,.040, .007,.056,.960);
vec3 encode(vec3 c){return mix(12.92*c,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 decode(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
void main(){
  vec2 cell=floor(gl_FragCoord.xy);float slice=floor(cell.x/${N}.);
  vec3 at=vec3(mod(cell.x,${N}.),cell.y,slice)/${N-1}.;
  vec3 L=exp2(at*${STOPS}.+(${LOW}.));
  // Stops from middle grey, layer by layer.
  vec3 e=log2(max(layers*L,1e-6)/.18);
  e+=vec3(log2(grade.x),0.,log2(grade.y))*2.4;
  float m=dot(e,vec3(.28,.60,.12)),span=max(e.r,max(e.g,e.b))-min(e.r,min(e.g,e.b));
  // Each developed layer holds back its neighbours: midtones gain colour.
  // The eye and the film both see little colour in the dark, blue least of all.
  float dark=1.-smoothstep(-5.6,-1.3,m);
  float couple=(1.+.16*exp(-.07*m*m))*(1.-.42*dark)*mix(1.,grade.w/1.064,.9);
  vec3 off=e-m;
  // Strong colours are already strong. They keep their distance from the edge.
  off*=couple/(1.+.034*span*max(0.,couple));
  // Shade under a blue sky: the camera sees it bluer than anyone standing in it.
  // Blue paint is much purer than that and stays as it is.
  float shaded=(1.-smoothstep(-2.6,.9,m))*(1.-smoothstep(1.9,3.7,span));
  off=mix(off,off*vec3(.58,.80,.52),shaded*step(off.r,0.)*step(0.,off.b));
  e=m+off;
  // Negative on print: straight in the middle, a long shoulder for snow and
  // cloud, a long toe that ends in the grey of the paper, never in a hole.
  float k=.752*grade.z/1.505;
  vec3 v=1./(1.+exp(-(k*e+.272)));
  v=.020+.982*max(vec3(0.),v-.008*exp(-v*22.));
  float y=dot(v,vec3(.2126,.7152,.0722));
  // Dyes take light away. A saturated colour on film is deeper, not brighter.
  float top=max(v.r,max(v.g,v.b)),low=min(v.r,min(v.g,v.b)),pure=(top-low)/max(.02,top);
  v*=1.-.115*pure*pure*smoothstep(.08,.55,top)*(1.-smoothstep(.86,1.,top));
  // Foliage above all: in photographs of the pass it is a third darker than
  // the pale granite next to it.
  v*=1.-.20*smoothstep(.10,.55,(v.g-v.b)/max(.02,v.g))*smoothstep(-.02,.06,v.g-v.r);
  // Whites of the print are a little warm, its shadows a little cool.
  float curve=y*(1.-y);
  v+=curve*mix(vec3(-.020,.004,.022),vec3(.034,.010,-.026),smoothstep(.16,.84,y));
  vec3 c=decode(clamp(v,0.,1.));
  // The dyes of the print reach further than an sRGB screen. Where the screen
  // reaches further too, let them.
  float g=dot(c,vec3(.2126,.7152,.0722));
  c=g+(c-g)*mix(1.06,1.12,wide);
  if(wide>.5)c=mat3(.8224620,.0331941,.0170827, .1775380,.9668058,.0723974, .0,.0,.9105199)*c;
  // Back inside the screen along the line to grey, so no hue tips over.
  g=clamp(g,0.,1.);
  vec3 d=c-g;float fit=1.;
  for(int i=0;i<3;i++){float r=d[i]>0.?(1.-g)/max(d[i],1e-6):g/max(-d[i],1e-6);fit=min(fit,r);}
  c=g+d*mix(1.,fit,step(fit,1.));
  gl_FragColor=vec4(encode(clamp(c,0.,1.)),1.);
}`
export const readNegative=`
uniform sampler2D negativeMap;
vec3 negative(vec3 L){
  vec3 p=clamp((log2(max(L,1e-6))-(${LOW}.))/${STOPS}.,0.,1.)*${N-1}.;
  float s=min(floor(p.z),${N-2}.),y=(p.y+.5)/${N}.,x=p.x+.5;
  return mix(textureLod(negativeMap,vec2((s*${N}.+x)/${N*N}.,y),0.).rgb,textureLod(negativeMap,vec2(((s+1.)*${N}.+x)/${N*N}.,y),0.).rgb,p.z-s);
}`
export class Negative{
 constructor(renderer,type,pass){
  const gl=renderer.getContext()
  // A screen that shows more than sRGB gets it. Browsers convert the rest.
  this.wide=false
  if('drawingBufferColorSpace' in gl&&globalThis.matchMedia?.('(color-gamut: p3)').matches)try{gl.drawingBufferColorSpace='display-p3';this.wide=gl.drawingBufferColorSpace==='display-p3'}catch{}
  this.map=new T.WebGLRenderTarget(N*N,N,{type,depthBuffer:false})
  this.key='';this.pass=pass
 }
 /** The table for the light of this moment. Drawn only when that changes. */
 update(renderer,camera,grade){
  const g=grade.value,key=[g.x,g.y,g.z,g.w].map(x=>x.toFixed(4)).join()+this.wide
  if(key===this.key)return
  this.key=key
  this.mesh||=this.pass(table,{grade,wide:{value:+this.wide}})
  this.mesh.material.uniforms.wide.value=+this.wide
  renderer.setRenderTarget(this.map);renderer.render(this.mesh,camera)
 }
}
