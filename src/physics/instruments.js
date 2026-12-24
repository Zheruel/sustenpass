import {clamp,damp,smooth} from '../route.js'

// Indications only. A warm car at the start of each drive, with engine
// load heating the oil faster than the thermostatically cooled circuit.
// Advance at the physics rate so a change of view cannot change a reading.
export function updateInstruments(car,speed,dt){
 const rpm=clamp(car.rpm/9000,0,1),flow=smooth(2,32,speed)
 const load=clamp(car.throttle,0,1)*rpm
 const ambient=clamp((car.y-1192)*.0016,0,3)
 const heat=load*21+rpm*rpm*5
 car.oil=damp(car.oil,92+heat-3*flow-ambient,.039,dt)
 car.coolant=damp(car.coolant,88+heat*.39-4*flow-ambient,.083,dt)
 car.odometer+=speed*dt
 car.runtime+=dt
 // An estimate on the display. Fuel has no effect on the drive.
 const draw=car.throttle<.008&&speed>7?0:.0023+.019*rpm*rpm+.248*load
 car.range=Math.max(0,car.range-draw*dt)
}

export function indications(car){
 const rpm=clamp((car.rpm-950)/6250,0,1)
 const pressure=clamp(2.42+3.16*rpm-1.026*rpm*rpm+(92-car.oil)*.023+.291*car.throttle,1.3,5.25)
 const volts=13.49+.43*rpm-.31*car.throttle
 return [car.coolant,car.oil,pressure,volts]
}
