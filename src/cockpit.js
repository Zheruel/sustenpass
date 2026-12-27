import {Kit} from './model.js'
import {instruments} from './cabin/displays.js'
import {group,attach} from './cabin/kit.js'
import {dashboard} from './cabin/dash.js'
import {centreConsole} from './cabin/console.js'
import {lining} from './cabin/lining.js'
import {seats,clubsport} from './cabin/seats.js'
import {driver} from './cabin/driver.js'
import {steering} from './cabin/rim.js'

export function cockpit(stage,body,mat){
 const interior=group(body,'interior')
 attach(()=>{
    const kit=new Kit()
    dashboard(kit);centreConsole(kit);lining(kit)
    return kit
 },interior,mat,'dashboard')
 const buckets=attach(()=>{
    const pads=new Kit()
    seats(pads);clubsport(pads)
    return pads
 },interior,mat,'seats')
 const wheel=steering(interior,mat)
 const drive=driver(interior,mat)
 const update=stage?instruments(interior,stage,mat.uniforms):()=>{}
 return (car,view)=>{
   interior.visible=view!==1
   buckets.visible=view!==1
   if(view!==1){
    const steer=wheel.turn(car)
    drive(steer,car,view)
    update(car,view)
   }
 }
}

