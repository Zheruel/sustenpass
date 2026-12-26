import {MeshoptEncoder as encoder} from 'meshoptimizer/encoder'
import {reserved} from '../src/world/payload.js'
import {write,createDefaultContainer,VK_FORMAT_BC1_RGB_UNORM_BLOCK,KHR_DF_TRANSFER_LINEAR} from 'ktx-parse'

export function pack(data){
 const output=Buffer.allocUnsafe(Math.ceil(data.length*8/7)+2)
 const escapes=new Uint8Array(128)
 reserved.forEach((v,i)=>escapes[v]=i+1)
 let p=0,word=0,bits=0,pending=0
 for(let i=0,left=Math.ceil(data.length*8/7);left>0;left--){
  if(bits<7){word=word<<8|(data[i++]||0);bits+=8}
  bits-=7
  const v=word>>bits&127
  if(pending){
   output[p++]=192|pending<<1|v>>6;output[p++]=128|v&63;pending=0
  }else if(escapes[v])pending=escapes[v]
  else output[p++]=v
 }
 if(pending){
  const v=reserved[pending-1]
  output[p++]=206|v>>6;output[p++]=128|v&63
 }
 return output.toString('utf8',0,p)
}

// Pair 10-byte survey vertices for the four-byte-aligned mesh codec.
// Index sequences preserve triangle order, including the first corner.
export async function packLand(buf){
 await encoder.ready
 const chunks=[word(buf.length)]
 for(let p=0;p<buf.length;){
  const n=buf.readUInt32LE(p),count=3*buf.readUInt32LE(p+4)
  chunks.push(buf.subarray(p,p+28));p+=28
  const pairs=Math.ceil(n/2),vertices=new Uint8Array(pairs*20)
  vertices.set(buf.subarray(p,p+n*10));p+=n*10
  const v=encoder.encodeVertexBuffer(vertices,pairs,20)
  const indices=encoder.encodeIndexSequence(buf.subarray(p,p+count*2),count,2);p+=count*2
  chunks.push(word(v.length),word(indices.length),v,indices)
 }
 return Buffer.concat(chunks)
}
function word(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}

export function surfaceKTX(levels){
 const k=createDefaultContainer()
 k.vkFormat=VK_FORMAT_BC1_RGB_UNORM_BLOCK;k.pixelWidth=k.pixelHeight=1024
 k.levels=levels.map(levelData=>({levelData,uncompressedByteLength:levelData.length}))
 k.levelCount=k.levels.length
 Object.assign(k.dataFormatDescriptor[0],{colorModel:128,transferFunction:KHR_DF_TRANSFER_LINEAR,
  texelBlockDimension:[3,3,0,0],bytesPlane:[8,0,0,0,0,0,0,0],
  samples:[{bitOffset:0,bitLength:63,channelType:0,samplePosition:[0,0,0,0],sampleLower:0,sampleUpper:0xffffffff}]})
 return write(k)
}
