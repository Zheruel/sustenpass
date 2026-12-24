import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {bayLight} from './parking.js'
import {droplets} from './fx/windscreen.js'
import {common} from './graphics.js'

export const rubber=[.054,.058,.068],rim=[.553,.572,.592],alloy=[.364,.388,.411],trim=[.088,.095,.105],coal=[.033,.035,.038],ivory=[.842,.831,.786]
export const finish=(type,c)=>[type*2+c[0],c[1],c[2]]
export const glass=finish(1,[.045,.082,.107]),chrome=finish(2,rim),signal=finish(3,[.97,.45,.054]),red=finish(4,[.718,.036,.027]),white=finish(4,[.922,.94,.935]),yellow=finish(5,[.928,.635,.019]),orange=finish(5,[.865,.297,.046])
export function stockMaterial(stage,map=null,bay=null,pane=false){
 const defines=map?{MAP:1}:{}
 const uniforms={...stage.u,glow:{value:0},map:{value:map}}
 if(bay){
   defines.PARKED=1
   uniforms.tile={value:new T.Vector2((bay.id%4)*384,Math.floor(bay.id/4)*192)}
   uniforms.bayOrigin={value:new T.Vector3(bay.x,bay.y+1.09,bay.z)}
 }
 if(pane)defines.GLAZING=1
 return new T.ShaderMaterial({defines,uniforms,side:T.DoubleSide,transparent:pane,depthWrite:!pane,
 vertexShader:`attribute vec3 color;
 varying vec3 vC,vP,vN,local;
 #ifdef MAP
 varying vec2 vUV;
 #endif
 void main(){
 #ifdef MAP
   vUV=uv;
 #endif
   vec4 p=modelMatrix*vec4(position,1.);
   local=position;vP=p.xyz;vN=mat3(modelMatrix)*normal;vC=color;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:common+`
 varying vec3 vC,vP,vN,local;
 uniform float glow;
 uniform sampler2D wood;
 ${bayLight}
 #ifdef PARKED
 uniform mat4 modelMatrix;
 ${droplets}
 #endif
 #ifdef MAP
 uniform sampler2D map;varying vec2 vUV;
 #endif
 void main(){
   float opacity=1.;
   float style=floor(vC.x*.5+.0001);
   vec3 base=vec3(vC.x-2.*style,vC.yz);
   #ifdef MAP
   if(vUV.y<.9999)base*=pow(texture2D(map,vUV).rgb,vec3(1.1));
   #endif
   vec3 e=normalize(cameraPosition-vP);
   vec3 n=normalize(vN);if(dot(n,e)<0.)n=-n;
   #ifdef PARKED
   float water=0.;
   if(rain>.02&&(style==1.||style==5.)&&distance(cameraPosition,vP)<15.){
     vec3 axis=abs(n*mat3(modelMatrix));
     bool flank=axis.x>.65,top=axis.y>.71;
     vec2 st=flank?local.zy:(top?local.xz:local.xy);
     float fine=1.-smoothstep(.0022,.010,length(fwidth(st)));
     vec3 bead=surfaceBeads(st+tile/512.,2.,67.,.64,top?vec2(.13,-.09):vec2(.0,-.71),vec2(rain,t));
     water=bead.z*rain*fine;
     vec3 tilt=flank?vec3(0.,bead.y,bead.x):top?vec3(bead.x,0.,bead.y):vec3(bead.xy,0.);
     n=normalize(n+mat3(modelMatrix)*tilt*.57*water);
   }
   #endif
   float cv=sat(dot(e,n));
   vec3 r=reflect(-e,n);
   float vis=shadeAt(vP,n);
   float fres=pow(1.-cv,4.);
   float occlusion=.54+.46*smoothstep(.04,.75,local.y);
   if(style==6.){
     float f=fb(local.zy*165.+local.x*36.);
     base*=.79+.24*f+.174*fb(local.xz*43.+local.y*6.);
     base+=vec3(.11,.082,.059)*fres;
   }
   if(style==7.){
     float f=fb(local.zy*4.+local.x*2.7)+.22*fb(local.zy*11.+local.x*7.9)+.15*fb(local.zy*42.);
     base=mix(vec3(.488,.289,.158),vec3(.813,.771,.662),smoothstep(.641,.681,f));
     base*=.884+.201*fb(local.zy*181.+local.x*47.);
   }
   if(style==9.){
     vec2 rock=local.zy+local.x*vec2(.81,.37);
     base*=.69+.38*fb(rock*29.)+.22*fb(rock*186.);
     base*=.73+.27*smoothstep(.03,.25,local.y);
   }
   if(style==10.){
     vec2 st=vec2(local.x*1.6+local.y*1.7,.327*local.z);
     vec3 timber=texture2D(wood,st).rgb;
     float rainMark=fb(vec2(local.z*3.,st.x*15.));
     float split=smoothstep(.71,.893,fb(st*vec2(156.,6.))*.65+rainMark*.44);
     float wear=smoothstep(.52,.9,fb(st*vec2(1.7,3.))+abs(local.z)*.18);
     base=mix(base,vec3(.513,.474,.414),.74*wear);
     base*=(.55+1.23*timber.g+.174*(rainMark-.5)-.38*split)*(1.-rain*.27);
     occlusion+=.062;
   }
   // Static and moving vehicle finishes share the road's baked sky mask.
   float skyAccess=clamp(daylight(vP).b,.48,1.);
   vec3 col=lit(base,n,vis,occlusion*skyAccess)+.085*base*mix(skyAccess,1.,vis);
   if(style==8.){
     float waves=fb(local.xz*36.+t*2.)+.54*fb(local.zy*72.+t*13.);
     float ripple=sin(length(local.xz-vec2(0.,.726))*81.-t*8.);
     col=mix(col,skyColour(reflect(-e,n)),.21+.08*ripple)+vec3(.132,.176,.196)*waves;
     if(local.y>.629)col+=vec3(.328,.353,.38)*smoothstep(.39,1.,waves);
   }
   if(style>0.&&style<6.){
     #ifdef PARKED
     float blur=clamp(.24+log2(max(1.,length(cameraPosition-vP)*.052)),.24,2.7);
     vec3 env=parkingLight(r,min(2.85,blur+(style==1.?.0:style==2.?1.41:.54)));
     #else
     float ridge=.158+.094*sin(r.x*6.+r.z*9.)+.055*fb(r.xz*18.);
     vec3 env=mix(vec3(.139,.176,.144)*(.72+.7*fb(r.xz*26.+r.y*8.)),skyColour(r),smoothstep(ridge-.05,ridge+.043,r.y));
     env*=mix(skyAccess,1.,vis);
     #endif
     if(style==1.){
       #ifdef PARKED
       #ifdef GLAZING
       float tint=smoothstep(.2,.48,local.z);
       float reflectance=.071+.63*fres;
       opacity=min(.982,mix(.561,.723,tint)+.216*fres+.19*water);
       vec3 reflected=env*vec3(.938,.973,.983);
       col=(reflected*sqrt(reflectance)+vec3(.014,.02,.023))/opacity;
       #else
       float band=smoothstep(.85,1.55,local.y);
       vec3 tint=mix(vec3(.86,.95,1.),vec3(.7,.819,.918),band);
       float black=.72+.23*smoothstep(.58,1.18,local.y);
       float F=.097+.71*fres;
       vec3 transmitted=base*(.74+.28*skyAccess)*(1.-F);
       col=sumLight(transmitted,env*tint*sqrt(F))*black;
       #endif
       #else
       float seat=.49+.119*sin(local.z*7.8)+.104*sin(local.z*10.4);
       col=base*seat+env*(.39+.47*fres)+vec3(.039,.051,.056);
       col+=vec3(.064,.061,.049)*smoothstep(.42,.64,fb(local.xz*4.1+local.y*.29));
       float x=abs(fract(local.z*1.378+local.y*.047)-.5);
       float cushion=(1.-smoothstep(.21,.27,x))*smoothstep(1.05,1.52,local.y)*(1.-smoothstep(1.871,1.94,local.y));
       col*=1.-.361*cushion*smoothstep(.86,1.,abs(n.x));
       col+=vec3(.038,.063,.078)*smoothstep(1.81,2.48,local.y);
       #endif
     }else if(style==2.)col=col*.62+env*(.327+.42*fres);
     else if(style==3.)col=vec3(1.46,.63,.057)*(.492+glow*1.231);
     else if(style==4.){
       col=base*(.764+.19*n.y)*mix(.53*skyAccess,1.,vis)+env*.125;
       #ifdef PARKED
       col*=1.-.59*nightfall;
       #endif
     }
     else{
       // Lacquer: colour below, a mirror on top that wakes up at the rim.
       #ifdef PARKED
       float dust=1.-smoothstep(.09,.55,local.y+.053*fb(local.xz*4.8));
       col=mix(col,vec3(.175,.16,.135)*(.44+.56*vis),dust*.25);
       float lacquer=.06+.81*fres+.022*rain;
       col=sumLight(col*(.895-.29*fres),env*sqrt(lacquer)*(.99-.43*dust));
       #else
       col=sumLight(col*.94,env*sqrt(.045+.78*pow(1.-cv,5.)));
       #endif
     }
     col+=vec3(1.,.912,.74)*pow(max(0.,dot(r,sun)),262.)*vis*.79*sunTint;
     #ifdef PARKED
     col+=vec3(.047,.054,.06)*water;
     #endif
   }
   gl_FragColor=vec4(fogged(col,vP,length(cameraPosition-vP)),opacity);
 }`})
}
const V=(a)=>new T.Vector3(...a),pi=Math.PI
export class Shape{
 constructor(){this.list=[]}
 put(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed()
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)))
  const p=g.attributes.position,a=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++)a.set(typeof c==='function'?c(p.getX(i),p.getY(i),p.getZ(i)):c,3*i)
  g.setAttribute('color',new T.BufferAttribute(a,3));this.list.push(g)
  return this
 }
 box(c,w,h,l,...rest){return this.put(new T.BoxGeometry(w,h,l),c,...rest)}
 soft(c,w,h,l,r,...rest){return this.put(new RoundedBoxGeometry(w,h,l,2,r),c,...rest)}
 tube(c,r,l,x,y,z,rx=0,ry=0,rz=0,r2=r,n=16){return this.put(new T.CylinderGeometry(r2,r,l,n),c,x,y,z,rx,ry,rz)}
 ball(c,a,b,d,...rest){
  const g=new T.SphereGeometry(1,20,13)
  g.scale(a,b,d);g.computeVertexNormals()
  return this.put(g,c,...rest)
 }
 link(c,p,q,r,r2=r,n=9){
  const a=V(p),b=V(q),axis=b.clone().sub(a),center=a.lerp(b,.5)
  const g=new T.CylinderGeometry(r2,r,axis.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
  return this.put(g,c,...center.toArray())
 }
 line(c,points,r,n=6){
  const curve=new T.CatmullRomCurve3(points.map(V))
  return this.put(new T.TubeGeometry(curve,points.length*3,r,n,false),c)
 }
 ring(c,r,w,x,y,z,rx=0,ry=pi*.5,rz=0,n=36){return this.put(new T.TorusGeometry(r,w,7,n),c,x,y,z,rx,ry,rz)}
 // Cross sections along z. Entries are [z, centre height, half width, half height, exponent].
 loft(c,sections,n=32,contour=null){
  const a=[],idx=[]
  for(const [z,y,w,h,t=1] of sections){
   const b=a.length/3,sp=v=>Math.sign(v)*Math.pow(Math.abs(v),t)
   for(let j=0;j<n;j++){
    const u=j*2*pi/n
    const x=w*sp(Math.cos(u)),v=y+h*sp(Math.sin(u))
    if(contour)a.push(...contour(x,v,z))
    else a.push(x,v,z)
    if(b){const k=b+j,v=b+(j+1)%n;idx.push(k-n,v-n,v,k-n,v,k)}
   }
  }
  const end=a.length/3-n
  for(let j=1;j<n-1;j++)idx.push(0,j+1,j,end,end+j,end+j+1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals()
  return this.put(g,c)
 }
 geometry(){
  const n=this.list.reduce((a,g)=>a+g.attributes.position.count,0),out=new T.BufferGeometry()
  for(const k of ['position','normal','color']){
   const a=new Float32Array(n*3);let o=0
   for(const g of this.list){a.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}
   out.setAttribute(k,new T.BufferAttribute(a,3))
  }
  out.computeBoundingSphere();return out
 }
}
export function wheel(s,side,x,z,r=.48,w=.25,sport=false){
 const u=x*side,sidewall=(x+w*.5)*side
 const disk=(color,radius,thick,offset=0)=>s.tube(color,r*radius,thick,u+offset*side,r,z,0,0,pi/2,r*radius,32)
 disk(rubber,.966,w)
 const hub=sidewall+side*.007
 s.ring(rubber,.89*r,.108*r,sidewall-side*.104*r,r,z)
 s.ring(trim,.751*r,.014*r,sidewall,r,z)
 s.ring(chrome,.606*r,.033*r,hub,r,z)
 disk(sport?coal:alloy,.585,.023,w*.5)
 for(let j=0;j<10;j++){
  const a=j*pi*.2
  const p=(dist)=>[hub+.014*side,r+Math.cos(a)*r*dist,z+Math.sin(a)*r*dist]
  if(sport)s.link(chrome,p(.13),p(.587),r*.041,r*.066,6)
  else s.tube(coal,.073*r,.021,...p(.449),0,0,pi/2)
  s.tube(chrome,.031*r,.021,...p(.245),0,0,pi/2,.031*r,6)
 }
 disk(chrome,.184,.046,w*.5+.008)
}
// Real cars, made from detailed models by tools/parked.py. Near and far.
const paints={white:[.88,.885,.88],silver:[.66,.675,.69],grey:[.36,.375,.395],black:[.105,.108,.115],blue:[.13,.24,.42],red:[.50,.045,.04],green:[.20,.27,.215],sand:[.62,.57,.47],brown:[.33,.235,.17]}
let shed
export function parked(buffer,name,paint){
 if(!shed){const n=new DataView(buffer).getUint32(0,true);shed={at:4+n,cars:JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),made:new Map()}}
 const key=name+paint;if(shed.made.has(key))return shed.made.get(key)
 const car=shed.cars.find(c=>c.name===name),{at}=shed,tint=paints[paint]
 const out=car.lods.map(([n,m,p,q,c,x],l)=>{
  const g=new T.BufferGeometry(),src=new Uint8Array(buffer,at+c,n*4),colour=new Float32Array(n*3),raw=new Int16Array(buffer,at+p,n*3),place=new Float32Array(n*3)
  for(let i=0;i<n*3;i++)place[i]=raw[i]/8000
  for(let i=0;i<n;i++){const k=src[i*4],own=k>7&&tint;for(let j=0;j<3;j++)colour[i*3+j]=Math.min(.996,own?tint[j]:src[i*4+1+j]/255)+(j?0:(k&7)*2)}
  g.setAttribute('position',new T.BufferAttribute(place,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,at+q,n*4),4,true));g.setAttribute('color',new T.BufferAttribute(colour,3))
  if(car.uv!==undefined)g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(buffer,at+car.uv,n*2),2,true))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,at+x,m),1));g.computeBoundingSphere();return g
 })
 shed.made.set(key,out);return out
}
