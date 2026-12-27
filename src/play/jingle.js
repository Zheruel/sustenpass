// A stopwatch for splits and a mechanical tape deck for rewind.
export class Jingle{
  constructor(audio){this.audio=audio;this.last=-1}
  get on(){return this.audio.enabled&&this.audio.context?.state==='running'}
  get out(){if(!this.gain){this.gain=this.audio.context.createGain();this.gain.gain.value=.5;this.gain.connect(this.audio.bus)}return this.gain}
  hush(){
    this.last=-1;this.reel=null
    const motor=this.audio.motor?.gain
    if(motor){
      const at=this.audio.context.currentTime
      motor.cancelScheduledValues(at);motor.setTargetAtTime(1,at,.012)
    }
    const g=this.gain;if(!g)return
    g.gain.setTargetAtTime(0,this.audio.context.currentTime,.007)
    this.gain=null;setTimeout(()=>g.disconnect(),120)
  }
  playClip(buffer,volume,rate,delay=0){
    const c=this.audio.context,s=c.createBufferSource(),g=c.createGain()
    s.buffer=buffer;s.playbackRate.value=rate;g.gain.value=volume
    s.connect(g).connect(this.out);s.start(c.currentTime+delay)
    return {s,g:g.gain}
  }
  play(name){
    if(!this.on)return
    const a=this.audio,t=a.context.currentTime
    if(name==='best'&&a.split){
      this.playClip(a.watch,.28,1.35)
      this.playClip(a.split,.35,.62,.161)
    }else if(name==='back'&&a.back){
      // A held rewind sends a tick every 300 ms. Keep one reel turning.
      if(t-this.last>.39||!this.reel){
        this.playClip(a.lever,.28,1.47)
        this.reel=this.playClip(a.back,.5,1.13,.035)
        const s=this.reel.s
        s.loop=true
        s.playbackRate.setValueAtTime(1.13,t)
        s.playbackRate.linearRampToValueAtTime(2.4,t+.62)
      }
      this.last=t
      const {s,g}=this.reel
      g.cancelScheduledValues(t);g.setTargetAtTime(.5,t,.018)
      g.setTargetAtTime(0,t+.34,.029);s.stop(t+.54)
      const motor=a.motor.gain
      motor.cancelScheduledValues(t);motor.setTargetAtTime(.58,t,.012)
      motor.setTargetAtTime(1,t+.32,.09)
    }
  }
}
