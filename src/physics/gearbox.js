import {clamp,damp,mix,smooth} from '../route.js'
// The 4.0 flat six and the seven-speed PDK, with real ratios and torque.
const BACK=5,LONGEST=8,MASS=1510,RR=.351
export const FINAL=4.19,RATIOS=[3.42,3.75,2.38,1.72,1.34,1.11,.96,.84]
const curve=[210,248,316,360,394,416,436,459,469,470,469,466,460,451,438,426.3,418,397]
const revs=[900,1400,2100,2800,3400,3900,4500,5300,5900,6100,6500,6900,7300,7700,8100,8400,8600,9000]
export function torque(rpm){
 let k=1
 while(k<revs.length-1&&rpm>revs[k])k++
 return mix(curve[k-1],curve[k],clamp((rpm-revs[k-1])/(revs[k]-revs[k-1]),0,1))
}
const fract=x=>x-Math.floor(x),move=(x,y,v)=>x+clamp(y-x,-v,v)
/** Mixed into Vehicle. */
export const gearbox={
 /** Shaft speed that belongs to the speed of the car, for choosing gears. */
 rpmFor(gear){return Math.abs(this.u)/RR*30/Math.PI*FINAL*RATIOS[gear]},
 /** Shaft speed that belongs to the driven wheels right now. */
 get shaft(){return Math.abs(this.wheels[2].w+this.wheels[3].w)*.5*30/Math.PI*FINAL*RATIOS[this.gear]},
 /** A paddle. It takes the gearbox for a while, whatever the setting is.
  * Pulls may come faster than the gears: up to three wait their turn. */
 pull(up){
  if(this.gear<1&&!up)return
  this.paddle=BACK;this.pulled=0
  this.queued=clamp((Math.sign(this.queued)===(up?-1:1)?0:this.queued)+(up?1:-1),-3,3);this.queuedFor=.7
 },
 get inHand(){return !this.auto||this.paddle>0},
 /** After a paddle the box waits for a quiet moment and goes back to D. */
 release(gas,stop,dt){
  if(this.queued){
   this.queuedFor-=dt
   const g=this.gear+Math.sign(this.queued)
   if(this.queuedFor<=0||g<1||g>7)this.queued=0
   else if(this.shiftLeft<=0&&!(this.queued<0&&this.rpmFor(g)>8950)){this.queued-=Math.sign(this.queued);this.queuedFor=.7;this.change(g,true)}
  }
  if(!this.auto||this.paddle<=0){this.paddle=0;this.settling=Math.max(0,this.settling-dt);return}
  // The red line is not a place to stay, but a moment on it is allowed.
  this.redline=this.rpmFor(this.gear)>8940&&gas>.5?this.redline+dt:0
  if(this.redline>.9&&this.gear<7){this.redline=0;this.change(this.gear+1)}
  // Five seconds after the last pull it is over, whatever the foot does.
  // Hard braking and a real bend are finished first, but never for long.
  this.pulled+=dt;this.paddle=Math.max(.01,this.paddle-dt)
  const wait=(stop>.45||Math.abs(this.ay)>4.6)&&this.pulled<LONGEST
  if(this.pulled>=BACK&&!wait||this.pulled>1&&Math.abs(this.u)<1.6&&gas<.2){this.paddle=0;this.settling=2.5;this.sport=Math.max(this.sport,2)}
 },
 change(gear,manual=false){
  if(gear===this.gear||gear<0||gear>7||this.shiftLeft>0)return
  if(gear===0&&Math.abs(this.u)>1.5)return
  if(this.rpmFor(gear)>9040&&gear<this.gear)return
  if(gear*this.gear===0){this.gear=gear;this.shiftLeft=0;this.shiftCooldown=.15;this.launch=false;return}
  const down=gear<this.gear
  this.shiftKind=down?-1:1;this.shiftStart=this.rpm;this.shiftSerial++
  this.shift={serial:this.shiftSerial,from:this.gear,to:gear,manual,down,rpmFrom:this.rpm,rpmTo:Math.max(950,Math.min(9040,this.rpmFor(gear))),age:0}
  this.shiftLeft=this.shiftTime=down?.14:.095
  this.gear=gear;this.shiftCooldown=down?.17:.25
  // Fuel in a hot exhaust.
  if(down&&this.shift.rpmTo>4300)this.pop=Math.max(this.pop,smooth(4300,7600,this.shift.rpmTo)*(this.brake>.35||manual?1:.6)),this.crackle=.28
  else if(!down&&this.throttle>.8&&this.rpm>6900)this.pop=Math.max(this.pop,.85)
 },
 /** Feet, gears, revs. Returns the torque at the rear axle in newton metres. */
 transmission(input,dt){
  const speed=Math.abs(this.u);let gas=input.gas||0,stop=input.brake||0
  // Brake to a stop. Hold the brake at walking pace to engage reverse.
  if(stop>.2&&speed<.6&&this.gear!==0&&!input.pilot&&!input.handbrake&&gas<.1){if((this.reverseHold+=dt)>.42)this.change(0)}else this.reverseHold=0
  if(this.gear===0){if(gas>.12&&speed<.8)this.change(1);else [gas,stop]=[stop,gas]}
  if(!input.pilot&&!(input.analogPedals??input.analog)&&this.gear>0)[gas,stop]=this.feet(gas,stop,dt)
  else{this.footGas=gas;this.footBrake=stop}
  this.throttle=damp(this.throttle,gas,gas>this.throttle?22:35,dt)
  const trail=!input.pilot&&gas<.1?smooth(2,9,Math.abs(this.ay))*(1-smooth(.2,.8,this.brake)):0
  this.brake=damp(this.brake,stop,stop>this.brake?30:22-5*trail,dt)
  this.hand=damp(this.hand,input.handbrake?1:0,28,dt)
  this.sport=Math.max(0,this.sport-dt)
  this.press=gas>.7?this.press+dt:0
  if(this.press>.5||stop>.15||input.pilot||this.sport>0&&gas>.1&&Math.abs(this.ay)>4)this.sport=4.5
  this.shiftCooldown=Math.max(0,this.shiftCooldown-dt);this.shiftLeft=Math.max(0,this.shiftLeft-dt);this.shift.age+=dt
  if(this.gear>0)this.release(gas,stop,dt);else this.paddle=this.queued=0
  this.exhaust(gas,dt)
  if(this.gear>0&&this.shiftCooldown===0&&!this.hop&&(this.auto&&this.paddle<=0||input.pilot)){
   const down=this.rpmFor(Math.max(1,this.gear-1)),sliding=Math.abs(this.slide)>.22
   // A foot that is flat uses all of it. A gentle one is left in peace.
   const shiftAt=this.sport>0?8850:gas>.42?6700:gas>.01?5600:8730
   const threshold=this.sport>0?(stop>.4?8000:stop>.06?6780:gas>.8?7150:5300):gas>.45?5000:gas>.04?4100:3100
   const wait=this.settling>0&&stop<.12&&this.rpm>(gas>.6?3300:2000),fresh=!this.shift.down&&this.shift.age<1.15&&stop<.12
   // Never a change in the middle of a slide: it would only upset the car.
   const turning=Math.max(this.rpmFor(this.gear),Math.min(this.shaft,this.rpmFor(this.gear)*1.09))
   if(turning>=(wait?8850:shiftAt)&&this.gear!==7&&gas>.1&&!(fresh&&this.shift.age<.5)&&!sliding)this.change(this.gear+1)
   else if(!wait&&!fresh&&this.gear>1&&down<threshold&&down<(stop>.4?8500:shiftAt-280)&&!(sliding&&down>6000))this.change(this.gear-1)
  }
  const back=this.gear===0?-1:1,shaft=this.shaft,G=RATIOS[this.gear]*FINAL
  if(speed>12||this.gear!==1)this.launch=false
  if(speed<.7&&gas<.1&&this.gear===1)this.launch=true
  this.clutchOpen=!!input.handbrake&&speed<1.4
  // The clutch slips until the wheels have caught up with the engine.
  const target=this.clutchOpen?950+this.throttle*8090:this.launch?950+this.throttle*(this.throttle>.85?5300:2900):950+this.throttle*1700
  this.launchRpm=move(this.launchRpm,target,dt*(this.launchRpm>target?3350+this.launchRpm*.48:this.clutchOpen?16400:23000))
  let rpm=Math.max(this.launchRpm,shaft),cut=1;this.blip=0
  if(this.hand>.4&&!this.clutchOpen)rpm=Math.max(this.rpm-dt*2600,950+this.throttle*3000,shaft)
  if(this.shiftLeft>0){
   const frac=1-this.shiftLeft/this.shiftTime
   if(this.shiftKind<0){
    // Clutch open, throttle wide: the engine leaps past the speed it
    // needs, hangs there for a blink and is caught by the next gear.
    const over=260+.16*Math.max(0,this.shift.rpmTo-this.shiftStart)
    this.blip=smooth(0,.12,frac)*(1-smooth(.5,.8,frac))
    rpm=frac<.55?mix(this.shiftStart,this.shift.rpmTo+over,1-(1-frac/.55)**2.4):mix(this.shift.rpmTo+over,rpm,smooth(.62,1,frac))
    cut=.12+.5*smooth(.75,1,frac)
   }else{rpm=mix(this.shiftStart,rpm,smooth(.06,.9,frac));cut=1-.62*Math.sin(frac*Math.PI)}
  }
  this.limiter=Math.max(0,this.limiter-dt);this.limitRest=Math.max(0,this.limitRest-dt)
  if((this.clutchOpen?this.rpm>8940:shaft>8995)&&this.limitRest===0&&this.throttle>.05&&this.shiftLeft===0){this.limiter=this.clutchOpen?.046:.056;this.limitRest=this.clutchOpen?.096:.09}
  this.rpm=damp(this.rpm,Math.min(9025,rpm)-(this.limiter>0?(this.clutchOpen?259:152):0),this.blip?150:this.shiftLeft?70:34,dt)
  const closed=this.limiter>0?1:Math.max(0,1-this.throttle*4)
  const drag=(20+this.rpm*.0070)*smooth(900,2450,shaft)*closed*(this.hand>.4?0:1)*(this.shiftLeft>0?.4:1)
  const work=this.throttle*cut*(this.limiter>0?0:1)*(1-this.tcCut)*(this.clutchOpen?.45:1)*this.damage.power
  this.gasLoad=Math.max(this.throttle*cut*(this.limiter>0?0:1)*(1-.55*this.tcCut),this.blip*.8)
  // Seven kilos of crank and flywheel turn with the wheels, geared down.
  this.gearInertia=this.shiftLeft>0||this.clutchOpen||this.hand>.4||shaft<this.launchRpm*.98?0:.105*G*G*.5
  if(this.clutchOpen)return 0
  const sign=Math.sign(this.wheels[2].w+this.wheels[3].w)||back
  // The engine gives no more than the tyres can take, minus what the bend
  // already asks of them. That is what lets one stand on the pedal.
  let pull=G*torque(this.rpm)*work*.885*(this.hand>.4?0:1)
  if(this.assist){
   // Share the rear tyres between acceleration and cornering. Sport
   // allows some overspeed, especially after a deliberate handbrake pull.
   const road=this.assist===2,free=smooth(0,.6,this.calmEsc)
   const lateral=mix(road?.92:.76,.36,free)
   let available=0
   for(let i=2;i<4;i++){
    const q=this.wheels[i]
    const normal=q.fz*q.surface.mu*RR
    available+=normal*Math.sqrt(Math.max(.10,1-(q.sy*lateral)**2))
   }
   const most=available*mix(road?.99:1.19,1.42,free)
   this.trim=Math.min(1,most/(pull+1))
   pull=Math.min(pull,most)
  }
  return back*pull-sign*G*drag
 },
 /** `pop` is what light and sound make of the exhaust: a crack on hard
  * changes, and a few small ones after lifting off at high revs. */
 exhaust(gas,dt){
  this.pop*=Math.exp(-dt*13);if(this.pop<.01)this.pop=0
  if(this.lastGas>.6&&gas<.15&&this.rpm>5600&&Math.abs(this.u)>9)this.crackle=.25+.55*smooth(5600,8600,this.rpm)
  this.lastGas=gas>this.lastGas?gas:damp(this.lastGas,gas,9,dt)
  if(gas>.3||this.rpm<3600)this.crackle=0
  if(this.crackle>0){
   const was=this.crackle;this.crackle=Math.max(0,this.crackle-dt)
   const n=Math.floor(was*17);if(n!==Math.floor(this.crackle*17)&&fract(Math.sin(n*12.99+this.shiftSerial*4.1)*43758.5)<.55)this.pop=Math.max(this.pop,.35+.5*fract(n*.618+this.travel))
  }
 }
}
