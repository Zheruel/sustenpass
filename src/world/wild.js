import * as T from 'three'
import {common} from '../graphics.js'
import {grainy} from './land.js'
import {Kit,festive,paint} from './kit.js'

/** Waterfalls: a drop of water let go on a high face runs down the steepest
 * way, and what it leaves behind is a white ribbon. */
function falls(stage){
 const world=stage.world,road=stage.road,p=[],uv=[],ix=[],p0={},found=[]
 const slope=(x,z,r=9)=>{const h=world.land(x,z),gx=world.land(x+r,z)-world.land(x-r,z),gz=world.land(x,z+r)-world.land(x,z-r);return h<-1e3||Math.abs(gx)>400||Math.abs(gz)>400?null:[h,gx/(2*r),gz/(2*r)]}
 const run=(x,z)=>{
  const path=[];let dx=0,dz=0,steep=0
  for(let i=0;i<150;i++){
   const s=slope(x,z);if(!s||world.beside(x,z))break
   const g=Math.hypot(s[1],s[2]);if(g<.24&&i>12)break
   path.push([x,s[0],z,g]);if(g>.95)steep+=4.5
   dx=dx*.55-s[1]/(g+.01)*.45;dz=dz*.55-s[2]/(g+.01)*.45;const l=Math.hypot(dx,dz)||1;x+=dx/l*4.5;z+=dz/l*4.5
  }
  // Only the wall itself: on grass a ribbon of water looks like a footpath.
  let a=path.findIndex(q=>q[3]>1.05),b=path.length-1;while(b>a&&path[b][3]<1.05)b--
  if(a<0)return {path:[],steep:0,drop:0}
  const wall=path.slice(Math.max(0,a-1),b+3),n=wall.filter(q=>q[3]>.9).length
  return {path:wall,steep:n/wall.length>.72?n*4.5:0,drop:wall[0][1]-wall.at(-1)[1]}
 }
 // The best one of many tries for every stretch of the road.
 for(let s=1500;s<15600;s+=900){
  let best=null
  for(let k=0;k<96;k++){
   const q=road.at(s+(k%12)*75,p0),side=k%2?1:-1,l=side*(90+(k*53)%420),x=q.x-q.sn*l,z=q.z+q.c*l,h=world.land(x,z)
   if(h<q.y+45||h>q.y+520)continue
   const r=run(x,z),score=r.steep*1.6+r.drop*.4;if(r.path.length>6&&(!best||score>best.score)&&!found.some(o=>Math.hypot(o[0]-x,o[1]-z)<420))best={...r,score,x,z}
  }
  if(!best||best.drop<42)continue
  found.push([best.x,best.z]);const base=p.length/3,path=best.path,wide=2.4+2.6*((found.length*.618)%1);let v=0
  path.forEach(([x,y,z,g],i)=>{
   const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],tx=b[0]-a[0],tz=b[2]-a[2],l=Math.hypot(tx,tz)||1,w=wide*(g>.95?1.45:.62)*Math.min(1,(i+1)/5),lift=g>.95?1.1:.35
   if(i)v+=Math.hypot(x-path[i-1][0],y-path[i-1][1],z-path[i-1][2])
   const n=[a[1]-b[1],Math.hypot(tx,tz)],m=Math.hypot(...n)||1,ox=tx/l*n[0]/m*lift,oz=tz/l*n[0]/m*lift,oy=n[1]/m*lift
   for(const e of [-1,0,1]){const X=x-tz/l*w*e,Z=z+tx/l*w*e,h=Math.max(world.land(X,Z),y-2.5);p.push(X+ox,h+oy+(e?0:.12),Z+oz);uv.push(e,v,Math.min(1,g/1.6),i>path.length-6?(path.length-1-i)/6:1)}
   if(i)for(const e of [0,1]){const k=base+i*3+e;ix.push(k-3,k-2,k,k,k-2,k+1)}
  })
 }
 if(!found.length)return 0
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('flow',new T.Float32BufferAttribute(uv,4));g.setIndex(ix);g.computeBoundingSphere()
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:stage.u,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,
  vertexShader:'attribute vec4 flow;varying vec4 vF;varying vec3 vP;void main(){vF=flow;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:common+grainy+`varying vec4 vF;varying vec3 vP;
  void main(){
   float d=length(cameraPosition-vP),fall=smoothstep(.45,.8,vF.z),v=vF.y;
   // Veils that run ahead of each other; slower where the water lies flat.
   float a=nz(vec2(vF.x*2.6+v*.02,v*.11-t*mix(.55,1.5,fall)))*.6+nz(vec2(vF.x*6.+3.,v*.31-t*mix(1.1,2.9,fall)))*.4;
   float edge=1.-smoothstep(.35,1.,abs(vF.x)+.55*(a-.5));
   float white=mix(.35+.5*a,.62+.55*a,fall),k=edge*vF.w*mix(.5,.86,fall)*smoothstep(.3,.72,a+.12*fall)*mix(1.,.72,smoothstep(150.,900.,d));
   if(k<.01)discard;
   vec3 c=mix(vec3(.2,.27,.29),vec3(.8,.84,.87),clamp(white*1.1-.18,0.,1.))*(skyTone(.8)*clamp(daylight(vP).b,.35,1.)*.95+sunTone()*cloudShade(vP)*daylight(vP).g*.62*(1.-nightfall));
   gl_FragColor=vec4(fogged(c,vP,d),k);
  }`}));m.renderOrder=2;m.layers.enable(3);stage.scene.add(m);return found.length
}
/** Fallen trunks, stumps and a few stacked logs where the forest is. */
function trunks(stage,rnd){
 const road=stage.road,world=stage.world,p={},n={x:0,y:1,z:0};let count=0
 for(let s=1300;s<7200;s+=150){
  const c=road.at(s+75,{}),k=new Kit(festive(stage).at);let any=0
  for(let i=0;i<11;i++){
   road.at(s+rnd()*150,p);const side=rnd()<.5?-1:1,l=side*(p.width+4.5+rnd()*24),x=p.x-p.sn*l,z=p.z+p.c*l,y=world.land(x,z)
   // Only where trees stand close by.
   if(y<-1e3||world.beside(x,z)&&Math.abs(world.beside(x,z).lateral)<p.width+4||world.hit(x,z,.9)||!world.hit(x,z,5.5))continue
   world.normal(x,z,n,1);if(n.y<.72)continue
   const X=x-c.x,Y=y-c.y,Z=z-c.z,bark=[.2+.1*rnd(),.15+.06*rnd(),.11],r=.15+.15*rnd()
   if(rnd()<.42){k.pole(bark,[X,Y-.15,Z],[X+.03,Y+.42+.3*rnd(),Z],r*1.45,r*1.15,9);k.tube(paint([.62,.47,.3]),r*1.1,.02,X+.03,Y+.44+.29*0+.0,Z,0,0,0,r*1.1,9);world.mark(x,z,r*1.5,'stump',.6)}
   else{
    // Lies across the slope, a little sunk in.
    const a=Math.atan2(n.x,-n.z)+(rnd()-.5)*.8,len=3.2+4.5*rnd(),dx=Math.cos(a)*len/2,dz=Math.sin(a)*len/2,h=(u,v)=>{const q=world.land(x+u,z+v);return q<-1e3?y:q}
    if([-1,-.5,0,.5,1].some(t=>world.hit(x+dx*t,z+dz*t,.25)||world.beside(x+dx*t,z+dz*t)&&Math.abs(world.beside(x+dx*t,z+dz*t).lateral)<p.width+3))continue
    k.pole(bark,[X-dx,h(-dx,-dz)-c.y+r*.6,Z-dz],[X+dx,h(dx,dz)-c.y+r*.45,Z+dz],r,r*.62,9)
    for(let j=0;j<4;j++){const t=rnd()*1.6-.8,b=rnd()*6.28;k.pole(bark,[X+dx*t,Y+r*.6+(h(dx*t,dz*t)-y),Z+dz*t],[X+dx*t+Math.cos(b)*.5,Y+r+.35+.4*rnd()+(h(dx*t,dz*t)-y),Z+dz*t+Math.sin(b)*.5],.03,.012,5)}
    for(const t of [-.8,-.4,0,.4,.8])world.mark(x+dx*t,z+dz*t,.35+r,'log',.5)
   }
   any++;count++
  }
  if(!any)continue
  const m=new T.Mesh(k.geometry(),festive(stage).material);m.position.set(c.x,c.y,c.z);m.layers.enable(1);m.updateMatrixWorld(true);stage.scene.add(m)
  stage.chunk(m,new T.Vector3(c.x,c.y,c.z),95,190)
 }
 return count
}
export const wild=(stage,rnd)=>({falls:falls(stage),trunks:trunks(stage,rnd)})
