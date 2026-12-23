import * as T from 'three'
import {clamp,smooth,angle} from '../route.js'
import {lens,millimetres} from './film.js'

const quad=`varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position,1.);}`
/* Samples are added in light, not in display values, and highlights are
 * given back some of the brightness the tone curve took. That is what makes
 * a blurred lamp a disc instead of a grey smudge. */
const add=`uniform sampler2D now,sum;uniform float first;varying vec2 at;
void main(){
  vec3 c=texture2D(now,at).rgb;c=pow(c,vec3(2.2));
  float top=max(c.r,max(c.g,c.b));
  c*=1.+3.2*smoothstep(.72,1.,top)*top;
  gl_FragColor=vec4(c+(first>.5?vec3(0.):texture2D(sum,at).rgb),1.);
}`
const show=`uniform sampler2D sum;uniform float n,gain;varying vec2 at;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
void main(){
  vec3 c=texture2D(sum,at).rgb/n*gain;
  float top=max(c.r,max(c.g,c.b));
  // Roll the restored highlights back under white, keeping their hue.
  float knee=.62,t=top>knee?knee+(1.-knee)*(1.-exp(-(top-knee)/(1.-knee)*.72)):top;
  c*=t/max(top,1e-5);
  c=pow(c,vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`
const pass=(fragmentShader,uniforms)=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const m=new T.Mesh(g,new T.ShaderMaterial({vertexShader:quad,fragmentShader,uniforms,depthTest:false,depthWrite:false}))
  m.frustumCulled=false;return m
}
const STOPS=[1.4,1.8,2.2,2.8,4,5.6,8,11,16,0],SHUTTER=[0,250,125,60,30,15]
const SAMPLES=72
export class Photo{
  constructor(g){
    this.g=g;this.actor=g.film.actor;this.cabin=Object.create(this.actor)
    this.set={mm:50,stop:3,ev:0,shutter:2,roll:0,focus:0}
    this.draw=new T.OrthographicCamera();this.n=0;this.row=0
    this.v=new T.Vector3();this.r=new T.Vector3();this.up=new T.Vector3();this.f=new T.Vector3()
    this.wheel=e=>{this.change('mm',this.set.mm*Math.exp(-e.deltaY*.0012));this.fresh()}
  }
  open(arg={}){
    const {g}=this,{stage,tape}=g,cam=stage.camera
    if(!tape.count){g.state='drive';document.getElementById('overlay').classList.remove('away');return}
    this.from=arg.from||'drive';this.t=clamp(arg.t??tape.end,tape.start,tape.end)
    g.film.director.land.step(Infinity);stage.fit.hold=true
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
    this.build();this.panel();this.fresh()
    stage.renderer.domElement.addEventListener('wheel',this.wheel,{passive:true})
    g.hearing.update(a,0,.016,true);g.veil();g.guide.mesh.visible=false
  }
  aim(x,y,z){
    const d=this.v.set(x,y,z).sub(this.pos)
    this.yaw=Math.atan2(-d.x,-d.z);this.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
  }
  build(){
    const r=this.g.stage.renderer,w=r.domElement.width,h=r.domElement.height
    if(this.w===w&&this.h===h)return
    this.free();this.w=w;this.h=h
    this.now=new T.FramebufferTexture(w,h);this.now.format=T.RGBFormat;this.now.internalFormat='RGB8';this.now.minFilter=this.now.magFilter=T.NearestFilter
    const target=()=>new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.a=target();this.b=target()
    this.add=this.add||pass(add,{now:{value:null},sum:{value:null},first:{value:1}})
    this.show=this.show||pass(show,{sum:{value:null},n:{value:1},gain:{value:1}})
  }
  free(){this.now?.dispose();this.a?.dispose();this.b?.dispose();this.now=this.a=this.b=null;this.w=0}
  close(){
    const {stage}=this.g
    stage.renderer.domElement.removeEventListener('wheel',this.wheel)
    stage.shadows=stage.constructor.prototype.shadows
    this.ui?.remove();this.ui=null;this.card?.remove();this.card=null;this.busy=null
    stage.fit.hold=false;stage.resize();this.free();stage.optics.clock=Infinity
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
      shutter:SHUTTER[s.shutter]?'1/'+SHUTTER[s.shutter]:'Frozen',ev:(s.ev>0?'+':s.ev<0?'−':'')+Math.abs(s.ev).toFixed(1),roll:s.roll+'°'}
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
  /** One exposure sample: a point on the lens and a moment of the shutter. */
  sample(k,total,open=true){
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
      const radius=real/2000/stop*1.25,q=Math.sqrt((k+.5)/total)*radius,w=k*2.399963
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
    stage.render(actor,0)
  }
  gather(k){
    const r=this.g.stage.renderer,{add}=this
    r.copyFramebufferToTexture(this.now)
    add.material.uniforms.now.value=this.now;add.material.uniforms.sum.value=this.a.texture;add.material.uniforms.first.value=k?0:1
    r.setRenderTarget(this.b);r.render(add,this.draw);r.setRenderTarget(null)
    const t=this.a;this.a=this.b;this.b=t
  }
  develop(n){
    const u=this.show.material.uniforms
    u.sum.value=this.a.texture;u.n.value=n;u.gain.value=Math.pow(2,this.set.ev)
    this.g.stage.renderer.render(this.show,this.draw)
  }
  frame(dt){
    if(this.busy)return this.busy()
    this.move(dt);this.build()
    if(this.n>=SAMPLES)return
    // While the camera moves there is one sharp sample. Once it rests the
    // picture resolves, a few samples a frame.
    const still=this.n>0,count=still?2:1
    if(!still){this.sample(0,SAMPLES,false);this.gather(0);this.develop(1);this.n=1;this.first=true;return}
    for(let i=0;i<count&&this.n<SAMPLES;i++){
      const k=this.first?0:this.n
      // The sharp preview is thrown away with the first real sample.
      this.sample((k*29)%SAMPLES,SAMPLES);this.gather(k)
      this.first=false;this.n=k+1
    }
    this.develop(this.n)
  }
  save(){
    const {stage}=this.g,r=stage.renderer,button=this.ui.querySelector('[data-k=save]'),ratio=innerWidth/innerHeight
    const limit=r.capabilities.maxTextureSize,w=Math.min(limit,Math.round(ratio>=1?3840:3840*ratio)),h=Math.round(w/ratio),total=96
    r.setSize(w,h,false);this.build()
    let k=0
    this.busy=()=>{
      for(let i=0;i<2&&k<total;i++,k++){this.sample(k,total);this.gather(k)}
      button.textContent='Developing '+Math.round(k/total*100)+' %'
      this.develop(k)
      if(k<total)return
      this.busy=()=>{}
      r.domElement.toBlob(blob=>{
        stage.resize();this.build();this.busy=null;this.fresh()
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
