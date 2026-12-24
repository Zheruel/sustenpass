import * as T from 'three'
import {loadImage} from '../assets.js'
import {landMap,skyView} from './air.js'

/** The times of day. The sky itself is computed, see air.js: height of the
 * sun in degrees, dust in the air, brightness. Colours of light are written as
 * square roots, like everything the scene draws. sunTint and skyTint multiply
 * sunTone() and skyTone(), glowTint what the land throws back. */
const MORNING=[1,.729,.179],EVENING=[-.914,.231,.407]
export const MOODS={
 morning:{relief:'relief',land:'morning',sun:MORNING,air:{height:35.7,mie:2.65,power:4.7,filter:[.68,.928,1.13]},
  sunTint:[1.025,1.012,.975],skyTint:[.992,1.027,1.044],glowTint:[1,1,1],glow:[1.1,1.04,.95],disc:1,
  haze:[.3,.397,.54],hazeSun:[.91,.956,1.02],thick:1.58,mist:.000019,shaft:[.352,.337,.30],
  clouds:{sun:[1.34,1.28,1.18],sky:[.30,.37,.47],base:[.17,.22,.30],far:[.56,.78,1.02],cover:.382},dusk:0,exposure:1.01,
  grade:{slope:[1,1,.997],power:1.455,sat:1.096}},
 golden:{relief:'evening',land:'evening',sun:EVENING,air:{height:11,mie:3.5,power:13,filter:[.72,.95,1.22]},
  sunTint:[1.105,.962,.79],skyTint:[.90,.95,1.06],glowTint:[1,1,1],glow:[1.3,1.0,.62],disc:1.1,
  haze:[.31,.41,.55],hazeSun:[1.40,1.12,.74],thick:2.4,mist:.00012,shaft:[.72,.56,.36],
  clouds:{sun:[1.62,1.08,.64],sky:[.24,.26,.36],base:[.21,.19,.24],far:[.72,.68,.66],cover:.46},dusk:.16,exposure:1.06,
  grade:{slope:[1.02,1,.98],power:1.46,sat:1.13}},
 dusk:{relief:'evening',land:'evening',sun:EVENING,air:{height:-2.6,mie:5,power:80,filter:[.14,.66,1.0],low:[1.05,.84,.62]},
  sunTint:[.150,.070,.052],skyTint:[.74,.72,.73],glowTint:[.16,.15,.24],glow:[.62,.24,.10],disc:0,
  haze:[.17,.25,.38],hazeSun:[.26,.14,.10],thick:2.2,mist:.00016,shaft:[0,0,0],
  clouds:{sun:[1.0,.44,.24],sky:[.06,.09,.16],base:[.035,.045,.09],far:[.50,.36,.30],cover:.44,low:true},dusk:1,exposure:1.7,
  grade:{slope:[1,1,1.02],power:1.39,sat:1.28}},
 // Early, with the night's fog still lying in the valley and cloud coming off
 // the woods. layer: fog up to this height, how thick, cloud from this height
 // on, how thick.
 mist:{relief:'relief',land:'morning',sun:MORNING,air:{height:14,mie:5,power:9.5,filter:[.84,.97,1.08]},
  sunTint:[1.03,.93,.78],skyTint:[.96,1.0,1.08],glowTint:[.9,.9,.95],glow:[1.35,1.08,.78],disc:1,
  haze:[.43,.49,.57],hazeSun:[1.14,1.07,.97],thick:3.1,mist:.00016,shaft:[.62,.52,.38],layer:[1330,.0021,2500,.00007],
  clouds:{sun:[1.50,1.22,.92],sky:[.31,.36,.46],base:[.22,.25,.31],far:[.70,.78,.88],cover:.52},dusk:0,exposure:1.0,rain:0,
  grade:{slope:[1.01,1,.99],power:1.38,sat:1.14}},
 // A summer rain that has come to stay.
 rain:{relief:'relief',land:'morning',sun:MORNING,air:{height:30,mie:14,power:3.0,filter:[.92,1,1.05]},
  sunTint:[.20,.21,.22],skyTint:[1.10,1.12,1.10],glowTint:[.55,.58,.62],glow:[.2,.2,.2],disc:0,
  haze:[.50,.545,.585],hazeSun:[.30,.31,.32],thick:3.6,mist:.0003,shaft:[0,0,0],layer:[900,0,1960,.0042],
  clouds:{sun:[.42,.43,.45],sky:[.40,.44,.50],base:[.235,.26,.30],far:[.52,.57,.62],cover:1.7},dusk:.22,exposure:1.22,rain:1,
  grade:{slope:[.99,1,1.01],power:1.42,sat:1.14}}
}
const CLEAR=[900,0,9000,0]
for(const k of ['morning','golden','dusk']){MOODS[k].layer=CLEAR;MOODS[k].rain=0}
/** Names in the shaders, clear of what materials call their own things. */
const NAME={glow:'skyGlow',disc:'sunDisc',haze:'airHaze',hazeSun:'airSun',thick:'airThick',mist:'airMist',shaft:'airShaft',dusk:'nightfall',exposure:'moodGain',layer:'airLayer'}
const VECTORS=['sunTint','skyTint','glowTint','glow','haze','hazeSun','shaft']
const NUMBERS=['disc','thick','mist','dusk','exposure','rain']
export class Mood{
 constructor(stage,sun){
  this.stage=stage;this.sun=sun;this.name='morning';this.maps={};this.lands={}
  const {u}=stage,m=MOODS.morning
  for(const k of VECTORS)u[NAME[k]||k]={value:new T.Vector3(...m[k])}
  for(const k of NUMBERS)u[NAME[k]||k]={value:m[k]}
  u.airLayer={value:new T.Vector4(...m.layer)};u.grade={value:new T.Vector4()};u.airLocal={value:0}
  this.now=this.copy(m);this.blend=null
 }
 copy(m){const o={cover:m.clouds.cover,grade:[...m.grade.slope],bend:m.grade.power,sat:m.grade.sat,layer:[...m.layer]};for(const k of VECTORS)o[k]=[...m[k]];for(const k of NUMBERS)o[k]=m[k];for(const k of ['sun','sky','base','far'])o['c'+k]=[...m.clouds[k]];return o}
 mix(a,b,f){const o={};for(const k in a)o[k]=Array.isArray(a[k])?a[k].map((x,i)=>x+(b[k][i]-x)*f):a[k]+(b[k]-a[k])*f;return o}
 write(o,sunlight=1){
  const {u}=this.stage
  for(const k of VECTORS)u[NAME[k]||k].value.fromArray(o[k])
  for(const k of NUMBERS)u[NAME[k]||k].value=o[k]
  u.airLayer.value.fromArray(o.layer)
  u.grade.value.set(o.grade[0]/o.grade[1],o.grade[2]/o.grade[1],o.bend,o.sat)
  u.sunTint.value.multiplyScalar(sunlight);u.airSun.value.multiplyScalar(sunlight);u.airShaft.value.multiplyScalar(sunlight);u.sunDisc.value*=sunlight*sunlight
  this.now=o
 }
 async relief(name){
  const {u,renderer}=this.stage
  this.maps.relief||=u.relief.value
  if(this.maps[name])return this.maps[name]
  const wait=this.maps[name]=(async()=>{
   const t=new T.Texture(await loadImage(new T.TextureLoader(),name));t.flipY=false;t.anisotropy=2;t.needsUpdate=true
   renderer.initTexture(t);return this.maps[name]=t
  })()
  // A failure is forgotten, so the next wish tries again.
  wait.catch(()=>{if(this.maps[name]===wait)delete this.maps[name]})
  return wait
 }
 /** Clear sky and light of the land for a time of day. */
 async view(name){
  const m=MOODS[name];this.lands[m.land]||=landMap(m.land)
  return {map:await this.lands[m.land],sky:this.stage.air.sky(name,m.air)}
 }
 /** The first morning. */
 start(map){this.lands.morning=map;this.seen={map,sky:this.stage.air.sky('morning',MOODS.morning.air)};this.stage.air.set(this.seen,this.seen,0);this.write(this.now)}
 /** Skies and land of the evening, while loading. Needs no connection later. */
 async ahead(){
  try{const golden=await this.view('golden');this.views={golden,dusk:await this.view('dusk')}}catch{delete this.lands.evening}
 }
 /** Fetch the evening while nobody waits for it. */
 prepare(){return Promise.all([this.relief('evening'),this.view('golden')]).catch(()=>{delete this.maps.evening;delete this.lands.evening})}
 /** morning, golden or dusk. Over some seconds the light goes behind a thin
  * cloud, moves while nobody can see it, and comes back in its new colour. */
 async set(name,seconds=0){
  const m=MOODS[name];if(!m)return false
  this.name=name
  const [map,view]=await Promise.all([this.relief(m.relief),this.view(name)])
  if(this.name!==name)return false
  const move=this.stage.u.relief.value!==map
  // At once means: ready before anybody sees it, never a stalled frame.
  if(!(seconds>0)&&this.stage.shown&&!this.stage.clouds.dirty){if(!await this.stage.clouds.paint(name)||this.name!==name)return false}
  this.blend={from:this.copyNow(),to:this.copy(m),map,fromView:this.seen,toView:view,sun:m.sun,move,t:0,seconds:Math.max(0,seconds),low:!!m.clouds.low}
  if(!(seconds>0)){this.arrive();if(this.stage.clouds.next===name)this.stage.clouds.show();else this.stage.clouds.dirty=true;this.stage.optics.clock=Infinity}
  return true
 }
 copyNow(){const o={};for(const k in this.now)o[k]=Array.isArray(this.now[k])?[...this.now[k]]:this.now[k];return o}
 turn(){
  const b=this.blend;if(b.done)return;b.done=true
  this.stage.u.relief.value=b.map;this.sun.set(...b.sun).normalize();this.low=b.low
  this.stage.ridgeCenter.set(1e6,0,0)
  this.seen=b.toView;this.sunk=undefined
 }
 arrive(){this.turn();this.write(this.blend.to);this.sky(1);this.blend=null}
 sky(f){const b=this.blend,{air,clouds}=this.stage;air.set(b.fromView,b.toView,f);air.stamp(clouds.maps[0])}
 update(dt){
  const b=this.blend;if(!b)return
  b.t+=dt/b.seconds
  if(b.t>=1)return this.arrive()
  const f=b.t*b.t*(3-2*b.t)
  if(b.t>.5||!b.move)this.turn()
  this.sky(f)
  this.write(this.mix(b.from,b.to,f),b.move?Math.min(1,Math.abs(b.t-.5)*2.6+.0):1)
 }
 /** Somewhere between two times of day with the same sun, f from 0 to 1.
  * For light that changes with the place and not with the clock. */
 between(a,b,f){
  if(this.blend||this.maps[MOODS[a].relief]!==this.stage.u.relief.value)return
  this.write(this.mix(this.copy(MOODS[a]),this.copy(MOODS[b]),f));this.low=f>.6
  // The two skies are drawn while loading. See ahead().
  const from=this.views?.[a],to=this.views?.[b],{air,clouds}=this.stage
  if(from&&to&&Math.abs(f-(this.sunk??-1))>.004){this.sunk=f;air.set(from,to,f);air.stamp(clouds.maps[0])}
 }
 /** The clouds ask what light they stand in. */
 ink(u,ahead){
  const m=MOODS[ahead],n=m?this.copy(m):this.now
  if(m)u.lightFrom.value.set(...m.sun).normalize();else u.lightFrom.value.copy(this.sun)
  if(m?m.clouds.low:this.low){u.lightFrom.value.y=.03;u.lightFrom.value.normalize()}
  // Clouds add up light, so their colours are squared.
  u.sunInk.value.set(...n.csun.map(x=>x*x));u.skyInk.value.set(...n.csky.map(x=>x*1.25));u.baseInk.value.set(...n.cbase);u.farInk.value.set(...n.cfar.map(x=>x*x))
  u.cover.value=n.cover
 }
}

/** Shared shader code for sky and colour of light. */
export const moodLight=skyView+`
  #define WORLD_TONE
  uniform vec3 skyGlow;
  uniform float sunDisc,nightfall;
  vec3 sunLight(vec3 c){return c*sunTint;}
  vec3 skyLight(vec3 c){return c*skyTint;}
  // Two lights add up as light, not as its square root.
  vec3 sumLight(vec3 a,vec3 b){return sqrt(a*a+b*b);}
  // Light of the land around the place daylight() was last asked for.
  vec3 landGlow=vec3(.10,.115,.07);
  float landOpen=1.;
  vec3 sunTone(){return vec3(1.282,1.245,1.168)*sunTint;}
  // The eye takes sunlit snow for white, however low the sun: it keeps a touch
  // of its colour, and room above it for relief.
  vec3 snowSun(){vec3 c=sunTone();float low=smoothstep(.02,.35,c.r-c.b)*(1.-smoothstep(.2,.8,nightfall));return mix(c,vec3(dot(c,vec3(.3,.59,.11))),.62*low)*(1.-.27*low);}
  // From above the sky, from below and from the side what the land throws back.
  vec3 skyTone(float up){
    float k=clamp(.5+.5*up,0.,1.);
    vec3 above=vec3(.20,.262,.352)*skyTint*skyTint*(.06+.94*k);
    return sqrt(above*mix(.35,1.,landOpen)+landGlow*(1.-k+.8*k*(1.-landOpen)));
  }
  // After sunset only the summits still see the sun.
  float peakLight(float y){return mix(1.,smoothstep(2250.,2950.,y)*8.5,smoothstep(.3,1.,nightfall));}
  // A lamp behind curtains, in two houses out of three.
  vec3 lampLit(vec3 p,vec2 uv,float fold){
    vec2 room=floor(p.xz*.36);
    float who=fract(sin(dot(room,vec2(12.9898,78.233)))*43758.5453);
    float on=smoothstep(.36,.42,who+.5*(nightfall-.6))*smoothstep(.12,.7,nightfall);
    vec3 warm=mix(vec3(1.25,.74,.34),vec3(1.1,.88,.62),fract(who*7.3));
    return warm*on*(.62+.42*fold)*(.72+.5*(1.-uv.y));
  }`
