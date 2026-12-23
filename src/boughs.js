import * as T from 'three'
import {vec,common} from './graphics.js'
import {wind} from './world/wind.js'
import {grainy} from './world/land.js'
import {tone} from './world/tone.js'

// The trees near the road. tools/trees.py grows them from scanned sprays and
// lays every bough on two cards: one follows it from above, one stands along
// it. With each corner comes how much light reaches that part of the crown.
export const KINDS=12,BROAD=8
/** trees.bin: for every kind corners of 24 bytes, then triangles. */
function shapes(buf){
 const head=new Int32Array(buf,0,1+KINDS*2),out=[];let at=(1+KINDS*2)*4
 for(let k=0;k<KINDS;k++){
  const n=head[1+k*2],m=head[2+k*2],g=new T.BufferGeometry(),b=(Type,size,offset,norm)=>new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Type(buf,at,n*24/Type.BYTES_PER_ELEMENT),24/Type.BYTES_PER_ELEMENT),size,offset,norm)
  g.setAttribute('position',b(Int16Array,3,0,true));g.setAttribute('uv',b(Int16Array,2,4,true))
  g.setAttribute('normal',b(Int8Array,4,12,true));g.setAttribute('along',b(Int8Array,4,16,true));g.setAttribute('light',b(Int8Array,4,20,true))
  at+=n*24;g.setIndex(new T.BufferAttribute(new Uint16Array(buf,at,m),1));at+=m*2+m*2%4;out.push(g)
 }
 return out
}
/** Colour of one tree among many: no two alike, and never far from measured
 * needles and leaves. id 0 to 1, species 0 spruce, 1 larch, 2 broadleaf. */
export const coat=`
 vec3 coat(float id,float id2,float species){
  vec3 a=species<.5?mix(vec3(.68,.70,1.02),vec3(.86,.77,.88),id):species<1.5?mix(vec3(.84,.82,.95),vec3(.96,.86,.88),id):mix(vec3(.78,.78,.95),vec3(.96,.86,.92),id);
  return a*mix(.84,1.14,id2);
 }`
const vertex=common+wind+coat+`
attribute vec4 origin,form,facing,along,light;uniform float larch;
varying vec3 world,paint,vN,vT;
varying vec4 vKind;varying vec3 vLight;
varying vec2 coord;
void main(){
  float far=length(origin.xz-cameraPosition.xz);
  if(far>72.){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 p=position*2.;
  mat2 turn=mat2(form.y,form.z,-form.z,form.y)/form.x;
  vec2 q=turn*p.xz*form.x;float y=p.y,out0=length(p.xz);
  world=origin.xyz+vec3(q.x,y*origin.w,q.y+y*form.w);
  float style=floor(facing.w*4.+.5);
  vN=vec3(turn*facing.xz,0.).xzy;vN.y=facing.y;vT=vec3(turn*along.xz,0.).xzy;vT.y=along.y;
  bool leafy=style<1.5;bool broad=style>.5&&style<1.5;
  // Trunks give way to a gust slowly, boughs swing after them, leaves shiver.
  vec3 air=breeze(origin.xz,t),near=breeze(world.xz,t);
  float phase=dot(origin.xz,vec2(.53,.252)),heavy=broad?1.35:.8;
  world.xz+=air.xy*(.11+.012*origin.w)*y*y*heavy;
  if(leafy){
   vec3 wave=sin(vec3(2.1,1.7,2.6)*t*(.8+.5*near.z)+phase+world*vec3(.9,1.3,1.1));
   world+=vec3(near.x,-.35*near.z,near.y)*.2*out0*heavy+wave*(.01+.045*near.z)*(.3+out0);
   if(broad)world+=sin(t*vec3(9.,11.,8.)+world.zxy*7.)*(.003+.016*near.z);
  }
  coord=uv*2.*(leafy?1.:8.);
  float id=fract(phase*.37),id2=fract(phase*1.91);
  paint=(leafy?coat(id,id2,broad?2.:larch):vec3(1.))*abs(along.w)*2.;
  vec2 l=turn*light.yw;vec3 c=vec3(l.x,light.z,l.y);
  // How much of the sun gets through the crown to here, and of the sky.
  vLight=vec3(clamp(light.x+dot(c,sun),0.,1.),clamp(light.x+.62*light.z,broad?.2:.07,1.),0.);
  vKind=vec4(style,sign(along.w),far,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragment=common+tone+grainy+`
uniform sampler2D twigs,twigsN,bark;
varying vec3 world,paint,vN,vT;
varying vec4 vKind;varying vec3 vLight;
varying vec2 coord;
void main(){
  bool wood=vKind.x>1.5,broad=vKind.x>.5&&!wood;
  vec3 v=normalize(cameraPosition-world),N=normalize(vN),n=N,base;float thin=0.,a=1.,solid=1.;
  if(wood){
    base=textureGrad(bark,.502+fract(coord)*.495,dFdx(coord)*.495,dFdy(coord)*.495).rgb*.8*paint;
    if(vKind.x>2.5){// White paper bark, short dark dashes across it, black scars lower down.
      float dash=smoothstep(.70,.80,fb(vec2(coord.x*34.,world.y*42.)))*smoothstep(.40,.62,fb(vec2(coord.x*11.+5.,world.y*3.1)));
      float scar=smoothstep(.62,.72,fb(vec2(coord.x*15.+9.,world.y*4.3))+.05*fb(vec2(coord.x*70.,world.y*60.)));
      vec3 paper=vec3(.76,.745,.70)*(.86+.18*fb(vec2(coord.x*20.,world.y*7.)));base=mix(paper,base*.55,max(dash*.8,scar));}
    if(dot(n,v)<0.)n=-n;
  }else{
    vec4 leaf=texture2D(twigs,coord,-.3);
    // Mip levels thin out what is fine: give it back, so crowns stay full.
    vec2 px=coord*3072.;float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.3);
    a=leaf.a*(1.+(broad?.1:.34)*level)*(1.-smoothstep(46.,72.,vKind.z));
    // A card seen from its edge steps back for the other one.
    vec3 f=normalize(cross(dFdx(world),dFdy(world)));a*=smoothstep(.04,.3,abs(dot(f,v)));
    // Decided before any light is worked out.
    if(a<.12)discard;
    solid=sat((a-(broad?.44:.36))/max(fwidth(a),.1)+.5);if(solid<.03)discard;
    vec3 m=texture2D(twigsN,coord,.8).rgb;vec2 q=m.xy*2.-1.;vec3 T_=normalize(vT-N*dot(vT,N)),B=cross(N,T_)*vKind.y;
    float side=dot(f,v)*dot(f,N)<0.?-1.:1.;
    n=normalize(T_*q.x+B*q.y+N*side*sqrt(max(.03,1.-dot(q,q))));thin=m.z;
    base=leaf.rgb*(1./1.8)*paint;
  }
  vec3 field=daylight(world);
  float vis=mix(shadeAt(world,vec3(0.,1.,0.)),smoothstep(.04,.96,field.g),wood?0.:.35);
  vis=dapple(world,vis)*(wood?mix(.25,1.,vLight.x):smoothstep(.02,broad?.6:.85,vLight.x));
  float nl=dot(n,sun),open=field.b*pow(vLight.y,.5);
  // Light on the side one sees, and light that comes through from behind.
  float front=sat(wood?nl:nl*.82+.18),through=wood?0.:sat(-nl*.8+.28)*thin*(broad?1.1:.4)*(.7+.9*pow(max(0.,-dot(v,sun)),3.));
  vec3 rgb=base*sumLight(skyTone(wood?n.y:mix(n.y,1.,.35*(1.-.6*nightfall)))*max(open*(1.-.08*nightfall),mix(.42,.32,nightfall)),sunTone()*vis*sqrt(vec3(front)+vec3(1.02,1.06,.42)*through));
  if(!wood){vec3 h=normalize(v+sun);rgb=sumLight(rgb,sunTone()*vis*(broad?.09:.1)*pow(max(0.,dot(n,h)),12.)*(1.-smoothstep(12.,45.,vKind.z)*.8));}
  gl_FragColor=vec4(fogged(rgb,world,length(cameraPosition-world)),wood?1.-smoothstep(60.,72.,vKind.z):solid);
}`
export function nursery(stage,data){
 const list=shapes(data.trees)
 const make=larch=>new T.ShaderMaterial({vertexShader:vertex,
  fragmentShader:fragment,uniforms:{...stage.u,larch:{value:larch?1:0}},side:T.DoubleSide,alphaToCoverage:true,defines:{NEARBY:1}})
 const mats=[make(false),make(true)]
 const tiles=new Map()
 return {
  add(x,y,z,h,w,k,az,tilt){
   const key=(Math.floor(x/40)*2000+Math.floor(z/40))*16+k
   if(!tiles.has(key))tiles.set(key,{k,o:[],f:[],box:new T.Box3()})
   const cell=tiles.get(key)
   cell.o.push(x,y-.11,z,h+.11)
   cell.f.push(w,w*Math.cos(az),w*Math.sin(az),h*tilt)
   cell.box.expandByPoint(vec(x,y,z));cell.box.expandByPoint(vec(x,y+h,z))
  },
  finish(){
   for(const {k,o,f,box} of tiles.values()){
    const g=new T.InstancedBufferGeometry(),b=list[k]
    for(const [name,from] of [['position','position'],['uv','uv'],['facing','normal'],['along','along'],['light','light']])g.setAttribute(name,b.attributes[from])
    g.setIndex(b.index)
    g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(o),4))
    g.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(f),4))
    g.instanceCount=o.length/4
    g.boundingSphere=box.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=8
    const m=new T.Mesh(g,mats[k===6||k===7?1:0]);m.renderOrder=3
    stage.scene.add(m)
    stage.chunk(m,g.boundingSphere.center,g.boundingSphere.radius,73)
   }
  }
 }
}
