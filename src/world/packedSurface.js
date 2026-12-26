import {CompressedTexture,RGB_S3TC_DXT1_Format} from 'three'
import {read,VK_FORMAT_BC1_RGB_UNORM_BLOCK} from 'ktx-parse'
import {binary} from '../assets.js'

// These 1024 px maps can upload directly from the production package.
// On other devices or a failed transfer retain the JPEG path.
export async function packedSurface(renderer,key){
 if(!import.meta.env?.PROD||!['wood','roof','concrete'].includes(key)||
    !renderer.extensions.has('WEBGL_compressed_texture_s3tc')||
    new URLSearchParams(location.search).get('bc1')==='off')return
 try{
  const k=read(new Uint8Array(await binary(key+'KTX2')))
  if(k.vkFormat!==VK_FORMAT_BC1_RGB_UNORM_BLOCK||k.pixelWidth!==1024||k.pixelHeight!==1024||k.levels.length!==11)return
  const levels=k.levels.map(({levelData:data},i)=>({data,width:1024>>i,height:1024>>i}))
  return new CompressedTexture(levels,1024,1024,RGB_S3TC_DXT1_Format)
 }catch{}
}
