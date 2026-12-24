// A sandboxed iframe without allow-same-origin has an opaque origin. It cannot
// use fetch or upload cross-origin HTML images to WebGL without server CORS.
// Use one local copy for both regular pages and opaque frames. Each image
// retains its JPEG, PNG or WebP codec inside its classic-script payload.
const base=import.meta.env?.BASE_URL??"./"
const resolver=new Map()
if(import.meta.env?.PROD){
 globalThis.sustenAsset=(name,text)=>resolver.get(name)?.(text)
}
function encoded(path){
 return new Promise((resolve,reject)=>{
  const node=document.createElement('script')
  const done=()=>{node.remove();resolver.delete(path)}
  resolver.set(path,value=>{done();resolve(value)})
  node.onerror=()=>{done();reject(new Error('Cannot open '+path))}
  node.src=base+'packs/'+path.split('/').pop()+'.js'
  document.head.appendChild(node)
 })
}
function unpack(str){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str)
 const decoded=atob(str)
 const bytes=new Uint8Array(decoded.length)
 for(let i=0;i<decoded.length;i++)bytes[i]=decoded.charCodeAt(i)
 return bytes
}
export async function binary(name){
 const path='data/'+name+'.bin'
 if(!import.meta.env?.PROD){
  const res=await fetch(base+path)
  if(!res.ok)throw Error('Missing '+path)
  return res.arrayBuffer()
 }
 const bytes=unpack(await encoded(path))
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
export async function documentData(name){
 const path='data/'+name+'.json'
 if(!import.meta.env?.PROD)return (await fetch(base+path)).json()
 return encoded(path)
}
const kept=new Map()
/** Bytes that are needed later, when there may be no connection any more. */
export function keep(key){
 const wait=picture(key);kept.set(key,wait)
 return wait.then(()=>true,()=>{kept.delete(key);return false})
}
async function picture(key){
 const type=['barkN','crown','forest','forestN','twigs','twigsN','leaves','herbs','turf','turfN','shrub','shrubN','camper','bays','facing','frontages'].includes(key)?'webp':key==='details'?'png':'jpg'
 const dir=['valley','relief','evening','slopes','canopy','details'].includes(key)?'data/':'art/'
 const path=dir+key+'.'+type
 if(import.meta.env?.PROD){
   const mime=type==='jpg'?'jpeg':type
   return new Blob([unpack(await encoded(path))],{type:'image/'+mime})
 }
 const r=await fetch(base+path)
 if(!r.ok)throw Error('Missing '+path)
 return r.blob()
}
export async function loadImage(loader,key){
 const blob=await (kept.get(key)||picture(key))
 kept.delete(key)
 // Decode on the browser's image threads before the renderer needs a
 // texture. Avoid a 160-megapixel synchronous decode on the first frame.
 if(globalThis.createImageBitmap){
   try{
     return await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   }catch{}
 }
 const url=URL.createObjectURL(blob)
 try{return (await loader.loadAsync(url)).image}
 finally{URL.revokeObjectURL(url)}
}

