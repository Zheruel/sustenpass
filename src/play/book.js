import {clamp} from '../route.js'
import {CHAPTERS,key} from './chapters.js'
import {CHOICES} from './garage.js'
import {LINE,ASSIST,SOUND,DAMAGE} from './game.js'
import {clock,DISPLAY} from './hud.js'
import {store} from './store.js'

const UPSCALE=['Auto','Quality','Off']
const TABS=['Road','Garage','Settings']
/** The pause. The road with your best times, the garage and the settings, on
 * the left; the car stays in the picture. One list of buttons per page, so
 * keys, pad, mouse and touch all work the same. */
export class Book{
  constructor(g){this.g=g;this.dir=1;this.focus=0;this.tab=0;this.spots=[];this.list=[]}
  open(tab=0){
    this.dir=this.g.c.direction;this.g.hud.say('',0);this.sure=false;this.tab=tab
    document.body.classList.add('menu');this.draw();this.select(0)
  }
  close(){this.resize?.disconnect();this.ui?.remove();this.ui=null;document.body.classList.remove('menu','garage');this.look(false)}
  /** In the garage the car stands on the right and turns slowly. */
  look(on){
    const {g}=this
    if(on){
      if(!this.held){
        this.held=[g.mode,g.inputs.orbit,g.inputs.tilt];g.inputs.orbit=g.inputs.tilt=0;this.sway=0
        // Nothing that was flying stays in the picture.
        g.stage.fx?.clear?.()
      }
      g.mode=0
    }
    else if(this.held){g.stage.camera.clearViewOffset();[g.mode]=this.held;g.inputs.orbit=g.inputs.tilt=0;this.held=null}
  }
  /** The whole car in the free part of the picture, seen from the road. */
  camera(c,dt){
    const {g}=this,cam=g.stage.camera,road=g.road,world=g.stage.world
    this.sway+=dt
    const D=8,p=road.locate(c.x,c.z,c.s,this.at||={}),on=Math.abs(p.lateral)<p.width+1.5
    // From the side with more room, a little to and fro.
    const room=(on&&p.lateral>0?-1:1)*(Math.cos(c.yaw-p.h)<0?-1:1),a=c.yaw+room*(.52+.2*Math.sin(this.sway*.32))+g.inputs.orbit
    let x=c.x+Math.cos(a)*D,z=c.z+Math.sin(a)*D,floor=c.y
    if(on){
      const q=road.locate(x,z,c.s,this.to||={}),l=clamp(q.lateral,-q.width+.35,q.width-.35),along=Math.sqrt(Math.max(9,D*D-(l-p.lateral)**2))
      const way=Math.sign((x-c.x)*p.c+(z-c.z)*p.sn)||1,t=road.position(clamp(c.s+way*along,2,road.end-2),l,0,this.spot||={});x=t.x;z=t.z;floor=t.y
    }else{const y=world?.height(x,z);if(y>-1e3)floor=y}
    const narrow=innerWidth<=700
    cam.fov=clamp(2*Math.atan((narrow?2.36:5.35)/(.8*D*cam.aspect))*180/Math.PI,22,94)
    cam.near=.2
    if(narrow)cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.32,innerWidth,innerHeight)
    else cam.clearViewOffset()
    cam.position.set(x,Math.max(floor+.7,c.y+1.25+clamp(g.inputs.tilt,-.4,3)),z);cam.lookAt(c.x,c.y+.58,c.z)
    // The panel has the left half. The picture turns away from it.
    if(!narrow)cam.rotateY(Math.atan(.42*Math.tan(cam.fov*Math.PI/360)*cam.aspect))
  }
  actions(){
    const {g}=this,touch=g.inputs.source==='touch',k=t=>touch?'':`<kbd>${t}</kbd>`
    return [
      [k('Esc')+'Drive on',()=>g.open('drive')],
      ...touch?[['Turn round',()=>{g.open('drive');g.handle('KeyU')}]]:[],
      [k('F')+'Film',()=>g.open('film')],
      [k('X')+'Photo',()=>g.open('photo')]
    ]
  }
  settings(){
    const {g}=this,o=g.options,c=g.c
    return [
      ['Stability',ASSIST[c.assist],()=>{c.assist=(c.assist+2)%3;g.remember()}],
      ['Damage',DAMAGE[c.damage.on],()=>{c.damage.on=(c.damage.on+2)%3;if(!c.damage.on)c.damage.clear();g.remember()}],
      ['Gearbox',c.auto?'Automatic':'Manual',()=>{c.auto=!c.auto;g.remember()}],
      ['Line on the road',LINE[o.line],()=>{g.cycle('line',LINE);g.guideDir=0}],
      ['Map and dial',DISPLAY[o.display|0],()=>{g.cycle('display',DISPLAY);g.display()}],
      ['Camera motion',o.steady?'Reduced':'Full',()=>{o.steady=!o.steady;g.remember()}],
      ['Sound',SOUND[o.sound|0],()=>{o.sound=((o.sound|0)+1)%3;g.hearing.loud=[1,.35,0][o.sound];g.remember()}],
      ...g.stage.optics.hdr?[['Upscaling',UPSCALE[o.upscale],()=>{
        g.cycle('upscale',UPSCALE)
        g.stage.fit.upscale=o.upscale;g.stage.fit.window()
      }]]:[],
      // Only a fast screen has a choice to make.
      ...g.stage.fit.rate>99?[['Picture',o.smooth?'Smoother':'Sharper',()=>{o.smooth=!o.smooth;g.remember();g.stage.fit.prefer(o.smooth)}]]:[],
      ['Start from zero',this.sure?'Press again to erase everything':'',()=>{
        if(!this.sure){this.sure=true;return}
        this.sure=false;const keep=g.options;store.clear();g.options=keep;g.forget()
      }]
    ]
  }
  draw(){
    const {g,dir,tab}=this,act=f=>this.calls.push(f)-1;let body='';this.calls=[]
    if(tab===0){
      const {records,full}=g.session,b=g.rhythm.best,time=t=>t?clock(t):'',rows=dir>0?CHAPTERS:[...CHAPTERS].reverse()
      this.list=[null,...rows]
      const row=(e,n)=>e?`<button data-e="${n}"><span>${e.name}</span><b>${time(records[key(e.id,dir)]?.t)}</b></button>`:`<button data-e="0" class="whole"><span>The whole road</span><b>${time(full[dir>0?'u':'d']?.t)}</b></button>`
      const best=[b.speed&&`${b.speed} km/h`].filter(Boolean)
      body=`<div class="way"><button data-d="1" class="${dir>0?'on':''}">Up to the pass</button><button data-d="-1" class="${dir<0?'on':''}">Down to Gadmen</button></div>
        <div class="grade" aria-live="polite"></div><div class="rows">${this.list.map(row).join('')}</div><p class="best">${best.length?'Your best &nbsp;'+best.join(' &nbsp;·&nbsp; '):'&nbsp;'}</p>`
    }else if(tab===1){
      const w=g.garage,put=(kind,v)=>()=>{w.put(kind,v);if(kind==='light')g.mood(v,.8);else g.wear()}
      const part=(title,kind,round)=>{const now=CHOICES[kind].find(u=>u.value===w[kind]);return `<section class="${round?'dots':''}"><h3>${title}<span>${round&&now?now.name:''}</span></h3><div>${CHOICES[kind].map(u=>`<button data-a="${act(put(kind,u.value))}" class="${u===now?'on':''}" ${round?`style="--c:${u.hex}" aria-label="${u.name}" title="${u.name}"`:''}>${round?'<i></i>':u.name}</button>`).join('')}</div></section>`}
      body=part('Paint','paint',true)+part('Wheels','rims',true)+part('Plate','plate')+part('Light','light')
    }else body=`<div class="rows">${this.settings().map(a=>`<button data-a="${act(a[2])}"><span>${a[0]}</span><b>${a[1]}</b></button>`).join('')}</div>${store.saved?'':'<p class="best">This browser does not let the page remember. Everything lasts until you close it.</p>'}`
    if(!this.ui){
      this.ui=document.createElement('div');this.ui.id='book';document.getElementById('panel').append(this.ui)
      const find=e=>{const b=e.target.closest?.('button');if(b)return this.items.indexOf(b);if(e.target.tagName!=='CANVAS')return -1;const n=this.pick(e);return n<0?-1:this.items.findIndex(b=>+b.dataset.e===n)}
      this.ui.onclick=e=>{const i=find(e);if(i>=0){this.focus=i;this.press()}}
      this.ui.onfocusin=e=>{const i=find(e);if(i>=0&&i!==this.focus)this.select(i)}
      this.ui.onpointermove=e=>{if(e.pointerType==='touch')return;const i=find(e);if(i>=0&&i!==this.focus)this.select(i,false)}
    }
    this.ui.className='t'+tab;document.body.classList.toggle('garage',tab===1);this.look(tab===1)
    const at=this.ui.querySelector('.side')?.scrollTop||0
    this.ui.innerHTML=`<div class="side"><header>${TABS.map((t,i)=>`<button data-t="${i}" class="${i===tab?'on':''}">${t}</button>`).join('')}</header>${body}<footer>${this.actions().map(a=>`<button data-a="${act(a[1])}">${a[0]}</button>`).join('')}</footer></div>${tab?'':'<div class="map"><canvas></canvas><p class="about"></p></div>'}`
    this.resize?.disconnect()
    const canvas=this.ui.querySelector('canvas')
    if(canvas&&globalThis.ResizeObserver){
      this.resize=new ResizeObserver(()=>{if(canvas.isConnected)this.chart(canvas)})
      this.resize.observe(canvas)
    }
    this.ui.querySelector('.side').scrollTop=at
    const q=s=>[...this.ui.querySelectorAll(s)]
    this.items=[...q('.rows button,section button'),...q('footer button'),...q('.way button'),...q('header button')]
  }
  pick(e){
    const r=e.target.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=-1,near=40
    for(const [n,a,b] of this.spots){const d=Math.hypot(a-x,b-y);if(d<near){near=d;best=n}}
    return best
  }
  select(i,scroll=true){
    const n=this.items.length;this.focus=(i+n)%n
    this.items.forEach((b,k)=>b.classList.toggle('at',k===this.focus))
    const b=this.items[this.focus];if(scroll)b.scrollIntoView?.({block:'nearest'})
    if(this.tab===0){
      const e=b.dataset.e===undefined?undefined:this.list[+b.dataset.e];this.lit=e
      const a=e?.a??241,z=e?.b??16101,alt=s=>Math.round(this.g.road.val(s,1))
      const [from,to]=this.dir>0?[a,z]:[z,a]
      const delta=alt(to)-alt(from),length=((z-a)/1000).toFixed(2)
      const grade=length+' km   ·   '+alt(from)+' → '+alt(to)+' m   ·   '+(delta>0?'+':'')+delta+' m'
      this.ui.querySelector('.grade').textContent=grade+(e?' · '+e.about:'')
      this.ui.querySelector('.about').textContent=(e?e.about:'Gadmen – Sustenpass')+'  ·  '+grade
      this.chart(this.ui.querySelector('canvas'))
    }
  }
  press(b=this.items[this.focus]){
    const {g}=this,d=b.dataset
    if(d.a!==undefined)this.calls[+d.a]()
    else if(d.e!==undefined){const e=this.list[+d.e],{dir}=this;g.open('drive');if(e)g.attempt(e,dir);else g.fullRoad(dir)}
    else if(d.t!==undefined)return this.go2(+d.t)
    else if(d.d!==undefined)this.dir=+d.d
    if(this.ui){const i=this.focus;this.draw();this.select(Math.min(i,this.items.length-1))}
  }
  go2(tab){this.tab=(tab+TABS.length)%TABS.length;this.sure=false;this.draw();this.select(0)}
  /** The nearest button in that direction, as the eye sees it. */
  go(d){
    const [dx,dy]={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[d]||[0,0]
    const box=b=>{const r=b.getBoundingClientRect();return [r.left,r.right,(r.top+r.bottom)/2,(r.left+r.right)/2]}
    const from=box(this.items[this.focus]);let best=-1,cost=1e9
    this.items.forEach((b,i)=>{
      if(i===this.focus)return
      const to=box(b),down=(to[2]-from[2])*dy,across=(to[3]-from[3])*dx
      if(dy?down<4:across<12)return
      const apart=dy?Math.max(0,to[0]-from[1],from[0]-to[1])*3+Math.abs(to[0]-from[0])*.3:Math.abs(to[2]-from[2])*6
      const c=(dy?down:across)+apart
      if(c<cost){cost=c;best=i}
    })
    if(best>=0)this.select(best)
  }
  key(code){
    const move={KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'}[code]||code
    if(move.startsWith('Arrow'))this.go(move)
    else if(code==='Enter'||code==='Space')this.press()
    else if(code==='KeyE')this.go2(this.tab+1)
    else if(code==='KeyQ')this.go2(this.tab-1)
    else if(code==='Escape'||code==='Tab')this.g.open('drive')
    else if(code==='KeyF')this.g.open('film')
    else if(code==='KeyX')this.g.open('photo')
    else return false
    return true
  }
  pad(b){
    if(b===0)this.press()
    else if(b===1||b===9)this.g.open('drive')
    else if(b===4||b===5)this.go2(this.tab+(b===5?1:-1))
    else if(b>=12&&b<=15)this.go(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'][b-12])
    return true
  }
  /** The road as one line. The stretch in question is bright. */
  chart(canvas){
    const {g}=this,{road}=g,ratio=Math.min(2,devicePixelRatio||1),box=canvas.getBoundingClientRect()
    const w=canvas.width=Math.round(box.width*ratio),height=canvas.height=Math.round(box.height*ratio),h=height*.64,x=canvas.getContext('2d')
    if(!w||!h)return
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
    for(let s=0;s<=16100;s+=25){const a=road.val(s,0),b=road.val(s,2);x0=Math.min(x0,a);x1=Math.max(x1,a);z0=Math.min(z0,b);z1=Math.max(z1,b)}
    // The valley runs west to east. Stretch north to south so hairpins read.
    const px=ratio*clamp(w/ratio/900,.8,1.5),mx=w*.05,k=(w-2*mx)/(x1-x0),kz=Math.min(k*2,(h-70*px)/(z1-z0)),oz=(h-(z1-z0)*kz)/2
    const at=s=>[mx+(road.val(s,0)-x0)*k,oz+(road.val(s,2)-z0)*kz]
    const line=(a,b,c,wide)=>{x.beginPath();for(let s=a;s<=b;s+=8)x.lineTo(...at(s));x.lineTo(...at(b));x.strokeStyle=c;x.lineWidth=wide*px;x.stroke()}
    x.lineJoin=x.lineCap='round';const {lit}=this
    line(241,16100,lit===null?'#fff':'#ffffff80',lit===null?2.6:1.6)
    if(lit)line(lit.a,Math.min(16100,lit.b),'#fff',3.6)
    this.spots=this.list.flatMap((e,n)=>e?[[n,...at((e.a+Math.min(16100,e.b))/2).map(v=>v/ratio)]]:[])
    x.font='500 '+14*px+'px "Helvetica Neue",Arial,sans-serif';x.fillStyle='#ffffffc8';x.textBaseline='middle'
    for(const [s,t,align,dy] of [[241,'Gadmen','left',24],[11020,'Steingletscher','center',26],[16080,'Sustenpass','right',-22]]){const [a,b]=at(s);x.textAlign=align;x.fillText(t,a,b+dy*px)}
    const [a,b]=at(clamp(g.c.s,241,16100));x.beginPath();x.arc(a,b,4.6*px,0,7);x.fillStyle='#0c0f12';x.fill();x.lineWidth=2.2*px;x.strokeStyle='#fff';x.stroke()
    // Trace in the direction of travel. Use the same centreline as the car.
    const top=h+height*.035,low=height*.84,alt=s=>road.val(s,1)
    const u=s=>mx+(w-2*mx)*(this.dir>0?s-241:16101-s)/(16101-241)
    const v=s=>low-(low-top)*(alt(s)-alt(241))/(alt(16101)-alt(241))
    const trace=(start,end,color,width)=>{
      x.beginPath()
      for(let s=start;s<end;s+=22)x.lineTo(u(s),v(s))
      x.lineTo(u(end),v(end));x.strokeStyle=color;x.lineWidth=width*px;x.stroke()
    }
    trace(241,16101,'#ffffff60',1.5)
    trace(lit?.a??241,lit?.b??16101,'#ffcb83',2.8)
    const here=clamp(g.c.s,241,16101)
    x.fillStyle='#fff';x.beginPath();x.arc(u(here),v(here),3.7*px,0,7);x.fill()
    if(height>250*ratio){
      x.textAlign=this.dir>0?'left':'right'
      x.fillText(Math.round(alt(here))+' m now',u(241),top)
      x.textAlign=this.dir>0?'right':'left'
      const change=Math.round(alt(this.dir>0?16101:241)-alt(here))
      x.fillText(Math.abs(change)+' m '+(change<0?'down':'up')+' to finish',u(16101),low)
    }
  }
}
