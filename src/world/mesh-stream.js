import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder'
export async function unpackLand(buffer){
 await decoder.ready
 const view=new DataView(buffer),out=new Uint8Array(view.getUint32(0,true))
 let end=0
 for(let p=4;p<buffer.byteLength;){
  const n=view.getUint32(p,true),count=3*view.getUint32(p+4,true)
  out.set(new Uint8Array(buffer,p,28),end);p+=28;end+=28
  const v=view.getUint32(p,true),index=view.getUint32(p+4,true);p+=8
  const pairs=Math.ceil(n/2),points=new Uint8Array(pairs*20)
  decoder.decodeVertexBuffer(points,pairs,20,new Uint8Array(buffer,p,v));p+=v
  out.set(points.subarray(0,n*10),end);end+=n*10
  decoder.decodeIndexSequence(out.subarray(end,end+count*2),count,2,new Uint8Array(buffer,p,index))
  end+=count*2;p+=index
 }
 if(end!==out.length)throw Error('Incomplete terrain survey')
 return out.buffer
}
