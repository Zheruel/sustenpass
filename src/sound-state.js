import {smooth,clamp,damp} from './route.js'
export function driverSound(car,view,elapsed,last,water=.0,muted=false){
 const p=car.path
 const flying=+(car.hop>.02||car.air>0),under=car.under
 const surface=under==='grass'?.78:under==='gravel'?1:under==='rock'?.55:under==='snow'?.8:0
 const previous=last.rpm
 const edge=Math.abs(car.lateral)-p.width
 const kerb=(car.lateral>0?p.right:p.left)===7&&edge>-.91&&edge<1.48
 const knocked=(car.knocked||0)!==(last.knocked||0)
 if(knocked||car.struck||!car.scrape)last.material=knocked?car.prop:car.struck||''
 if(car.contact)last.hitPan=car.contact*car.direction
 const highL=p.left===3||p.left===4,highR=p.right===3||p.right===4
 const rock=Math.max(highL||highR?.95:0,smooth(1450,1750,car.y)*.28)
 const forest=smooth(1360,1950,car.s)*smooth(8710,7200,car.s)
 const tunnel=smooth(-4.2,2.1,car.shelter)
 const slope=(car.rpm-previous)/Math.max(.006,elapsed)
 // Wheel surface speed relative to the road. Replays carry all four
 // axle speeds, including locked brakes and a spinning inside rear.
 const wheels=car.axleSpeeds,speed=Math.abs(car.u)
 const delta=i=>wheels?Math.abs(wheels[i])-speed:0
 last.rpmRate=elapsed>.1||Math.abs(slope)>38500?0:clamp(damp(last.rpmRate,slope,66,elapsed),-26000,19000)
 Object.assign(last,{
   rpm:car.rpm,gas:Math.max(car.gasLoad||0,(car.blip||0)*.95),throttle:car.throttle,speed,brake:car.brake,slip:(car.skid||0)*(1-flying),
   wheelFL:delta(0),wheelFR:delta(1),wheelRL:delta(2),wheelRR:delta(3),
   rough:Math.max(surface,car.rough||0)*(1-flying),grass:+(under==='grass'),snow:under==='snow'?1:car.snow||0,
   frontScrub:(car.scrubF||0)*(1-flying),rearScrub:(car.scrubR||0)*(1-flying),tyrePan:car.tyrePan||0,
   returnL:car.returnL??80,returnR:car.returnR??80,
   flying,boostAir:0,landing:car.landing?.serial||0,hard:car.landing?.hard||0,
   herd:car.herd||0,herdPan:car.herdPan||0,falls:car.falls||0,waterPan:car.waterPan||0,
   kerb:+kerb*(1-flying),knocked:car.knocked||0,impact:car.impact||0,scrape:car.scrape||0,shift:car.shiftSerial??car.shift?.serial,gear:car.gear,
   rpmFrom:car.shift?.rpmFrom,rpmTo:car.shift?.rpmTo,pop:car.pop||0,
   limiter:car.limiter>0?1:0,inside:view===2?1:0,hood:view===1?1:0,
   houses:smooth(0,115,car.s)*smooth(690,460,car.s),
   meadow:smooth(130,320,car.s)*smooth(1750,1050,car.s),
   bank:p.left===5||p.right===5?1:0,edge:clamp(car.lateral*car.direction,-1,1),
   grip:Math.max(smooth(.014,.067,Math.abs(car.slip||0)),smooth(3,10,Math.abs(car.ay||0))),
   grade:(p.grade||0)*car.direction,jolt:Math.abs(car.jolt||0),portal:smooth(-22,0,car.shelter),tunnel,stone:rock,trees:forest,wide:p.tunnel?3.77:p.width+.27,
   lateral:car.lateral*car.direction,left:(car.direction>0?highL:highR)?1.16:.32,right:(car.direction>0?highR:highL)?1.16:.32,water,mute:muted?1:0
 })
 return last
}
