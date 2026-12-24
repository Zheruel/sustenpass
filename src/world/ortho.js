import * as T from 'three'
import {binary} from '../assets.js'

/** The real ground. Aerial photographs and laser heights of the pass by
 * swisstopo, freed of the sun of that day (tools/ortho_*.py), follow the
 * camera in five layers of one texture that wraps around:
 * 0 colour and 1 relief at 0.5 m, 2 and 3 the same at 1 m, 4 colour at 2 m.
 * Further away the maps of the whole valley take over. */
const SIZE=2048,TILE=512,SLOTS=4
const LEVELS=[{layer:0,kind:0,span:256},{layer:1,kind:1,span:256},{layer:2,kind:3,span:512},{layer:3,kind:4,span:512},{layer:4,kind:2,span:1024}]
export const orthoMap=`
 #ifndef ORTHO
 #define ORTHO
 uniform mediump sampler2DArray ortho;
 uniform ivec4 orthoHas[20];
 bool held(int l,vec2 p,float span){
  ivec2 q=ivec2(floor(p/span));int k=(q.y&3)*4+(q.x&3);
  return orthoHas[l*4+(k>>2)][k&3]==(q.x+64)*256+q.y+64;
 }
 // Colour of the ground as the square root of its reflectance. a: metres in
 // one point of the picture it came from.
 // The film of the survey was exposed for dark woods: back to what grass
 // (0.08) and gneiss (0.27) measure.
 // The flight was in September. In July the slopes are still green: what is
 // brown like dry grass, and not grey like stone, goes back to that.
 vec3 measured(vec3 c){
  float l=max(dot(c,vec3(.3,.55,.15)),.02),leafy=smoothstep(.16,.36,(c.g-c.b)/l)*smoothstep(.72,.5,l),brown=smoothstep(.86,1.04,c.r/max(c.g,.02));
  c=mix(c,vec3(l*.93,l*1.10,l*.62),leafy*brown*.62);
  return c*.905*pow(max(dot(c*c,vec3(.2126,.7152,.0722)),.0005),.139);}
 vec4 orthoTone(vec2 p,vec3 far){
  if(held(0,p,256.))return vec4(measured(texture(ortho,vec3(p/1024.,0.)).rgb),.5);
  if(held(2,p,512.))return vec4(measured(texture(ortho,vec3(p/2048.,2.)).rgb),1.);
  if(held(4,p,1024.))return vec4(measured(texture(ortho,vec3(p/4096.,4.)).rgb),2.);
  return vec4(measured(far),2.5);
 }
 vec4 orthoToneLod(vec2 p,vec3 far,float lod){
  if(held(0,p,256.))return vec4(measured(textureLod(ortho,vec3(p/1024.,0.),lod).rgb),.5);
  if(held(2,p,512.))return vec4(measured(textureLod(ortho,vec3(p/2048.,2.),max(0.,lod-1.)).rgb),1.);
  return vec4(measured(far),2.5);
 }
 // xyz: normal and hollow (0.5 is even), a: 1 where there is any.
 vec4 orthoRelief(vec2 p){
  if(held(1,p,256.))return vec4(texture(ortho,vec3(p/1024.,1.)).rgb,1.);
  if(held(3,p,512.))return vec4(texture(ortho,vec3(p/2048.,3.)).rgb,1.);
  return vec4(.5,.5,.5,0.);
 }
 #endif
`
export class Ortho{
 constructor(stage){
  this.stage=stage;this.tiles=new Map();this.busy=new Map();this.has=new Int32Array(80).fill(-1);this.queue=[]
  const {renderer:r}=stage,gl=r.getContext()
  const t=this.texture=new T.DataArrayTexture(null,SIZE,SIZE,5)
  t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.source.dataReady=false;t.needsUpdate=true
  r.initTexture(t);this.gl=gl
  stage.u.ortho={value:t};stage.u.orthoHas={value:this.has}
  ;(stage.alive||=[]).push(()=>this.update())
 }
 /** Read a pack: a list of pictures with their place. */
 add(buf){
  const d=new DataView(buf),n=d.getUint32(0,true),from=4+n*20
  for(let k=0,o=4;k<n;k++,o+=20){
   const kind=d.getInt32(o,true),i=d.getInt32(o+4,true),j=d.getInt32(o+8,true),at=d.getUint32(o+12,true),size=d.getUint32(o+16,true)
   this.tiles.set(kind*65536*16+(i+64)*256+j+64,new Blob([new Uint8Array(buf,from+at,size)],{type:'image/jpeg'}))
  }
 }
 /** The ground further up the pass comes while one already drives. */
 load(names){return this.loading=(async()=>{for(const n of names)try{this.add(await binary(n))}catch{}})()}
 put(l,i,j,image){
  const {gl,stage:{renderer:r}}=this,p=r.properties.get(this.texture)
  r.state.activeTexture(gl.TEXTURE0);r.state.bindTexture(gl.TEXTURE_2D_ARRAY,p.__webglTexture)
  // Keep the renderer's unpack cache in sync. A direct gl.pixelStorei here
  // used to leave the next canvas upload (including the instruments) inverted.
  r.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  r.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  r.state.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,(i&3)*TILE,(j&3)*TILE,LEVELS[l].layer,TILE,TILE,1,gl.RGBA,gl.UNSIGNED_BYTE,image)
  this.stale=true
 }
 mark(l,k,id){this.count=(this.count||0)+1;this.has[l*16+k]=id}
 /** Which square belongs in every slot now. What is missing is decoded off
  * the main thread and put in place, one picture a frame. */
 update(all=false){
  const {x,z}=this.stage.camera.position,want=[]
  for(let l=0;l<LEVELS.length;l++){
   const {kind,span}=LEVELS[l],i0=Math.round(x/span)-2,j0=Math.round(z/span)-2
   for(let i=i0;i<i0+SLOTS;i++)for(let j=j0;j<j0+SLOTS;j++){
    const id=(i+64)*256+j+64,k=(j&3)*4+(i&3)
    if(this.has[l*16+k]===id)continue
    if(this.has[l*16+k]!==-1)this.mark(l,k,-1)
    const key=kind*65536*16+id,blob=this.tiles.get(key);if(!blob)continue
    want.push([Math.hypot((i+.5)*span-x,(j+.5)*span-z)/span+l*.05,l,i,j,k,id,key,blob])
   }
  }
  want.sort((a,b)=>a[0]-b[0]);let room=all?1e9:1
  for(const [,l,i,j,k,id,key,blob] of want){
   const got=this.busy.get(key)
   if(!got){if(this.busy.size<(all?1e9:6)){const e={image:null};this.busy.set(key,e);e.wait=createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}).then(m=>{e.image=m},()=>{this.tiles.delete(key);this.busy.delete(key)})}}
   else if(got.image&&room-->0){this.put(l,i,j,got.image);got.image.close();this.busy.delete(key);this.mark(l,k,id)}
  }
  // Decoded too late to be of use.
  if(this.busy.size>5)for(const [key,e] of this.busy)if(e.image&&!want.some(w=>w[6]===key)){e.image.close();this.busy.delete(key)}
  if(this.stale){this.stale=false;const {gl}=this;gl.generateMipmap(gl.TEXTURE_2D_ARRAY)}
  this.missing=want.length;return want.length
 }
 /** Everything for this place, before anybody looks. */
 async ready(){await this.loading;for(let n=0;n<40&&this.update(true);n++)await Promise.all([...this.busy.values()].map(e=>e.wait))}
}
