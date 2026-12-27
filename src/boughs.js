import * as T from 'three'
import {vec,common} from './graphics.js'
import {pineLimbs} from './world/limbs.js'
import {shoots} from './shoots.js'
import {wind,wake} from './world/wind.js'
import {grainy} from './world/land.js'
import {tone} from './world/tone.js'

// The trees near the road. tools/trees.py grows them from scanned sprays and
// lays every bough on two cards: one follows it from above, one stands along
// it. With each corner comes how much light reaches that part of the crown.
export const KINDS=16,BROAD=12
/** trees.bin: for every kind corners of 24 bytes, then triangles. */
function shapes(buf){
 const head=new Int32Array(buf,0,1+KINDS*2),out=[];let at=(1+KINDS*2)*4
 if(head[0]!==KINDS)throw Error('Tree atlas and meshes disagree')
 for(let k=0;k<KINDS;k++){
  const n=head[1+k*2],m=head[2+k*2],g=new T.BufferGeometry(),b=(Type,size,offset,norm)=>new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Type(buf,at,n*24/Type.BYTES_PER_ELEMENT),24/Type.BYTES_PER_ELEMENT),size,offset,norm)
  g.setAttribute('position',b(Int16Array,3,0,true));g.setAttribute('uv',b(Int16Array,2,4,true))
  g.setAttribute('normal',b(Int8Array,4,12,true));g.setAttribute('along',b(Int8Array,4,16,true));g.setAttribute('light',b(Int8Array,4,20,true))
  at+=n*24;g.setIndex(new T.BufferAttribute(new Uint16Array(buf,at,m),1));at+=m*2+m*2%4
  if(k<BROAD)pineLimbs(g)
  out.push(g)
 }
 return out
}
/** Colour of one tree among many: no two alike, and never far from measured
 * needles and leaves. id 0 to 1, species 0 spruce, 1 larch, 2 broadleaf. */
export const coat=`
 vec3 coat(float id,float id2,float species){
  vec3 a=species<.5?mix(vec3(.68,.70,1.02),vec3(.86,.77,.88),id):species<1.5?mix(vec3(.84,.82,.95),vec3(.96,.86,.88),id):mix(vec3(.80,.74,.98),vec3(.93,.82,.97),id);
  return a*mix(.8,1.17,id2);
 }
 vec3 foliage(vec2 p,float species){
  // Young growth and the colour of the soil carry across a stand. Keep
  // individual tints identical in the close model and the distant views.
  float grove=.5+.24*sin(dot(p,vec2(.078,.039)))+.26*cos(dot(p,vec2(.026,-.058)));
  vec2 seed=fract(vec2(dot(p,vec2(.619,.837)),dot(p,vec2(.371,.293))));
  vec3 c=coat(mix(seed.x,grove,.36),mix(seed.y,grove,.27),species);
  // Copper tips on exposed conifers, pale new growth in scattered stands.
  // Stable by root in both the branch mesh and its distant impostor.
  float flush=smoothstep(.57,.98,grove*.41+seed.y*.59);
  float faded=smoothstep(.79,.98,seed.x)*(.32+.68*grove);
  c*=mix(vec3(1.),vec3(1.07,1.055,.93),flush);
  c*=mix(vec3(1.),species<.5?vec3(1.17,.97,.86):vec3(1.05,1.0,.95),faded);
  return c*mix(vec3(.87,.958,1.095),vec3(1.055,1.035,.98),grove);
 }`
const vertex=common+wind+wake+coat+`
attribute vec4 origin,form,light;
#ifdef BLADES
 attribute vec4 mx,my,mz,cover,tip;
 attribute vec3 pigment;
 uniform vec2 grown;
#else
 attribute vec4 facing,along;
 uniform float larch;
 #ifndef HARDWOOD
  attribute float limb;
 #endif
#endif
#ifdef HARDWOOD
 uniform float twigRange;
 varying float detail;
 #ifndef BLADES
  attribute vec3 shootCenter;
 #endif
#endif
varying vec3 world,paint,vN,vT;
varying vec4 vKind;varying vec3 vLight;
varying vec2 coord;
void main(){
  float far=length(origin.xz-(cameraPosition+lodShift).xz);
  if(far>72.){gl_Position=vec4(3.,3.,3.,1.);return;}
  mat2 turn=mat2(form.y,form.z,-form.z,form.y)/form.x;
  #ifdef BLADES
    vec4 here=vec4(position*2.,1.);
    vec4 skin=vec4(pigment,step(.0001,uv.x));
    vec3 p=vec3(dot(mx,here),dot(my,here),dot(mz,here));
    // Undo the unequal horizontal and vertical stretch of this survey tree
    // when moving a normal from the unscaled shoot to world space.
    vec3 axis=vec3(dot(mx.xyz,normal),dot(my.xyz,normal),dot(mz.xyz,normal));
    axis*=grown.xyx/vec3(form.x,origin.w,form.x);
    vN=normalize(vec3(turn*axis.xz,axis.y).xzy);
    vT=vec3(0.);
    float style=1.;
    vec3 shootCenter=tip.yzw;
    paint=skin.rgb*tip.x*mix(vec3(1.),foliage(origin.xz,2.),skin.a);
    coord=uv;
  #else
    vec3 p=position*2.;
    float style=floor(facing.w*4.+.5);
    vN=vec3(turn*facing.xz,facing.y).xzy;vT=vec3(turn*along.xz,along.y).xzy;
  #endif
  #ifdef HARDWOOD
    vec2 cp=turn*shootCenter.xz*form.x;
    vec3 centre=vec3(cp.x,shootCenter.y*origin.w,cp.y+shootCenter.y*form.w);
    detail=smoothstep(0.,min(1.55,twigRange*.48),twigRange-length((origin.xyz-(cameraPosition+lodShift))+centre));
    #ifndef BLADES
      if(style<1.5&&detail>.999){gl_Position=vec4(3.,3.,3.,1.);return;}
    #endif
  #endif
  vec2 q=turn*p.xz*form.x;float y=p.y,out0=length(p.xz);
  // A single smooth deformation per tree keeps the trunk and every
  // attached twig joined while breaking up repeated branch silhouettes.
  float phase=dot(origin.xz,vec2(.53,.252));
  float bend=sin(phase+12.*y),gust=cos(phase*.47-8.3*y);
  float nearWeight=1.-smoothstep(27.,67.,far);
  float reach=dot(p.xz,vec2(bend,gust))*nearWeight;
  // Bend the whole leader around the same anchor as the crown cards.
  q*=1.+.146*reach;
  q.x+=form.x*.084*y*y*sin(phase);
  world=origin.xyz+vec3(q.x,y*origin.w+form.x*(.148*reach-.09*out0*out0*nearWeight),q.y+y*form.w);
  #ifndef HARDWOOD
   // Keep the entire spray and its wooden core together. Low and exposed
   // trees lose more tips. Wind shears the crown away from the valley.
   float alpine=smoothstep(1370.,2010.,origin.y);
   float seed=fract(limb*41.73+phase*.127);
   float broken=1.-smoothstep(.028,.115+.076*alpine,seed);
   float size=fract(limb*217.38+phase*.057);
   float joint=smoothstep(.04,.40,out0)*nearWeight;
   // Shared branch IDs keep every needle attached to its limb.
   float leanSide=dot(q,vec2(.86,.51))/max(.05,form.x);
   float growth=joint*(.056+.49*(size-.5)-.75*broken+.11*leanSide*alpine);
   // Lower branches sag under older needles, leaders reach for the sun.
   float sweep_=sin(phase*1.61+limb*17.);
   world.y+=joint*form.x*(.31*(y-.52)+.20*sweep_)*out0;
   world.xz+=joint*vec2(-q.y,q.x)*.18*sweep_;
   world.xz+=q*growth+vec2(.11,-.052)*alpine*form.x*y*y;
   world.y+=form.x*joint*(.52*(seed-.5)-.21*broken)*min(1.,out0*1.7);
  #endif
  bool leafy=style<1.5;bool broad=style>.5&&style<1.5;
  // Trunks give way to a gust slowly, boughs swing after them, leaves shiver.
  vec3 air=breeze(origin.xz,t),near=breeze(world.xz,t);
  // Only the free ends low down feel the car.
  vec2 pass_=wake(world.xz)*smoothstep(.02,.4,out0)*(1.-smoothstep(2.,6.,world.y-carPos.y));
  world.xz+=pass_*.22;near.xy+=pass_*1.4;near.z=min(1.,near.z+length(pass_));
  #ifdef HARDWOOD
   // Carry the wood with its leaves. Movement at the trunk vanishes at
   // the collar and reaches the full gust at the last fork.
   world.xz+=air.xy*(.11+.012*origin.w)*y*y*1.35;
   float ease=smoothstep(.04,.71,out0);
   vec3 wave=sin(vec3(2.1,1.7,2.6)*t+near.z*1.8+phase+world*vec3(.9,1.3,1.1));
   world+=vec3(near.x,-.35*near.z,near.y)*.234*out0+wave*(.005+.032*near.z)*ease;
   #ifdef BLADES
    float free=sin(t*12.7+dot(world.zxy,vec3(7.7,9.,5.3)))*(.001+.008*near.z);
    world+=vN*free*skin.a*fract(coord.x*4.);
   #endif
  #else
   world.xz+=air.xy*(.11+.012*origin.w)*y*y*.8;
   if(leafy){
    vec3 wave=sin(vec3(2.1,1.7,2.6)*t+near.z*1.8+phase+world*vec3(.9,1.3,1.1));
    world+=vec3(near.x,-.35*near.z,near.y)*.16*out0+wave*(.01+.045*near.z)*(.3+out0);
   }
  #endif
  #ifndef BLADES
   coord=uv*2.*(leafy?1.:8.);
   paint=(leafy?foliage(origin.xz,broad?2.:larch)*(broad&&origin.w<6.5?vec3(.80,.74,.90):vec3(1.)):vec3(1.))*abs(along.w)*2.;
  #endif
  vec2 l=turn*light.yw;vec3 c=vec3(l.x,light.z,l.y);
  // How much of the sun gets through the crown to here, and of the sky.
  vLight=vec3(clamp(light.x+dot(c,sun),0.,1.),clamp(light.x+.62*light.z,broad?.2:.07,1.),0.);
  #ifdef BLADES
   // Occlusion inside this branch follows the actual sun direction.
   // Transform the local visibility lobe with the branch and its yaw.
   vec3 lobe=vec3(dot(mx.xyz,cover.yzw),dot(my.xyz,cover.yzw),dot(mz.xyz,cover.yzw))*sqrt(grown.xyx);
   float invSize=inversesqrt(dot(mx.xyz,mx.xyz)*grown.x);
   float sky=cover.x+dot(vec3(turn*lobe.xz,lobe.y).xzy,sun)*invSize;
   vLight.x*=mix(.32,1.22,smoothstep(.36,1.02,sky));
   vLight.y*=.32+.835*cover.x;
   vLight.z=skin.a;
   vKind=vec4(style,1.,far,smoothstep(.04,.91,out0));
  #else
   vKind=vec4(style,leafy?sign(along.w):fract(phase),far,leafy?smoothstep(.04,.91,out0):y);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragment=common+tone+grainy+`
#ifdef HARDWOOD
 varying float detail;
#endif
#ifdef BLADES
 uniform sampler2D leaves;
#else
 uniform sampler2D twigs,twigsN,bark,barkN;
#endif
varying vec3 world,paint,vN,vT;
varying vec4 vKind;varying vec3 vLight;
varying vec2 coord;
void main(){
  bool wood=vKind.x>1.5,broad=vKind.x>.5&&!wood;
  vec3 v=normalize(cameraPosition-world),N=normalize(vN),n=N,base;float thin=0.,a=1.,solid=1.;
  #ifdef BLADES
    wood=vLight.z<.5;
    broad=!wood;
    if(wood){base=paint;solid=detail;}
    else{
      vec4 leaf=texture2D(leaves,coord,-.34);
      solid=sat((leaf.a-.41)/max(fwidth(leaf.a),.12)+.5)*detail;
      base=leaf.rgb*paint;
      float veins=dot(leaf.rgb,vec3(.31,.52,.17))-.69;
      base*=clamp(1.+.87*veins,.72,1.21);
      thin=clamp(.84-1.6*veins,.29,1.);
    }
    if(solid<max(.03,coverageCut))discard;
    if(dot(n,v)<0.)n=-n;
  #else
  if(wood){
    #ifdef HARDWOOD
      bool birch=vKind.x>2.5;
      vec2 offset=birch?vec2(0.,.5):vec2(.5,0.);
      vec2 p=coord*vec2(birch?2./.47:1./.47,birch?-3.2:-1.52);
      float angle=coord.x*(2.*PI/.47);
    #else
      const bool birch=false;
      vec2 offset=vec2(0.);
      vec2 p=coord*vec2(1./.35,-1.7);
      float angle=coord.x*(2.*PI/.35);
    #endif
    // Different trees start on a different plate. Warp runs along the
    // limb instead of through world space as the tree sways.
    p+=vec2(vKind.y,fract(vKind.y*7.));
    vec2 arc=vec2(cos(angle),sin(angle));
    float lean=nz(arc*.79+p.y*vec2(.89,1.35));
    float edge=nz(arc*2.35+p.y*vec2(3.2,5.1));
    p+=vec2(.022*lean+.008*edge+.069*sin(p.y*1.31),.027*lean);
    const float span=750./1536.;
    vec2 uv0=offset+9./1536.+span*fract(p),dx=dFdx(p),dy=dFdy(p);
    base=textureGrad(bark,uv0,dx*span,dy*span).rgb;
    vec2 grain=textureGrad(barkN,uv0,dx*span,dy*span).rg*2.-1.;
    if(birch){
      // Broken dark bark near the roots, smoother paper on young limbs.
      vec2 deep=p*vec2(.5,.49)+vec2(.175*sin(1.72*p.y)+.015*edge,.019*lean);
      vec3 split=textureGrad(barkN,.5+9./1536.+span*fract(deep),dx*span*.515,dy*span*.515).rgb;
      float age=1.-smoothstep(.025,.43,vKind.w);
      float mottled=nz(arc*1.23+p.y*vec2(.39,.71));
      float torn=smoothstep(.41,.72,.26*edge+.23*lean+.51*mottled+.23*age);
      base=mix(base,split,torn*.94)*(.926+.103*lean);
    }else{
      base*=paint*vec3(.895,.924,.959);
    }
    if(dot(n,v)<0.)n=-n;
    // Position derivatives build a basis on every curved branch. OpenGL
    // normal maps have Y up, our image coordinates have Y down.
    vec3 a0=cross(dFdy(world),n),a1=cross(n,dFdx(world));
    vec3 across=a0*dx.x+a1*dy.x,along=a0*dx.y+a1*dy.y;
    across*=inversesqrt(max(1.e-20,dot(across,across)));
    along*=inversesqrt(max(1.e-20,dot(along,along)));
    float close=1.-smoothstep(8.,39.,vKind.z);
    n=normalize(n+(across*grain.x-along*grain.y)*close*(birch?1.31:.93));
    float lichen=smoothstep(.61,.85,lean*.71+.29*edge)*(1.-max(0.,dot(n,sun)));
    base=mix(base,vec3(.39,.412,.30),.47*lichen);
  }else{
    vec4 leaf=texture2D(twigs,coord,-.26);
    // Mip levels thin out what is fine: give it back, so crowns stay full.
    vec2 px=coord*vec2(3072.,3840.);float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.3);
    a=leaf.a*(1.+(broad?.065:.22)*level)*(1.-smoothstep(46.,72.,vKind.z));
    // A card seen from its edge steps back for the other one.
    vec3 f=normalize(cross(dFdx(world),dFdy(world)));a*=smoothstep(.04,.3,abs(dot(f,v)));
    // Decided before any light is worked out.
    solid=sat((a-(broad?.44:.36))/max(fwidth(a),.1)+.5);
    #ifdef HARDWOOD
      solid*=1.-detail;
    #endif
    if(a<.12||solid<max(.03,coverageCut))discard;
    vec3 m=texture2D(twigsN,coord,.15).rgb;vec2 q=m.xy*2.-1.;vec3 T_=normalize(vT-N*dot(vT,N)),B=cross(N,T_)*vKind.y;
    float side=dot(f,v)*dot(f,N)<0.?-1.:1.;
    n=normalize(T_*q.x+B*q.y+N*side*sqrt(max(.03,1.-dot(q,q))));thin=m.z;
    base=leaf.rgb*(1./1.8)*paint;
  }
  if(wood){solid=1.-smoothstep(60.,72.,vKind.z);if(solid<coverageCut)discard;}
  #endif
  if(!wood){
    // New outer leaves have more yellow and transmit more light. Small
    // clusters share the same tint across the two crossed twig planes.
    float patchTone=nz(world.xz*1.52+world.y*vec2(.32,1.14));
    float shoot=smoothstep(.32,.86,.55*patchTone+.45*vKind.w);
    base*=mix(vec3(.79,.85,.98),vec3(1.15,1.105,1.02),shoot);
    // Translucent fresh growth is warmer on the back of a bough.
    float rim=pow(sat(-dot(v,sun)),5.)*sat(-dot(n,sun));
    base*=vec3(1.)+vec3(.18,.115,.027)*rim*shoot;
    thin*=(.77+.28*shoot)*(1.+.28*rim);
    if(broad)base*=vec3(.98,.97,1.09)*(.91+.28*thin);
    // Needles in July are green, however warm the light behind them.
    else base.r=min(base.r,base.g*.90);
  }
  vec3 field=daylight(world);
  // A broadleaf canopy transmits diffuse green light even in the
  // silhouette of its shadow proxy. Break up the proxy with leaf normals.
  float vis=mix(shadeFor(world,vec3(0.,1.,0.),field.g),smoothstep(.04,.96,field.g),wood?0.:broad?.38:.255);
  vis=dapple(world,vis)*(wood?mix(.25,1.,vLight.x):smoothstep(.02,broad?.52:.85,vLight.x));
  float nl=dot(n,sun),open=field.b*pow(vLight.y,.5);
  // Light on the side one sees, and light that comes through from behind.
  float front=sat(wood?nl:nl*.82+.18),through=wood?0.:sat(-nl*.8+.28)*thin*(broad?.94:.31)*(.7+.9*pow(max(0.,-dot(v,sun)),3.));
  vec3 rgb=base*sumLight(skyTone(wood?n.y:mix(n.y,1.,.35))*max(open,.42),sunTone()*vis*sqrt(vec3(front)+foliage(v,through,1.-thin)));
  if(!wood){vec3 h=normalize(v+sun);rgb=sumLight(rgb,sunTone()*vis*(broad?.09:.1)*pow(max(0.,dot(n,h)),12.)*(1.-smoothstep(12.,45.,vKind.z)*.8));}
  #ifdef HARDWOOD
   if(!wood){
    // Transmitted sky fills the shadows between blades even where the
    // sun is hidden by a neighbour.
    float inside=(1.-.84*vis)*(.68+.37*vLight.y);
    vec3 bounce=base*skyTone(.67)*vec3(.45,.466,.331)*inside;
    rgb=sumLight(rgb,bounce);
   }
  #endif
  #ifdef BLADES
    if(!wood){
     // The cuticle catches a small bright reflection against the sun.
     vec3 halfway=normalize(sun+v);
     float wax=pow(sat(dot(halfway,n)),48.)*smoothstep(.0,.42,nl);
     rgb=sumLight(rgb,sunTone()*vis*wax*vec3(.138,.153,.14));
    }
  #endif
  gl_FragColor=vec4(fogged(rgb,world,length(cameraPosition-world)),wood?solid:leafCoverage(solid));
}`
export function nursery(stage,data){
 const list=shapes(data.trees)
 const twigRange={value:0}
 const make=(larch,features={})=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
  uniforms:{...stage.u,larch:{value:larch?1:0},twigRange,grown:{value:new T.Vector2()}},
  side:T.DoubleSide,alphaToCoverage:true,defines:{NEARBY:1,...features}})
 const mats=[make(false),make(true),make(false,{HARDWOOD:1})]
 const close=shoots(stage,data,list,make(false,{HARDWOOD:1,BLADES:1}))
 const tiles=new Map(),stands=[]
 // A cluster spans 40 metres. Compact its instances before the near
 // branch draw instead of submitting every crown for the vertex fade.
 const clip=new T.Matrix4(),frustum=new T.Frustum()
 ;(stage.alive||=[]).push(()=>{
   const c=stage.camera,eye=stage.eye
   c.updateMatrixWorld()
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
   for(const {mesh,o,f,order} of stands){
    if(!mesh.visible)continue
    const g=mesh.geometry,{origin,form}=g.attributes
    let count=0,changed=false
    for(let i=0;i<o.length;i+=4){
     const x=o[i],z=o[i+2],h=o[i+3]
     if((x-eye.x)**2+(z-eye.z)**2>73*73)continue
     // Enclose the trunk and crown as a cylinder. Its projection on
     // each frustum plane is tighter than a sphere around a tall tree.
     const y=o[i+1]+.5*h,r=f[i]*1.45+Math.abs(f[i+3])+1.4
     let outside=false
     for(const plane of frustum.planes){
      const n=plane.normal
      if(n.x*x+n.y*y+n.z*z+plane.constant< -r-(h*.53)*Math.abs(n.y)){outside=true;break}
     }
     if(outside)continue
     if(order[count]!==i){
      order[count]=i;changed=true
      origin.setXYZW(count,x,o[i+1],z,h)
      form.setXYZW(count,f[i],f[i+1],f[i+2],f[i+3])
     }
     count++
    }
    g.instanceCount=count
    if(changed)origin.needsUpdate=form.needsUpdate=true
   }
 })
 return {
  add(x,y,z,h,w,k,az,tilt){
   if(k>=BROAD)close(x,y,z,h,w,k,az,tilt)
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
    if(k<BROAD)g.setAttribute('limb',b.attributes.limb)
    if(k>=BROAD)g.setAttribute('shootCenter',b.attributes.shootCenter)
    g.setIndex(b.index)
    g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(o),4))
    g.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(f),4))
    g.instanceCount=o.length/4
    g.boundingSphere=box.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=8
    const m=new T.Mesh(g,mats[k>=BROAD?2:k===6||k===7?1:0]);m.renderOrder=3
    stage.scene.add(m)
    stands.push({mesh:m,o,f,order:new Int32Array(o.length/4).fill(-1)})
    stage.chunk(m,g.boundingSphere.center,g.boundingSphere.radius,73)
   }
  }
 }
}
