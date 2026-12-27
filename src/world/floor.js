import * as T from 'three'
import {common,rand} from '../graphics.js'
import {field} from './meadow.js'
import {grainy} from './land.js'
import {wind} from './wind.js'
import {tone} from './tone.js'
import {patches} from './patches.js'

// What lies under the trees: bilberry, cushions of moss, fallen twigs, cones
// and branches, and the roots that the slope has washed bare. The woods are
// where the canopy map of the survey is closed (see woodland() in land.js).
const SIZE=2.6,REACH=28
const WOOD='vec2 woodAt=(p+vec2(4608.,2304.))/vec2(7680.,3072.);'

const vertex=common+tone+wind+grainy+field+`
 attribute vec3 root;attribute float kind;attribute vec4 offset;
 attribute vec2 sprig;
 varying vec3 vC,vP;varying vec2 vSprig;varying float vMoss,vLeaf;
 void main(){
  vSprig=sprig;vLeaf=kind<.5?1.:0.;
  gl_Position=vec4(3.,3.,3.,1.);
  vec2 q=root.xy-.5;float r=offset.z;
  if(r>.5)q=vec2(-q.y,q.x);if(r>1.5)q=vec2(-q.y,q.x);if(r>2.5)q=vec2(-q.y,q.x);
  vec2 p=offset.xy+(q+.5)*${SIZE.toFixed(2)};
  float seed=fract(root.z*7.13+offset.w*3.71);
  vec4 m;if(!plot(p,m))return;
  ${WOOD}
  float wood=textureLod(canopy,woodAt,0.).g;
  vec3 base=vec3(p.x,m.r+origin.y,p.y);
  float d=distance((cameraPosition+lodShift),base);
  float grown=smoothstep(.14,.36,wood+.16*(seed-.5))*(1.-smoothstep(${(REACH*.62).toFixed(1)},${REACH.toFixed(1)},d+seed*6.));
  if(grown<.06)return;
  float a=seed*6.283;mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 v=position,n=normal;
  v.xz=spin*v.xz;n.xz=spin*n.xz;
  v*=grown*(.62+.76*fract(seed*13.7));
  // Lie along the slope.
  vec3 n0=vec3(m.b,sqrt(max(.05,1.-dot(m.ba,m.ba))),m.a);
  v.y-=dot(n0.xz,v.xz)/max(.4,n0.y);
  int k=int(kind+.5);
  if(k<3){
   vec2 sway=breeze(p,t).xy*.035+wake(p)*.12;
   v.xz+=sway*max(0.,position.y)*2.;
  }
  vec3 at=base+v;vP=at;
  gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
  if(max(abs(gl_Position.x),abs(gl_Position.y))>1.2*gl_Position.w+.6)return;
  float one=fract(seed*29.3),two=fract(seed*53.9);
  vec3 col=k==0?mix(vec3(.14,.22,.09),vec3(.25,.33,.12),one*.6+.4*fract(position.x*91.)):
    k==1?vec3(.25,.22,.13):
    k==2?vec3(.085,.09,.17):
    k==3?mix(vec3(.36,.27,.18),vec3(.55,.50,.42),fract(position.y*37.+one)):
    k==4?mix(vec3(.47,.30,.18),vec3(.35,.26,.19),two):
    mix(mix(vec3(.13,.19,.07),vec3(.21,.27,.09),one),vec3(.23,.21,.10),smoothstep(.8,1.,two));
  // Some leaves turn early.
  if(k==0&&two>.86)col=mix(col,vec3(.55,.33,.14),.55);
  if(k==5)col*=.72+.5*smoothstep(0.,.09,position.y);
  vec3 light=daylight(base);
  float vis=dapple(at,shadeFor(base+vec3(0.,.22,0.),n0,light.g));
  if(dot(n,normalize(cameraPosition-at))<0.&&k==0)n=-n;
  n=normalize(mix(n,n0,k==0?.35:.15));
  float ao=k==5?1.:mix(.62,1.,smoothstep(-.01,.2,position.y));
  if(k==3||k==4)ao=.8;
  float nl=max(0.,dot(n,sun));
  if(k==0)nl=nl*.75+.14+.35*max(0.,-dot(n,sun));
  col*=sumLight(skyTone(max(n.y,.4))*clamp(light.b,.62,1.)*ao,sunTone()*vis*sqrt(nl)*mix(.7,1.,ao));
  vC=fogged(col,at,d);
  vMoss=k==5?1.:0.;
 }`
// Moss and wood carry a grain finer than their corners.
const fragment=common+`
 varying vec3 vC,vP;varying vec2 vSprig;varying float vMoss,vLeaf;
 void main(){
  // A sprig is a card with seven small oval leaves cut out of it.
  float leafShade=1.;
  if(vLeaf>.5){
   float best=9.;
   for(int i=0;i<7;i++){
    float f=float(i),turn=f*2.4,out_=i==0?0.:.34+.3*fract(f*.618);
    vec2 q=vSprig-vec2(cos(turn),sin(turn))*out_,axis=vec2(cos(turn+.5),sin(turn+.5));
    vec2 e=vec2(dot(q,axis)/.36,dot(q,vec2(-axis.y,axis.x))/.22);
    float d=dot(e,e);
    if(d<best){best=d;leafShade=(.74+.5*fract(f*.371+.2))*(.9+.18*smoothstep(0.,.5,abs(e.y)));}
   }
   if(best>1.)discard;
  }
  // Grain of a centimetre or two, gone before it could flicker.
  float near=1.-smoothstep(7.,17.,distance(vP,(cameraPosition+lodShift)));
  vec3 cell=floor(mod(vP,32.)*(vMoss>.5?55.:90.));
  float fine=1.+near*(vMoss>.5?.9:.34)*(noise(cell.xz+cell.y*17.)-.5);
  gl_FragColor=vec4(vC*fine*leafShade,1.);
 }`

/** Plants of one patch. put() takes points in metres round the plant's foot. */
class Scrub{
 constructor(){this.p=[];this.n=[];this.r=[];this.k=[];this.i=[];this.s=[]}
 at(root){this.root=root;return this}
 vertex(p,n,kind,sprig=[0,0]){this.s.push(...sprig);this.p.push(...p);this.n.push(...n);this.r.push(...this.root);this.k.push(kind);return this.k.length-1}
 tri(a,b,c,kind,n){
  n||=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).cross(new T.Vector3().subVectors(new T.Vector3(...c),new T.Vector3(...a))).normalize().toArray()
  if(n[1]<0)n=n.map(v=>-v)
  this.i.push(this.vertex(a,n,kind),this.vertex(b,n,kind),this.vertex(c,n,kind))
 }
 /** A card for a sprig of leaves, centred at `at`, spanned by two half sides. */
 sprig(at,along,across,kind=0){
  let n=new T.Vector3(...along).cross(new T.Vector3(...across)).normalize();if(n.y<0)n.negate()
  const m=n.toArray(),corner=(u,v)=>this.vertex([0,1,2].map(k=>at[k]+along[k]*u+across[k]*v),m,kind,[u,v])
  const a=corner(-1,-1),b=corner(1,-1),c=corner(1,1),d=corner(-1,1)
  this.i.push(a,b,c,a,c,d)
 }
 /** A stick of three sides through the points, from radius r0 to r1. */
 stick(points,r0,r1,kind){
  let last
  points.forEach((p,j)=>{
   const a=new T.Vector3(...points[Math.max(0,j-1)]),b=new T.Vector3(...points[Math.min(points.length-1,j+1)])
   const way=b.sub(a).normalize(),u=new T.Vector3(.13,1,.07).cross(way).normalize(),v=way.clone().cross(u)
   const r=r0+(r1-r0)*j/(points.length-1),ring=[0,1,2].map(k=>{
    const q=k*2.0944+1.57,n=u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v,Math.sin(q))
    return this.vertex([p[0]+n.x*r,p[1]+n.y*r,p[2]+n.z*r],n.toArray(),kind)
   })
   if(last)for(let k=0;k<3;k++){const m=(k+1)%3;this.i.push(last[k],last[m],ring[k],ring[k],last[m],ring[m])}
   last=ring
  })
 }
 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
  g.setAttribute('root',new T.Float32BufferAttribute(this.r,3))
  g.setAttribute('kind',new T.Float32BufferAttribute(this.k,1))
  g.setAttribute('sprig',new T.Float32BufferAttribute(this.s,2))
  g.setIndex(this.i)
  return g
 }
}
/** Roots for thickets: a few centres, each with its plants close together. */
function clumped(clumps,each,rng){
 return strewn(clumps,rng).flatMap(([x,z])=>[...Array(each)].map(()=>{
  const a=rng()*6.283,r=.13*Math.sqrt(rng())
  return [Math.min(1,Math.max(0,x+Math.cos(a)*r)),Math.min(1,Math.max(0,z+Math.sin(a)*r)),rng()]
 }))
}
/** Roots for n plants, evenly strewn over the patch. */
function strewn(n,rng){
 const m=Math.ceil(Math.sqrt(n)),cells=[...Array(m*m).keys()].sort(()=>rng()-.5).slice(0,n)
 return cells.map(c=>[(c%m+rng())/m,((c/m|0)+rng())/m,rng()])
}
// Bilberry: a shin-high thicket of green twigs, closed in small oval leaves.
function bilberry(s,rng){
 const h=.14+.17*rng()
 for(let stem=0;stem<5;stem++){
  const a=stem*1.26+rng()*1.4,out=.03+.12*rng(),top=h*(.6+.4*rng())
  const foot=[(rng()-.5)*.05,-.02,(rng()-.5)*.05],mid=[Math.cos(a)*out*.35,top*.62,Math.sin(a)*out*.35],tip=[Math.cos(a)*out,top,Math.sin(a)*out]
  s.stick([foot,mid,tip],.004,.0018,1)
  for(let l=0;l<6;l++){
   const f=.38+.66*(l+rng())/6,from=f<.6?foot:mid,to=f<.6?mid:tip,g=f<.6?f/.6:(f-.6)/.4
   const at=[0,1,2].map(k=>from[k]+(to[k]-from[k])*g+(rng()-.5)*.045)
   const b=rng()*6.283,size=.028+.016*rng(),tip_=(rng()-.5)*1.1,roll=(rng()-.5)*1.1
   s.sprig(at,[Math.cos(b)*size,tip_*size,Math.sin(b)*size],[-Math.sin(b)*size,roll*size,Math.cos(b)*size])
   if(rng()<.05){const c=.0055;s.tri([at[0]-c,at[1]-.012,at[2]],[at[0]+c,at[1]-.01,at[2]+c*.4],[at[0],at[1]-.001,at[2]-c*.3],2,[0,1,0])}
  }
 }
}
// A cushion of moss: a low, uneven dome.
function cushion(s,rng){
 const R=.08+.19*rng()*rng(),H=R*(.15+.13*rng()),N=11,rings=[]
 const phase=rng()*6.283
 for(const [r,y] of [[.55,.9],[.9,.62],[1.14,-.2]]){
  rings.push([...Array(N).keys()].map(k=>{
   const a=k*6.283/N,w=1+.17*Math.sin(3*a+phase)+.16*(rng()-.5)
   const p=[Math.cos(a)*R*r*w,H*y*(.85+.3*rng()),Math.sin(a)*R*r*w]
   const n=new T.Vector3(Math.cos(a)*r,1.25-r*.55,Math.sin(a)*r).normalize().toArray()
   return s.vertex(p,n,5)
  }))
 }
 const crown=s.vertex([0,H*.95,0],[0,1,0],5)
 for(let k=0;k<N;k++){
  const m=(k+1)%N
  s.i.push(crown,rings[0][m],rings[0][k])
  for(let j=0;j<2;j++)s.i.push(rings[j][k],rings[j][m],rings[j+1][k],rings[j+1][k],rings[j][m],rings[j+1][m])
 }
}
function twig(s,rng){
 const a=rng()*6.283,len=.16+.3*rng(),bend=(rng()-.5)*.5,w=.004+.004*rng()
 const p=f=>[Math.cos(a+bend*f)*len*(f-.5),.016+.012*rng(),Math.sin(a+bend*f)*len*(f-.5)]
 const mid=p(.5)
 s.stick([p(0),mid,p(1)],w,w*.5,3)
 const b=a+(rng()<.5?.8:-.8),l=len*.3
 s.stick([mid,[mid[0]+Math.cos(b)*l,.035,mid[2]+Math.sin(b)*l]],w*.6,w*.25,3)
}
// A spruce cone, lying.
function cone(s,rng){
 const a=rng()*6.283,l=.055+.03*rng(),r=l*.3,c=Math.cos(a),n=Math.sin(a)
 const x=(rng()-.5)*.2,z=(rng()-.5)*.2
 const ends=[[x-c*l,r*.6,z-n*l],[x+c*l,r*.9,z+n*l]]
 const ring=[[x-n*r,r,z+c*r],[x,r*2,z],[x+n*r,r,z-c*r],[x,-.01,z]]
 for(const e of ends)for(let k=0;k<4;k++)s.tri(e,ring[k],ring[(k+1)%4],4)
}
// A dead branch with the stubs of its side twigs.
function branch(s,rng){
 const a=rng()*6.283,len=.45+.65*rng(),bend=(rng()-.5)*.7,w=.018+.018*rng()
 const p=f=>[Math.cos(a+bend*f)*len*(f-.5),w*.7+.035*Math.sin(f*7.+a)**2,Math.sin(a+bend*f)*len*(f-.5)]
 s.stick([0,.33,.66,1].map(p),w,w*.35,3)
 for(let j=0;j<5;j++){
  const f=.2+.75*rng(),at=p(f),b=a+(j&1?1.1:-1.1)+(rng()-.5)*.6,l=.1+.22*rng()
  s.stick([at,[at[0]+Math.cos(b)*l,at[1]+.02+.07*rng(),at[2]+Math.sin(b)*l]],w*.35*(1.-f*.5),.003,3)
 }
}

function understorey(stage){
 const rng=rand(4127)
 const patch=build=>{const s=new Scrub();build(s);return s.geometry()}
 const many=(s,n,f)=>{for(const root of strewn(n,rng))f(s.at(root),rng)}
 const thickets=(s,c,n)=>{for(const root of clumped(c,n,rng))bilberry(s.at(root),rng)}
 const uniforms={...stage.u}
 const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
 const shapes=[
  // A thicket of bilberry.
  patch(s=>{thickets(s,3,3);many(s,3,twig)}),
  // Moss between young bilberry.
  patch(s=>{many(s,4,cushion);thickets(s,1,3);many(s,4,twig)}),
  // Bare litter under the closed crowns.
  patch(s=>{many(s,14,twig);many(s,7,cone);many(s,1,branch);many(s,1,cushion)}),
  // A fallen limb and moss.
  patch(s=>{many(s,2,branch);many(s,8,twig);many(s,4,cone);many(s,2,cushion)})
 ].map(geometry=>({geometry,material}))

 // The canopy map, coarse, to know which patches lie in a wood.
 const W=960,H=384,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
 const context=canvas.getContext('2d',{willReadFrequently:true})
 context.drawImage(stage.u.canopy.value.image,0,0,W,H)
 const map=context.getImageData(0,0,W,H).data
 const woodAt=(x,z)=>{
  const i=Math.floor((x+4608)/7680*W),j=Math.floor((z+2304)/3072*H)
  return i<0||j<0||i>=W||j>=H?0:map[(j*W+i)*4+1]/255
 }
 const value=rand(1),lattice=Float32Array.from({length:4096},()=>value())
 const noise=(x,z)=>{
  const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>lattice[(a&63)+(b&63)*64]
  return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
 }
 patches(stage,{size:SIZE,reach:REACH,shapes,cap:700,pick(x,z,y,r){
  const wood=woodAt(x,z)
  if(wood<.1||y>2150)return -1
  // Bilberry wants some light, litter lies where it is darkest.
  const lush=noise(x*.11,z*.11),damp=noise(x*.19+17,z*.19+31)
  if(lush+.3*r>.66+.45*Math.max(0,wood-.55))return 0
  if(damp>.55)return 1
  return r>.5?3:2
 }})
}

// Each tree near the road: a flared foot and roots that run out over the
// ground, fork, thin away and go down into the soil. They wear the trunk's own
// bark, lit as the trunk is.
const ROOTS=5,SEGMENTS=9,SIDES=6
const rootVertex=common+wind+field+`
 float rootKink(float q,vec3 h){return (sin(q*5.+h.x)*.55+sin(q*10.+h.y)*.17)*min(1.,q*2.5);}
 float rootRadius(float q,float h){return (.27*pow(max(0.,1.-q),.85)+.17*pow(max(0.,1.-q),7.))*(.7+.6*h)+.035;}
 attribute vec4 trunk;attribute float fork;
 varying vec3 vP,vN;varying vec2 vBark;varying float vAbove,vAge;
 void main(){
  gl_Position=vec4(3.,3.,3.,1.);
  float s=position.x,a=position.y,k=position.z;
  float far=distance(trunk.xy,(cameraPosition+lodShift).xz);
  if(far>40.)return;
  float thick=trunk.z*(1.-smoothstep(28.,39.,far));
  vec4 foot;if(!plot(trunk.xy,foot))return;
  float h1=noise(trunk.xy*.37+k*7.1),h2=noise(trunk.yx*.53+k*3.3),h3=noise(trunk.xy*.71+k*1.9);
  float turn=trunk.w+(k+1.3*(h1-.5))*${(6.283185/ROOTS).toFixed(6)};
  vec2 dir=vec2(cos(turn),sin(turn));
  // Across a steep bank they turn along the slope or down it: never a
  // neat star.
  float steep=smoothstep(.25,.75,length(foot.ba));
  if(steep>0.){vec2 fall=normalize(foot.ba+vec2(1e-5,0.));float uphill=-dot(dir,fall);if(uphill>0.)dir=normalize(dir+fall*uphill*steep*.8);}
  vec2 side=vec2(-dir.y,dir.x);
  // Very unlike in length: one or two long runners, the others short.
  float len=trunk.z*(3.+8.*h2*h2);
  float along=s,rootS=s,size=1.;
  if(fork!=0.){
   // A side root leaves its parent part way out and goes its own way.
   rootS=.15+.3*h3;size=.75*(1.-rootS*.4);
  }
  float wind_=trunk.z*1.5;vec3 hs=vec3(h1,h2,h3)*6.3;
  vec2 p=trunk.xy+dir*(trunk.z*.4+rootS*len)+side*rootKink(rootS,hs)*wind_;
  if(fork!=0.){
   float away=(h3>.5?1.:-1.)*(.55+.5*h2);
   vec2 d2=dir*cos(away)+side*sin(away),s2=vec2(-d2.y,d2.x);
   float l2=len*(.2+.2*h1);
   p+=d2*s*l2+s2*sin(s*6.+h1*6.3)*trunk.z*s*.5;
   side=s2;along=rootS+s*(1.-rootS);
  }
  vec4 m;bool land=plot(p,m);
  float ground_=origin.y+(land?m.r:foot.r-.5);
  float rad=thick*(fork==0.?rootRadius(s,h1):rootRadius(rootS,h1)*size*(1.-.7*s));
  // It stands proud where it leaves the stem and sinks as it goes: the end
  // is under the soil. Humps and dips along the way.
  float grown=fork==0.?s:along;
  float end=fork==0.?s:s*.85+rootS*.15;
  float lift=rad*(.5+.2*steep)+thick*.75*pow(1.-grown,6.)+rad*.5*sin(grown*11.+h3*6.3)*(1.-grown)
   -(rad*2.+.05)*smoothstep(.55,1.,end);
  vec3 across=vec3(side.x,0.,side.y);
  // Plank-like near the foot, round farther out.
  float tall=1.+.7*pow(1.-grown,6.);
  vec3 at=vec3(p.x,ground_+lift,p.y)+across*cos(a)*rad+vec3(0.,sin(a)*rad*tall,0.);
  vN=across*cos(a)+vec3(0.,sin(a)/tall,0.);vP=at;
  float turns=fork==0.?2.:1.;
  vBark=vec2(a*.159155*turns+h2,-s*len*(fork==0.?1.:.5)*2.+h1*3.);vAbove=at.y-ground_;vAge=grown;
  gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
 }`
const rootFragment=common+tone+grainy+`
 uniform sampler2D bark,barkN;
 varying vec3 vP,vN;varying vec2 vBark;varying float vAbove,vAge;
 void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  if(dot(n,v)<-.2)n=-n;
  const float span=750./1536.;
  vec2 p=vBark,uv=9./1536.+span*fract(p),dx=dFdx(p),dy=dFdy(p);
  // The conifer plate of the bark sheet, tinted as on the trunk.
  vec3 col=textureGrad(bark,uv,dx*span,dy*span).rgb*.86*vec3(.895,.924,.959);
  vec2 grain=textureGrad(barkN,uv,dx*span,dy*span).rg*2.-1.;
  vec3 a0=cross(dFdy(vP),n),a1=cross(n,dFdx(vP));
  vec3 across=a0*dx.x+a1*dy.x,along=a0*dx.y+a1*dy.y;
  across*=inversesqrt(max(1.e-20,dot(across,across)));
  along*=inversesqrt(max(1.e-20,dot(along,along)));
  n=normalize(n+(across*grain.x-along*grain.y)*.9);
  // Old bark greys, the young ends are paler and smoother.
  col=mix(col,vec3(dot(col,vec3(.3,.55,.15)))*vec3(1.05,1.,.93),.35*nz(vP.xz*3.1+vP.y*2.));
  col*=.86+.28*nz(vP.xz*5.3);
  // Moss on top, soil and damp where it meets the ground.
  float moss=smoothstep(.55,.78,nz(vP.xz*2.3+vP.y)*.75+.3*n.y);
  col=mix(col,vec3(.16,.22,.07)*(.55+1.1*nz(vP.xz*29.+vP.y*17.)),moss*.8);
  float held=smoothstep(-.015,.06,vAbove);
  // Litter and soil lie over the edges, the more the farther out.
  col=mix(vec3(.2,.155,.105)*(.7+.6*nz(vP.xz*23.)),col,clamp(held+.45*(1.-vAge)+.25*(nz(vP.xz*11.)-.5),0.,1.));
  // Ask for the shade a hand above: on the soil itself the land's own shadow
  // map calls a low root buried and paints it black.
  float vis=dapple(vP,shadeAt(vP+vec3(0.,.25,0.),n));
  vec3 c=col*sumLight(skyTone(max(n.y,.15))*(.55+.25*held),sunTone()*vis*sqrt(sat(dot(n,sun))));
  gl_FragColor=vec4(fogged(c,vP,distance(cameraPosition,vP)),1.);
 }`

function rootGeometry(){
 const p=[],forks=[],ix=[]
 const tube=(k,fork,segments,sides)=>{
  const base=p.length/3
  for(let j=0;j<=segments;j++)for(let i=0;i<=sides;i++){
   // More rings close to the stem, where the shape changes.
   p.push(Math.pow(j/segments,1.3),i/sides*Math.PI*2,k);forks.push(fork)
  }
  for(let j=0;j<segments;j++)for(let i=0;i<sides;i++){
   const a=base+j*(sides+1)+i,b=a+sides+1
   ix.push(a,a+1,b,b,a+1,b+1)
  }
 }
 for(let k=0;k<ROOTS;k++){tube(k,0,SEGMENTS,SIDES);tube(k,1,5,4)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('fork',new T.Float32BufferAttribute(forks,1))
 g.setIndex(ix)
 return g
}

function roots(stage,trees){
 const {world}=stage,shape=rootGeometry(),cells=new Map(),rng=rand(5231)
 const material=new T.ShaderMaterial({uniforms:stage.u,vertexShader:rootVertex,fragmentShader:rootFragment})
 let count=0
 for(let i=0;i<trees.length;i+=8){
  const x=trees[i],y=trees[i+1],z=trees[i+2],h=trees[i+3],broad=trees[i+5],distance=trees[i+6]
  if(h<6.5||distance>45||world.paving?.(x,z))continue
  const land=world.land(x,z)
  if(land<-100||Math.abs(y-land)>1.2)continue
  const road=world.beside(x,z)
  if(road&&(road.tunnel||Math.abs(road.lateral)<road.width+1.3))continue
  const thick=Math.min(.5,h*(broad?.022:.019))
  const key=Math.floor(x/28)*4096+Math.floor(z/28)
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push([x,z,thick,rng()*6.283,land])
  count++
 }
 for(const list of cells.values()){
  const g=new T.InstancedBufferGeometry()
  g.setIndex(shape.index);g.setAttribute('position',shape.attributes.position);g.setAttribute('fork',shape.attributes.fork)
  g.setAttribute('trunk',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(v=>v.slice(0,4))),4))
  g.instanceCount=list.length
  const box=new T.Box3()
  for(const [x,z,,,y] of list)box.expandByPoint(new T.Vector3(x,y,z))
  const sphere=box.getBoundingSphere(new T.Sphere());sphere.radius+=7
  g.boundingSphere=sphere
  const mesh=new T.Mesh(g,material)
  mesh.renderOrder=5;mesh.userData.meadow=true
  stage.scene.add(mesh)
  stage.chunk(mesh,sphere.center,sphere.radius,38)
 }
 stage.exposedRoots=count
}

/** Forest floor and exposed roots. */
export function forestFloor(stage,data){
 understorey(stage)
 roots(stage,new Float32Array(data.forest))
}
