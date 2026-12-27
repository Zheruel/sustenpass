import * as T from 'three'
import {Batch,rand,shader} from './graphics.js'

const tau=Math.PI*2
const up=new T.Vector3(0,1,0)
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const shift=(o,n,l)=>o.clone().addScaledVector(n,l)
const turn=(x,z,a)=>x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a))

// The two endpoints run along the rim, left to right as seen from outside.
// A root stays inside the box. Trailing stems bend out over its front edge.
export function plantBox(batch,left,right,depth,paint,{shoots,mounted=false}={}){
 const a=vec(...left),b=vec(...right),w=a.distanceTo(b)
 const dx=(b.x-a.x)/w,dz=(b.z-a.z)/w
 const rng=rand(Math.imul(Math.round(a.x*311),5717)^Math.round(a.z*891))
 const count=Math.max(2,Math.round(w/.216))
 const plants=batch.plants??=[]
 for(let i=0;i<count;i++){
  const [offset,vigor,trailing]=shoots?.[i%shoots.length]??[rng(),rng(),rng()<.31]
  const pos=a.clone().lerp(b,(i+.35+.3*offset)/count)
  const angle=Math.atan2(dz,dx)+(rng()-.5)*(mounted?.264:.81)
  // Keep the first descending stem in front of the wooden rim, even
  // after rotating the plant and offsetting its root in a wide trough.
  const side=mounted?depth*(.166+.119*rng()):trailing?depth*(.12+.128*rng()):(rng()-.5)*depth*.397
  pos.x-=dz*side;pos.z+=dx*side
  const c=Math.cos(angle),s=Math.sin(angle)
  const h=.736+.272*vigor+.151*rng(),x=.875+.177*rng(),z=mounted?2.36*depth:.57+1.63*depth
  const m=new T.Matrix4().set(c*x,0,-s*z,pos.x,0,h,0,pos.y,s*x,0,c*z,pos.z,0,0,0,1)
  const tint=Array.isArray(paint[0])?paint[Math.floor(rng()*paint.length)]:paint
  const colour=new T.Color(...tint).multiplyScalar(.878+.137*rng())
  const kind=(trailing?2:0)+Math.floor(rng()*2)
  plants.push({pos,m,colour,kind,full:9.5+4*rng(),middle:29+12*rng()})
 }
}

function stem(b,start,end,width){
 const d=end.clone().sub(start).normalize()
 const side=vec().crossVectors(d,Math.abs(d.y)>.94?vec(1,0,0):up).normalize()
 const n=vec().crossVectors(d,side)
 const base=b.p.length/3
 const green=[.203,.313,.087]
 for(let j=0;j<3;j++){
  const a=turn(side,n,tau*j/3)
  b.vertex(shift(start,a,width).toArray(),a.toArray(),0,0,green)
  b.vertex(shift(end,a,width*.88).toArray(),a.toArray(),0,0,green)
  const p=base+j*2,q=base+(j+1)%3*2
  b.indices.push(p,q,q+1,p,q+1,p+1)
 }
}

// Round seven-lobed pelargonium leaves. Their radial veins spring from
// the petiole, with a folded edge and a darker horse-shoe band.
function leaf(b,base,theta,lift,size,tint,level){
 const a=Math.cos(theta),z=Math.sin(theta)
 const f=vec(a,lift,z).normalize(),side=vec(-z,0,a)
 const normal=vec().crossVectors(side,f)
 const green=[.192*tint,.347*tint,.079*tint]
 const mid=b.vertex(base.toArray(),normal.toArray(),0,0,green)
 const count=level===0?28:level===1?7:4
 for(let j=0;j<count;j++){
  const angle=(j/count-.5)*tau
  const wave=Math.cos(angle*7)
  const r=(.704+.291*Math.cos(angle))*(.944+.071*wave+.029*Math.cos(angle*14))
  const ray=turn(f,side,angle)
  const p=shift(base,ray,r*size).addScaledVector(normal,size*(.062*wave-.272*r*r))
  const n=shift(normal,ray,.489*r).addScaledVector(side,-.132*Math.sin(angle*7)).normalize()
  b.vertex(p.toArray(),n.toArray(),Math.cos(angle)*r,Math.sin(angle)*r,green)
  b.indices.push(mid,mid+1+(j+1)%count,mid+1+j)
 }
}

// An umbel is a spray of five-petalled flowers on short green stalks.
// Keep each flower's position through the first change of detail.
function umbel(b,base,n,radius,phase,level){
 const side=vec().crossVectors(n,up).normalize(),other=vec().crossVectors(n,side)
 const ball=shift(base,n,.018),count=13
 if(level===2){
  const center=b.vertex(shift(ball,n,radius).toArray(),n.toArray(),0,0,[1.926,.92,.94])
  for(let i=0;i<6;i++){
   const ray=turn(side,other,i*tau/6),p=shift(ball,ray,radius)
   b.vertex(p.toArray(),shift(ray,n,.51).normalize().toArray(),.3,0,[1.774,.66,.72])
   b.indices.push(center,center+1+i,center+1+(i+1)%6)
  }
  return
 }
 for(let i=0;i<count;i++){
  const h=1-i*.083
  const d=turn(side,other,phase+i*2.39996).multiplyScalar(Math.sqrt(1-h*h)).addScaledVector(n,h)
  const center=shift(ball,d,.68*radius)
  const normal=shift(d,n,.46).normalize()
  const t=vec().crossVectors(normal,other).normalize(),s=vec().crossVectors(normal,t)
  const light=.68+.25*h+.113*Math.cos(i*23+phase)
  const colour=[1+light,.92*light,.954*light]
  if(level===1){
   const corner=j=>shift(center,turn(t,s,j*tau/3+phase),radius*.489).toArray()
   b.tri(corner(0),corner(1),corner(2),colour)
   continue
  }
  stem(b,base,center,.00083)
  for(let j=0;j<5;j++){
   const angle=j*tau*.2+phase+i*.279
   const dir=turn(t,s,angle),across=turn(t,s,angle+tau*.25)
   const size=radius*(.37+.048*Math.cos(i+j*3))
   const root=b.vertex(center.toArray(),normal.toArray(),0,0,[1.44,.357,.471])
   for(const [x,y] of [[.55,-.415],[.922,-.377],[1.046,.009],[.901,.373],[.536,.409]]){
    const p=shift(center,dir,size*x).addScaledVector(across,y*size).addScaledVector(normal,(.184*x+.49*y*y)*size)
    const m=shift(normal,across,-.83*y).addScaledVector(dir,-.149*x).normalize()
    b.vertex(p.toArray(),m.toArray(),x,y,colour)
   }
   for(let j=1;j<=4;j++)b.indices.push(root,root+j,root+j+1)
  }
  const dot=j=>shift(center,turn(t,s,j*tau/3),.00218).addScaledVector(normal,.0011).toArray()
  b.tri(dot(0),dot(1),dot(2),[.983,.705,.173])
 }
}

export function pelargonium(kind,level){
 const b=new Batch(),rng=rand(790451+kind*837)
 for(let branch=0;branch<7;branch++){
  const theta=branch*(tau/7)+1.474+rng()*.19
  const hanging=kind>1&&(branch===0||branch===(kind===2?6:1))
  const length=.092+.065*rng()
  const height=.108+.077*rng()
  const fall=.087+.139*rng()
  const tip=.203+rng()*.048
  const dir=vec(Math.cos(theta),0,Math.sin(theta))
  function along(t){
   if(hanging){
    const q=Math.max(0,(t-.466)/.534)
    return vec(.56*t*dir.x*tip,t<.466?.234*t:.109-(fall+.109)*q*q,tip*Math.sin(t*2.045))
   }
   return shift(vec(0,height*Math.pow(t,.69),0),dir,length*t)
  }
  let root=vec(0,-.013,0)
  const nodes=5
  for(let j=1;j<=nodes;j++){
   const start=along(j/nodes)
   if(level===0)stem(b,root,start,.00337-.0003*j)
   root=start
   const angle=theta+(j%2?1:-1)*(.723+rng()*.834)
   const lift=.48-.167*j+rng()*.57-(hanging?.93*j/nodes:0)
   const size=.064+.029*rng()
   const tint=.601+j*.054+rng()*.226
   if(level!==2||j%2===1)leaf(b,start,angle,lift,size,tint,level)
  }
  const normal=vec(dir.x*.61,.37+.692*rng()-(hanging?.68:0),.38+dir.z*.681).normalize()
  const lengthStem=.039+.051*rng()
  const radius=.041+rng()*.016
  if(branch===2||branch===5)continue
  const base=shift(root,normal,lengthStem)
  if(level===0)stem(b,root,base,.00205)
  umbel(b,base,normal,radius,theta,level)
 }
 return b.geom()
}

const vertex=`
 attribute vec3 color;
 uniform float t;
 varying vec2 vUV;
 varying vec3 vC,vP,vN;
 varying float plantHeight;
 void main(){
  vP=(instanceMatrix*vec4(position,1.)).xyz;
  vN=mat3(instanceMatrix)*normal;
  vUV=uv;
  vC=color;
  if(color.x>1.)vC=vec3(1.,0.,0.)+(color-vec3(1.,0.,0.))*instanceColor;
  plantHeight=position.y+.54*max(0.,position.z);
  float phase=dot(vP.xz,vec2(.81,.476));
  float wind=sin(2.46*t+phase)+.42*sin(4.83*t+phase*2.33);
  float reach=min(.35,abs(position.y)+.41*max(position.z,0.));
  vP+=vec3(.044,-.011,.023)*wind*reach*reach;
  gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
 }`
const fragment=`
 varying float plantHeight;
 void main(){
  vec3 eye=cameraPosition-vP;
  float away=length(eye),d=length(eye+lodShift);
  vec3 n=normalize(vN);
  n*=dot(eye,n)<0.?-1.:1.;
  float vis=shadeAt(vP,n);
  float exposed=smoothstep(.018,.178,plantHeight);
  vec3 c=vC;
  float petal=step(1.,c.x);
  c.x-=petal;
  if(petal<.5&&c.r<.46&&d<9.){
   float r=length(vUV);
   float angle=atan(vUV.y,vUV.x+.00001);
   float c0=cos(angle*7.);
   float radius=r/max(.35,.68+.28*cos(angle));
   float vein=pow(.5+.5*c0,19.)*(1.-smoothstep(.0,.826,radius));
   float zone=1.-smoothstep(.061,.154,abs(radius-.57-.047*c0));
   float detail=1.-smoothstep(4.,9.,d);
   c=mix(c,c*vec3(.943,.66,.698),.79*zone*detail);
   c+=vec3(.127,.146,.039)*vein*detail;
  }
  float occlusion=.539+.412*exposed+.169*petal;
  vec3 light=lit(c,n,vis,occlusion);
  float back=sat(dot(-sun,n));
  light+=c*sunTone()*vis*(.31+.183*petal)*back*occlusion;
  gl_FragColor=vec4(fogged(light,vP,away),1.);
 }`

// The same boxes are seen by the road camera and by two shadow cascades.
// Visibility belongs to the current view, detail to the driver's eye. A
// stalk behind the driver can still throw a shadow into the street.
function groupFor(stage,geometry,material,plants){
 const mesh=new T.InstancedMesh(geometry,material,plants.length)
 mesh.layers.enable(1)
 mesh.setColorAt(0,plants[0].colour)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false;mesh.visible=false
 stage.scene.add(mesh)
 return {mesh,order:[],count:0,dirty:false}
}

export function windowFlowers(stage,plants){
 if(!plants.length)return
 const material=shader(stage.u,fragment,vertex)
 const batches=[]
 for(let kind=0;kind<4;kind++){
  const group=plants.filter(p=>p.kind===kind)
  if(!group.length)continue
  const lod=[]
  // Enclose even the end of each hanging shoot, for all levels of detail.
  let reach=0
  for(let n=0;n<3;n++){
   const geometry=pelargonium(kind,n),ball=geometry.boundingSphere
   reach=Math.max(reach,ball.center.length()+ball.radius)
   const bin=groupFor(stage,geometry,material,group)
   batches.push(bin);lod.push(bin)
  }
  for(const p of group){
   p.lod=lod
   p.sphere=new T.Sphere(p.pos,reach*p.m.getMaxScaleOnAxis()+.014)
  }
 }
 const {scene}=stage,before=scene.onBeforeRender
 const matrix=new T.Matrix4(),frustum=new T.Frustum()
 const config=stage.flowers={enabled:true}
 scene.onBeforeRender=function(renderer,scene,camera,target){
  before.call(this,renderer,scene,camera,target)
  if(!(camera.layers.mask&3))return
  const eye=stage.eye
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth)
  for(const p of plants){
   const d=eye.distanceToSquared(p.pos)
   if(d>176*176||config.enabled&&!frustum.intersectsSphere(p.sphere))continue
   const bin=p.lod[d<p.full*p.full?0:d<p.middle*p.middle?1:2]
   const i=bin.count++
   if(bin.order[i]!==p){
    bin.order[i]=p
    bin.mesh.setMatrixAt(i,p.m)
    bin.mesh.setColorAt(i,p.colour)
    bin.dirty=true
   }
  }
  for(const bin of batches){
   const {mesh,count}=bin
   mesh.count=count;mesh.visible=count>0
   if(bin.dirty){
    for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
     a.clearUpdateRanges()
     a.addUpdateRange(0,count*a.itemSize)
     a.needsUpdate=true
    }
   }
   bin.count=0;bin.dirty=false
  }
 }
}
