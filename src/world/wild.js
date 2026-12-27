import * as T from 'three'
import {common} from '../graphics.js'
import {grainy} from './land.js'
import {Kit,festive,paint} from './kit.js'

/** Waterfalls where the survey has water meeting a drop (tools/geology.mjs).
 * Water let go there runs down the steepest way, and what it leaves behind
 * is a white ribbon that widens as it falls, with spray where it lands. */
function falls(stage,sites){
 const world=stage.world,p=[],uv=[],ix=[],spray=[],seeds=[],sprayIndex=[]
 const slope=(x,z,r=7)=>{const h=world.land(x,z),gx=world.land(x+r,z)-world.land(x-r,z),gz=world.land(x,z+r)-world.land(x,z-r);return h<-1e3||Math.abs(gx)>400||Math.abs(gz)>400?null:[h,gx/(2*r),gz/(2*r)]}
 const run=(x,z)=>{
  const path=[];let dx=0,dz=0
  for(let i=0;i<110;i++){
   const s=slope(x,z);if(!s||world.beside(x,z))break
   const g=Math.hypot(s[1],s[2]);if(g<.35&&i>14)break
   path.push([x,s[0],z,g])
   dx=dx*.5-s[1]/(g+.01)*.5;dz=dz*.5-s[2]/(g+.01)*.5;const l=Math.hypot(dx,dz)||1;x+=dx/l*4;z+=dz/l*4
  }
  // Only the wall itself: on grass a ribbon of water looks like a footpath.
  const a=path.findIndex(q=>q[3]>.85);let b=path.length-1;while(b>a&&path[b][3]<.85)b--
  return a<0?[]:path.slice(Math.max(0,a-1),b+2)
 }
 let count=0
 for(const [x,z,wide,drop] of sites){
  const path=run(x,z)
  if(path.length<6||path[0][1]-path.at(-1)[1]<22)continue
  const base=p.length/3,seed=(++count*.618)%1;let v=0
  path.forEach(([x,y,z,g],i)=>{
   const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],tx=b[0]-a[0],tz=b[2]-a[2],l=Math.hypot(tx,tz)||1,f=i/(path.length-1)
   const w=wide*(.34+.86*f)*(g>.85?1.2:.7)*Math.min(1,(i+1)/4),lift=g>.85?1.2:.4
   if(i)v+=Math.hypot(x-path[i-1][0],y-path[i-1][1],z-path[i-1][2])
   const n=[a[1]-b[1],Math.hypot(tx,tz)],m=Math.hypot(...n)||1,ox=tx/l*n[0]/m*lift,oz=tz/l*n[0]/m*lift,oy=n[1]/m*lift
   for(const e of [-1,-.5,0,.5,1]){const X=x-tz/l*w*e,Z=z+tx/l*w*e,h=Math.max(world.land(X,Z),y-2.5);p.push(X+ox,h+oy+.16*(1-e*e),Z+oz);uv.push(e+seed*4,v,Math.min(1,g/1.4),Math.min(1,(path.length-1-i)/4)*Math.min(1,i/2+.3))}
   if(i)for(let e=0;e<4;e++){const k=base+i*5+e;ix.push(k-5,k-4,k,k,k-4,k+1)}
  })
  // Spray: a few puffs that rise and drift from the foot.
  const foot=path.at(-2),size=wide*1.5+Math.min(5,drop*.03)
  for(let i=0;i<7;i++){
   const k=spray.length/3,r=size*(.6+.7*((i*.37+seed)%1)),at=[foot[0]+(((i*.71+seed)%1)-.5)*wide*2,foot[1]+r*.35,foot[2]+(((i*.53+seed)%1)-.5)*wide*2]
   for(const corner of [[-1,-1],[1,-1],[1,1],[-1,1]]){spray.push(...at);seeds.push(corner[0]*r,corner[1]*r,(i/7+seed)%1,r)}
   sprayIndex.push(k,k+1,k+2,k,k+2,k+3)
  }
  stage.fallSites.push([path[0][0],path[0][1],path[0][2],path.at(-1)[1]])
 }
 if(!count)return 0
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('flow',new T.Float32BufferAttribute(uv,4));g.setIndex(ix);g.computeBoundingSphere()
 const water=new T.ShaderMaterial({uniforms:stage.u,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,
  vertexShader:'attribute vec4 flow;varying vec4 vF;varying vec3 vP;void main(){vF=flow;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:common+grainy+`varying vec4 vF;varying vec3 vP;
  void main(){
   float d=length(cameraPosition-vP),fall=smoothstep(.45,.75,vF.z),v=vF.y;
   float across=fract(vF.x*.25)*4.;across=across>2.?across-4.:across;
   // Veils that run ahead of each other; slower where the water lies flat.
   float a=nz(vec2(vF.x*2.6+v*.02,v*.11-t*mix(.55,1.5,fall)))*.6+nz(vec2(vF.x*6.+3.,v*.31-t*mix(1.1,2.9,fall)))*.4;
   // Threads that part and meet again, and falling bursts within them.
   float thread=smoothstep(.32,.72,nz(vec2(vF.x*9.+.5*sin(v*.13),v*.028-t*.11)));
   float burst=nz(vec2(vF.x*4.,v*.17-t*mix(1.4,4.2,fall)));
   float edge=1.-smoothstep(.45,1.,abs(across)+.5*(a-.5));
   float white=mix(.35+.5*a,.55+.4*a+.35*burst,fall);
   float k=edge*vF.w*mix(.55,.95,thread)*smoothstep(.24,.66,a+.2*thread+.1*fall)*mix(1.,.8,smoothstep(300.,1500.,d));
   if(k<.01)discard;
   vec3 light=skyTone(.8)*clamp(daylight(vP).b,.35,1.)*.95+sunTone()*cloudShade(vP)*daylight(vP).g*.62;
   vec3 c=mix(vec3(.27,.34,.37),vec3(.86,.89,.92),clamp(white*1.15-.2,0.,1.))*light;
   gl_FragColor=vec4(fogged(c,vP,d),k);
  }`})
 const h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(spray,3));h.setAttribute('puff',new T.Float32BufferAttribute(seeds,4));h.setIndex(sprayIndex);h.computeBoundingSphere()
 const mist=new T.ShaderMaterial({uniforms:stage.u,transparent:true,depthWrite:false,
  vertexShader:`uniform float t,gusting,gale;attribute vec4 puff;varying vec4 vF;varying vec3 vP;
  void main(){
   float life=fract(puff.z+t*.13);
   // The wind carries the spray off as it rises.
   vec3 drift=vec3(.86,0.,.51)*life*life*puff.w*(.5+1.6*gusting+gale);
   vec4 eye=viewMatrix*vec4(position+drift+vec3(0.,life*puff.w*.9,0.),1.);
   eye.xy+=puff.xy*(.55+.75*life);
   vF=vec4(puff.xy/puff.w,life,puff.z);vP=position;
   gl_Position=projectionMatrix*eye;
  }`,
  fragmentShader:common+grainy+`varying vec4 vF;varying vec3 vP;
  void main(){
   float r=length(vF.xy);if(r>1.)discard;
   float d=length(cameraPosition-vP);
   float cloud=nz(vF.xy*2.3+vec2(vF.w*91.,-t*.7))*.65+nz(vF.xy*6.1+vec2(t*.31,vF.w*47.))*.35;
   float k=(1.-r*r)*smoothstep(.28,.75,cloud)*sin(vF.z*PI)*.28*smoothstep(8.,30.,d);
   if(k<.008)discard;
   vec3 light=skyTone(.8)*clamp(daylight(vP).b,.35,1.)+sunTone()*cloudShade(vP)*daylight(vP).g*.55;
   gl_FragColor=vec4(fogged(vec3(.82,.85,.88)*light,vP,d),k);
  }`})
 for(const [shape,material,order] of [[g,water,2],[h,mist,6]]){
  const m=new T.Mesh(shape,material);m.renderOrder=order;m.layers.enable(3);stage.scene.add(m)
 }
 return count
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
export const wild=(stage,rnd,sites=[])=>{stage.fallSites=[];return {falls:falls(stage,sites),trunks:trunks(stage,rnd)}}
