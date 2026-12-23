import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {Road} from '../src/route.js'
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),[])
const heights=[]
for(const key of ['land0','land1']){
 const raw=readFileSync('public/data/'+key+'.bin')
 for(let pos=0;pos<raw.length;){
  const n=raw.readUInt32LE(pos),tri=raw.readUInt32LE(pos+4),size=raw.readUInt32LE(pos+8)
  const base=[12,16,20].map(j=>raw.readFloatLE(pos+j)),scale=raw.readFloatLE(pos+24)
  pos+=28
  if(size<=768){
   const pts=new Float32Array(n*3)
   for(let i=0;i<n;i++)for(let j=0;j<3;j++)pts[i*3+j]=base[j]+scale*raw.readUInt16LE(pos+i*10+j*2)
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pts,3))
   g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,raw.byteOffset+pos+10*n,tri*3),1))
   g.computeBoundingSphere()
   heights.push(new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide})))
  }
  pos+=n*10+tri*6
 }
}
const data=JSON.parse(readFileSync('public/data/yards.json'))
for(const row of data[1]){
 const [kind,s,l,X,Y,Z,a]=row
 if(kind!=='car'||s<1000)continue
 const station=(s>15200?15900:10930)+Math.round((s-(s>15200?15900:10930))/2.63)*2.63
 const p=road.position(station,s>15000?8.78:8.57)
 const yaw=p.h+Math.sign(a-road.at(s).h)*Math.PI/2
 const terrain=(u,v)=>{
   const x=p.x+u*Math.cos(yaw)-v*Math.sin(yaw),z=p.z+u*Math.sin(yaw)+v*Math.cos(yaw)
   const ray=new T.Raycaster(new T.Vector3(x,Y+6,z),new T.Vector3(0,-1,0))
   return ray.intersectObjects(heights,false)[0].point.y
 }
 const samples=[-1.376,1.352].flatMap(u=>[-.831,.831].map(v=>[u,v,terrain(u,v)]))
 const avg=fn=>samples.reduce((q,[u,v,h])=>q+fn(u,v,h),0)/4
 const h=avg((u,v,y)=>y),slope=avg((u,v,y)=>Math.sign(u)*y)/1.364,cross=avg((u,v,y)=>Math.sign(v)*y)/.831
 const diff=samples.map(([u,v,y])=>h+u*slope+v*cross-y)
 row.splice(3,6,p.x,h,p.z,yaw,slope,cross)
 console.log(s,'adjust',+(h-Y).toFixed(3),'slope',+slope.toFixed(2),+cross.toFixed(2),'error',Math.max(...diff).toFixed(3))
}
writeFileSync('public/data/yards.json',JSON.stringify(data))

