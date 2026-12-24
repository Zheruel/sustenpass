import {clamp} from '../route.js'

const el=(tag,cls,text='')=>{const n=document.createElement(tag);n.className=cls;n.innerHTML=text;return n}
/** A thumb on each side. Left: put it down anywhere and slide to steer.
 * Right: hold to go, the pedal beside it brakes. Everything else is in the
 * menu, one tap away. */
export class Touch{
  constructor(game){
    this.g=game;this.steer=0;this.gas=0;this.brake=0;this.fingers=new Map()
    const box=this.box=el('div','');box.id='touch'
    this.wheel=el('div','wheel','<i></i>');this.stop=el('div','pedal stop','Brake');this.go=el('div','pedal go','Go')
    // Held with the same thumb or another one.
    this.keys={drift:el('div','pedal small drift','Handbrake'),back:el('div','pedal small back','Rewind')}
    const menu=el('nav','','<button data-k="Escape">Menu</button><button data-k="KeyC">View</button>')
    box.append(this.wheel,this.stop,this.go,...Object.values(this.keys),menu)
    document.getElementById('overlay').after(box)
    menu.onclick=e=>{const k=e.target.dataset?.k;if(k)game.handle(k)}
    box.addEventListener('pointerdown',e=>{
      if(e.target.closest('nav'))return
      e.preventDefault();game.inputs.wake('touch')
      try{box.setPointerCapture(e.pointerId)}catch{}
      const left=e.clientX<innerWidth*.45
      this.fingers.set(e.pointerId,{left,x0:e.clientX,x:e.clientX,y:e.clientY});this.place()
      if(left){this.wheel.style.left=e.clientX+'px';this.wheel.style.top=clamp(e.clientY,60,innerHeight-50)+'px'}
    })
    box.addEventListener('pointermove',e=>{
      const f=this.fingers.get(e.pointerId);if(!f)return
      f.x=e.clientX;f.y=e.clientY
      // The centre follows a thumb that wanders off, so the way back is short.
      if(f.left){const R=this.reach;if(f.x-f.x0>R)f.x0=f.x-R;if(f.x0-f.x>R)f.x0=f.x+R}
      this.place()
    })
    const up=e=>{if(this.fingers.delete(e.pointerId)){game.inputs.startAudio();this.place()}}
    for(const n of ['pointerup','pointercancel','lostpointercapture'])box.addEventListener(n,up)
    // First sight of a phone: no keys to talk about.
    if(matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches)game.inputs.source='touch'
  }
  get reach(){return clamp(innerWidth*.1,52,96)}
  place(){
    let steer=0,go=false,stop=false,held=false;const on={}
    for(const f of this.fingers.values()){
      const k=Object.keys(this.keys).find(k=>{const r=this.keys[k].getBoundingClientRect();return f.x>r.left-8&&f.x<r.right+8&&f.y>r.top-8&&f.y<r.bottom+8})
      if(k){on[k]=true;continue}
      if(f.left){steer=clamp((f.x-f.x0)/this.reach,-1,1);held=true;continue}
      const r=this.stop.getBoundingClientRect();if(f.x<r.right+8&&f.x>r.left-30&&f.y>r.top-40)stop=true;else go=true
    }
    this.steer=Math.sign(steer)*Math.abs(steer)**1.25;this.down=[go,stop];this.held=held;this.on3=on;for(const k in this.keys)this.keys[k].classList.toggle('on',!!on[k])
    this.wheel.classList.toggle('on',held);this.wheel.firstElementChild.style.transform=`translateX(${steer*this.reach}px)`
    this.go.classList.toggle('on',go);this.stop.classList.toggle('on',stop)
  }
  clear(){this.fingers.clear();this.place();this.gas=this.brake=0}
  /** Adds its share to the common input state. A glass pedal has no travel,
   * so it is pressed in a quarter of a second. */
  sample(v,dt){
    const [go,stop]=this.down||[]
    this.gas+=clamp((go&&!stop?1:0)-this.gas,-dt*9,dt*4);this.brake+=clamp((stop?1:0)-this.brake,-dt*9,dt*4.5)
    if(this.gas>.02||this.brake>.02)v.analogPedals=true
    if(this.gas>.02)v.gas=Math.max(v.gas,this.gas)
    if(this.brake>.02)v.brake=Math.max(v.brake,this.brake)
    const k=this.on3||{};if(k.drift)v.handbrake=true;if(k.back)v.rewind=true
    if(this.held){v.steer=this.steer;v.analog=true}
  }
  show(on){
    const wait=this.g.opening;if(wait!==this.wait){this.wait=wait;this.box.classList.toggle('wait',wait)}
    if(on===this.on)return
    this.on=on;this.box.classList.toggle('on',on);document.body.classList.toggle('touch',this.g.inputs.source==='touch')
    if(!on)this.clear()
  }
}
