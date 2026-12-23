/** Three small sounds, always quieter than the engine: a personal best, the
 * push out of a good bend and the tape running back. */
const tone=n=>440*2**(n/12)
export class Jingle{
  constructor(audio){this.audio=audio}
  get on(){return this.audio.enabled&&this.audio.context?.state==='running'}
  get out(){if(!this.gain){this.gain=this.audio.context.createGain();this.gain.gain.value=.5;this.gain.connect(this.audio.bus)}return this.gain}
  bell(n,t,len,vol){
    for(const [k,l,v] of [[1,1,1],[2.76,.35,.3],[5.4,.14,.15]]){
      const c=this.audio.context,o=c.createOscillator(),g=c.createGain(),at=c.currentTime+t;o.frequency.value=tone(n)*k
      g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol*v,at+.008);g.gain.exponentialRampToValueAtTime(.0005,at+len*l);o.connect(g).connect(this.out);o.start(at);o.stop(at+len*l+.03)
    }
  }
  noise(len,vol,from,to,q=1.2){
    const c=this.audio.context,at=c.currentTime;if(!this.hiss){const b=this.hiss=c.createBuffer(1,c.sampleRate,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.hiss;s.loop=true;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+len)
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+len*.3);g.gain.exponentialRampToValueAtTime(.0005,at+len);s.connect(f).connect(g).connect(this.out);s.start(at);s.stop(at+len+.05)
  }
  play(name,x=0){
    if(!this.on)return
    if(name==='best'){this.bell(8,0,1.3,.06);this.bell(15,.11,1.6,.05)}
    else if(name==='back')this.noise(.25,.03,3000,700)
  }
}
