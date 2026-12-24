import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Road} from '../src/route.js'
import {boundary,roadGap} from '../src/margin.js'

const json=name=>JSON.parse(readFileSync('public/data/'+name+'.json'))
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),json('spans'))
road.setOpenings(json('junctions'))

import * as T from 'three'
import {yards} from '../src/yards.js'
import {yardGround} from './yardGround.mjs'
import {hotelFrame} from '../src/steingletscher.js'
import {deck,stairProfile,terraceEdges} from '../src/terrace.js'
const parked=readFileSync('public/data/parked.bin')
const data={yards:json('yards'),buildings:[],parked:parked.buffer.slice(parked.byteOffset,parked.byteOffset+parked.length)}
const scene=new T.Scene(),world=yardGround(road)
const solids=Array.from({length:12},()=>new T.MeshBasicMaterial({side:T.DoubleSide}))
yards({scene,world,u:{camper:{value:null}},solids,chunk(){},meadow:{exclude(){}}},data)
scene.updateMatrixWorld(true)
const v=new T.Vector3(),p={},ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
const lot=scene.children.find(m=>m.material===solids[11])
let worst=Infinity,index=0
const depths=[]
for(const [kind,station] of data.yards[1]){
 const obj=scene.children[index],pos=obj.geometry.attributes.position
 index+=kind==='car'?2:1
 if(kind==='car'){
   const [cabin,window]=obj.children
   assert(cabin.geometry.attributes.position.count>0)
   assert(window.geometry.index.count>0&&window.material.transparent)
   assert.equal(window.material.depthWrite,false)
   assert.equal(window.material.uniforms.bayOrigin.value.y,obj.position.y+1.09)
   assert(obj.material.uniforms.tile.value.y<1152)
 }
 let min=Infinity
 const wheels=new Array(4).fill(Infinity)
 for(let j=0;j<pos.count;j++){
   v.fromBufferAttribute(pos,j).applyMatrix4(obj.matrixWorld)
   road.locate(v.x,v.z,station,p)
   const side=Math.sign(p.lateral)
   const delta=Math.abs(p.lateral)-p.width-roadGap(road,p.s,side,.922,boundary(road,p.s,side))
   min=Math.min(min,delta)
   if(kind==='car'&&pos.getY(j)<.118){
     let at=world.land(v.x,v.z)
     if(station<1000){
       ray.ray.origin.set(v.x,v.y+1,v.z)
       at=Math.max(at,ray.intersectObject(lot,false)[0]?.point.y??-1e4)
     }
     const k=(pos.getX(j)>0?1:0)+(pos.getZ(j)>0?2:0)
     wheels[k]=Math.min(wheels[k],v.y-at)
   }
 }
 if(kind==='car'){
   for(const h of wheels)assert(h>=-.016&&h<=.0025,'Wheel at '+station+' sits '+(h*1000).toFixed(1)+' mm from its bay')
   depths.push(...wheels)
 }
 assert(min>0,kind+' at '+station+' obstructs the road')
 worst=Math.min(min,worst)
}
assert(depths.length>=88)
console.log(depths.length,'tyre contacts, range in mm',...[Math.min(...depths),Math.max(...depths)].map(d=>(d*1000).toFixed(1)),'clearance',worst.toFixed(3))

const [base,s,,,,,,sec]=json('buildings').find(b=>b[1]===11019)
const frame=hotelFrame(base[1],sec),land=(x,z)=>world.land(x,z)
const posts=terraceEdges(frame,land)
const {foot,start,rise,count,stairLeft,stairRight,left,right,front,back}=stairProfile(frame,land)
assert(Math.abs(start+rise*count-deck)<1e-6&&rise>.12&&rise<.2)
for(let k=0;k<=24;k++){
 const [x,y,z]=frame.at(stairLeft+(stairRight-stairLeft)*k/24,start,foot)
 assert(land(x,z)>=y&&land(x,z)<y+rise-.058,'The first riser must meet the camber')
}
for(let i=0;i<=120;i++)for(let j=0;j<=140;j++){
 const [x,y,z]=frame.at(left+(right-left)*i/120,deck,front+(back-front)*j/140)
 assert(land(x,z)<y-.02,'Ground breaks through the dining terrace')
}
let clearance=Infinity
const cars=data.yards[1].filter(([kind,station])=>kind==='car'&&Math.abs(station-s)<70)
for(const [i,[x,z,r,h]] of posts.entries()){
 road.locate(x,z,s,p)
 assert(Math.abs(p.lateral)-p.width>r+4&&h>.69)
 if(i){
  const [a,b,size]=posts[i-1]
  assert(Math.hypot(a-x,b-z)<r+size,'Gap in the collision wall')
 }
 for(const [,,,u,,v,angle] of cars){
  const c=Math.cos(angle),sn=Math.sin(angle)
  const dx=Math.abs((x-u)*c+(z-v)*sn)-2.55,dz=Math.abs((z-v)*c-(x-u)*sn)-1.04
  clearance=Math.min(clearance,Math.hypot(Math.max(0,dx),Math.max(0,dz))-r)
 }
}
assert(posts.length>100&&cars.length>=8&&clearance>2)
console.log(count,'risers, terrace clears parked cars by',clearance.toFixed(2),'m')
