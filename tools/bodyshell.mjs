/** Collect the actual game assembly in the car's right/up/rear frame. The
 * offline visibility solver sees the wheels, body, bulkhead and trim together.
 */
import * as T from 'three'
import {makeCar} from '../src/car.js'
import {canopy,roofStrip,sidePane} from '../src/coach/roof.js'
import {writeFileSync,mkdirSync} from 'node:fs'

export function collect(){
 const {scaffold,interior,wheels}=makeCar(null)
 scaffold.position.set(0,0,0)
 const c={u:0,rpm:950,steer:0,steerRear:0,gear:1,time:0,roll:0,spinAngle:0,pitch:0,yaw:0,ay:0,ax:0,r:0,rough:0}
 interior(c,0)
 wheels.forEach(f=>f(c))
 scaffold.updateMatrixWorld(true)
 const meshes=[]
 scaffold.traverse(o=>{
   if(o.isMesh&&o.geometry.attributes.kind)meshes.push(o)
 })
 return {scaffold,meshes}
}
function clearance(x,y,z){
 // Invert the longitudinal canopy construction for a conservative
 // inner-surface clearance test at the windscreen, roof and rear glass.
 x=Math.abs(x)
 if(y<835||z< -970||z>1450)return 9e3
 if(x>735)return -5
 let q=z
 for(let n=0;n<20;n++){
    const u=x/canopy(1,q)[0]
    const pt=canopy(u,q)
    q=Math.max(-690,Math.min(1517,q+(z-pt[2])*.69))
 }
 let width=canopy(1,q)[0],p=canopy(x/width,q)
 if(x<width){
   if(q< -689.99&&p[2]>z+10)return y<854?4: -10
   return p[1]-y
 }
 const a=roofStrip(z,0),b=roofStrip(z,1)
 if(x<=b[0]){
   let t=0,r=1
   for(let j=0;j<20;j++){
     let m=(t+r)/2
     if(roofStrip(z,m)[0]>x)r=m;else t=m
   }
   return roofStrip(z,.5*(t+r))[1]-y
 }
 const c=sidePane(z,0)
 if(c[1]>=y)return 1e4
 const v=Math.max(0,Math.min(1,(y-c[1])/(b[1]-c[1])))
 return sidePane(z,v)[0]-x
}
export function bodies(meshes,check=true){
 const parts=[]
 let count=0,ntri=0
 const vec=new T.Vector3()
 for(const [key,o] of meshes.entries()){
   const N=new T.Matrix3().getNormalMatrix(o.matrixWorld)
   const {position,normal,kind,uv,color}=o.geometry.attributes
   const index=o.geometry.index
   // The wheel's exposure-only plugs must not cast into the static
   // disc channels. Keep all vertices so packed visibility still aligns.
   const start=o.geometry.drawRange.start
   const n=position.count,ni=index.count-start
   let points=0,clear=new Map()
   const data=new Float32Array(n*8)
   const cabin=o.name==="dashboard"||o.name==="seats"||o.name==="helmet"
   for(let i=0;i<n;++i){
     vec.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).multiplyScalar(1000)
     const [x,y,z]=vec.toArray()
     data.set(vec.toArray(),i*8)
     vec.fromBufferAttribute(normal,i).applyNormalMatrix(N)
     data.set(vec.toArray(),i*8+3)
     const k=kind.getX(i)
     data[i*8+6]=k
     data[i*8+7]=key
     if(check&&cabin&&y>850){
       const gap=clearance(x,y,z)
       const f=clear.get(k)||{gap:1e6,count:0,at:[]}
       if(gap<-.5){f.count++;points++}
       if(gap<f.gap){f.gap=gap;f.at=[x,y,z].map(Math.round)}
       clear.set(k,f)
     }
   }
   const part=[new Uint32Array([key,n,ni,0]),data,new Uint32Array(index.array.subarray(start))]
   parts.push(...part.map(a=>Buffer.from(a.buffer)))
   count+=n;ntri+=ni/3
   console.log(key,o.name,n,ni/3,points||'')
   if(cabin&&check)for(const [k,{gap,count,at}] of clear)if(gap<3)console.log('  ',k,gap.toFixed(2),count,at)
 }
 console.log('Totals',meshes.length,count,ntri)
 return Buffer.concat([Buffer.from(new Uint32Array([meshes.length,count,ntri,1]).buffer),...parts])
}
if(process.argv[1]?.endsWith('/bodyshell.mjs')){
 const {meshes}=collect()
 const data=bodies(meshes,!process.argv.includes('--fast'))
 mkdirSync('.tmp',{recursive:true})
 writeFileSync('.tmp/car.dat',data)
}

