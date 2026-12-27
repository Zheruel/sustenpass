import * as T from 'three'

/** Leather, suede, vinyl, carpet, perforated hide, carbon and knit carry
 * centimetres along the panel in uv, so that grain and weave never stretch. */
export const cloth=k=>k===24||k===25||k===26||k===30||k===35||k===36||k===37

// Read the local mesh cache built by tools/coach.mjs. Small signed deltas keep
// neighbouring patches together through gzip. Normals retain 16 bits per axis
// so polished paint still reflects smooth horizons.
export function uncrate(buffer){
 const input=new DataView(buffer),bytes=new Uint8Array(buffer)
 const cache=new Map()
 const nextGeometry=name=>{
   const geometry=cache.get(name)?.shift()
   if(!geometry)throw Error('Missing vehicle part '+name)
   return geometry
 }
 const decoder=new TextDecoder()
 if(input.getUint32(0,true)!==0x33544753)throw Error('Unknown vehicle mesh cache')
 const count=input.getUint32(4,true)
 let p=8
 for(let j=0;j<count;j++){
   const n=input.getUint32(p,true),ni=input.getUint32(p+4,true)
   const solid=input.getUint32(p+8,true)
   const name=decoder.decode(bytes.subarray(p+13,p+13+bytes[p+12]))
   p+=13+bytes[p+12]
   const geometry=new T.BufferGeometry()
   const xyz=new Float32Array(n*3)
   const normal=new Int16Array(n*3)
   const uv=new Float32Array(n*2)
   const col=new Uint8Array(n*3)
   const kind=new Uint8Array(n)
   const occlusion=new Uint8Array(n*2)
   // Each component is planar, low bytes then high bytes.
   for(let axis=0;axis<7;axis++){
     let value=0
     for(let i=0;i<n;i++){
       value=(value+(bytes[p+i]|bytes[p+n+i]<<8))<<16>>16
       if(axis<3)xyz[i*3+axis]=value/13600
       else if(axis<5)normal[i*3+axis-3]=value
       else uv[i*2+axis-5]=value
     }
     p+=2*n
   }
   for(let i=0;i<n;i++){
     const a=i*3,b=i*2
     let x=normal[a]/32767,y=normal[a+1]/32767,z=1-Math.abs(x)-Math.abs(y)
     if(z<0){
       const x0=x
       x=(1-Math.abs(y))*(x<0?-1:1)
       y=(1-Math.abs(x0))*(y<0?-1:1)
     }
     const scale=32767/Math.sqrt(x*x+y*y+z*z)
     normal[a]=Math.round(x*scale)
     normal[a+1]=Math.round(y*scale)
     normal[a+2]=Math.round(z*scale)
     const k=kind[i]=bytes[p+i]
     if(k===29||k===39){
       uv[b]=(uv[b]&65535)/65535;uv[b+1]=(uv[b+1]&65535)/64
     }else if(k===8||k===43||k===11||cloth(k)){
       uv[b]/=256;uv[b+1]/=256
     }else{
       uv[b]=(uv[b]&65535)/65535;uv[b+1]=(uv[b+1]&65535)/65535
     }
     col[a]=bytes[p+n+i];col[a+1]=bytes[p+2*n+i];col[a+2]=bytes[p+3*n+i]
     occlusion[b]=bytes[p+4*n+i];occlusion[b+1]=bytes[p+5*n+i]
   }
   p+=n*6
   const ids=n>=65535?new Uint32Array(ni):new Uint16Array(ni)
   let h=0
   for(let i=0;i<ni;i++){
     let d=bytes[p++]
     if(d>127){
       const e=bytes[p++]
       d=(d&127)|((e&127)<<7)
       if(e>127)d|=bytes[p++]<<14
     }
     h+=(d>>>1)^-(d&1)
     ids[i]=h
   }
   geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
   geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true))
   geometry.setAttribute('kind',new T.BufferAttribute(kind,1))
   geometry.setAttribute('color',new T.BufferAttribute(col,3,true))
   geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
   geometry.setAttribute('ambient',new T.BufferAttribute(occlusion,2,true))
   geometry.setIndex(new T.BufferAttribute(ids,1))
   geometry.computeBoundingSphere()
   geometry.userData.continuous=solid
   if(!cache.has(name))cache.set(name,[])
   cache.get(name).push(geometry)
 }
 if(p!==bytes.length)throw Error('Vehicle mesh size mismatch')
 return nextGeometry
}
export function part(parent,name,mat,make,shadow=true){
 const read=mat.userData.parts
 const geom=read?read(name):make()
 const item=new T.Mesh(geom,mat)
 item.name=name
 if(shadow)item.layers.enable(1)
 parent.add(item)
 return item
}

