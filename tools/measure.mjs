import {Vehicle,DT} from '../src/dynamics.js'
import {Road,STRIDE} from '../src/route.js'
const flat=new Float32Array(40000*STRIDE)
for(let i=0;i<40000;i++){flat[i*STRIDE]=i;flat[i*STRIDE+7]=5000}
const track=new Road(flat,[])
function testStraight(){
 const c=new Vehicle(track,200)
 let targets=[30,60,80,100,160,200,250,300,310,315,317,318],times={},gears=[],last=0
 for(let i=0;i<230/DT;i++){
  c.step({gas:1})
  if(last!==c.gear){last=c.gear;gears.push([c.gear,+c.time.toFixed(2),+(c.u*3.6).toFixed(2),c.rpm|0])}
  while(targets.length&&c.u*3.6>=targets[0]){
   times[targets.shift()]=+c.time.toFixed(3)
  }
 }
 console.log('standing start · km/h · s',times)
 console.log('gears',gears,'vmax',+(c.u*3.6).toFixed(3),'rpm',c.rpm.toFixed(0))
 for(const kph of [100,70*1.609344,100*1.609344,200]){
  c.reset(200,1,kph/3.6)
  while(c.u>0&&c.time<15)c.step({brake:1})
  console.log('stop',kph.toFixed(2),(c.x-200).toFixed(2),'m',((c.x-200)/.3048).toFixed(1),'ft',c.time.toFixed(2))
 }
}
function skidpad(){
 // For each speed, find equilibrium steering to sustain a 300-foot skidpad. Reject slides.
 const radius=45.72
 let last
 for(let u=14;u<=27;u+=.05){
  const c=new Vehicle(track,200)
  c.reset(200,1,u,0)
  c.r=u/radius
  let rack=.055
  let e=0,drift=0,slip=0
  for(let n=0;n<8/DT;n++){
   c.u=u
   const target=u/radius
   rack=Math.max(.001,Math.min(.24,rack+(target-c.r)*.8*DT))
   c.step({pilot:true,rack,gas:.18})
   if(c.time>6){
    e+=Math.abs(target-c.r)*DT
    drift=Math.max(drift,Math.abs(c.slide));slip=Math.max(slip,c.slip)
   }
  }
  if(e<.006&&drift<.17&&slip<.23)last={u:+u.toFixed(2),kph:+(u*3.6).toFixed(2),g:+(u*u/radius/9.80665).toFixed(3),rack:+rack.toFixed(3),drift:+drift.toFixed(3),slip:+slip.toFixed(3)}
 }
 console.log('skidpad',last)
}
testStraight()
skidpad()
