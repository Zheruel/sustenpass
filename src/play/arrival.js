import {STATIONS} from '../route.js'
import {clock} from './hud.js'
import {chapterAt} from './chapters.js'

const el=id=>document.getElementById(id)
const kbd=t=>t?'<kbd>'+t+'</kbd>':''
/** Getting somewhere. The finish fades out, the car stands at the end of the
 * road, and the view does the talking. Any pedal ends it. */
export class Arrival{
  constructor(game){this.g=game;this.node=el('arrival');this.data=null;this.node.onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k)this.act(k)}}
  get active(){return !!this.data}
  begin(e){this.data=e;this.t=0;this.parked=false;this.ready=0;this.shown=false}
  /** Runs with the drawn frames. Fades, moves the car, shows the words. */
  frame(dt){
    if(!this.data)return
    const {g,data}=this,veil=el('veil');this.t+=dt
    if(!this.parked){
      if(this.t>.7&&!this.dim){this.dim=true;veil.classList.add('dusk')}
      if(this.t>1.75)this.park()
      return
    }
    if(this.t>2.9&&!this.shown){this.shown=true;this.draw();this.node.classList.add('on')}
    // A foot still on the pedal from the finish does not count.
    const k=g.controls,busy=k.gas>.08||k.brake>.08||Math.abs(k.steer)>.15||k.handbrake
    this.ready=busy?(this.ready>.35?this.ready:0):this.ready+dt
    if(busy&&this.ready>.35)this.leave()
  }
  park(){
    const {g,data}=this,{c}=g,dir=data.dir
    this.parked=true;this.dim=false
    c.reset(dir>0?16038:STATIONS[0]+4,dir,0,dir*2.05)
    g.rig.cut(c);g.tape.cut();g.stage.u.exposure.value=1;g.session.moved(c);g.rhythm.fresh();g.day.place(c.s,-1)
    g.wander.start(dir>0?'pass':'home',.3);el('veil').classList.remove('dusk')
  }
  /** While parked, the car stays put until the driver means it. */
  get holds(){return this.parked}
  leave(){
    if(!this.data)return
    this.data=null;this.parked=this.dim=false;this.node.classList.remove('on');el('veil').classList.remove('dusk');this.g.wander.stop();this.g.quiet=0
  }
  act(k){
    const {g}=this,{data}=this
    if(!data||!this.parked)return false
    if(k==='film')g.open('film',{from:data.t0})
    else if(k==='photo')g.open('photo')
    else{this.leave();g.jump(data.dir>0?16490:STATIONS[0],-data.dir);g.veil()}
    return true
  }
  key(code){return this.act({KeyF:'film',KeyX:'photo',KeyU:'turn',KeyT:'turn',Enter:'turn'}[code])}
  pad(b){return !!this.data&&this.act({15:'film',3:'photo',13:'turn',0:'turn'}[b])}
  hide(on){this.node.classList.toggle('on',!on&&this.shown&&!!this.data)}
  draw(){
    const {g,data}=this,up=data.dir>0,f=data.full,rows=[]
    const from=data.whole?'the whole road':'from '+(chapterAt(data.from)?.name||(up?'the valley':'the pass'))
    if(data.drove){
      rows.push(`<p><b>${clock(data.time,1)}</b> &nbsp;${from}</p>`)
      if(f?.old)rows.push(`<p>${f.best?(f.old-f.time).toFixed(1)+' s quicker than ever':(f.time-f.old).toFixed(1)+' s off your best'}</p>`)
      if(!data.touches)rows.push('<p>Not one touch</p>')
    }
    const pad=g.inputs.padActive,k=g.inputs.source==='touch'?['','','']:pad?['→','Y','↓']:['F','X','U']
    this.node.innerHTML=`<h2>${up?'Sustenpass':'Gadmen'}</h2><h3>${up?'2224 m':'1205 m, back in the valley'}</h3>${rows.join('')}
      <nav><button data-k="turn">${kbd(k[2])}${up?'Drive down':'Drive up'}</button><button data-k="film">${kbd(k[0])}Watch the drive</button><button data-k="photo">${kbd(k[1])}Take a photo</button></nav>`
  }
}
