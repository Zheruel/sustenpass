import * as T from 'three'
import {common,rand} from '../graphics.js'
import {Kit,festive,bulb,cloth,paint,wood,metal,SNOW,PINE,OAK,ZINC,INK} from './kit.js'
import {People} from './people.js'
import {Herd} from './herd.js'
import {Aloft} from './aloft.js'
import {wild} from './wild.js'
import {landmarks} from './landmarks.js'
import {Fauna} from './fauna.js'

// A village on a holiday: a few flags, a tent, lamps and a handful of
// people, in Gadmen, at Steingletscher and on the pass. All of it on open
// ground well away from the road. Nothing on it, over it or right beside it.
const FLAG=8,GROUP=15
const PLACES=[{s:470,side:-1,flags:2,tents:1,guests:13},{s:690,side:-1,flags:1,tents:0,guests:8},{s:11470,side:-1,flags:2,tents:1,guests:11},{s:16010,side:-1,flags:1,tents:1,guests:13}]
class Site{
 constructor(stage,s){
  this.stage=stage;this.s=s;const p=this.p=stage.road.at(s,{})
  this.kit=new Kit(festive(stage).at);this.yaw=Math.atan2(-p.c,-p.sn)
 }
 /** Site coordinates: l to the right, f forward. */
 out(l,f){const {p}=this;return [p.x-p.sn*l+p.c*f,p.z+p.c*l+p.sn*f]}
 ground(l,f){const [x,z]=this.out(l,f);return this.stage.world.height(x,z)-this.p.y}
 free(l,f,r=.8){const [x,z]=this.out(l,f),w=this.stage.world,q=this.stage.road.locate(x,z,this.s,{});return !w.hit(x,z,r)&&Math.abs(q.lateral)>q.width+1.2+r*.3&&w.land(x,z)>-1e3}
 mark(l,f,r,kind,h){const [x,z]=this.out(l,f);this.stage.world.mark(x,z,r,kind,h)}
 done(range=700){
  if(!this.kit.list.length)return
  const m=new T.Mesh(this.kit.geometry(),festive(this.stage).material),{p}=this
  m.position.set(p.x,p.y,p.z);m.rotation.y=this.yaw;m.layers.enable(1);m.updateMatrixWorld(true);this.stage.scene.add(m)
  this.stage.chunk(m,new T.Vector3(p.x,p.y,p.z),m.geometry.boundingSphere.radius+m.geometry.boundingSphere.center.length(),range)
 }
}
const sag=(a,b,drop,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-drop*4*u*(1-u),a[2]+(b[2]-a[2])*u]
/** Lamps on a wire between two points. */
function lamps(k,a,b,drop=.6){
 const len=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),n=Math.max(4,Math.round(len/.8)),m=Math.max(6,Math.ceil(len/.9))
 k.line(paint(INK),Array.from({length:m+1},(_,i)=>sag(a,b,drop,i/m)),.007,4)
 for(let i=1;i<n;i++){const p=sag(a,b,drop,i/n);k.ball(bulb([.95,.74,.42]),.035,.045,.035,p[0],p[1]-.05,p[2])}
}
/** The nearest open and level spot at least `from` metres beside the road. */
function open(site,side,from,to,r,level=.5){
 const {p,stage}=site,w=stage.world
 for(let d=from;d<=to;d+=1.5)for(const f of [0,5,-5,10,-10,16,-16,22,-22]){
  const l=side*(p.width+d),[x,z]=site.out(l,f),y=w.land(x,z);if(y<-1e3||w.hit(x,z,r))continue
  let ok=true;for(let i=0;i<8&&ok;i++){const a=i*Math.PI/4,X=x+r*Math.cos(a),Z=z+r*Math.sin(a),q=w.beside(X,Z);ok=Math.abs(w.land(X,Z)-y)<level&&(!q||Math.abs(q.lateral)>q.width+from-r)}
  if(ok)return [l,f]
 }
 return null
}
/** The Swiss flag on a white pole. */
function flag(site,l,f,h=7.5){
 const k=site.kit,y=site.ground(l,f),z=-f
 k.link(paint([.8,.8,.78]),[l,y-.3,z],[l,y+h,z],.055,.032,8);k.ball(metal(ZINC),.055,.05,.055,l,y+h+.04,z)
 k.box(paint([.42,.41,.39]),.5,.24,.5,l,y+.02,z)
 k.print('swiss',1.5,1.5,l+.78,y+h-.86,z,0,0,0,{free:u=>u,swing:.16,nu:12,nv:4});site.mark(l,f,.2,'mast',h);return [l,y+h-.4,z]
}
/** A plain linen tent on four poles, open all round. */
function tent(site,l,f,yaw,w=5.2){
 const k=new Kit(site.kit.at),y=site.ground(l,f),h=2.35,top=4.1,N=14,linen=[18.8,.775,.7],a=w/2
 for(const x of [-1,1])for(const z of [-1,1]){k.pole(PINE,[x*a,-.4,z*a],[x*a,h,z*a],.045,.04,8);k.link(paint([.6,.58,.52]),[x*a,h-.05,z*a],[x*(a+1.1),-.1,z*(a+1.1)],.007,.007,4)}
 // The cloth hangs between its seams, so the roof is hollow.
 const at=(u,v)=>{const t=1-v,q=t*a*1.04,e=Math.pow(v,1.55),s=u*2-1;return [s*q,h+(top-h)*e-.09*Math.sin(Math.PI*u)*t,q]},pos=[]
 for(let r=0;r<4;r++){
  const c=Math.cos(r*Math.PI/2),s=Math.sin(r*Math.PI/2),turn=([x,Y,z])=>[c*x+s*z,Y,-s*x+c*z],q=(i,j)=>turn(at(i/N,j/N))
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)pos.push(...q(i,j),...q(i+1,j),...q(i+1,j+1),...q(i,j),...q(i+1,j+1),...q(i,j+1))
  const edge=(i,d)=>{const [x,Y,z]=at(i/N,0);return turn([x,Y-d*(.24+.05*Math.abs(Math.sin(i*Math.PI/2))),z+.012])}
  for(let i=0;i<N;i++)pos.push(...edge(i,1),...edge(i+1,1),...edge(i+1,0),...edge(i,1),...edge(i+1,0),...edge(i,0))
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.computeVertexNormals();k.put(g,()=>linen)
 k.ball(paint(SNOW),.07,.12,.07,0,top+.05,0)
 for(const z of [-1,1])lamps(k,[-a,h-.08,z*a],[a,h-.08,z*a],.22)
 for(const g of k.list){g.applyMatrix4(new T.Matrix4().makeRotationY(yaw).setPosition(l,y,-f));site.kit.list.push(g)}
 const c=Math.cos(yaw),s=Math.sin(yaw);for(const x of [-a,a])for(const z of [-a,a])site.mark(l+c*x+s*z,f+s*x-c*z,.2,'mast',2.3)
}
/** Table with two benches, places taken by `people`. */
function table(site,l,f,yaw,rnd){
 const k=new Kit(site.kit.at),y=site.ground(l,f)
 for(const z of [-.24,0,.24])k.plank(PINE,2.2,.045,.22,0,.74,z);for(const x of [-.8,.8]){k.plank(OAK,.07,.74,.6,x,.36,0)}
 for(const z of [-.72,.72]){k.plank(PINE,2.2,.045,.26,0,.44,z);for(const x of [-.8,.8])k.plank(OAK,.07,.44,.22,x,.21,z)}
 for(const g of k.list){g.applyMatrix4(new T.Matrix4().makeRotationY(yaw).setPosition(l,y,-f));site.kit.list.push(g)}
 site.mark(l,f,1.05,'table',.8)
}
/** One place to stop at: where, which side, what stands there. */
function corner(stage,people,rnd,{s,side,flags=2,tents=1,guests=6}){
 const site=new Site(stage,s),out={people:0,spots:[]},list=[]
 let home=null
 for(let i=0;i<tents;i++){
  const at=open(site,side,GROUP+3,46,4.6,.7);if(!at)break
  const [l,f]=at;home||=at;tent(site,l,f,.12*(rnd()-.5));out.spots.push(at)
  table(site,l,f,.2*(rnd()-.5),rnd);site.mark(l,f,3.4,'table',.8)
 }
 home||=open(site,side,GROUP,46,2.4,.7);if(!home)return out
 const poles=[]
 for(let i=0;i<flags;i++){const at=open(site,side,FLAG+i*5,40,.9);if(at){poles.push(flag(site,...at,7+rnd()));out.spots.push(at)}}
 for(let i=0;i<guests;i++){
  const a=i*2.4+rnd(),r=1.6+2.6*rnd(),l=home[0]+side*Math.abs(Math.cos(a))*r,f=home[1]+Math.sin(a)*r*1.5,[x,z]=site.out(l,f),[X,Z]=site.out(home[0],home[1]),q=stage.world.beside(x,z)
  if(q&&Math.abs(q.lateral)<q.width+GROUP-1)continue
  list.push([x,stage.world.height(x,z),z,Math.atan2(X-x,Z-z)+(rnd()-.5)*.8,rnd()<.4?4:5]);stage.world.mark(x,z,.4,'crowd',1.7)
 }
 site.done(620);people.group(list,rnd);out.people=list.length;return out
}

const puffV=`
 attribute vec4 iAt;uniform float t,gusting,gale;varying vec2 vUV;varying vec3 vP;varying float vA,vS;
 void main(){
  float k=float(gl_InstanceID%9),a=fract(t*.055+k/9.+iAt.w),s=.28+2.7*a*(.6+.4*a);
  vec3 c=iAt.xyz+vec3(.86,0.,.51)*((3.8+4.5*gusting+3.*gale)*a*a+.7*sin(t*.4+iAt.w*40.)*a)+vec3(0.,1.,0.)*(5.6*a-1.6*a*a)+.35*vec3(sin(k*7.+a*5.),0.,cos(k*5.+a*4.))*a;
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float an=k*2.1+a*.9;vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*position.xy;
  vUV=position.xy;vS=k+iAt.w*30.;vA=smoothstep(0.,.08,a)*pow(1.-a,1.7);vP=c+(r*q.x+u*q.y)*s;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`
const puffF=common+`
 varying vec2 vUV;varying vec3 vP;varying float vA,vS;
 void main(){
  float r=length(vUV),n=fb(vUV*2.3+vS)*.65+fb(vUV*5.1-vS)*.35,a=smoothstep(1.,.15,r+.75*(n-.5))*vA*.46;
  if(a<.004)discard;
  vec3 c=vec3(.74,.76,.8)*(skyTone(.8)+sunTone()*cloudShade(vP)*(.34+.3*n));
  gl_FragColor=vec4(fogged(c,vP,length(cameraPosition-vP)),a);
 }`
function smoke(stage){
 const list=(stage.chimneys||[]).filter((_,i)=>i%7===2);if(!list.length)return
 const groups=new Map();for(const c of list){const k=Math.floor(c[0]/160)+','+Math.floor(c[2]/160);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c)}
 const mat=new T.ShaderMaterial({uniforms:stage.u,vertexShader:puffV,fragmentShader:puffF,transparent:true,depthWrite:false})
 for(const g of groups.values()){
  const q=new T.InstancedBufferGeometry(),a=[];q.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));q.setIndex([0,1,2,0,2,3])
  g.forEach(([x,y,z],i)=>{for(let k=0;k<9;k++)a.push(x,y,z,(i*.37)%1)})
  q.setAttribute('iAt',new T.InstancedBufferAttribute(new Float32Array(a),4));q.instanceCount=a.length/4
  const c=g[0],m=new T.Mesh(q,mat);m.frustumCulled=false;m.renderOrder=3;stage.scene.add(m);stage.chunk(m,new T.Vector3(c[0],c[1],c[2]),120,520)
 }
}

export function festival(stage,data={}){
 const before=stage.scene.children.length
 const rnd=rand(2224),road=stage.road,people=new People(stage,data.bodies),herd=new Herd(stage),world=stage.world,count={people:0,cows:0,places:[]}
 for(const o of PLACES){const r=corner(stage,people,rnd,o);count.people+=r.people;count.places.push([o.s,r.spots,r.people])}
 // Cattle where the land is open, green and not too steep.
 const q=new T.Quaternion(),q2=new T.Quaternion(),Y=new T.Vector3(0,1,0),N=new T.Vector3()
 for(const [s,side,off,n] of [[480,1,58,9],[700,-1,52,10],[860,1,46,8],[980,-1,40,9],[1250,1,44,8],[1700,-1,48,8],[5250,-1,42,9],[5900,1,46,8],[7550,1,40,9],[8650,1,44,8],[10250,-1,42,9],[10900,-1,46,10],[13050,1,44,8],[14250,-1,38,8]]){
  const p=road.at(s,{}),list=[]
  for(let i=0;i<n*7&&list.length<n;i++){
   const l=side*(off+(rnd()-.4)*52),f=(rnd()-.5)*64,x=p.x-p.sn*l+p.c*f,z=p.z+p.c*l+p.sn*f,y=world.land(x,z);if(y<-1e3||world.hit(x,z,1.6)||world.beside(x,z))continue
   world.normal(x,z,N,1.2);if(N.y<.9||list.some(o=>(o[0]-x)**2+(o[2]-z)**2<9))continue
   q.setFromUnitVectors(Y,N).multiply(q2.setFromAxisAngle(Y,rnd()<.6?.7+rnd():rnd()*6.28));list.push([x,y-.02,z,q.clone()]);world.mark(x,z,.85,'cow',1.4)
  }
  ;(stage.cattleSites??=[]).push(...list)
  herd.group(list,rnd);count.cows+=list.length
 }
 smoke(stage);Object.assign(count,wild(stage,rnd,data.falls))
 // Small hiking groups at trail crossings. Use a separate seed so a
 // changed path cannot shift the animals, spectators or village dressings.
 const hike=rand(12344)
 count.hikers=0
 for(const [s,side] of [[953,-1],[2490,1],[4340,-1],[5550,1],[7560,-1],[10520,1],[11640,-1],[12840,1],[14500,1]]){
  const site=new Site(stage,s),p=site.p
  if(p.tunnel)continue
  for(let trial=0;trial<20;trial++){
   const l=side*(11+hike()*19),f=(hike()-.5)*36,list=[]
   for(const step of [0,1.35,2.6]){
    const [x,z]=site.out(l,f+step),y=world.land(x,z)
    if(!site.free(l,f+step,1.15)||Math.abs(y-p.y)>11||world.beside(x,z))break
    world.normal(x,z,N,1.2)
    if(N.y<.92)break
    if(step)list.push([x,y-.025,z,Math.atan2(p.x-x,p.z-z),step>2?2:5])
   }
   if(list.length!==2)continue
   people.group(list,hike);count.hikers+=list.length
   // White/red/white hiking blaze and a yellow fingerpost.
   const k=site.kit,y=site.ground(l,f)
   k.box(wood(OAK),.105,2.28,.105,l,y+1,-f)
   for(let j=0;j<3;j++)k.box(paint(j===1?[.79,.04,.025]:SNOW),.111,.083,.111,l,y+1.23+.082*j,-f)
   k.box(paint([.97,.68,.052]),.15,.18,.76,l,y+1.92,-f-.19)
   k.box(metal(ZINC),.13,.052,.13,l,y+2.14,-f)
   site.done(245)
   break
  }
 }
 stage.aloft=new Aloft(stage)
 count.landmarks=landmarks(stage,Site,people,rand(1945))
 // People on their way: a stretch of path beside the road, there and back.
 const way=rand(4807);count.walkers=0
 for(const s of [830,1560,2520,5640,7480,9760,10600,11700,12900,13900,14620,15520,16060,450,520,610,10850,10930,11020,15960,16130]){
  let best=[]
  for(let trial=0;trial<14&&best.length<14;trial++){
   const side=trial&1?1:-1,path=[];let l=9+way()*16,f0=(way()-.5)*50,lean=(way()-.5)*.5,last=null
   for(let i=0;i<24;i++){
    const o=road.at(s+f0+i*5,{});if(o.tunnel)break
    l=Math.max(7.5,l+lean+(way()-.5)*.8);const L=side*(o.width+l),x=o.x-o.sn*L,z=o.z+o.c*L,y=world.land(x,z)
    if(y<-1e3||world.hit(x,z,1)||world.beside(x,z)&&Math.abs(road.locate(x,z,o.s,{}).lateral)<o.width+6||last&&(Math.abs(y-last)>2||world.hit((x+path.at(-1)[0])/2,(z+path.at(-1)[2])/2,.8)))break
    world.normal(x,z,N,1.2);if(N.y<.8)break
    path.push([x,y,z]);last=y
   }
   if(path.length>best.length)best=path
  }
  if(best.length<5)continue
  const n=1+(way()*3|0);people.walk(best,n,way);count.walkers+=n
 }
 stage.fauna=new Fauna(stage,data.beasts);count.fauna=stage.fauna.count
 stage.festivity=count;stage.festive.roots=stage.scene.children.slice(before)
}
