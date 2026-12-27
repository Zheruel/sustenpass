import * as T from 'three'
import {Batch,shader} from './graphics.js'

// The backing on the door uses the same spacing and colour in distant
// views. At closer range each louvre has a pitched face and a rolled lip.
const rows=21,near=12,far=27
export function louvres(batch,point,out,w,h,paint){
 const [x,y,z]=point(w*.5,h*.5,.028)
 const [a,,b]=out
 const m=new T.Matrix4().set(b*w,0,a,x,0,h,0,y,-a*w,0,b,z,0,0,0,1)
 ;(batch.louvres??=[]).push({center:new T.Vector3(x,y,z),m,colour:new T.Color(...paint)})
}

export function blades(){
 const batch=new Batch()
 // Vertical coordinates are fractions of a pitch. Offsets from the door
 // are in metres, independent of the width and height of each shutter.
 const section=[[-.441,.007,.369],[-.568,.024,.52],[-.541,.03,.897],[-.469,.031,1.109],
                [-.389,.03,1.16],[.317,.011,.79],[.431,.005,.522],[.411,.003,.391]]
 for(let j=2;j<rows-2;j++){
  const p=(s,[rise,z])=>[.399*s,(j+.5+rise)/rows-.5,z]
  for(let k=1;k<section.length;k++){
   const a=section[k-1],b=section[k],c=p(-1,a),d=p(1,a),e=p(1,b),f=p(-1,b)
   const n=new T.Vector3(0,c[2]-f[2],f[1]-c[1]).normalize().toArray()
   const i=batch.vertex(c,n,0,j+a[0],[a[2],j,0])
   batch.vertex(d,n,1,j+a[0],[a[2],j,0])
   batch.vertex(e,n,1,j+b[0],[b[2],j,0])
   batch.vertex(f,n,0,j+b[0],[b[2],j,0])
   batch.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
 }
 return batch.geom()
}

const vertex=`
 uniform vec3 lodShift;
 attribute vec3 color;
 varying vec3 vC,vP,vN;
 varying vec2 vUV;
 varying float vLight;
 void main(){
  float d=distance(instanceMatrix[3].xyz,(cameraPosition+lodShift));
  float near=1.-smoothstep(${near}.,${far}.,d);
  vec3 p=position;
  p.z=mix(-.003,position.z,near);
  vP=(instanceMatrix*vec4(p,1.)).xyz;
  vUV=uv;
  vC=instanceColor;
  vN=normalize(vec3(0.,normal.y/instanceMatrix[1].y,0.)+instanceMatrix[2].xyz*normal.z);
  vLight=mix(.812,color.x,near);
  gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
 }`
const fragment=`
 varying float vLight;
 uniform sampler2D wood;
 void main(){
  vec3 n=normalize(vN);
  float away=distance(cameraPosition,vP),d=distance(cameraPosition+lodShift,vP);
  vec2 woodUV=vec2(vUV.y*.032,vUV.x*.488+vC.b);
  float grain=texture2D(wood,woodUV).g;
  float edge=smoothstep(.0,.112,min(vUV.x,1.-vUV.x));
  float wear=smoothstep(.61,.888,fb(woodUV*91.7)*.4+.87*grain);
  vec3 base=mix(vC,vec3(.549,.489,.391),wear*.461);
  base*=vLight*(.698+grain*.964)*(.68+.32*edge);
  float vis=shadeAt(vP,n);
  vec3 light=lit(base,n,vis,.872);
  light+=base*skyLight(vec3(.103,.082,.069))*(1.-vis*.71);
  gl_FragColor=vec4(fogged(light,vP,away),1.);
 }`

export function fitLouvres(stage,panels){
 if(!panels.length)return
 const mesh=new T.InstancedMesh(blades(),shader(stage.u,fragment,vertex),panels.length)
 mesh.frustumCulled=false;mesh.visible=false
 mesh.setColorAt(0,panels[0].colour)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 stage.scene.add(mesh)
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),ball=new T.Sphere(undefined,1.56)
 const before=stage.scene.onBeforeRender
 stage.scene.onBeforeRender=function(renderer,scene,camera,target){
  before.call(this,renderer,scene,camera,target)
  if(!camera.layers.test(mesh.layers))return
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth)
  let count=0
  for(const p of panels){
   if(stage.eye.distanceToSquared(p.center)>far*far)continue
   ball.center=p.center
   if(!frustum.intersectsSphere(ball))continue
   mesh.setMatrixAt(count,p.m);mesh.setColorAt(count++,p.colour)
  }
  mesh.count=count;mesh.visible=count>0
  if(count)for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
   a.clearUpdateRanges()
   a.addUpdateRange(0,count*a.itemSize)
   a.needsUpdate=true
  }
 }
}
