import {CompressedTexture,RGB_S3TC_DXT1_Format} from 'three'
import encoder from './encode.js?raw'
import code from './blocks.worker.js?raw'

// Leave normal, transparency and survey maps lossless on the GPU. Use a
// classic blob worker so file:// and opaque embeds have no module imports.
export function compress(stage){
 const {renderer:r}=stage
 if(!r.extensions.has('WEBGL_compressed_texture_s3tc')||!globalThis.OffscreenCanvas||
    !globalThis.createImageBitmap||new URLSearchParams(location.search).get('bc1')==='off')return
 const url=URL.createObjectURL(new Blob([encoder.replace('export function','function'),code],{type:'text/javascript'}))
 let worker
 try{worker=new Worker(url)}catch{return}finally{URL.revokeObjectURL(url)}
 const keys=['cliff','rock','wood','roof','wall','concrete','stones','earth','cracks'].filter(key=>!stage.u[key].value.isCompressedTexture)
 stage.compressed=9-keys.length
 async function next(){
  const key=keys.shift()
  if(!key){worker.terminate();return}
  try{
   const image=await createImageBitmap(stage.u[key].value.image)
   if(image.width!==image.height||(image.width&(image.width-1))!==0){image.close();return next()}
   worker.postMessage({key,image},[image])
  }catch{next()}
 }
 worker.onerror=e=>{e.preventDefault();worker.terminate()}
 worker.onmessage=({data:{key,mipmaps}})=>{
  if(mipmaps){
   const slot=stage.u[key],old=slot.value,n=mipmaps[0].width
   const t=new CompressedTexture(mipmaps,n,n,RGB_S3TC_DXT1_Format)
   t.wrapS=old.wrapS;t.wrapT=old.wrapT;t.anisotropy=old.anisotropy
   t.minFilter=old.minFilter;t.needsUpdate=true
   r.initTexture(t);slot.value=t;old.dispose()
   stage.compressed++
  }
  next()
 }
 next()
}
