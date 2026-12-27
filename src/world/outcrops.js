import * as T from 'three'
import {rand,shader,vec} from '../graphics.js'

// One section of fractured stone and two pine root fans, in metres.
export function readScans(buffer){
 let at=0
 return [0,1,2].map(tile=>{
  const [n,count]=new Uint16Array(buffer,at,2);at+=4
  const src=new Int16Array(buffer,at,n*8);at+=n*16
  const pos=[],uv=[],norm=[],g=new T.BufferGeometry()
  for(let i=0;i<src.length;i+=8){
   // The stone shader centres rocks in a unit cube. Keep roots in metres.
   const scale=tile?1:1/2.72
   pos.push(src[i]*scale/4096,(src[i+1]/4096-(tile?0:1.09))*scale,src[i+2]*scale/4096)
   norm.push(src[i+3]/32767,src[i+4]/32767,src[i+5]/32767)
   uv.push(.5*(tile%2)+.002+.496*src[i+6]/30000,.5*(tile>>1)+.002+.496*src[i+7]/30000)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,at,count),1));at+=count*2
  g.computeBoundingSphere()
  return g
 })
}

export function treeRoots(stage,trees,shapes){
 const mat=shader(stage.u,`
 uniform sampler2D outcrops;
 void main(){
   vec3 tint=texture2D(outcrops,vUV).rgb*vec3(.86,.8,.71);
   vec3 n=normalize(vN);
   vec3 c=lit(tint,n,shadeAt(vP,n),mix(.57,.91,vC.x));
   gl_FragColor=vec4(fogged(c,vP,length(cameraPosition-vP)),1.);
 }`,`
 uniform vec3 lodShift;
 varying vec2 vUV;
 varying vec3 vC,vP,vN;
 void main(){
   vec3 o=instanceMatrix[3].xyz;
   vec3 p=position;
   p.y-=.24*smoothstep(29.,49.,distance(o,(cameraPosition+lodShift)));
   vP=(instanceMatrix*vec4(p,1.)).xyz;
   vN=normalize(mat3(instanceMatrix)*normal);
   vC=vec3(smoothstep(-.01,.087,p.y));
   vUV=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`)
 const rng=rand(901),cells=new Map(),normal=vec(),up=vec(0,1,0)
 const q=new T.Quaternion(),yaw=new T.Quaternion()
 stage.rootCount=0
 for(let i=0;i<trees.length;i+=8){
  const x=trees[i],z=trees[i+2],h=trees[i+3]
  if(trees[i+5]||trees[i+6]>20||h<8)continue
  const {world}=stage
  const y=world.land(x,z),road=world.beside(x,z)
  if(y<-100||Math.abs(trees[i+1]-y)>1.5||!road||road.tunnel||Math.abs(road.lateral)<road.width+1.55||world.paving(x,z))continue
  world.normal(x,z,normal,.67)
  if(normal.y<.59)continue
  const tile=rng()<.5?1:2,key=(Math.floor(x/34)*1000+Math.floor(z/34))*3+tile
  if(!cells.has(key))cells.set(key,{tile,list:[]})
  const size=Math.min(1.46,.63+h*.027)
  q.setFromUnitVectors(up,normal).multiply(yaw.setFromAxisAngle(up,6.283*rng()))
  cells.get(key).list.push(new T.Matrix4().compose(vec(x,y-.018,z),q,vec(size,size,size)))
  stage.rootCount++
 }
 for(const {tile,list} of cells.values()){
  const m=new T.InstancedMesh(shapes[tile],mat,list.length)
  list.forEach((v,i)=>m.setMatrixAt(i,v))
  m.computeBoundingSphere();m.matrixAutoUpdate=false;m.renderOrder=5
  stage.chunk(m,m.boundingSphere.center,m.boundingSphere.radius,50)
  stage.scene.add(m)
 }
}
