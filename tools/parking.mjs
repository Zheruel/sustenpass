import {readFileSync,writeFileSync} from 'node:fs'
import {yardGround} from './yardGround.mjs'
import {Road} from '../src/route.js'
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),[])
const world=yardGround(road)
const data=JSON.parse(readFileSync('public/data/yards.json'))
for(const row of data[1]){
 const [kind,s,l,X,Y,Z,a]=row
 if(kind!=='car'||s<1000)continue
 // At the eastern end of the summit the cutting intrudes into two bays.
 // Use clear spaces on the approach and leave room for the overhang.
 const summit=s>15200,origin=summit?15900:10930
 const target=s===16008?15971:s===16010?15963:s
 const station=origin+Math.round((target-origin)/2.63)*2.63
 const offset=!summit?8.57:station<15984?9.19:station<15994?8.53:8.18
 const p=road.position(station,offset)
 const yaw=p.h+Math.sign(a-road.at(s).h)*Math.PI/2
 const terrain=(u,v)=>{
   const x=p.x+u*Math.cos(yaw)-v*Math.sin(yaw),z=p.z+u*Math.sin(yaw)+v*Math.cos(yaw)
   return world.land(x,z)
 }
 const samples=[-1.376,1.352].flatMap(u=>[-.831,.831].map(v=>[u,v,terrain(u,v)]))
 const avg=fn=>samples.reduce((q,[u,v,h])=>q+fn(u,v,h),0)/4
 const h=avg((u,v,y)=>y),slope=avg((u,v,y)=>Math.sign(u)*y)/1.364,cross=avg((u,v,y)=>Math.sign(v)*y)/.831
 const diff=samples.map(([u,v,y])=>h+u*slope+v*cross-y)
 row.splice(1,8,station,offset,p.x,h,p.z,yaw,slope,cross)
 console.log(s,'adjust',+(h-Y).toFixed(3),'slope',+slope.toFixed(2),+cross.toFixed(2),'error',Math.max(...diff).toFixed(3))
}
writeFileSync('public/data/yards.json',JSON.stringify(data))

