import * as T from 'three'
import {loadImage} from '../assets.js'

// Four by four moving working set. All surfaces keep the fifth-size
// survey underneath. No per-page UV discontinuity enters the gradients.
export const pageShader=`
 uniform highp sampler2DArray surveyPages;
 uniform ivec4 pageIds[4];
 uniform vec4 pageFade[4];
 void detailSurvey(vec2 uv, inout vec3 colour, inout vec3 relief_){
  vec2 p=uv*10.,dx=dFdx(p),dy=dFdy(p);
  ivec2 ij=ivec2(floor(p));
  if(any(lessThan(ij,ivec2(0)))||any(greaterThan(ij,ivec2(9))))return;
  int k=(ij.y%4)*4+ij.x%4;
  if(pageIds[k>>2][k&3]!=ij.y*10+ij.x)return;
  vec2 delta=abs(uv*vec2(20000.,16000.)-vec2(10000.,7000.)-(cameraPosition+lodShift).xz);
  float weight=pageFade[k>>2][k&3]*(1.-smoothstep(.76,1.,max(delta.x/2780.,delta.y/2224.)));
  vec2 dim=vec2(816.,1184.),size=vec2(800.,640.)/dim;
  // The permanent map is already filtered beyond a four-texel footprint.
  float span=max(length(dx*size*dim),length(dy*size*dim));
  weight*=1.-smoothstep(2.,5.,span);
  if(weight<=.001)return;
  vec2 local=fract(p)*size;
  vec3 c=textureGrad(surveyPages,vec3(local+8./dim,float(k)),dx*size,dy*size).rgb;
  vec3 n=textureGrad(surveyPages,vec3(local*.8+vec2(8.,664.)/dim,float(k)),dx*size*.8,dy*size*.8).rgb;
  colour=mix(colour,c,weight);
  relief_=mix(relief_,n,weight);
 }`

export function pageWindow(x,z){
 const u=(x+10000)/2000,v=(z+7000)/1600,list=[]
 for(let j=Math.round(v)-2;j<Math.round(v)+2;j++)for(let i=Math.round(u)-2;i<Math.round(u)+2;i++){
  if(i<0||j<0||i>9||j>9)continue
  list.push({id:j*10+i,slot:j%4*4+i%4,d:(i+.5-u)**2+(j+.5-v)**2})
 }
 return list.sort((a,b)=>a.d-b.d)
}

export function surveyPages(stage){
 const {renderer:r,u}=stage,gl=r.getContext()
 const texture=new T.DataArrayTexture(null,816,1184,16)
 texture.source.dataReady=false
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter
 texture.needsUpdate=true;r.initTexture(texture)
 const ids=new Int32Array(16).fill(-1),fade=new Float32Array(16)
 u.surveyPages={value:texture};u.pageIds={value:ids};u.pageFade={value:fade}
 const loader=new T.TextureLoader(),busy=new Map(),retry=new Map()
 const state=stage.pages={ids,fade,busy,uploads:0}
 let want=[],cx=Infinity,cz=Infinity,waited=0
 function request(id){
  const job={}
  busy.set(id,job)
  job.wait=loadImage(loader,'page'+id).then(image=>{job.image=image},()=>{
   busy.delete(id);retry.set(id,performance.now()+15000)
  })
 }
 function update(dt,all=false){
  const {x,z}=stage.eye
  // Hold a tenth of a cell past each border to avoid reloading columns
  // when the camera swings back across a switchback.
  const px=(x+10000)/2000,pz=(z+7000)/1600
  if(Math.abs(px-cx)>.6||Math.abs(pz-cz)>.6){
   cx=Math.round(px);cz=Math.round(pz);want=pageWindow(x,z)
  }
  for(const [id,job] of busy)if(job.image&&!want.some(p=>p.id===id)){
   job.image.close?.();busy.delete(id)
  }
  // Generating mips touches the whole array. Coalesce arrivals for up
  // to three frames while leaving the permanent fallback on screen.
  let decoded=0
  for(const job of busy.values())if(job.image)decoded++
  const batch=all||decoded>=4||decoded===busy.size||waited>=3
  waited=batch?0:waited+1
  let sent=0,missing=0
  for(const {id,slot} of want){
   if(ids[slot]===id){fade[slot]=all?1:Math.min(1,fade[slot]+dt*3);continue}
   if(performance.now()<retry.get(id))continue
   missing++
   const job=busy.get(id)
   if(!job){if(busy.size<(all?16:4))request(id);continue}
   if(!job.image||!batch||(!all&&(sent>=4||!sent&&stage.pageBatch)))continue
   const target=gl.TEXTURE_2D_ARRAY
   r.state.activeTexture(gl.TEXTURE0)
   r.state.bindTexture(target,r.properties.get(texture).__webglTexture)
   r.state.pixelStorei(gl.UNPACK_ALIGNMENT,4)
   r.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
   r.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
   r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
   gl.texSubImage3D(target,0,0,0,slot,816,1184,1,gl.RGBA,gl.UNSIGNED_BYTE,job.image)
   job.image.close?.();busy.delete(id);ids[slot]=id;fade[slot]=all?1:0
   stage.pageBatch=true;sent++;state.uploads++
  }
  if(sent)gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
  return missing
 }
 state.ready=async()=>{for(let i=0;i<6&&update(0,true);i++)await Promise.all([...busy.values()].map(j=>j.wait))}
 ;(stage.alive||=[]).push(dt=>{if(stage.shown)update(dt)})
}
