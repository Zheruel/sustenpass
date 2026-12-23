import * as T from 'three'

/** A second, shorter list of triangles over the same points, for a car seen
 * from the chase camera. Points of one material that lie in the same cell and
 * face the same way become one; what collapses is dropped. cell(kind) is in
 * metres, 0 leaves that material alone. */
export function lean(geometry,cell){
 const P=geometry.attributes.position,N=geometry.attributes.normal,K=geometry.attributes.kind,I=geometry.index
 const n=P.count,to=new Uint32Array(n),first=new Map()
 for(let i=0;i<n;i++){
  const k=Math.round(K.getX(i)),s=cell(k)
  if(!s){to[i]=i;continue}
  const q=a=>Math.round(a/s)+1024,f=a=>Math.round(a*1.4)+1
  // Both halves stay below 2^53, so one number names the cell.
  const key=((q(P.getX(i))*2048+q(P.getY(i)))*2048+q(P.getZ(i)))*3456+(k*27+f(N.getX(i))*9+f(N.getY(i))*3+f(N.getZ(i)))
  const seen=first.get(key);if(seen===undefined){first.set(key,i);to[i]=i}else to[i]=seen
 }
 const out=[]
 for(let i=0;i<I.count;i+=3){const a=to[I.getX(i)],b=to[I.getX(i+1)],c=to[I.getX(i+2)];if(a!==b&&b!==c&&c!==a)out.push(a,b,c)}
 return new T.BufferAttribute(n>65535?new Uint32Array(out):new Uint16Array(out),1)
}
