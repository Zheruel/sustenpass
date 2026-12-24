import {angle,clamp,damp} from './route.js'

const buttons={
  2:'KeyC',4:'KeyQ',5:'KeyE',
  8:'KeyM',9:'Escape',12:'KeyN',13:'KeyU',14:'KeyX',15:'KeyF'
}
const controllerOnly=new Set(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Space','Tab'])
const axis=(value,dead=.075)=>{
 const x=clamp((Math.abs(value)-dead)/(1-dead),0,1)
 return Math.sign(value)*x*(.68+.32*x*x)
}
const pedal=value=>clamp((value-.035)/.945,0,1)

/** Keyboard and standard-mapped gamepad share a single continuous input state.
 * Keep button edges separate so paddles never repeat between physics ticks. */
export class Controls {
 constructor(canvas,command,startAudio){
   this.value={gas:0,brake:0,steer:0,analog:false,analogPedals:false,handbrake:false,rewind:false}
   this.keys=new Set()
   this.command=command;this.startAudio=startAudio
   this.pad=null;this.onPad=null;this.axes=[0,0,0,0]
   this.padMask=0;this.blocked=false;this.padActive=false
   this.orbit=0;this.tilt=0;this.rear=false
   this.drag=null;this.dragX=0;this.dragY=0
   this.source='keys';this.touch=null
   window.addEventListener('keydown',e=>{
     if(e.altKey||e.ctrlKey||e.metaKey)return
     if(controllerOnly.has(e.code))e.preventDefault()
     if(e.repeat)return
     this.wake('keys')
     this.padActive=false
     this.keys.add(e.code);command(e.code)
   })
   window.addEventListener('keyup',e=>this.keys.delete(e.code))
   window.addEventListener('blur',()=>this.clear())
   window.addEventListener('gamepadconnected',()=>{this.blocked=false})
   canvas.addEventListener('pointerdown',e=>{
     this.wake(e.pointerType==='touch'?'touch':this.source)
     if(e.button!==0||this.drag!==null)return
     this.drag=e.pointerId
     this.dragX=e.clientX;this.dragY=e.clientY
     try{canvas.setPointerCapture(e.pointerId)}catch{}
   })
   window.addEventListener('pointermove',e=>{
     if(e.pointerId!==this.drag)return
     this.orbit=angle(this.orbit+(e.clientX-this.dragX)*5.35/Math.max(180,innerWidth))
     this.tilt=clamp(this.tilt+(e.clientY-this.dragY)*3.27/Math.max(180,innerHeight),-.99,3.8)
     this.dragX=e.clientX;this.dragY=e.clientY
   })
   const release=e=>{if(e.pointerId===this.drag)this.drag=null}
   for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release)
 }
 /** Somebody used something. The page talks about what they used last. */
 wake(source){this.source=source;this.startAudio()}
 clear(){
   this.touch?.clear()
   this.keys.clear();this.padMask=0;this.drag=null;this.rear=false
   Object.assign(this.value,{gas:0,brake:0,steer:0,analog:false,analogPedals:false,handbrake:false,rewind:false})
 }
 sample(dt){
   const keys=this.keys
   const down=(a,b)=>keys.has(a)||keys.has(b)
   let gas=+down('KeyW','ArrowUp'),brake=+down('KeyS','ArrowDown')
   let steer=+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
   let analog=false,analogPedals=false,handbrake=keys.has('Space'),rear=keys.has('KeyB'),rewind=keys.has('KeyR')
   let pads=null,pad=null,look=0,pitch=0
   if(!this.blocked){
     try{pads=navigator.getGamepads?.()}catch{this.blocked=true}
   }
   if(pads)for(let i=0;i<pads.length;i++){
     if(pads[i]?.connected){pad=pads[i];break}
   }
   this.pad=pad
   if(pad){
     const x=axis(pad.axes[0]||0)
     analog=Math.abs(x)>.0001
     if(analog)steer=x
     const rt=pedal(pad.buttons[7]?.value||0),lt=pedal(pad.buttons[6]?.value||0)
     let mask=0
     for(let i=0;i<Math.min(17,pad.buttons.length);i++)if(pad.buttons[i].pressed)mask|=1<<i
     look=axis(pad.axes[2]||0,.15)
     pitch=axis(pad.axes[3]||0,.15)
     const first=mask&~this.padMask
     if(!this.padActive&&(analog||mask||rt>.02||lt>.02||look||pitch)){
       this.padActive=true;this.wake('pad')
     }
     if(first)for(let b=0;b<17;b++)if(first&(1<<b)&&!this.onPad?.(b)&&buttons[b])this.command(buttons[b])
     for(let i=0;i<4;i++)this.axes[i]=axis(pad.axes[i]||0,.12)
     this.padMask=mask
     rear||=!!(mask&1<<11);handbrake||=!!(mask&1);rewind||=!!(mask&8)
     // Returning the stick to centre must not turn a trigger into a key.
     analog||=this.padActive&&!steer
     analogPedals=!gas&&!brake&&this.padActive
     gas=Math.max(gas,rt)
     brake=Math.max(brake,lt)
   }else{
     this.padMask=0;this.padActive=false;if(this.source==='pad')this.source='keys'
   }
   if(this.drag===null){
     this.orbit=damp(this.orbit,look*2.56,look?9.5:6.8,dt)
     this.tilt=damp(this.tilt,Math.max(-.94,pitch*2.62),7.8,dt)
     if(Math.abs(this.orbit)<.0008)this.orbit=0
     if(Math.abs(this.tilt)<.001)this.tilt=0
   }
   this.rear=rear
   Object.assign(this.value,{gas,brake,steer,analog,analogPedals,handbrake,rewind})
   this.touch?.sample(this.value,dt)
   return this.value
 }
}
