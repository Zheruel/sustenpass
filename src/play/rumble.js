import {clamp,smooth} from '../route.js'
/** What the hands would feel: tyres letting go, ABS, the edge of the road,
 * bridge joints, gear changes and the wall. Silent where the pad refuses. */
export class Rumble{
  constructor(){this.next=0;this.shift=0;this.kick=0;this.off=false;this.level=1;this.sent=false}
  update(c,pad,now,active){
    if(!pad||this.off||!this.level)return
    if(c.shiftSerial!==this.shift){this.shift=c.shiftSerial;this.kick=Math.max(this.kick,.32*c.throttle+.1)}
    this.kick=Math.max(this.kick*.72,c.jolt*.55,(c.seam||0)*.2,Math.min(1,c.impact*.13))
    if(now<this.next)return
    this.next=now+46
    const speed=smooth(1,25,Math.abs(c.u)),phase=now*.03
    // Fine buzz as the front tyres approach their peak, coarse once they slide.
    const edge=smooth(.075,.15,Math.abs(c.slipF))*speed,slide=smooth(.06,.3,Math.abs(c.slide))*speed
    const weak=active?clamp(.19*edge+.23*(c.scrubF||0)+.5*c.abs*(.5+.5*Math.sin(phase*7))+.3*c.wheelSpin+.28*(c.limiter>0)+.3*c.rough*speed+.02*speed*c.rpm/9000,0,1):0
    const strong=active?clamp(this.kick+.44*slide+.21*(c.scrubR||0)+.6*c.rough*speed*(.6+.4*Math.sin(c.travel*2.2))+.7*c.scrape*(c.contact?1:0),0,1):0
    if(weak+strong<.015&&!this.sent)return
    this.sent=weak+strong>=.015
    try{
      const v=pad.vibrationActuator
      if(!v?.playEffect){this.off=!v;return}
      v.playEffect('dual-rumble',{duration:70,weakMagnitude:weak*this.level,strongMagnitude:strong*this.level})?.catch?.(()=>{this.off=true})
    }catch{this.off=true}
  }
}
