import {Traces} from './traces.js'
import {DT,RF,RR} from '../dynamics.js'
import {STATIONS,SUMMIT,clamp,mix,smooth} from '../route.js'
import {binary} from '../assets.js'
import {store} from './store.js'
import {Session,KNOWN} from './session.js'
import {Tape} from './tape.js'
import {Rig,Hands} from './camera.js'
import {Hud,clock} from './hud.js'
import {Guide} from './guide.js'
import {Rumble} from './rumble.js'
import {Book} from './book.js'
import {Film} from './film.js'
import {Photo} from './photo.js'
import {Hearing} from './hearing.js'
import {Touch} from './touch.js'
import {Wander} from './wander.js'
import {Arrival} from './arrival.js'
import {Garage,SHARK} from './garage.js'
import {Rhythm} from './rhythm.js'
import {Jingle} from './jingle.js'
import {Folk} from './folk.js'
import {CHAPTERS,gate,nextChapter} from './chapters.js'

const PARKED={gas:0,brake:0,steer:0,handbrake:false}
const VIEWS=['Chase','Bonnet','Cockpit']
export const LINE=['Off','In new bends','Always']
export const SOUND=['Full','Quiet','Off']
export const ASSIST=['Off','Sport','Road']
export const DAMAGE=['Off','To look at','Real']
const marks=['Gadmen','Steingletscher','Upper hairpins','Sustenpass']
/** Unpack the best line and the calm speeds. */
export function readPace(pace,end){
  const raw=new Int16Array(pace),N=end+1,line=new Float32Array(N),up=new Float32Array(N),down=new Float32Array(N)
  for(let i=0;i<N;i++){line[i]=raw[i*3]/8000;up[i]=raw[i*3+1]/300;down[i]=raw[i*3+2]/300}
  return {line,speed:{1:up,[-1]:down}}
}
export const loadPace=async road=>readPace(await binary('pace'),road.end)
function curvature(road,line){
  // The line's own curvature, for the bend table. Same five-metre window as the tool.
  const N=line.length,x=new Float64Array(N),z=new Float64Array(N),k=new Float32Array(N),p={},w=5
  for(let s=0;s<N;s++){road.position(s,line[s],0,p);x[s]=p.x;z[s]=p.z}
  for(let s=0;s<N;s++){
    const m=clamp(s,w,N-1-w),ux=x[m]-x[m-w],uz=z[m]-z[m-w],vx=x[m+w]-x[m],vz=z[m+w]-z[m]
    k[s]=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)/((Math.hypot(ux,uz)+Math.hypot(vx,vz))/2)
  }
  return k
}
export class Game{
  constructor({stage,road,c,pilot,car,audio,inputs,data,pace}){
    Object.assign(this,{stage,road,c,pilot,car,audio,inputs,store});this.line=pace.line
    const curve=curvature(road,pace.line)
    this.plans={1:{speed:pace.speed[1],curve},[-1]:{speed:pace.speed[-1],curve}}
    c.field=stage.world;c.folk=stage.world&&new Folk(stage.world,road);if(c.folk)c.folk.walking=stage.crowd?.walking
    if(stage.fauna)stage.fauna.call=(x,z,near)=>this.hearing.whistle(x,z,near)
    this.session=new Session(road,this.plans,store,(type,e)=>this.on(type,e))
    this.rhythm=new Rhythm({road,c,session:this.session,plans:this.plans,store,say:(type,e)=>this.on(type,e)})
    this.garage=new Garage()
    this.tape=new Tape();this.tape.road=road;this.past=this.tape.actor(road);this.rew=null;this.slow=0
    this.rig=new Rig(stage,road);this.hud=new Hud(road)
    this.guide=new Guide(stage,road,pace.line,this.plans)
    this.rumble=new Rumble();this.hearing=new Hearing(this);this.jingle=new Jingle(audio)
    this.shown=Object.create(c);this.shown.axleMotion=new Float64Array(4)
    this.cabin=Object.create(this.shown);this.seen=this.shown
    this.state='drive';this.mode=0;this.pilotOn=false;this.info=false
    this.options={line:0,display:0,assist:1,manual:false,view:0,...store.get('options',{})}
    delete this.options.upscale;delete this.options.smooth
    // The car drives differently since version 3: everyone starts in Sport.
    if(this.options.car!==3)Object.assign(this.options,{car:3,assist:1})
    // What only the older versions knew.
    for(const k of ['auto','guide','ghost','score','jingle','life','real'])delete this.options[k]
    c.assist=clamp(this.options.assist|0,0,2);c.auto=!this.options.manual;c.damage.on=clamp(this.options.damage??2,0,2);c.damage.clock=()=>this.session.now;this.tape.damage=c.damage;stage.wreck?.watch(c.edges);this.traces=new Traces(this);this.mode=clamp(this.options.view|0,0,2)
    this.display();this.hearing.loud=[1,.35,0][this.options.sound|0]??1
    this.guideDir=0;this.advice=null;this.rest=0;this.controls=inputs.value
    this.hands=new Hands();this.wander=new Wander(this);this.arrival=new Arrival(this);this.quiet=0;this.opening=false;this.begun=0
    this.lessons={told:store.get('lessons',{}),next:0}
    this.film=new Film(this,data);this.photo=new Photo(this);this.book=new Book(this)
    this.wear();this.moodNow='morning';this.mood(this.garage.light,.8)
    inputs.onPad=button=>this.padButton(button);this.touch=inputs.touch=new Touch(this)
  }
  get paused(){return this.state!=='drive'}
  /** Moments when a change of sharpness goes unseen. */
  get calm(){return this.state==='book'||this.state==='drive'&&(Math.abs(this.c.u)<.3||this.c.shelter>14)}
  get winding(){return !!this.rew}
  /** How fast the world runs. After a rewind it starts gently. */
  get pace(){return this.slow>0?mix(1,.3,smooth(0,.75,this.slow)):1}
  remember(){
    const {c}=this
    Object.assign(this.options,{assist:c.assist,manual:!c.auto,view:this.mode,damage:c.damage.on});store.set('options',this.options)
  }
  display(){document.body.classList.toggle('bare',this.options.display===2)}
  veil(){
    const v=document.getElementById('veil')
    v.classList.add('down');requestAnimationFrame(()=>requestAnimationFrame(()=>v.classList.remove('down')))
  }
  /** Colours, wheels and plate from the garage. */
  wear(){
    const {car,garage:{paint,rims,plate}}=this
    car.paint?.(paint!==SHARK?paint:undefined);car.rims?.(rims||undefined);car.plate?.(plate||undefined)
  }
  mood(name,seconds=0){
    if(!this.stage.mood||name===this.moodNow)return
    this.moodNow=name
    Promise.resolve(this.stage.mood(name,seconds)).catch(()=>{
      if(this.moodNow!==name)return
      this.moodNow='morning'
      this.garage.put('light','morning')
      this.stage.mood('morning',.8)
      this.hud.say('Could not load this light. Using daylight.',3200)
    })
  }
  /** Put the car somewhere. Everything that remembers a path is told. */
  jump(s,dir=1,velocity=0,lateral=dir*1.48){
    this.arrival.leave();this.awake(true)
    this.c.reset(s,dir,velocity,lateral);this.c.damage.clear();if(this.lasting)this.c.edges.keep();else this.c.edges.mend()
    this.landed();this.session.moved(this.c);this.rhythm.fresh()
  }
  /** One more run: old damage beside the road is repaired. */
  lap(){if(this.lasting)this.c.edges.older()}
  landed(){
    this.heading=undefined;this.rew=null;this.redone=null;this.mapTill=performance.now()+5000
    this.rig.cut(this.c);this.tape.cut();this.hearing.hush();this.stage.u.exposure.value=1
  }
  /** The first thing anyone sees. Once per visit. */
  intro(){
    this.opening=true;this.c.reset(300,1,0,2.05);this.session.moved(this.c);this.rhythm.fresh();this.wander.start('gadmen',.34);this.film.director.land.step(60)
    this.askToDrive()
  }
  /** The loading title becomes the title: one word that moves and grows. */
  reveal(){
    const load=document.getElementById('load'),small=load.querySelector('b'),title=document.getElementById('title'),big=title.querySelector('b')
    if(this.opening){
      title.classList.add('on')
      const a=small.getBoundingClientRect(),b=big.getBoundingClientRect(),k=parseFloat(getComputedStyle(small).fontSize)/parseFloat(getComputedStyle(big).fontSize)
      const x=a.left-b.left,y=(a.top+a.bottom-b.top-b.bottom)/2
      small.style.visibility='hidden'
      big.animate?.([{transform:`translate(${x}px,${y}px) scale(${k})`},{transform:'none'}],{duration:1500,easing:'cubic-bezier(.6,0,.15,1)'})
    }
    load.classList.add('done')
  }
  askToDrive(){
    // Inside another page the keys arrive only after a click.
    const away=!document.hasFocus()&&window.top!==window,p=document.querySelector('#title p')
    const text=this.inputs.source==='touch'?'Touch to drive':this.inputs.padActive?'<kbd>RT</kbd> to drive':away?'Click to begin':'<kbd>W</kbd> or <kbd>↑</kbd> to drive'
    if(text!==this.asked)p.innerHTML=this.asked=text
  }
  /** Somebody is here. Give the camera back at once. */
  awake(now=false){
    this.quiet=0
    if(this.wander.active){
      this.wander.stop();if(now)this.wander.blend=0
      if(!this.arrival.active)this.lastWander=performance.now()
    }
    if(this.opening){
      // The engine starts here. The road is quiet until this moment.
      this.opening=false;this.begun=performance.now();document.getElementById('title').classList.remove('on');this.hint()}
  }
  /** Roll into a stretch as if already on the way. */
  attempt(chapter,dir){
    const at=gate(chapter,dir),from=clamp(at-dir*135,4,this.road.end-4),v=this.plans[dir].speed
    let slow=60;for(let s=from;(at-s)*dir>0;s+=dir)slow=Math.min(slow,v[s|0])
    this.lap();this.jump(from,dir,Math.min(slow*1.04,v[from|0]*1.06),clamp(this.line[from|0],-1.4,1.4))
    this.veil();this.pilotOn=true;this.rolling=true;this.lastRun={chapter,dir}
    this.hud.say(chapter.name,2600)
  }
  /** The stretch the car is on, or the last one, from its beginning. */
  again(){
    const run=this.session.run||this.lastRun,dir=this.c.direction
    this.attempt(run?.chapter||nextChapter(this.c.s,dir)||CHAPTERS[dir>0?10:0],run?.dir||dir)
  }
  /** From one end of the road, standing. */
  fullRoad(dir=1){
    this.pilotOn=false;this.lap();this.jump(dir>0?STATIONS[0]:16490,dir);this.veil()
    this.hud.say(dir>0?'Gadmen to Sustenpass':'Sustenpass to Gadmen',3600)
  }
  /** As on the first day. The car stays where it is. */
  forget(){
    const {session:s,rhythm:r}=this
    Object.assign(s,{records:{},full:{},places:[],able:false,skill:0});for(const d of [1,-1])s.known[d].fill(0)
    r.best={speed:0};this.traces.clear();this.garage.clear();this.wear();this.mood(this.garage.light,.8)
    this.guideDir=0;this.lessons.told={};this.basic=null;this.remember()
  }
  cycle(name,list){
    this.options[name]=(this.options[name]+1)%list.length;this.remember()
    return list[this.options[name]]
  }
  open(state,arg){
    if(this.state===state)return
    if(this.rew)this.resume()
    this[this.state]?.close?.()
    this.state=state;this.inputs.clear();this.hearing.hush()
    this.away=state!=='drive'||this.wander.active;document.getElementById('overlay').classList.toggle('away',this.away)
    this.arrival.hide(state!=='drive')
    if(state==='drive'){this.rest=0;if(this.arrival.active)this.wander.fresh=true}
    else this[state].open(arg)
  }
  padButton(b){
    if(this.state==='drive')return this.arrival.pad(b)
    return this[this.state].pad?.(b)??true
  }
  handle(code){
    const {c,hud}=this
    if(this.state!=='drive'){
      if(this[this.state].key?.(code))return
      if(this.state!=='book'||!/^(Digit[1-4]|Key[UN])$/.test(code))return
      this.open('drive')
    }
    if(this.arrival.active){if(this.arrival.key(code)||/^(Key[WASDR]|Arrow|Space|Shift)/.test(code))return}
    else this.awake()
    if(/^Digit[1-4]$/.test(code)){
      const i=+code.at(-1)-1
      this.jump(STATIONS[i]);this.veil();hud.say(marks[i]+' &nbsp;'+Math.round(c.y)+' m')
    }else if(code==='KeyC'){
      this.mode=(this.mode+1)%3;this.remember();hud.say(VIEWS[this.mode],1100)
    }else if(code==='KeyP'){
      this.pilotOn=!this.pilotOn;this.rolling=false
      hud.say(this.pilotOn?'Autopilot':'You are driving')
    }else if(code==='KeyN')this.again()
    else if(code==='KeyM'){
      c.auto=!c.auto;this.remember();c.paddle=0;hud.say(c.auto?'Automatic':'Manual &nbsp;Q and E')
    }else if(code==='KeyQ'||code==='KeyE'){
      const up=code==='KeyE'
      this.pilotOn=false;c.pull(up)
    }else if(code==='Backspace')this.recover()
    // Shorter than a frame is still a tap.
    else if(code==='KeyR'){if(!this.rew)this.rewind()}
    else if(code==='KeyU'){
      this.jump(c.s,-c.direction);this.veil();hud.say(c.direction>0?'Towards Sustenpass':'Towards Gadmen')
    }else if(code==='KeyF')this.open('film')
    else if(code==='KeyX')this.open('photo')
    else if(code==='Escape'||code==='Tab')this.open('book')
    else if(code==='KeyH'){this.info=!this.info;this.hint()}
  }
  /** Back on the tarmac, where the car is now. */
  recover(){
    const {c}=this
    // Past an end of the road there is only one way to go.
    const end=this.road.end,to=clamp(c.s,8,end-8);c.reset(to,to===c.s?c.direction:to<99?1:-1);c.damage.clear();this.landed();this.veil();this.session.recovered(c);this.rhythm.floor=this.session.now
  }
  /** Rewind. Held, the tape runs backwards. A tap goes back to where the last
   * bend began, at once, for another try. */
  rewind(){
    const {tape,rhythm}=this,end=tape.end,from=Math.max(tape.joined(end-rhythm.memory),rhythm.floor)
    if(!tape.count||end-from<.4){if(!this.fell){this.fell=true;this.recover()}return}
    this.rew={end,from,t:end,held:0,tick:0};this.pilotOn=false;this.hearing.hush();document.body.classList.add('winding');this.jingle.play('back')
    store.set('met.back',1)
  }
  /** Where the last bend began, as a moment on the tape. */
  bendStart(){
    const {tape,session,c,rew:r}=this,dir=c.direction,now=session.next
    // The bend the car is in, or the one it has just left.
    let b=now&&(c.s-now.entry)*dir>-4?now:null
    if(!b)for(const q of session.bends[dir])if((c.s-q.apex)*dir>0&&(c.s-q.exit)*dir<170)b=q
    const back=t=>{for(let q=r.end;q>r.from;q-=.1)if((t-this.read(q,'s'))*dir>=0)return q;return null}
    // With a moment to breathe before the brakes.
    const t=b&&back(b.brake-dir*(14+.8*b.peak))
    if(t&&r.end-t>1.2){const to=(c.s-b.exit)*dir<0?c.s:b.exit;this.redo={dir,bend:b,to,time:(to-b.apex)*dir>4?this.through(b,dir,r.end,to):null};return t}
    this.redo=null;return Math.max(r.from,r.end-4)
  }
  read(t,name){const {tape}=this;return tape.value(Math.max(0,tape.find(t)),name)}
  /** Seconds from the brakes to the exit of a bend, or as far as it went. */
  through(b,dir,end,to=b.exit){
    const {tape}=this,past=s=>{let i=tape.find(end);const id=tape.value(i,'cut');if((tape.value(i,'s')-s)*dir<0)return null;while(i>0&&tape.value(i,'cut')===id&&(tape.value(i,'s')-s)*dir>0)i--;const p=tape.value(i,'s'),q=tape.value(i+1,'s'),a=tape.clock[tape.slot(i)],z=tape.clock[tape.slot(i+1)];return a+(z-a)*clamp((s-p)/((q-p)||1),0,1)}
    const a=past(b.brake),z=past(to-dir);return a===null||z===null?null:z-a
  }
  winder(dt,held){
    const r=this.rew;r.held+=dt
    if(!held&&r.held<.26&&!r.to){r.to=this.bendStart();r.pace=Math.max(4,(r.end-r.to)/.75)}
    if(r.to)r.t=Math.max(r.to,r.t-dt*r.pace*(.35+.65*smooth(0,1.5,r.t-r.to)))
    else r.t=Math.max(r.from,r.t-dt*mix(1.1,3.4,smooth(.1,1.4,r.held)))
    // It only ever runs backwards, so what broke can heal on the way.
    this.c.damage.back(r.t);this.c.edges.back(r.t)
    if((r.tick+=dt)>.3){r.tick=0;this.jingle.play('back')}
    if(r.to?r.t<=r.to+.02:!held&&(r.end-r.t>=.8||r.t<=r.from))this.resume()
  }
  resume(){
    const {rew:r,tape,c,past}=this;this.rew=null;document.body.classList.remove('winding')
    tape.read(r.t,past);c.restore(past);c.damage.back(r.t);c.edges.back(r.t);tape.back(r.t);this.stage.fx.skids.back(r.t);this.rhythm.back(r.t);this.rest=0;this.slow=.6;this.heading=undefined
    this.redone=r.to&&this.redo||null
    // Still in trouble at the far end of the memory: a hand up.
    if(r.t<=r.from+.01&&Math.abs(c.u)<2&&(c.away||c.contact||past.contact||c.flipped)){c.reset(c.s,c.direction);c.damage.clear()}
  }
  hint(){
    const pad=this.inputs?.padActive,k=t=>'<kbd>'+t+'</kbd> '
    const row=list=>list.map(([a,b])=>k(a)+b).join(' &nbsp; ')
    // The very first time: how to drive, one thing at a time. See basics().
    if(!store.get('met.car')&&!this.info||this.inputs.source==='touch')return
    let help=pad?row([['A','Handbrake'],['Y','Rewind'],['Menu','Menu']]):row([['Space','Handbrake'],['R','Rewind'],['Tab','Menu'],['H','All keys']])
    if(this.info)help+=pad?
      '<br>'+row([['LB RB','Shift'],['View','Gearbox'],['X','Camera'],['RS','Look back']])+'<br>'+row([['↑','This stretch again'],['↓','Turn round'],['→','Film'],['←','Photo']]):
      '<br>'+row([['Q E','Shift'],['M','Gearbox'],['C','Camera'],['B','Look back'],['U','Turn round'],['Backspace','Back on the road']])+
      '<br>'+row([['N','This stretch again'],['F','Film'],['X','Photo'],['P','Autopilot'],['1–4','Along the road']])
    this.hud.help(help,this.info?1e9:5000)
  }
  /** Go, steer, brake, then handbrake and rewind. Each appears when it is
   * needed and leaves for good once it has been done. */
  basics(c,dt){
    if(this.info)return
    const b=this.basic||=Object.fromEntries(['go','brake','steer','drift','back'].map(n=>[n,store.get('met.'+n)||store.get('met.car')&&/go|brake|steer/.test(n)?9:0])),k=this.controls,u=Math.abs(c.u),dir=c.direction,own=!this.pilotOn&&!this.wander.active&&!this.opening&&!this.rew
    if(!own||performance.now()<this.hud.noticeEnd)return this.showBasic('')
    let near=0;for(let t=.5;t<2.6;t+=.3)near=Math.max(near,Math.abs(this.plans[dir].curve[clamp(Math.round(c.s+dir*(u*t+3)),0,this.road.end)]))
    const bend=near>.0055&&u>5,edge=c.path.width-Math.abs(c.lateral)<1.25&&u>4&&!c.away,fast=this.advice&&this.advice.strength>.3&&this.advice.over>.94
    // Whoever is already pressing it need not be told.
    if(k.gas>.1)b.go+=u>1.5?1:dt
    if(Math.abs(k.steer)>.12&&u>4)b.steer+=dt*(bend||edge?1:.35)
    if(k.brake>.1&&u>4)b.brake+=dt
    if(k.handbrake&&u>7)b.drift+=dt
    if(c.impact>6&&!(this.ouch>this.session.now-25)&&(this.ouches=(this.ouches||0)+1)<4)this.ouch=this.session.now
    if(store.get('met.back'))b.back=9
    const least={go:.5,steer:.9,brake:.55,drift:.25,back:1},ok=n=>b[n]>least[n]
    if(ok('drift')&&!store.get('met.drift'))store.set('met.drift',1)
    if(ok('go')&&ok('steer')&&!store.get('met.car')&&(ok('brake')||this.session.now>60))store.set('met.car',1)
    // A hint stays at least a moment, or until it has been answered.
    const now=this.session.now,tight=near>.016&&u>12&&u<48
    let want=!ok('go')?'go':!ok('back')&&this.ouch!==undefined&&now-this.ouch<4?'back':!ok('brake')&&fast?'brake':!ok('steer')&&(bend||edge)?'steer':!ok('drift')&&ok('steer')&&tight&&c.s>700?'drift':''
    // Asked three times is enough for what nobody has to do.
    const n=this.asks||={};if(want&&want!==this.basicNow&&/drift|back/.test(want)&&(n[want]=(n[want]||0)+1)>3)want=''
    if(want&&want!==this.basicNow)this.basicTill=now+(want==='drift'?2.4:1.6)
    this.showBasic(want||(this.basicNow&&!ok(this.basicNow)&&now<this.basicTill?this.basicNow:''))
  }
  showBasic(id){
    if(id===this.basicNow&&this.inputs.source===this.basicFor){if(id)this.hud.hintEnd=performance.now()+400;return}
    this.basicNow=id;this.basicFor=this.inputs.source
    if(!id){if(!this.info)this.hud.hintEnd=0;return}
    if(this.inputs.source==='touch')return this.hud.help({go:'Hold the right side to go',brake:'Hold Brake',steer:'Slide your left thumb to steer',drift:'Tight bend: tap Handbrake',back:'Tap Rewind: that bend again'}[id],400)
    const [keys,pad,text]={go:[['W','↑'],['RT'],'Go'],brake:[['S','↓'],['LT'],'Brake'],steer:[['A D','← →'],['Left stick'],'Steer'],drift:[['Space'],['A'],'Handbrake, for tight bends'],back:[['R'],['Y'],'Tap: that bend again. &nbsp;Hold: rewind']}[id]
    this.hud.help((this.inputs.padActive?pad:keys).map(k=>'<kbd>'+k+'</kbd>').join(' or ')+' &nbsp;'+text,400)
  }
  /** Once per frame, before physics. */
  input(dt){
    this.controls=this.inputs.sample(dt)
    const k=this.controls,touched=this.touch.fingers.size>0,busy=touched||k.gas>.05||k.brake>.05||Math.abs(k.steer)>.08||k.handbrake
    if(this.state==='drive'&&!this.arrival.active){
      if(busy||this.pilotOn||Math.abs(this.c.u)>.3||this.inputs.drag!==null||Math.abs(this.inputs.orbit)>.01)this.awake()
      else if(!this.wander.active&&(this.quiet+=dt)>45)this.wander.start(null)
      if(this.opening)this.askToDrive()
      if(this.rew)this.winder(dt,k.rewind)
      else if(k.rewind&&!this.opening&&!this.wander.active)this.rewind()
      if(!k.rewind)this.fell=false
      if(this.slow>0)this.slow=Math.max(0,this.slow-dt)
    }
    if(this.pilotOn&&this.state==='drive'&&(k.gas>.1||k.brake>.1||Math.abs(k.steer)>.1||k.handbrake)){
      this.pilotOn=false
      if(!this.rolling)this.hud.say('You are driving',1100)
      this.rolling=false
    }
  }
  advance(dt){
    if(this.state!=='drive'||this.rew)return
    const {c,rhythm}=this,time=c.time
    c.step(this.arrival.holds?PARKED:this.pilotOn?this.pilot.command(c):this.controls,dt)
    // The road ends reset the car on their own.
    if(c.time<time){this.landed();this.session.moved(c);rhythm.fresh()}
    // Nobody has to know the key to get out of a hole.
    this.jam=this.controls.gas>.3&&Math.abs(c.u)<1.6&&!this.arrival.holds&&!this.opening?(this.jam||0)+dt:0
    // On its roof or its side it will not get up again.
    this.over=c.flipped&&Math.hypot(c.u,c.v)<2?(this.over||0)+dt:0;if(this.over>2.2){this.over=0;this.recover()}
    // Out there and getting nowhere is a hole too.
    // Slow, on the gas and no nearer to the road: that is not a trip to the meadow.
    const v=Math.hypot(c.u,c.v),off=Math.abs(c.lateral);if(!c.away||off<this.offBest-5)this.offBest=off
    const rate=v<3?1.3:v<7?1:v<9.5&&off>this.offBest-1?.7:-2
    this.lostFor=c.away?Math.max(0,(this.lostFor||0)+(this.controls.gas>.3?rate:-2)*dt):0
    if(this.jam>5.5||this.lostFor>8){this.jam=this.lostFor=0;this.recover()}
    this.session.step(c,dt,!this.pilotOn)
    rhythm.step(dt,this.pilotOn||this.arrival.holds||this.wander.active&&this.opening)
    this.tape.push(c,this.session.now)
    if(this.redone)this.compare()
  }
  /** The bend that was wound back, driven again: how much quicker? */
  compare(){
    const {c,redone:r}=this;if(c.direction!==r.dir||(c.s-r.to)*r.dir>150){this.redone=null;return}
    if((c.s-r.to)*r.dir<2)return
    this.redone=null;const now=this.through(r.bend,r.dir,this.tape.end,r.to);if(r.time===null||now===null)return
    const d=r.time-now;if(Math.abs(d)<8)this.hud.say(d>.004?`<b>${d.toFixed(2)} s</b> quicker than before`:`<b>${(-d).toFixed(2)} s</b> slower than before`,3000)
  }
  /** From the session and the rhythm: everything worth a word or a sound. */
  on(type,e){
    const {hud,jingle:J}=this
    if(type==='bend'){if(e.known!==this.lastKnown||e.learned)this.guideDir=0;this.lastKnown=e.known}
    else if(type==='chapter'){
      this.lastRun={chapter:e.chapter,dir:e.dir};const diff=e.old===undefined?null:e.time-e.old
      // Nobody out for a slow drive is told how slow it was.
      if(diff!==null&&diff>e.old*.08)return
      hud.tell(`${e.chapter.name} &nbsp;<b>${clock(e.time)}</b>${diff===null?'':diff<=0?` &nbsp;${(-diff).toFixed(1)} s quicker than ever`:` &nbsp;${diff.toFixed(1)} s off your best`}`);if(e.old&&e.best)J.play('best')
    }else if(type==='best'){
      // A first evening is full of records. Only the ones worth a word.
      const told=this.toldAt||={};if(!e.old||e.value<e.old*1.03||this.session.now<(told[e.kind]??-1e9)+120)return
      told[e.kind]=this.session.now
      hud.tell(`<b>${e.value} km/h</b> &nbsp;your fastest`)
    }else if(type==='arrive')this.arrival.begin(e)
    else if(type==='place')hud.say(`<b>${e.name}</b> &nbsp;${e.text}`,7000)
  }
  /** Rare words, each once: what cannot be seen. And a hand when stuck. */
  teach(c,dt){
    const {hud,session,lessons:L}=this,now=performance.now(),pad=this.inputs.padActive,touch=this.inputs.source==='touch',key=(a,b)=>'<kbd>'+(pad?b:a)+'</kbd> '
    const tell=(id,text,life=4600)=>{
      if(L.told[id]||now<L.next||now<hud.noticeEnd)return
      L.told[id]=1;L.next=now+life+9000;store.set('lessons',L.told);hud.say(text,life)
    }
    if(this.pilotOn)return
    const u=Math.abs(c.u),easy=u>8&&store.get('met.car')
    if(!touch&&easy&&session.now>150)tell('book',key('Tab','Menu')+'Road, garage and settings')
    if(!touch&&easy&&!this.mode&&session.now>260)tell('view',key('C','X')+'Another camera')
    L.stuck=this.controls.gas>.3&&u<1.2?(L.stuck||0)+dt:0
    if(L.stuck>1.6&&now>(L.helpAt||0)){L.helpAt=now+9000;hud.say(touch?'Hold Rewind.':key('R','Y')+'Hold: rewind',4200)}
    // Far below or above the road: the short way home.
    L.far=c.away&&Math.abs(c.y-c.path.y)>16&&!c.air?(L.far||0)+dt:0
    if(L.far>2.5&&now>(L.helpAt||0)){L.helpAt=now+15000;hud.say(touch?'Hold Rewind.':pad?key('','Y')+'Hold: rewind':key('Backspace','')+'Back on the road',5200)}
    if(this.heading===undefined||u<1)this.heading=c.direction
    L.wrong=c.direction!==this.heading&&u>5&&!c.away?(L.wrong||0)+dt:0
    if(L.wrong>3){this.heading=c.direction;hud.say((c.direction>0?'You are going up now. ':'You are going down now. ')+(touch?'':key('U','↓')+'Turn round'),4200)}
  }
  /** Guidance and light, once per drawn frame. */
  follow(c,dt){
    const {session,options}=this,dir=c.direction,awake=!this.pilotOn&&c.u>2&&!c.away
    if(this.guideDir!==dir){
      this.guideDir=dir
      if(options.line)this.guide.plan(dir,session.bends[dir],b=>options.line===2?1:1-session.knowledge(dir,b.id)*(session.knowledge(dir,b.id)>.99?1:.9))
    }
    this.guide.update(c,dt,options.line&&awake?1:0)
    const b=session.next;this.advice=null
    if(b&&awake&&b.v<31){
      const lead=(b.brake-c.s)*dir/Math.max(4,c.u),gone=(c.s-b.apex)*dir
      // Nobody needs a warning for a bend that is faster than they are.
      const strength=(1-session.knowledge(dir,b.id))*smooth(3.1,2.1,lead)*(1-smooth(-6,8,gone))*smooth(.86,1.06,c.u/b.v)
      this.advice={bend:b,strength,over:gone>0?0:c.u/1.12/Math.max(1,this.plans[dir].speed[clamp(Math.round(c.s+dir*(2+c.u*.3)),0,this.road.end)])}
    }
    this.teach(c,dt);this.basics(c,dt)
  }
  frame(dt){
    const {c,stage,shown,cabin}=this,now=performance.now()
    this.touch.show(this.state==='drive'&&this.inputs.source==='touch'&&!this.arrival.active)
    if(this.state==='film'||this.state==='photo')return this[this.state].frame(dt,now)
    const live=this.state==='drive',rew=this.rew
    // Physics runs in fixed steps. Draw the car where it is now, not where
    // the last step left it, or its motion shimmers against the display.
    const h=live&&!rew?this.rest:0,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
    const vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v
    shown.x=c.x+vx*h;shown.z=c.z+vz*h;shown.y=c.y+c.vy*h
    shown.yaw=c.yaw+c.r*h;shown.time=c.time+h;shown.travel=c.travel+Math.abs(c.u)*h
    // Between physics steps the tread and spokes must keep turning with
    // the body, even when only one wheel locks or runs backwards.
    for(let i=0;i<4;i++)shown.axleMotion[i]=c.axleMotion[i]+h*c.axleSpeeds[i]/(i<2?RF:RR)
    // The body rocks once as the engine catches.
    const since=(now-this.begun)/1000
    if(since<1.2)shown.roll=c.roll+.0085*Math.sin(since*31)*Math.exp(-since*5);else if(this.begun){this.begun=0;delete shown.roll}
    if(rew)this.tape.read(rew.t,this.past)
    const body=this.seen=rew?this.past:shown
    if(live)this.arrival.frame(dt)
    const wander=this.wander.active,step=live?dt*this.pace:0
    if(wander)this.wander.frame(body,step)
    else{this.rig.update(body,step,this.mode,this.inputs,this.options.steady);this.wander.settle(body,step)}
    if(live&&wander!==this.away){this.away=wander;document.getElementById('overlay').classList.toggle('away',wander)}
    this.hearing.update(rew?this.past:c,wander?0:this.mode,dt,!live||document.hidden||this.opening,{flow:this.session.feel})
    if(live&&!rew)this.follow(shown,step)
    if(this.state==='book'&&this.book.tab===1)this.book.camera(shown,dt)
    const hands=rew?this.past:cabin;if(!rew)cabin.steer=this.hands.to(c.steer,live?dt:0)
    stage.view=wander||this.inputs.rear?0:this.mode
    this.car.update(stage.view===2?hands:body,stage.view)
    stage.fx.skids.now=this.session.now
    stage.render(body,step)
    this.hud.frame(this,now,dt)
    if(live)this.rumble.update(c,this.inputs.padActive?this.inputs.pad:null,now,true)
  }
}
export {DT,KNOWN,SUMMIT}
