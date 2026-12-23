import * as T from 'three'
import {makeCar} from '../src/car.js'
import {tachCentre,tachPitch} from '../src/cabin/dash.js'
import {Models} from '../src/encounters.js'
import assert from 'node:assert/strict'
const models=new Models({scene:new T.Scene(),u:{}})
const rider=models.get('rider')
let kneeGap=0,shoeGap=0
for(let i=0;i<360;i++){
 rider.crankPhase=i*Math.PI/180
 models.place(rider,0,0,0,-Math.PI/2,0,0)
 for(const {shoe,shin,crank} of rider.pedals){
  const axle=new T.Vector3(0,-.17,0).applyMatrix4(crank.matrixWorld)
  shoeGap=Math.max(shoeGap,Math.hypot(axle.y-shoe.position.y,axle.z-shoe.position.z))
  const ankle=new T.Vector3(0,-.422,0).applyMatrix4(shin.matrixWorld)
  kneeGap=Math.max(kneeGap,ankle.distanceTo(shoe.position.clone().add(new T.Vector3(0,.078,.088))))
 }
}
console.log('360 crank poses, maximum shoe and ankle error in metres',shoeGap,kneeGap)
assert(shoeGap<1e-6&&kneeGap<1e-5)
const {scaffold,interior}=makeCar(null)
scaffold.position.set(0,0,0)
const sleeves=[],occluders=[]
scaffold.traverse(o=>{
 if(o.name==='forearm'||o.name==='upper')sleeves.push(o)
 if(['wheel','glove','forearm','upper','down','up'].includes(o.name))occluders.push(o)
})
const eye=new T.Vector3(-.345,1.042,.1892)
const target=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(1,0,0),tachPitch).add(new T.Vector3(...tachCentre).multiplyScalar(.001))
const blocked=(o,p)=>{
 const ray=new T.Raycaster(eye,p.clone().sub(eye).normalize(),0,eye.distanceTo(p)-.002)
 return ray.intersectObjects(o,false).length>0
}
let cover=0,all=0,both=0,peak=0
const c={gear:1,rough:0,time:0,travel:0,ax:0,ay:0,r:0}
for(let i=-180;i<=180;i++){
 c.steer=.56*i/180;c.time+=.016
 interior(c,2);scaffold.updateMatrixWorld(true)
 const angle=scaffold.getObjectByName('steering').rotation.z
 peak=Math.max(peak,Math.abs(angle))
 const dial=target(0,0,.01)
 if(blocked(sleeves,dial))cover++
 if(blocked(occluders,dial)&&blocked(occluders,target(-.098,-.016,.002))){
   both++
   if(blocked(occluders,target(.098,-.018,.002)))all++
 }
 for(const m of sleeves)assert(m.matrixWorld.elements.every(Number.isFinite))
}
console.log('361 rack poses, reach (deg)',peak*180/Math.PI,'arm over centre',cover,'both centre and left numeric readout centres blocked',both,'all three blocked',all)
assert(peak>6.26&&cover===0&&all===0)

