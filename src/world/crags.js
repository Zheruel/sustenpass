import * as T from 'three'
import {shader} from '../graphics.js'
import {grainy} from './land.js'

// Scanned rock in the steep faces and on the crests, placed by tools/crags.mjs.
// Colour and rock family come from the same maps as the land around it, so it
// reads as the mountain breaking out of its cover.
const vertex=`
 uniform sampler2D valley;
 uniform mediump sampler2DArray soil;
 varying vec2 vUV,vBase;
 varying vec3 vP,vN,vTint,vBed;
 varying float vSnow;
 void main(){
  vec3 o=instanceMatrix[3].xyz;
  vP=(instanceMatrix*vec4(position,1.)).xyz;
  vN=normalize(mat3(instanceMatrix)*normal);
  vUV=uv;
  vec2 chart=clamp((o.xz+vec2(10000.,7000.))/vec2(20000.,16000.),.001,.999);
  vec3 seen=textureLod(valley,chart,1.).rgb;
  vec2 family=textureLod(soil,vec3(chart,13.),0.).rg;
  float lime=step(.5,family.r),granite=step(.5,family.g),lum=dot(seen,vec3(.31,.52,.17));
  vec3 rock=mix(mix(vec3(.43,.40,.37),vec3(.54,.52,.50),granite),vec3(.60,.58,.53),lime);
  // The hue of the rock, the light and dark of the photo.
  vec3 grey=mix(vec3(lum),seen,.35);
  vTint=mix(rock,grey,.7)*clamp(.45+lum*1.15,.72,1.2);
  // Turf creeps over ledges where the photo shows green around.
  vBase=vec2(smoothstep(.01,.06,seen.g-seen.b),o.y);
  vBed=normalize(mix(mix(vec3(.33,.26,.908),vec3(-.62,.55,-.56),granite),vec3(-.10,.985,.14),lime));
  vSnow=textureLod(soil,vec3(chart,14.),0.).r*smoothstep(2330.,2500.,o.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`
const fragment=grainy+`
 uniform sampler2D crags,rock;
 varying vec2 vBase;
 varying vec3 vTint,vBed;
 varying float vSnow;
 void main(){
  vec3 n=normalize(vN),to=cameraPosition-vP;float away=length(to),d=length(to+lodShift);
  if(dot(n,to)<0.)n=-n;
  vec3 q0=dFdx(vP),q1=dFdy(vP);vec2 s0=dFdx(vUV),s1=dFdy(vUV);
  vec3 T=normalize(q0*s1.y-q1*s0.y+n*1e-5),B=normalize(q1*s0.x-q0*s1.x+n*1e-5);
  if(s0.x*s1.y-s0.y*s1.x<0.){T=-T;B=-B;}
  vec3 map=texture2D(crags,vUV).rgb;
  vec2 m=map.rg*2.-1.;
  vec3 norm=normalize(n+(T*m.x+B*m.y)*1.1);
  float detail=map.b*2.;
  vec3 alb=vTint*mix(1.,detail,.85);
  // Close by, the grain of the stone, from three sides.
  if(d<70.){
   vec3 w=n*n;w*=w;w/=dot(w,vec3(1.));
   float grain=dot(texture2D(rock,vP.zy*.37).rgb*w.x+texture2D(rock,vP.xz*.37).rgb*w.y+texture2D(rock,vP.xy*.37).rgb*w.z,vec3(.31,.52,.17));
   alb*=mix(1.,.45+1.25*grain,1.-smoothstep(30.,70.,d));
  }
  bedding=vBed;
  foliation(vP,d,.85,alb,norm);
  float patch_=nz(vP.xz*.43+vP.y*.31);
  // Turf on the ledges, lichen where the face is dry.
  float turf=vBase.x*smoothstep(.66,.92,norm.y+.6*(patch_-.5))*smoothstep(.40,.62,nz(vP.xz*1.7+5.))*(1.-smoothstep(1900.,2250.,vP.y));
  alb=mix(alb,vec3(.20,.23,.12)*(.4+1.2*nz(vP.xz*6.7))*detail,turf);
  alb=mix(alb,vec3(.56,.57,.47),smoothstep(.66,.82,nz(vP.xy*.9+vP.z*.7))*(1.-turf)*.32);
  float snow=smoothstep(.55,.8,vSnow+.3*(patch_-.5))*smoothstep(.45,.75,norm.y);
  alb=mix(alb,vec3(.80,.84,.89),snow);
  // Cracks and undersides see less of the sky.
  float ao=clamp(.45+.55*detail,.35,1.)*(.72+.28*smoothstep(-.7,.4,n.y));
  vec3 col=lit(alb,norm,shadeAt(vP,n),ao);
  gl_FragColor=vec4(fogged(col,vP,away),1.);
 }`

export function crags(stage,buffer,register){
 const head=new Uint32Array(buffer,0,2),[kinds,count]=head
 const sizes=new Uint32Array(buffer,8,kinds*6)
 let at=8+kinds*24
 const shapes=[]
 for(let k=0;k<kinds;k++){
  const levels=[]
  for(let l=0;l<3;l++){
   const vertices=sizes[k*6+l*2],indices=sizes[k*6+l*2+1]
   const src=new Int16Array(buffer,at,vertices*8);at+=vertices*16
   const pos=new Float32Array(vertices*3),norm=new Float32Array(vertices*3),uv=new Float32Array(vertices*2)
   for(let i=0;i<vertices;i++){
    for(let c=0;c<3;c++){pos[i*3+c]=src[i*8+c]/1024;norm[i*3+c]=src[i*8+3+c]/32767}
    uv[i*2]=.5*(k&1)+.001+.498*(src[i*8+6]&65535)/65535
    uv[i*2+1]=.5*(k>>1)+.001+.498*(src[i*8+7]&65535)/65535
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(pos,3))
   g.setAttribute('normal',new T.BufferAttribute(norm,3))
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
   g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,at,indices).slice(),1));at+=(indices+(indices&1))*2
   g.computeBoundingSphere()
   levels.push(g)
  }
  shapes.push(levels)
 }
 const material=shader(stage.u,fragment,vertex,{side:T.DoubleSide})
 const list=new DataView(buffer,buffer.byteLength-count*28)
 const cells=new Map(),matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3()
 for(let i=0;i<count;i++){
  const o=i*28,x=list.getFloat32(o,true),y=list.getFloat32(o+4,true),z=list.getFloat32(o+8,true),size=list.getFloat32(o+12,true)
  q.set(...[0,1,2,3].map(k=>list.getInt16(o+16+k*2,true)/32767)).normalize()
  const kind=list.getUint8(o+27),key=(Math.floor(x/192)*4096+Math.floor(z/192))*4+kind
  if(!cells.has(key))cells.set(key,{kind,list:[]})
  cells.get(key).list.push(matrix.compose(p.set(x,y,z),q,s.setScalar(size)).clone())
 }
 // Two levels up close, a third from afar; the far mesh casts no shadow.
 const NEAR=330,FAR=1500
 for(const {kind,list:set} of cells.values()){
  const [fine,middle,coarse]=shapes[kind]
  for(const far of [false,true]){
   const mesh=new T.InstancedMesh(far?coarse:fine,material,set.length)
   set.forEach((m,i)=>mesh.setMatrixAt(i,m))
   mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;mesh.renderOrder=7
   register(mesh,far?null:middle,130)
   const {center,radius}=mesh.boundingSphere
   if(far)stage.chunk(mesh,center,radius,FAR,NEAR)
   else{mesh.layers.enable(1);stage.chunk(mesh,center,radius,NEAR-radius)}
   stage.scene.add(mesh)
  }
 }
 stage.cragCount=count
}
