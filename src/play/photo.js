import * as T from 'three'
import {clamp,smooth,angle} from '../route.js'
import {SUN} from '../graphics.js'
import {exposure,grainOf,DAYLIGHT} from '../lens.js'
import {lens,millimetres} from './film.js'

/** Points spread evenly, the same every time: base b, turned by the start. */
const spread=(i,b)=>{let f=1,r=0;for(i++;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r}
const STOPS=[1.4,1.8,2.2,2.8,4,5.6,8,11,16,0],SHUTTER=[0,250,125,60,30,15]
const SAMPLES=96,PRINT=160
// The sun is half a degree wide. That is why shadows soften with distance.
const DISC=.0047
export class Photo{
  constructor(g){
    this.g=g;this.actor=g.film.actor;this.cabin=Object.create(this.actor)
    this.set={mm:50,stop:3,ev:0,shutter:2,roll:0,focus:0}
    this.n=0;this.row=0
    this.v=new T.Vector3();this.r=new T.Vector3();this.up=new T.Vector3();this.f=new T.Vector3()
    this.wheel=e=>{this.change('mm',this.set.mm*Math.exp(-e.deltaY*.0012));this.fresh()}
  }
  open(arg={}){
    const {g}=this,{stage,tape}=g,cam=stage.camera
    if(!tape.count){g.state='drive';document.getElementById('overlay').classList.remove('away');return}
    this.from=arg.from||'drive';this.t=clamp(arg.t??tape.end,tape.start,tape.end)
    g.film.director.land.step(Infinity);stage.fit.hold=true
    this.economy=stage.thrift||0;stage.economy(0)
    tape.read(this.t,this.actor)
    const a=this.actor
    if(this.from==='film'){
      this.pos=cam.position.clone();const e=new T.Euler().setFromQuaternion(cam.quaternion,'YXZ')
      this.yaw=e.y;this.pitch=e.x;this.set.mm=clamp(millimetres(cam.fov),14,400)
    }else{
      // A good three-quarter view to start from, on the open side of the car.
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw),side=a.lateral*a.direction>0?-1:1
      this.pos=new T.Vector3(a.x+c*5.4-s*3*side,0,a.z+s*5.4+c*3*side)
      const l=g.road.locate(this.pos.x,this.pos.z,a.s,{}),over=l.lateral-clamp(l.lateral,-l.width-.1,l.width+.1)
      this.pos.x+=l.sn*over;this.pos.z-=l.c*over;this.pos.y=l.y+1
      this.aim(a.x+c*.2,a.y+.58,a.z+s*.2);this.set.mm=38
    }
    this.set.roll=0;this.set.focus=0
    this.panel();this.fresh()
    stage.renderer.domElement.addEventListener('wheel',this.wheel,{passive:true})
    g.hearing.update(a,0,.016,true);g.veil();g.guide.mesh.visible=false
  }
  aim(x,y,z){
    const d=this.v.set(x,y,z).sub(this.pos)
    this.yaw=Math.atan2(-d.x,-d.z);this.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
  }
  close(){
    const {stage}=this.g
    stage.renderer.domElement.removeEventListener('wheel',this.wheel)
    stage.shadows=stage.constructor.prototype.shadows
    this.ui?.remove();this.ui=null;this.card?.remove();this.card=null;this.busy=null
    stage.plate=stage.lens=null;stage.fit.hold=false;stage.economy(this.economy);stage.resize();stage.optics.dropPlate();stage.optics.clock=Infinity
  }
  fresh(){this.n=0}
  change(k,v){
    const s=this.set
    if(k==='mm')s.mm=clamp(v,14,400)
    else if(k==='stop')s.stop=clamp(Math.round(v),0,STOPS.length-1)
    else if(k==='shutter')s.shutter=clamp(Math.round(v),0,SHUTTER.length-1)
    else if(k==='ev')s.ev=clamp(Math.round(v*10)/10,-2,2)
    else if(k==='roll')s.roll=clamp(Math.round(v),-45,45)
    else if(k==='focus')s.focus=v<=0?0:clamp(v,.01,1)
    this.sync()
  }
  /** Focus slider: far left holds the car, the rest is 0.3 m to the horizon. */
  get distance(){
    if(!this.set.focus){
      const a=this.actor,f=this.f
      return Math.max(.4,(a.x-this.pos.x)*f.x+(a.y+.6-this.pos.y)*f.y+(a.z-this.pos.z)*f.z-this.near())
    }
    return .3*Math.pow(3000,this.set.focus)
  }
  near(){
    // The nearest part of the body, not its middle.
    const a=this.actor,c=Math.cos(a.yaw),s=Math.sin(a.yaw)
    return Math.min(2.1,Math.abs(this.f.x*c+this.f.z*s)*2.1+Math.abs(-this.f.x*s+this.f.z*c)*.85)*.82
  }
  panel(){
    this.ui?.remove()
    const ui=this.ui=document.createElement('div');ui.id='photo'
    const rows=[['mm','Lens',0,1],['stop','Aperture',0,STOPS.length-1],['focus','Focus',0,1],['shutter','Shutter',0,SHUTTER.length-1],['ev','Exposure',-2,2],['roll','Tilt',-45,45]]
    ui.innerHTML=rows.map(([k,name,a,b])=>`<label data-r="${k}"><span>${name}</span><b></b><input type="range" min="${a}" max="${b}" step="${k==='mm'||k==='focus'?.002:k==='ev'?.1:1}"></label>`).join('')+
      `<div class="bar"><button data-k="save">Save picture</button><button data-k="hide">Hide</button><button data-k="leave">Back</button></div><p>${this.g.inputs.source==='touch'?'Drag to look around':this.g.inputs.padActive?'Sticks to move and look, triggers for height':'WASD and Q E to move, drag to look, wheel to zoom'}</p>`
    document.getElementById('panel').append(ui)
    this.rows=[...ui.querySelectorAll('label')]
    for(const l of this.rows){
      const k=l.dataset.r,i=l.querySelector('input')
      i.oninput=()=>{this.change(k,k==='mm'?14*Math.pow(400/14,+i.value):+i.value);this.fresh()}
      i.onchange=()=>i.blur()
    }
    ui.onclick=e=>{const k=e.target.dataset?.k;if(k)this.act(k)}
    this.sync()
  }
  sync(){
    if(!this.ui)return
    const s=this.set,text={mm:Math.round(s.mm)+' mm',stop:STOPS[s.stop]?'f/'+STOPS[s.stop]:'All sharp',focus:s.focus?(this.distance<200?this.distance.toFixed(this.distance<10?1:0)+' m':'Far'):'On the car',
      shutter:SHUTTER[s.shutter]?'1/'+SHUTTER[s.shutter]:'Frozen',ev:(s.ev>0?'+':s.ev<0?'−':'')+Math.abs(s.ev).toFixed(1)+'   ISO '+this.film.iso,roll:s.roll+'°'}
    this.rows.forEach((l,i)=>{
      const k=l.dataset.r,input=l.querySelector('input')
      l.querySelector('b').textContent=text[k]
      if(document.activeElement!==input)input.value=k==='mm'?Math.log(s.mm/14)/Math.log(400/14):s[k]
      l.classList.toggle('on',!!this.g.inputs.padActive&&i===this.row)
    })
  }
  act(k){
    if(this.busy)return
    if(this.card){this.card.remove();this.card=null;if(k!=='save')return}
    if(k==='save')this.save()
    else if(k==='hide')this.ui.classList.toggle('away')
    else if(k==='leave')this.g.open(this.from)
  }
  key(code){
    const k={Enter:'save',Escape:'leave',KeyX:'leave',Tab:'hide',KeyH:'hide',KeyF:'leave'}[code]
    if(k)this.act(k)
    return true
  }
  pad(b){
    const k={0:'save',1:'leave',9:'leave',3:'hide'}[b]
    if(k)this.act(k)
    else if(b===12||b===13){this.row=(this.row+(b===13?1:5))%6;this.sync()}
    else if(b===14||b===15){
      const n=this.rows[this.row].dataset.r,d=b===15?1:-1,s=this.set
      this.change(n,n==='mm'?s.mm*(1+d*.08):n==='focus'?s.focus+d*.04:n==='ev'?s.ev+d*.2:n==='roll'?s.roll+d*2:s[n]+d);this.fresh()
    }
    return true
  }
  move(dt){
    const {inputs,road,film}=this.g,k=inputs.keys,a=this.actor,on=(...c)=>c.some(x=>k.has(x))?1:0
    inputs.sample(dt)
    const pad=inputs.padActive?inputs.axes:[0,0,0,0],trig=inputs.padActive&&inputs.pad?(inputs.pad.buttons[7]?.value||0)-(inputs.pad.buttons[6]?.value||0):0
    const fast=on('ShiftLeft','ShiftRight')?3.2:1,near=this.pos.distanceTo(this.v.set(a.x,a.y,a.z)),v=clamp(near*.45,.7,14)*fast*dt
    const x=(on('KeyD','ArrowRight')-on('KeyA','ArrowLeft')+pad[0])*v,z=(on('KeyW','ArrowUp')-on('KeyS','ArrowDown')-pad[1])*v,y=(on('KeyE')-on('KeyQ')+trig)*v
    const turn=lens(this.set.mm)/50
    let dy=0,dp=0
    if(inputs.drag!==null){dy=inputs.orbit*.55*turn;dp=inputs.tilt*.35*turn}
    inputs.orbit=0;inputs.tilt=0
    dy-=pad[2]*dt*1.3*turn;dp-=pad[3]*dt*turn
    if(!(x||y||z||dy||dp))return
    this.yaw+=dy;this.pitch=clamp(this.pitch+dp,-1.45,1.45)
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),old=this.pos.clone()
    this.pos.x+=c*x-s*z;this.pos.z+=-s*x-c*z;this.pos.y+=y+Math.sin(this.pitch)*z
    // Stay above the ground, out of the rock and within reach of the car.
    const l=road.locate(this.pos.x,this.pos.z,a.s,{}),inside=Math.abs(l.lateral)<l.width+1.1
    if(this.pos.distanceTo(this.v.set(a.x,a.y,a.z))>180){this.pos.copy(old)}
    if(inside&&(l.tunnel||road.shelter(l.s)>0)){
      const over=l.lateral-clamp(l.lateral,-3.6,3.6);this.pos.x+=l.sn*over;this.pos.z-=l.c*over
      this.pos.y=clamp(this.pos.y,l.y+.12,l.y+4.6)
    }else{
      const deck=l.y+l.bank*l.lateral,out=Math.abs(l.lateral)-l.width,side=Math.sign(l.lateral)
      const kind=side<0?l.left:l.right,top=l.y+(side<0?l.lh:l.rh)
      if(kind>=3&&kind<=5&&out>.3&&out<3.6&&this.pos.y<top+.14){
        // A wall or cutting: stop in front of it, or stay on top of it.
        road.locate(old.x,old.z,l.s,this.was||(this.was={}))
        if(Math.abs(this.was.lateral)-this.was.width<=.32){const over=side*(out-.3);this.pos.x+=l.sn*over;this.pos.z-=l.c*over;this.pos.y=Math.max(this.pos.y,deck+.14)}
        else this.pos.y=top+.14
      }else{
        const bare=film.director.land.exact(this.pos.x,this.pos.z)
        // The verge is open underneath, so near it stay above the tarmac.
        const floor=inside?Math.max(deck,out>0?bare:-1e4)+.14:Math.max(bare+.14,out<5&&bare>deck-1?deck-.06:-1e4)
        this.pos.y=Math.max(this.pos.y,floor)
      }
    }
    this.fresh();this.sync()
  }
  /** The film a photographer would load for these settings and this light. */
  get film(){
    const s=this.set,dark=clamp(this.g.stage.u.shade.value,0,1)
    return exposure(STOPS[s.stop]||16,SHUTTER[s.shutter]?1/SHUTTER[s.shutter]:1/2000,DAYLIGHT-7*dark)
  }
  /** One exposure sample: a point on the lens and a moment of the shutter. */
  sample(k,total,open=true,point=k){
    const {g,actor,set}=this,{stage,tape}=g,cam=stage.camera
    const time=open&&SHUTTER[set.shutter]?1/SHUTTER[set.shutter]:0
    const part=((k*.618034)%1)-.5
    tape.read(this.t,actor);const x=actor.x,y=actor.y,z=actor.z
    if(time){
      // Pan with the car. At either end of the tape, look the other way.
      const mid=clamp(this.t,tape.start+time*.5,tape.end-time*.5)
      tape.read(mid,actor);const mx=actor.x,my=actor.y,mz=actor.z
      tape.read(mid+part*time,actor)
      actor.x+=x-mx;actor.y+=y-my;actor.z+=z-mz
    }
    cam.position.set(this.pos.x+actor.x-x,this.pos.y+actor.y-y,this.pos.z+actor.z-z)
    cam.rotation.set(this.pitch,this.yaw,set.roll/57.2958,'YXZ');cam.updateMatrixWorld()
    this.r.setFromMatrixColumn(cam.matrixWorld,0);this.up.setFromMatrixColumn(cam.matrixWorld,1);this.f.setFromMatrixColumn(cam.matrixWorld,2).negate()
    const d=this.distance,stop=STOPS[set.stop],real=set.mm/Math.max(1,cam.aspect<1.3?1.3/cam.aspect:1)
    if(open&&stop){
      const radius=real/2000/stop,w=point*2.399963
      // Eight iris blades, nearly circular when wide open.
      const blade=Math.PI/8,edge=Math.cos(blade)/Math.cos(w%(2*blade)-blade)
      const q=Math.sqrt((point+.5)/total)*radius*(1+(edge-1)*Math.min(.9,stop/8))
      const u=Math.cos(w)*q,v=Math.sin(w)*q
      this.v.copy(cam.position).addScaledVector(this.f,d)
      cam.position.addScaledVector(this.r,u).addScaledVector(this.up,v)
      cam.up.copy(this.up);cam.lookAt(this.v);cam.up.set(0,1,0)
    }
    const far=cam.position.distanceTo(this.v.set(actor.x,actor.y,actor.z))
    const c=Math.cos(actor.yaw),s=Math.sin(actor.yaw),ox=cam.position.x-actor.x,oz=cam.position.z-actor.z
    const f=ox*c+oz*s,side=-ox*s+oz*c,h=cam.position.y-actor.y,cabin=f>-1.3&&f<.9&&Math.abs(side)<.68&&h>.45&&h<1.24
    cam.near=cabin?.08:clamp(far*.05,.06,2);cam.fov=lens(real);cam.updateProjectionMatrix()
    const own=stage.constructor.prototype.shadows
    stage.shadows=function(q,target,matrix,reach){own.call(this,q,target,matrix,q===this.shadowCamera?Math.max(2,far):Math.min(Math.max(reach,far),130))}
    stage.view=cabin?2:0;stage.optics.clock=Infinity
    this.cabin.steer=actor.steer
    g.car.update(cabin?this.cabin:actor,stage.view)
    stage.lens={mm:real,stop:stop||16,focus:d,sharp:true,ev:set.ev,grain:grainOf(this.film.iso)*.62,spot:cabin?null:{x:actor.x,y:actor.y+.6,z:actor.z},reach:Math.min(d,400)}
    // Every exposure sees another point of each pixel and of the sun.
    stage.plate={k,at:open?[spread(k,2)-.5,spread(k,3)-.5]:[0,0]}
    const sun=this.sun||(this.sun=new T.Vector3());sun.copy(SUN)
    if(open){
      const a=6.283185*spread(k,5),q=DISC*Math.sqrt(spread(k,7)),e=this.e||(this.e=new T.Vector3()),o=this.o||(this.o=new T.Vector3())
      e.set(-sun.z,0,sun.x).normalize();o.crossVectors(sun,e)
      SUN.addScaledVector(e,Math.cos(a)*q).addScaledVector(o,Math.sin(a)*q).normalize()
    }
    // The grain in the paint's reflections turns with the clock. Moving it by up
    // to 1/38 s stirs no leaf, and the grain averages out.
    const clock=stage.u.t,now=clock.value;if(open)clock.value+=spread(k,11)/37.7
    try{stage.render(actor,0)}finally{SUN.copy(sun);clock.value=now;stage.plate=null}
  }
  /** Enough exposures for the way things travel over the picture meanwhile. */
  count(least,most,tall){
    const time=SHUTTER[this.set.shutter]?1/SHUTTER[this.set.shutter]:0,way=Math.abs(this.actor.u)*time*tall/(2*Math.max(1,this.distance*.8)*Math.tan(lens(this.set.mm)/114.6))
    return Math.round(clamp(way/1.3,least,most)/8)*8
  }
  develop(n){this.g.stage.optics.print(this.g.stage,n)}
  frame(dt){
    if(this.busy)return this.busy()
    this.move(dt)
    // Finer ground and grass have arrived: begin again with them.
    const {stage}=this.g,ground=(stage.ortho?.count||0)+(stage.meadow?.grown?.revision||0)*1e6
    if(ground!==this.ground){this.ground=ground;if(this.n>2)this.n=0}
    const total=this.total=this.n>2?this.total:this.count(SAMPLES,320,stage.renderer.domElement.height)
    if(this.n>=total)return
    // While the camera moves there is one sharp sample. Once it rests the
    // picture resolves, a few samples a frame.
    const still=this.n>0,count=still?2:1
    if(!still){this.sample(0,total,false);this.develop(1);this.n=1;this.first=true;return}
    for(let i=0;i<count&&this.n<total;i++){
      const k=this.first?0:this.n
      // The sharp preview is thrown away with the first real sample.
      this.sample(k,total,true,(k*29)%total)
      this.first=false;this.n=k+1
    }
    this.develop(this.n)
  }
  save(){
    const {stage}=this.g,r=stage.renderer,button=this.ui.querySelector('[data-k=save]'),ratio=innerWidth/innerHeight
    const limit=r.capabilities.maxTextureSize,w=Math.min(limit,Math.round(ratio>=1?3840:3840*ratio)),h=Math.round(w/ratio),total=this.count(PRINT,440,h)
    r.setSize(w,h,false)
    let k=0,wait=0
    this.busy=()=>{
      // Until the finest ground has arrived, look without exposing.
      if(!k&&wait++<90&&(wait<8||stage.ortho?.missing)){this.sample(0,total,false);this.develop(1);return}
      for(let i=0;i<2&&k<total;i++,k++)this.sample(k,total,true,(k*59)%total)
      button.textContent='Developing '+Math.round(k/total*100)+' %'
      this.develop(k)
      if(k<total)return
      this.busy=()=>{}
      r.domElement.toBlob(blob=>{
        stage.resize();this.busy=null;this.fresh()
        button.textContent='Save picture'
        if(blob)this.deliver(blob)
      },'image/png')
    }
  }
  /** On claude.ai the viewer saves the file, on a site of its own the browser
   * does. In any other frame the picture itself is handed over. */
  async deliver(blob){
    const name='sustenpass-'+Math.round(this.actor.y)+'m.png'
    this.last={size:blob.size,name}
    const say=(text,ms=1800)=>{const b=this.ui?.querySelector('[data-k=save]');if(b){b.textContent=text;setTimeout(()=>b.textContent='Save picture',ms)}}
    const host=globalThis.claude
    if(host?.use){
      const downloads=await Promise.race([host.use('downloads').catch(()=>null),new Promise(r=>setTimeout(r,2500,null))])
      if(downloads)try{await downloads.save({filename:name,data:blob});say('Saved');return}
      catch(e){if(e?.code==='declined'){say('Not saved');return}if(e?.code==='rate_limited'){say('Try again in a moment',2600);return}}
    }else if(globalThis.origin!=='null'&&globalThis.top===globalThis){
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click()
      setTimeout(()=>URL.revokeObjectURL(url),20000)
      say('Saved');return
    }
    if(!this.ui)return
    const url=URL.createObjectURL(blob)
    // A sandboxed frame may not download. Hand over the picture itself.
    const card=this.card=document.createElement('div');card.id='card'
    const img=new Image();img.src=url;img.alt=name
    const p=document.createElement('p');p.textContent='Right-click the picture to save it. Esc to go back.'
    card.append(img,p);card.onclick=e=>{if(e.target===card){card.remove();this.card=null}}
    document.getElementById('panel').append(card)
  }
}
export {smooth,angle}
