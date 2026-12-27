import {binary as readBytes,documentData,loadImage} from './assets.js'
import {upgrades,refine} from './world/detail.js'
import {packedSurface} from './world/packedSurface.js'
import {Optics} from './optical.js'
import {Fit} from './fit.js'
import * as T from 'three'
import {Road,clamp,smooth,mix} from './route.js'
import {Effects} from './fx/index.js'
import {Clouds,skyMap} from './fx/sky.js'
import {Banks} from './fx/banks.js'
import {Mood,moodLight} from './fx/mood.js'
import {Air,landMap} from './fx/air.js'
import {probeMap} from './world/probes.js'
import {primer} from './prime.js'
import {treadArt} from './road/tread-art.js'
import {grimeArt} from './road/grime.js'
import {gustAt} from './world/wind.js'

export const SUN=new T.Vector3(1,.729,.179).normalize()
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function rand(seed=1234){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}
}

export class Batch {
  constructor() {
    this.p=[];this.n=[];this.uv=[];this.color=[];this.indices=[]
  }
  vertex(p,n=[0,1,0],u=0,v=0,c=[1,1,1]){
    this.p.push(p[0],p[1],p[2])
    this.n.push(n[0],n[1],n[2])
    this.uv.push(u,v)
    this.color.push(c[0],c[1],c[2])
    return this.p.length/3-1
  }
  quad(a,b,c,d,shade=[1,1,1],w=1,h=1,u=0,v=0,normal=null) {
    const n=normal||face(a,b,d)
    const i=this.vertex(a,n,u,v,shade)
    this.vertex(b,n,u+w,v,shade);this.vertex(c,n,u+w,v+h,shade);this.vertex(d,n,u,v+h,shade)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  tri(a,b,c,shade=[1,1,1],uv=[[0,0],[1,0],[0,1]]) {
    const n=face(a,b,c)
    const i=this.vertex(a,n,...uv[0],shade)
    this.vertex(b,n,...uv[1],shade);this.vertex(c,n,...uv[2],shade)
    this.indices.push(i,i+1,i+2)
  }
  join(i,stride=2,reverse=false){
    if(reverse)this.indices.push(i,i+1,i+stride,i+1,i+stride+1,i+stride)
    else this.indices.push(i,i+stride,i+1,i+1,i+stride,i+stride+1)
  }
  geom(){
    const g=new T.BufferGeometry()
    for(const [key,arr,k] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.color,3]]){
      if(arr.length)g.setAttribute(key,new T.Float32BufferAttribute(arr,k))
    }
    if(this.indices.length)g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
  mesh(material,parent,cast=true){
    if(!this.p.length)return
    const m=new T.Mesh(this.geom(),material)
    if(cast)m.layers.enable(1)
    parent.add(m);this.host=m
    return m
  }
}
export function face(a,b,c) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
  const d=Math.hypot(nx,ny,nz)||1
  return [nx/d,ny/d,nz/d]
}
export const add=(a,b,scale=1)=>[a[0]+b[0]*scale,a[1]+b[1]*scale,a[2]+b[2]*scale]
export const mult=(a,x)=>[a[0]*x,a[1]*x,a[2]*x]
export const pos=(p,l=0,y=0,f=0)=>[p.x-p.sn*l+p.c*f,p.y+y+p.bank*l+p.grade*f,p.z+p.c*l+p.sn*f]
export function obox(batch,o,r,u,f,c=[1,1,1],skip=false){
  const pt=(a,b,d)=>[o[0]+a*r[0]+b*u[0]+d*f[0],o[1]+a*r[1]+b*u[1]+d*f[1],o[2]+a*r[2]+b*u[2]+d*f[2]]
  const a=pt(-1,-1,-1),b=pt(1,-1,-1),e=pt(1,1,-1),d=pt(-1,1,-1)
  const A=pt(-1,-1,1),B=pt(1,-1,1),E=pt(1,1,1),D=pt(-1,1,1)
  batch.quad(a,b,e,d,c)
  batch.quad(B,A,D,E,c)
  batch.quad(b,B,E,e,c)
  batch.quad(A,a,d,D,c)
  batch.quad(d,e,E,D,c)
  if(!skip)batch.quad(A,B,b,a,c)
}
export function box(batch,p,l,y,f,w,h,length,col){
  obox(batch,pos(p,l,y,f),[-p.sn*w/2,p.bank*w/2,p.c*w/2],[0,h/2,0],[p.c*length/2,p.grade*length/2,p.sn*length/2],col,true)
}
// A permanent fifth-size base under the streamed pages.
const wideMaps=['valley','slopes']
// Bedrock does not come and go by the metre: a short gap in it is bridged when
// the slope there still stands up, a short piece alone is part of the slope.
export function thaw(road){
  const d=road.data,n=road.end
  for(const [side,kind,tall] of [[0,10,11],[1,12,13]]){
    const high=i=>road.shoulder[i*2+side]/16,rock=new Uint8Array(n)
    const spans=(value,visit)=>{for(let a=0;a<n;a++)if(rock[a]===value&&d[14*a+kind]===5){let b=a;while(b<n&&rock[b]===value&&d[14*b+kind]===5)b++;visit(a,b);a=b}}
    const beside=i=>i>=0&&i<n&&(rock[i]||d[14*i+kind]===4)
    for(let i=0;i<n;i++)rock[i]=+(d[14*i+kind]===5&&high(i)>1.6)
    spans(0,(a,b)=>{let low=99;for(let i=a;i<b;i++)low=Math.min(low,high(i));if(b-a<11&&low>.7&&beside(a-1)&&beside(b))rock.fill(1,a,b)})
    spans(1,(a,b)=>{if(b-a<9&&!beside(a-1)&&!beside(b))rock.fill(0,a,b)})
    for(let i=0;i<n;i++)if(d[14*i+kind]===5){d[14*i+kind]=rock[i]?4:0;if(rock[i])d[14*i+tall]=Math.min(10.5,Math.max(1.6,high(i))+.25)}
  }
}
export async function collectAssets(renderer,progress){
  const loader=new T.TextureLoader()
  const textures={}
  const maxAniso=renderer.capabilities.getMaxAnisotropy()
  const names='flora asphalt asphaltN cracks rock rockN crag cragT earth earthN wall wallN concrete concreteN wood roof needles valley relief slopes strata talus canopy bark barkN crown forest forestN twigs twigsN leaves dry gravel gravelN stony leafy soilH herbs turf turfN shrub shrubN details stones stonesN outcrops camper bays frontages atlas crags'.split(' ').concat(treadArt,grimeArt)
  const draft=import.meta.env?.DEV&&location.search.includes('sculpt')
  const binary=['line','shoulder','land0','land1','forest','stand','trees','sprigs','streams','soundings','flowers','deadfall','scree','boulders','beasts','bodies','outcrops','levels',...(import.meta.env?.PROD?[]:['mids']),'crag',draft?'coach':'vehicle','shade','far','parked','survey0','indirect','geology','crags','krummholz']
  const docs=["spans","buildings","lakes","rapids","junctions","stones","furniture","yards","frontages","falls"]
  let count=0
  const tick=()=>progress(++count/(names.length+binary.length+docs.length))
  const data={},queue=[]
  const starter=import.meta.env?.PROD?documentData('starter').catch(()=>({})):null
  await Promise.all([
    ...names.map(async key=>{
      const preview=starter&&upgrades.includes(key)?(await starter)[key]:null
      const t=await packedSurface(renderer,key)??new T.Texture(await loadImage(loader,wideMaps.includes(key)?key+'Mip':key,preview))
      if(preview)queue.push([key,t])
      t.flipY=false
      t.needsUpdate=true
      if(!['valley','relief','slopes','canopy','details','barkN','crown','forest','forestN','twigs','twigsN','leaves','herbs','turf','turfN','shrub','shrubN','camper','bays','frontages','crags'].includes(key))t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=Math.min(maxAniso,['asphalt','asphaltN','cracks','wood','roof','rock','wall','concrete','earth','crag','cragT','turf','shrub'].includes(key)?8:key==='slopes'||key==='valley'?4:2)
      textures[key]={value:t}
      // These maps are uploaded in the soil array, never as separate maps.
      if(!['atlas','strata','talus','soilH','tread','grime'].includes(key))renderer.initTexture(t)
      tick()
    }),
    ...binary.map(async key=>{data[key]=await readBytes(key);tick()}),
    ...docs.map(async key=>{data[key]=await documentData(key);tick()})
  ])
  const road=new Road(new Float32Array(data.line),data.spans)
  road.shoulder=new Uint8Array(data.shoulder)
  // July: the ploughed walls of snow have gone. What stood behind them stands
  // at the road now, rock where the slope is high, grass where it is not.
  thaw(road)
  road.setOpenings(data.junctions)
  const detail=stage=>refine(stage,queue.sort((a,b)=>upgrades.indexOf(a[0])-upgrades.indexOf(b[0])),key=>loadImage(loader,key))
  return {textures,data,road,detail,land:await landMap('morning'),probes:await probeMap('morning')}
}
export const common=`
#ifndef LENS_EYE
#define LENS_EYE
uniform vec3 lodShift;
#endif
  uniform vec3 sun;
  uniform sampler2D relief;
  uniform float coverageCut;
  // With MSAA the hardware needs the original opacity. On the temporal
  // path we can distinguish moving foliage without a separate attachment.
  float leafCoverage(float a){return coverageCut>0.?.2+.5*a:a;}
  uniform float t, shade, exposure;
  ${moodLight}
  ${skyMap}
  uniform float chainage,travelSide,driveSign;
  uniform vec4 exitPlane;
  uniform float airLocal;
  uniform vec2 portals;
  float entrance(float station){
    float depth=min(abs(portals.x-station),abs(portals.y-station));
    return shade*exp(-depth*.205);
  }
  vec3 daylight(vec3 p){
    vec3 r=textureLod(relief,(p.xz+vec2(10000.,7000.))/vec2(20000.,16000.),0.).rgb;
    r.g*=cloudShade(p);
    // What a gorge loses of the sky it gets back in part from its walls:
    // skyTone() mixes the two from what is kept here.
    // Several terms of a material ask for the same place.
    vec3 moved=p-litPlace;
    if(dot(moved,moved)>.01){
      litPlace=p;landOpen=r.b;probeAt(p,cameraPosition);
      if(probeWeight<.99){
        vec3 wide=landAt(p.xz).rgb*glowTint;
        landGlow=mix(wide,landGlow,probeWeight);landOpen=mix(r.b,landOpen,probeWeight);
      }
    }
    r.b=1.-(1.-r.b)*.3;
    return r;
  }

  uniform vec3 carPos, carFront;
  #define CAR_UNIFORMS
  uniform mat4 shadowProj,ridgeProj;
  uniform highp sampler2DShadow shadowMapDay,ridgeMap;
  const float PI=3.1415926536;
  float sat(float x){return clamp(x,0.,1.);}
  float s2(float x){return x*x;}
  float noise(vec2 p) {
    vec3 n=fract(vec3(p.xyx)*.1031);
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  float fb(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(noise(i),noise(i+vec2(1,0)),f.x),mix(noise(i+vec2(0,1)),noise(i+1.),f.x),f.y);
  }
  vec3 skyColour(vec3 d){
    vec4 c=cloudAt(sky,d,cloudDrift);
    float facing=max(0.,dot(d,sun));
    vec3 air=openSky(d)+skyGlow*sunDisc*(1.5*pow(facing,1250.)+5.*smoothstep(.999973,.999993,facing));
    return sqrt(air*air*c.a+c.rgb*c.rgb);
  }
  float visibility(highp sampler2DShadow atlas,vec3 q,float bias,vec2 offset){
    q.z-=bias;
    return .25*(texture(atlas,q+vec3(offset,0.))+texture(atlas,q-vec3(offset,0.))+
                texture(atlas,q+vec3(offset.y,-offset.x,0.))+texture(atlas,q+vec3(-offset.y,offset.x,0.)));
  }
  // The sun is half a degree wide. A shadow is sharp where a thing stands on
  // the ground and its edge widens with the way from there to what casts it.
  // Comparison samplers cannot return a depth, so ask how much still blocks
  // the light a few metres up, then further, and estimate the way from that.
  float nearShade(vec3 q,float bias){
#ifdef attribute
    // Asked for a blade of grass, not for a pixel.
    return visibility(shadowMapDay,q,bias,vec2(.00039,.00018));
#else
    const float METRE=${(1/259).toFixed(6)};
    vec3 h=q-vec3(0.,0.,1.5*METRE),f=q-vec3(0.,0.,8.*METRE);
    // An inner triangle for what is close, an outer one for tall trees and rock.
    float lit_=texture(shadowMapDay,h)
      +texture(shadowMapDay,h+vec3(.00088,.00021,0.))+texture(shadowMapDay,h+vec3(-.00062,.00066,0.))+texture(shadowMapDay,h+vec3(-.00026,-.00087,0.))
      +texture(shadowMapDay,f+vec3(-.0019,-.0006,0.))+texture(shadowMapDay,f+vec3(.0014,-.0014,0.))+texture(shadowMapDay,f+vec3(.0005,.0019,0.));
    float blocked=7.-lit_;
    if(lit_<.001)return 0.;
    // Keep the four contact taps tight immediately at the foot.
    float fine=visibility(shadowMapDay,q,bias,vec2(.000335,.000139));
    if(blocked<.001)return fine;
    vec2 o=vec2(.0011,.0006);
    vec3 far=2.-vec3(texture(shadowMapDay,q+vec3(o,-4.*METRE))+texture(shadowMapDay,q+vec3(-o,-4.*METRE)),
      texture(shadowMapDay,q+vec3(o.y,-o.x,-11.*METRE))+texture(shadowMapDay,q+vec3(-o.y,o.x,-11.*METRE)),
      texture(shadowMapDay,q+vec3(o,-26.*METRE))+texture(shadowMapDay,q+vec3(-o,-26.*METRE)));
    // far/blocked: how much of the blocker reaches beyond each distance.
    float way=2.7+dot(min(vec3(1.),far*3.5/max(blocked,1.)),vec3(4.8,10.5,16.));
    float r=clamp(way*.0053/52.,.0006,.0034);
    // Follow the ground away from the light, or a wide brush finds it.
    vec3 g=q-vec3(0.,0.,bias+.00018+r*.21/max(.2,sun.y));
    float broad=0.;
    vec2 d=vec2(r,0.);
    for(int i=0;i<10;i++){
      broad+=texture(shadowMapDay,g+vec3(d*sqrt((float(i)+.5)*.1),0.));
      d=mat2(-.73737,.67549,-.67549,-.73737)*d;
    }
    return mix(fine,broad*.1,min(1.,blocked*1.4));
#endif
  }
  float shadeFor(vec3 world,vec3 n,float sunAccess){
    float slopeShadow=smoothstep(.04,.96,sunAccess);
    if(slopeShadow<=.0)return 0.;
    float slope=1.-sat(dot(n,sun));
    // The flatter the light, the further a surface has to step away from its
    // own shadow, or the texels of the map draw stripes on it.
    float flat_=sqrt(max(0.,1.-s2(1.-slope)));
    vec3 q=(shadowProj*vec4(world+n*(.016+.040*flat_),1.)).xyz*.5+.5;
    float boundary=max(abs(q.x-.5),abs(q.y-.5));
    float near=1.,far=1.;
    if(boundary<.498&&q.z>0.&&q.z<1.)near=nearShade(q,(.000073+.000107*slope)*2048./float(textureSize(shadowMapDay,0).x));
    if(boundary>.36){
      vec3 r=(ridgeProj*vec4(world+n*(.08+.24*flat_),1.)).xyz*.5+.5;
      float rim=max(abs(r.x-.5),abs(r.y-.5));
      if(rim<.497&&r.z>0.&&r.z<1.)far=mix(visibility(ridgeMap,r,.00013+.00013*slope,vec2(.000175,.00006)),1.,smoothstep(.335,.497,rim));
    }
    return slopeShadow*mix(near,far,smoothstep(.36,.498,boundary));
  }
  float shadeAt(vec3 world,vec3 n){return shadeFor(world,n,daylight(world).g);}
  float lamp(vec3 p){
    vec3 d=p-carPos;
    float z=dot(d,carFront);
    float side=dot(d.xz,vec2(-carFront.z,carFront.x));
    if(z<1.6)return 0.;
    float y=d.y-.61-z*(carFront.y-.016);
    float cutoff=1.-smoothstep(-.09,.11+z*.007,y-.037*side);
    float cone=(abs(side)-.66)/(z*.29+.4);
    return smoothstep(1.6,3.8,z)*(.42+.58*smoothstep(3.,17.,z))*cutoff*(.50*exp(-cone*cone)+.43*exp(-.24*cone*cone))/(1.+.0024*z*z);
  }
  float pool(float s,float lateral){
    float dz=mod(s+6.,12.)-6.;
    float dx=lateral-2.63*cos((s-dz)*PI/12.);
    return 1./(1.+.137*dz*dz+.089*dx*dx);
  }
  vec3 fogged(vec3 c,vec3 p,float distanceToEye){
    vec3 view=(p-cameraPosition)/max(distanceToEye,.001);
    // The picture gets its air in a pass of its own (optical.js). Mirrors
    // and the paint's reflections have no such pass.
    if(airLocal>.5){vec3 a=throughAir(c*c,cameraPosition,view,distanceToEye,.85,1.-shade*.9);c=sqrt(max(a,0.));}
    // The daylight scattered into a dark bore is strongest at the portal.
    // Use the surveyed exit tangent so the light stays put on bends.
    float outDist=dot(vec4(p,1.),exitPlane);
    float scatter=smoothstep(-1.,3.,outDist)*shade;
    vec3 veil=vec3(.281,.337,.401)*skyTint*scatter;
    return (c*(1.+scatter*.756)+veil)*exposure;
  }
  // Single snow crystals that flash as the eye moves past. Their grid grows
  // with distance, so a flash is never smaller than a pixel.
  float sparkle(vec3 p,vec3 n,vec3 toEye,float d){
    if(d>70.)return 0.;
    vec3 q=p*exp2(-floor(log2(max(d,1.5)*.0026))),id=mod(floor(q),4096.),f=fract(q)-.5;
    vec3 h=vec3(noise(id.xy*1.37+id.z*.713),noise(id.yz*1.91+id.x*.377+17.7),noise(id.zx*1.63+id.y*.519+5.3));
    float turned=max(0.,dot(normalize(n+(h-.5)*1.7),normalize(sun+toEye)));
    return pow(turned,260.)*smoothstep(.52,.2,length(f))*(1.-smoothstep(30.,70.,d));
  }
  // Forward scattering through the leaf and the waxy surface response
  // share one phase function across branch geometry and distant impostors.
  vec3 foliage(vec3 eye,float passLight,float density){
    float cosTheta=max(0.,-dot(eye,sun));
    float lobe=.32/pow(1.36-1.2*cosTheta,1.5);
    float thin=clamp(1.-density,0.,1.);
    vec3 tint=mix(vec3(.72,1.05,.33),vec3(.95,1.08,.52),thin);
    return tint*passLight*(.78+.36*lobe)*(.83+.29*thin);
  }
  vec3 lit(vec3 base,vec3 n,float direct,float ao){
    float light=max(0.,dot(sun,n));
    // Light thrown back by sunlit ground reaches what faces it.
    // The land survey records how much grass, granite or snow a wall faces.
    vec3 bounce=mix(vec3(.105,.098,.062),sqrt(max(vec3(0.),landGlow))*.56,.65)
                *sunTint*(.21+.79*direct)*(1.-n.y)*.58*(1.-.2*probeWeight);
    // The probes know from which side that light comes. In front of a wall
    // they also count the wall itself as lost sky, which it does not see.
    vec3 glow=landGlow;float open=landOpen;
    landGlow*=probeFacing(n);landOpen=min(1.,open*(1.+.8*probeWeight*(1.-abs(n.y))));
    vec3 ambient=skyTone(n.y);landGlow=glow;landOpen=open;
    return base*sumLight((ambient+bounce)*ao,sunTone()*sqrt(light)*direct);
  }
`
export const basicVertex=`
  attribute vec3 color;
  varying vec2 vUV;
  varying vec3 vC,vP,vN;
  void main(){
    vP=position;
    vN=normal;
    vUV=uv;
    vC=color;
    // Keep the translation into camera space separate from projection.
    // Small reveals can be just a few millimetres deep, kilometres from zero.
    gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
  }`
export const vary=`
  varying vec2 vUV;
  varying vec3 vC,vP,vN;
`
export function shader(uniforms,fragmentShader,vertexShader=basicVertex,opts={}){
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:common+vary+fragmentShader,side:T.DoubleSide,...opts})
}
export class Stage {
  constructor(canvas){
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
    renderer.setPixelRatio(1)
    this.optics=new Optics(renderer)
    this.scene=new T.Scene()
    this.cutouts=new T.Scene()
    this.camera=new T.PerspectiveCamera(54,16/9,.066,20500)
    this.thrift=0;this.fit=new Fit(this);this.resize()
    this.shadowCamera=new T.OrthographicCamera(-26,26,26,-26,1,260)
    this.shadowCamera.layers.set(1)
    const depth=new T.DepthTexture(2048,2048,T.UnsignedIntType)
    depth.compareFunction=T.LessEqualCompare
    depth.minFilter=depth.magFilter=T.LinearFilter
    // Three needs a colour attachment. Nothing samples it in a depth pass.
    const rt=new T.WebGLRenderTarget(2048,2048,{depthTexture:depth,format:T.RedFormat})
    this.shadowTarget=rt
    this.ridgeCamera=new T.OrthographicCamera(-300,300,300,-300,1,1100)
    this.ridgeCamera.layers.set(1)
    this.ridgeCenter=vec(1e6,0,0)
    const field=depth.clone()
    field.compareFunction=T.LessEqualCompare
    this.ridgeTarget=new T.WebGLRenderTarget(4096,4096,{depthTexture:field,format:T.RedFormat})
    this.depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
    this.u={lodShift:{value:vec()},exposureSeconds:{value:0},coverageCut:{value:this.optics.main.samples?0:.46},grass:{value:1},exitPlane:{value:new T.Vector4()},portals:{value:new T.Vector2()},ridgeProj:{value:new T.Matrix4()},ridgeMap:{value:field},velocity:{value:0},driveSign:{value:1},chainage:{value:0},travelSide:{value:0},sun:{value:SUN},shadowProj:{value:new T.Matrix4()},shadowMapDay:{value:depth},t:{value:0},exposure:{value:1},shade:{value:0},carPos:{value:vec()},carFront:{value:vec()},gale:{value:0},gusting:{value:0}}
    this.chunks=[]
    this.customDepth=[]
    this.noShadow=[]
    this.previousPosition=vec(1e6,1e6,1e6)
    this.moods=new Mood(this,SUN);this.air=new Air(this)
  }
  /** Daylight, morning mist or golden hour, at once or over some seconds. */
  mood(name,seconds=0){return this.moods.set(name,seconds)}
  /** Give the canvas the size the machine can afford. See fit.js. */
  resize(){
    const [w,h]=this.fit.output(),{width,height}=this.renderer.domElement
    this.internal=this.fit.size()
    if(w!==width||h!==height)this.renderer.setSize(w,h,false)
    this.camera.aspect=innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
  }
  /** What else a weak machine can do without. 0 is everything. */
  economy(n){
    if(n===this.thrift)return
    if(this.shadowCache)this.shadowCache.age=Infinity
    this.thrift=n;this.optics.u.wide.value=n||!this.optics.hdr?0:1
    const side=n>1?1024:2048
    if(this.shadowTarget.width!==side)this.shadowTarget.setSize(side,side)
    this.u.grass.value=n>1?1.55:1
  }
  init(assets) {
    this.road=assets.road
    Object.assign(this.u,assets.textures)
    this.shadeData=assets.data.shade;this.farData=assets.data.far
    // 24 directional samples for every metre of road and each sun. The
    // second half looks back and ahead.
    this.indirect=[new Uint8Array(assets.data.indirect)] // the evening's follows with its maps
    this.longitudinal=this.indirect[0].length/2
    this.u.sideLight={value:Array.from({length:8},()=>new T.Vector4())}
    // Half floats carry the positions in the atlas. Eight bits cannot.
    const {cols,rows:tiles,ox,oz}=assets.probes.userData
    this.u.probeField={value:new T.Vector4(ox,oz,this.optics.hdr?cols:0,tiles)}
    this.moods.start(assets.land,assets.probes)
    this.clouds=new Clouds(this);this.banks_=new Banks(this)
    this.fx=new Effects(this,common)
    this.optics.attach(this,common)
    const dome=new T.Mesh(new T.SphereGeometry(16000,32,20),shader(this.u,`
      uniform sampler2D skyBefore;uniform vec2 driftBefore;uniform float skyFade;
      vec4 cloudFilter(sampler2D map,vec3 d,vec2 drift){
        d.y=max(d.y,.012);
        d.xz-=drift*d.y/1900.;
        // A texel of the map covers three pixels of the screen. A cubic spline
        // over sixteen of them, in four reads, leaves no corners at the edges.
        // The grid is a little wider than the map's own, which rubs out the
        // grain of the ray march.
        vec2 size=vec2(textureSize(map,0))*.62,q=domeAt(normalize(d))*size-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f;
        vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
        vec2 g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/size,b=(i+1.5+w3/g1)/size;
        return g0.y*(g0.x*textureLod(map,a,0.)+g1.x*textureLod(map,vec2(b.x,a.y),0.))
              +g1.y*(g0.x*textureLod(map,vec2(a.x,b.y),0.)+g1.x*textureLod(map,b,0.));
      }
      void main(){
        vec3 dir=normalize(vP);
        // Two maps of the sky, one second apart, slide over each other.
        // Reproject both maps with the same ray. Distorting the horizon
        // amplifies a sub-texel offset into horizontal ripples in the clouds.
        vec4 c=cloudFilter(sky,dir,cloudDrift);
        if(skyFade<1.)c=mix(cloudFilter(skyBefore,dir,driftBefore),c,skyFade);
        float facing=max(0.,dot(dir,sun));
        vec3 air=openSky(dir)+skyGlow*sunDisc*(1.5*pow(facing,1250.)+5.*smoothstep(.999973,.999993,facing));
        gl_FragColor=vec4(sqrt(air*air*c.a+c.rgb*c.rgb)*exposure,1.);
      }`,`
      varying vec3 vP;
      void main(){
        vP=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,{side:T.BackSide,depthWrite:false}))
    dome.frustumCulled=false;dome.renderOrder=10
    this.scene.add(dome)
  }
  chunk(parent,center,radius,range,from=0){
    this.chunks.push({parent,center,radius,range,from})
  }
  station(car){
    // All surveyed geometry has a fixed world transform. Avoid visiting
    // thousands of static nodes separately for every view and shadow pass.
    this.scene.updateMatrixWorld(true)
    this.scene.matrixWorldAutoUpdate=false
    this.cutouts.updateMatrixWorld(true)
    this.cutouts.matrixWorldAutoUpdate=false
    this.vehicle=car.root
    // A non-owning view of the same, already updated subtree. The dynamic
    // shadow pass has no reason to walk the entire mountain every frame.
    this.carShadow=new T.Scene()
    this.carShadow.matrixWorldAutoUpdate=false
    this.carShadow.overrideMaterial=this.depth
    this.carShadow.children.push(this.vehicle)
    this.optics.track(this.vehicle)
    this.prime=primer(this.vehicle)
    this.visibility?.prepareCar()
    this.vehicle.traverse(o=>{if(o.layers.isEnabled(1))o.layers.enable(7)})
    this.body=car.body;this.car=car
  }
  shadows(cam,target,matrix,reach){
    const {camera,renderer,scene}=this
    const center=camera.getWorldDirection(vec()).multiplyScalar(reach).add(camera.position)
    // Distant occluders are stationary. Reuse this cascade until the
    // footprint moves, keeping dynamic car shadows on the near cascade.
    if(cam===this.ridgeCamera){
      if(this.ridgeCenter.distanceToSquared(center)<676)return
      this.ridgeCenter.copy(center)
      this.vehicle.visible=false
    }
    // Reuse a snapped depth map of the road and scenery. The car always
    // receives a fresh pass, including while its suspension settles.
    if(cam===this.shadowCamera&&this.thrift<2){
      const cache=this.shadowCache??={center:vec(1e6,0,0),sun:vec(),map:target.clone(),age:0,patch:new T.Box2(),point:vec()}
      const {map}=cache
      // At walking pace the static cascade can wait for movement. A
      // stopped car still sees wind in the cutout foliage at a lower rate.
      const lifetime=Math.ceil(this.fit.rate*(this.u.velocity.value<3?.4:.2))
      if(cache.center.distanceToSquared(center)>9||!cache.sun.equals(SUN)||++cache.age>lifetime){
        cache.center.copy(center);cache.sun.copy(SUN);cache.age=0
        this.vehicle.visible=false
        this.drawShadow(cam,map,matrix,center)
        this.vehicle.visible=true
      }
      renderer.initRenderTarget(target)
      // Only layer 7 wrote into the cached landscape last frame. Restore
      // its previous footprint, including suspension travel and the wing.
      const {patch,point}=cache
      if(!cache.age)renderer.copyTextureToTexture(map.depthTexture,target.depthTexture)
      else if(!patch.isEmpty())renderer.copyTextureToTexture(map.depthTexture,target.depthTexture,patch,patch.min)
      point.copy(this.u.carPos.value).applyMatrix4(matrix)
      const half=target.width/2,pad=4*half/cam.right
      const x=(1+point.x)*half,y=(1+point.y)*half
      patch.min.set(Math.max(0,Math.floor(x-pad)),Math.max(0,Math.floor(y-pad)))
      patch.max.set(Math.min(target.width,Math.ceil(x+pad)),Math.min(target.height,Math.ceil(y+pad)))
      renderer.setRenderTarget(target)
      renderer.autoClear=false;cam.layers.set(7)
      try{renderer.render(this.carShadow,cam)}finally{
        cam.layers.set(1);renderer.autoClear=true;renderer.setRenderTarget(null)
      }
      return
    }
    this.drawShadow(cam,target,matrix,center)
    if(cam===this.ridgeCamera)this.vehicle.visible=true
  }
  drawShadow(cam,target,matrix,center){
    this.refreshedShadow=true
    const {renderer,scene}=this
    const delta=cam.right*2/target.width
    const axis=vec().crossVectors(cam.up,SUN).normalize()
    for(const basis of [axis,vec().crossVectors(SUN,axis)]){
      const offset=basis.dot(center)
      // The exposures of a photograph look between the points of the map.
      const between=this.plate?this.plate.at[basis===axis?0:1]:0
      center.addScaledVector(basis,(Math.round(offset/delta)+between)*delta-offset)
    }
    cam.position.copy(center).addScaledVector(SUN,cam.far*.54)
    cam.lookAt(center);cam.updateMatrixWorld()
    matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    scene.overrideMaterial=this.depth
    renderer.setRenderTarget(target)
    renderer.render(scene,cam)
    renderer.autoClear=false
    renderer.render(this.cutouts,cam)
    renderer.autoClear=true
    renderer.setRenderTarget(null)
    scene.overrideMaterial=null
  }
  /** A map of the heights within 80 metres, renewed every 20. */
  survey(){
    const p=this.camera.position,k=this.skyward||=(()=>{
      const cam=new T.OrthographicCamera(-80,80,80,-80,1,301);cam.layers.set(1);cam.up.set(0,0,-1)
      const down=new T.DepthTexture(320,320,T.UnsignedIntType);return {cam,down,target:new T.WebGLRenderTarget(320,320,{depthTexture:down,format:T.RedFormat}),at:vec(1e6,0,0)}})()
    if((k.at.x-p.x)**2+(k.at.z-p.z)**2+(k.at.y-p.y)**2<400)return
    k.at.copy(p);const {renderer:r,scene,cutouts}=this
    k.cam.position.set(p.x,p.y+151,p.z);k.cam.lookAt(p.x,p.y,p.z);k.cam.updateMatrixWorld()
    this.vehicle.visible=false;scene.overrideMaterial=this.depth;r.setRenderTarget(k.target);r.render(scene,k.cam);r.autoClear=false;r.render(cutouts,k.cam);r.autoClear=true
    scene.overrideMaterial=null;this.vehicle.visible=true
    this.optics.survey(r,k.down,p.y+150,300,p.y);this.optics.u.aboveAt.value.set(p.x,p.z,p.y,1/160)
  }
  /** Draw the whole valley once, unseen. Shapes reach the graphics chip when
   * they are first drawn, and a jump should not have to wait for that. */
  unpack(){
    const {renderer:r,scene,cutouts,camera}=this,back=[]
    for(const s of [scene,cutouts])s.traverse(o=>{back.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false})
    r.setRenderTarget(this.optics.main);r.render(scene,camera)
    scene.overrideMaterial=this.depth;r.setRenderTarget(this.shadowTarget);r.render(scene,this.shadowCamera)
    r.render(cutouts,this.shadowCamera)
    scene.overrideMaterial=null;r.setRenderTarget(null)
    for(const [o,v,f] of back){o.visible=v;o.frustumCulled=f}
    // Wait for it, or fit.js would take this for the speed of the machine.
    const gl=r.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  }
  /** From where scenery chooses its detail. A long lens brings its subject
   * closer: things there are drawn as if one stood that much nearer. Driving
   * views look from the camera itself. */
  get eye(){return (this.eyeAt||=vec()).copy(this.camera.position).add(this.u.lodShift.value)}
  render(c,dt){
    const {camera,u}=this
    const shift=u.lodShift.value.set(0,0,0),{lens}=this
    if(lens?.spot){
      camera.getWorldDirection(shift)
      const {x,y,z}=lens.spot,p=camera.position,reach=lens.reach??Math.max(0,(x-p.x)*shift.x+(y-p.y)*shift.y+(z-p.z)*shift.z)
      // 23 mm is what the driving views see.
      shift.multiplyScalar(reach*(1-Math.min(1,23/lens.mm)))
    }
    this.fit.predict(c)
    this.fit.settle(this.calm||this.optics.cuts(this,c))
    u.t.value+=dt
    u.velocity.value=Math.abs(c.u)
    // Sheltered in the valley, open to the wind on the pass.
    u.gale.value=.9*smooth(1450,2250,c.y)
    // Only thin the distant blade rings once motion masks the transition.
    const distance=this.lens?1:(this.thrift>1?1.55:1)+smooth(10,44,u.velocity.value)*(this.fit.rate>90?.32:.19)
    // A photograph has time for every blade.
    if(this.fit.hold)u.grass.value=this.plate?.72:1
    else u.grass.value+=(distance-u.grass.value)*(1-Math.exp(-dt*5))
    // A detail replacement may already have used this refresh.
    this.pageBatch=performance.now()-this.lastUpload<Math.min(5,this.fit.period*.6)
    u.chainage.value=c.s
    const station=clamp(c.s,0,this.road.end-1e-4)
    const lane=clamp(c.lateral/2.65+1,0,1.9999)
    const start=Math.floor(station)*48+Math.floor(lane)*16
    const [day,low]=this.indirect,late=this.air.evening||0
    for(let i=0;i<32;i++){
      const p=start+(i%16)+(i>=16?this.longitudinal:0)
      const at=b=>mix(mix(b[p],b[p+16],lane%1),mix(b[p+48],b[p+64],lane%1),station%1)
      u.sideLight.value[i>>2].setComponent(i%4,(late<1?at(day)*(1-late):0)/255+(late>0?at(low)*late:0)/255)
    }
    u.driveSign.value=c.direction
    u.travelSide.value=c.lateral
    u.carPos.value.set(c.x,c.y,c.z)
    u.carFront.value.set(Math.cos(c.yaw),c.grade,Math.sin(c.yaw)).normalize()
    u.shade.value=smooth(-3,4,c.shelter)
    if(u.shade.value>0){
      const bore=this.road.tunnels.find(([a,b])=>c.s>a-4&&c.s<b+4)
      if(bore){
        u.portals.value.set(bore[0],bore[1])
        const k=this.road.at(bore[c.direction>0?1:0])
        u.exitPlane.value.set(k.c,0,k.sn,-k.x*k.c-k.z*k.sn).multiplyScalar(c.direction)
      }
    }
    if(this.previousPosition.distanceToSquared(u.carPos.value)>900)u.exposure.value=1+u.shade.value*1.08
    this.previousPosition.copy(u.carPos.value)
    // The eye gets ready for the light at the end of the tunnel before it is
    // there, sooner at speed. Outside it is never far from what it should be.
    // Adapt before reaching the bright portal. Only the approaching
    // exit influences the eye, even on a short bore or a downhill run.
    const exit=u.shade.value>0?(c.direction>0?u.portals.value.y-c.s:c.s-u.portals.value.x):Infinity
    const approach=1-smooth(1,10+u.velocity.value*.83,exit)
    const eye=1+smooth(1,14,c.shelter)*1.08*(1-.82*approach)
    u.exposure.value+=(eye-u.exposure.value)*(1-Math.exp(-dt*(eye>u.exposure.value?2.75:7.6)))
    if(c.shelter<0)u.exposure.value=Math.min(u.exposure.value,1.22)
    const viewer=this.eye
    for(const obj of this.chunks){const d=viewer.distanceToSquared(obj.center);obj.parent.visible=d<(obj.radius+obj.range)**2&&d>=obj.from*obj.from}
    // Whatever moves in the world: props, animals, balloons. See props.js.
    if(this.alive)for(const f of this.alive)f(dt,c)
    this.vehicle?.updateMatrixWorld(true)
    this.moods.update(dt)
    this.fx.update(c,dt)
    // Smoke and dust drift in the same gusts that move the grass.
    u.gusting.value=gustAt(camera.position.x,camera.position.z,u.t.value)
    const gust=(1+2.2*u.gusting.value)*(1+u.gale.value)
    this.fx.u.wind.value.set(.86*gust,.05,.51*gust)
    // The first picture, still behind the title, draws one of everything, so
    // that the first slide does not make the chip think.
    const debut=!this.shown;this.shown=true
    if(debut){this.warm?.forEach(f=>f(true));this.fx.rehearse(c);for(const m of [this.fx.soft.mesh,this.fx.hard.mesh,this.fx.skids.mesh,this.fx.flame.mesh])m.visible=true}
    this.shadows(this.shadowCamera,this.shadowTarget,u.shadowProj.value,11)
    this.shadows(this.ridgeCamera,this.ridgeTarget,u.ridgeProj.value,120)
    this.survey()
    // Leave room for cascade refreshes before spending time on the next sky.
    this.clouds.update(dt,this.refreshedShadow)
    this.refreshedShadow=false
    // The mirror and the paint can run at half rate, except after a cut.
    this.turn=!this.turn
    u.airLocal.value=1
    if(this.thrift<2||this.turn||this.optics.cuts(this,c))this.reflect?.(c)
    u.airLocal.value=0
    this.optics.render(this,c)
    if(debut){this.unpack();this.warm?.forEach(f=>f(false));this.fx.forget()}
  }
}

