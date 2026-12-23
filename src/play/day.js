import {SUMMIT,smooth} from '../route.js'

// The dark part of the road above the forest. In there the light changes.
const GATE=9039,OUT=9152
// Every morning is another one. The first is always clear.
const MORNINGS=['morning','mist','morning','rain']
/** The day goes with the drive. Morning in the valley, a golden afternoon
 * behind the tunnels, and on the way down the sun goes. A new morning when
 * the car has come home. */
export class Day{
  constructor(game){this.g=game;this.phase=0;this.late=0;this.next=0;this.days=0}
  get auto(){return this.g.garage.light==='auto'}
  /** After a jump, a choice in the garage or an arrival: at once. */
  place(s=this.g.c.s,dir=this.g.c.direction){
    if(this.phase&&dir>0&&s<900)this.days++
    this.late=0;this.phase=dir<0?1:+(s>=OUT);this.today=MORNINGS[this.days%4]
    if(!this.auto)return this.g.mood(this.g.garage.light,.8)
    if(this.phase&&dir<0)this.late=this.sink(s)
    this.g.mood(this.today==='rain'?'rain':this.phase?'golden':this.today,.01)
    if(this.today==='rain')return
    if(this.phase)this.g.stage.moods?.between?.('golden','dusk',this.late)
  }
  sink(s){return smooth(SUMMIT-1400,3600,s)}
  step(c,dt){
    if(!this.auto||(this.next-=dt)>0)return
    this.next=.2;const {g}=this;if(this.today==='rain')return
    if(!this.phase){if(c.direction>0&&c.s>GATE&&c.s<OUT-40&&c.shelter>6){this.phase=1;g.mood('golden',2.2)}return}
    // It never gets lighter again by turning round.
    if(c.direction<0)this.late=Math.max(this.late,this.sink(c.s))
    if(this.late>0&&g.moodNow==='golden')g.stage.moods?.between?.('golden','dusk',this.late)
  }
}
