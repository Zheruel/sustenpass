import {packDirectory,unpack} from './world/payload.js'
import {unpackLand} from './world/mesh-stream.js'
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
  node.charset='utf-8'
  node.src=base+packDirectory+'/'+path.split('/').pop()+'.js'
  document.head.appendChild(node)
 })
}
// Move large classic-script payloads off the render thread after reveal.
// A restricted iframe can block blob workers. Keep the synchronous decoder
// available for that case and for small payloads.
let decoder
export function streamDecoder(source){
 if(!import.meta.env?.PROD||!globalThis.Worker)return
 const url=URL.createObjectURL(new Blob([source.replaceAll('export ',''),`
  onmessage=({data:{id,text}})=>{
   const bytes=unpack(text)
   postMessage({id,bytes},[bytes.buffer])
  }
 `],{type:'text/javascript'}))
 try{
  const worker=new Worker(url),pending=new Map()
  let serial=0
  worker.onmessage=({data:{id,bytes}})=>{pending.get(id).resolve(bytes);pending.delete(id)}
  worker.onerror=e=>{
   e.preventDefault();worker.terminate();decoder=null
   for(const {text,resolve} of pending.values())resolve(unpack(text))
   pending.clear()
  }
  decoder=text=>new Promise(resolve=>{
   const id=++serial
   pending.set(id,{text,resolve});worker.postMessage({id,text})
  })
 }catch{}finally{URL.revokeObjectURL(url)}
}
async function bytesFor(path){
 const text=await encoded(path)
 return decoder&&text.length>262144?decoder(text):unpack(text)
}
export async function binary(name){
 const path='data/'+name+'.bin'
 if(!import.meta.env?.PROD){
  const res=await fetch(base+path)
  if(!res.ok)throw Error('Missing '+path)
  return res.arrayBuffer()
 }
 const bytes=await bytesFor(path)
 const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return name==='land0'||name==='land1'?unpackLand(buf):buf
}
export async function documentData(name){
 const path='data/'+name+'.json'
 if(!import.meta.env?.PROD)return (await fetch(base+path)).json()
 return encoded(path)
}
async function picture(key){
 const type=['barkN','crown','forest','forestN','twigs','twigsN','leaves','herbs','turf','turfN','shrub','shrubN','camper','bays','facing','frontages'].includes(key)?'webp':key==='details'?'png':'jpg'
 const dir=key.startsWith('page')||['valley','valleyMip','slopesMip','relief','evening','slopes','canopy','details'].includes(key)?'data/':'art/'
 const path=dir+key+'.'+type
 if(import.meta.env?.PROD){
   const mime=type==='jpg'?'jpeg':type
   return new Blob([await bytesFor(path)],{type:'image/'+mime})
 }
 const r=await fetch(base+path)
 if(!r.ok)throw Error('Missing '+path)
 return r.blob()
}
export async function loadImage(loader,key,preview){
 const blob=preview?new Blob([Uint8Array.from(atob(preview),c=>c.charCodeAt(0))]):await picture(key)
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

