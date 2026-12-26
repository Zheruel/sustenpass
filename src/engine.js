/*
 * Six cylinders over 720 degrees. The same renderer runs in the AudioWorklet,
 * the legacy fallback, and the offline analysis harness. No recorded loops.
 */
const PI=Math.PI, TAU=2*PI
const clip=(x,l=0,h=1)=>Math.max(l,Math.min(x,h))
const blend=(a,b,t)=>a+(b-a)*t
const ease=(a,b,v)=>{let t=clip((v-a)/(b-a));return t*t*(3-2*t)}
const bell=(x,c,w)=>1/(1+((x-c)/w)**2)

class Mode {
  constructor(rate,hz,q){
    const w=TAU*hz/rate,k=Math.sin(w)/(2*q)
    this.b=k/(1+k);this.a=2*Math.cos(w)/(1+k);this.c=(k-1)/(1+k)
    this.x=this.x1=this.y=this.z=0
  }
  run(x){
    const y=this.b*(x-this.x1)+this.a*this.y+this.c*this.z
    this.x1=this.x;this.x=x;this.z=this.y;this.y=y
    return y
  }
}
class Pipe {
  constructor(sr,ms,loss=.41){
    this.buf=new Float32Array(Math.round(ms*sr*.001)|1)
    this.p=0;this.value=0;this.loss=loss
  }
  read(){
    this.value+=(this.buf[this.p]-this.value)*this.loss
    return this.value
  }
  put(v){
    this.buf[this.p]=v
    this.p=(this.p+1)===this.buf.length?0:this.p+1
  }
}

class Space {
 constructor(sr){
   // Six noncoincident early paths, two valley paths, cabin glass, and an
   // eight-channel scattering network. No fixed loop of recorded reflections.
   this.rate=sr
   const size=2**Math.ceil(Math.log2(sr*.62))
   this.line=new Float32Array(size);this.mask=size-1;this.head=0
   this.last=0;this.l=0;this.r=0;this.wallL=1;this.wallR=1
   this.t=0;this.travel=0;this.early=new Float64Array(11)
   this.inc=new Float64Array(11)
   this.k=Math.min(1.36,48000/sr)
   this.decay=0;this.hang=0
   this.hall=[22.31,26.83,33.77,39.46,43.23,51.57,57.78,68.21].map((t,i)=>new Pipe(sr,t,.58+.089*Math.sin(i*3.79)))
   this.room=new Mode(sr,137,1.73);this.roof=new Mode(sr,339,1.63)
   this.body=new Mode(sr,612,.86)
   this.low=new Mode(sr,79,1.08)
   this.rock=new Mode(sr,541,.71)
   this.air=new Mode(sr,1266,1.02)
   this.deep=new Mode(sr,237,1.58)
   this.ready=false
 }
 path(i,ms,n){
   const value=ms*this.rate*.001
   if(!this.ready)this.early[i]=value
   const slope=(value-this.early[i])/n
   // Limit the radial velocity at hard scenery transitions and resets.
   const rate=i===6||i===7?.087:i>5?.0047:.049
   this.inc[i]=clip(slope,-rate,rate)
 }
 set(s,n){
   const dt=n/this.rate,dir=s.speed
   this.travel+=dt*dir
   this.t+=dt
   const t=this.travel,time=this.t
   const d=clip(s.wide,3.2,5.3),lat=clip(s.lateral,-3.25,3.25)
   const left=Math.max(.82,d+lat),right=Math.max(.82,d-lat)
   const rear=3.12-s.inside*1.72+s.hood*.73
   const rx=(a)=>2.916*(Math.sqrt(4*a*a+rear*rear)-rear)
   const dl=rx(left),dr=rx(right)
   const echo=.62+.52*s.tunnel
   // Car-to-wall-to-ear path minus the direct car-to-ear path. The smaller
   // perturbations represent the irregular walls at different heights.
   this.path(0,dl+.3*Math.sin(t*.118)+.04*Math.sin(time*1.02),n)
   this.path(1,dr+.34*Math.cos(t*.164)+.07*Math.sin(time*.78),n)
   this.path(2,dl*.73+dr*.42+5.73+.37*Math.sin(t*.0527),n)
   this.path(3,dr*.92+dl*.51+9.34+.42*Math.cos(t*.0817),n)
   this.path(4,dl*.34+33.32+Math.sin(t*.073)*1.23,n)
   this.path(5,dr*.21+46.66+Math.cos(t*.067)*1.38,n)
   // Round trip in air. The open valley produces a softer distant return.
   this.path(6,clip(5.83*s.returnL,44,466),n)
   this.path(7,clip(5.83*s.returnR,44,466),n)
   this.path(8,322.2+Math.cos(t*.0041)*11.8+.91*Math.sin(time*.8),n)
   this.path(9,1.19,n);this.path(10,2.428,n)
   this.ready=true
   this.hang=Math.max(s.tunnel,this.hang*Math.exp(-dt*3.6))
   this.decay=.672+.259*this.hang-.261*s.trees*(1-this.hang)
   this.wallL=clip(echo*(4.68/(left+1.79)),.47,1.32)
   this.wallR=clip(echo*(4.68/(right+1.79)),.47,1.32)
 }
 tap(k){
   const d=this.early[k]
   this.early[k]+=this.inc[k]
   const j=d|0,i=(this.head-j)&this.mask
   return this.line[i]+(d-j)*(this.line[(i-1)&this.mask]-this.line[i])
 }
 run(dry,s){
   const tun=s.tunnel,wood=s.trees,stone=s.stone,inside=s.inside
   this.last+=(dry-this.last)*(.47+.25*tun-.21*s.bank)*this.k
   this.line[this.head]=this.last
   const l1=this.tap(0),r1=this.tap(1),l2=this.tap(2),r2=this.tap(3)
   const l3=this.tap(4),r3=this.tap(5),farL=this.tap(6),farR=this.tap(7),remote=this.tap(8)
   const glassL=this.tap(9),glassR=this.tap(10)
   this.head=(this.head+1)&this.mask
   const open=(1-tun)*(1-wood*.91)*(1-.68*s.bank)*(1+.22*s.flow)*(1-.7*s.houses)
   const close=stone*(1-tun)*(1-.69*s.bank)
   const town=s.houses*(1-tun)
   const earlyL=tun*(l1*.418*this.wallL+r2*.2+l2*.23-l3*.16)+
     town*(.35*l3+.16*r2)+close*(.53*l1+.14*l3+.082*r2)*s.left*this.wallL+open*(.105*r3+(.07+.28/(1+s.returnL*.068))*farL+.077*remote)
   const earlyR=tun*(r1*.428*this.wallR+l2*.24+r2*.17-r3*.148)+
     town*(.39*r3+.12*l2)+close*(.51*r1+.17*r3+.079*l2)*s.right*this.wallR+open*(.118*l3+(.07+.28/(1+s.returnR*.068))*farR+.049*farL)
   const bloom=.83*this.room.run(dry)+.57*this.roof.run(dry)+.61*this.body.run(dry)
   const rock=this.rock.run(dry)*.62+this.air.run(dry)*.45
   const cavity=.67*this.low.run(dry)+.83*this.deep.run(dry)
   const send=(.104*open+.118*close+.021*wood+.085*town)*dry+tun*(.41*dry+.373*bloom+.204*cavity)
   const g=this.decay,lines=this.hall
   const a=lines[0].read(),b=lines[1].read(),c=lines[2].read(),d=lines[3].read()
   const e=lines[4].read(),f=lines[5].read(),h=lines[6].read(),j=lines[7].read()
   // Energy-preserving Householder scattering before wall absorption.
   const p=(a+b+c+d+e+f+h+j)*.25
   lines[0].put(send+(a-p)*g)
   lines[1].put(send*.61+(b-p)*g+earlyL*.14)
   lines[2].put(-send*.48+(c-p)*g+earlyR*.17)
   lines[3].put(send*.74+(d-p)*g)
   lines[4].put(-send*.64+(e-p)*g-earlyL*.121)
   lines[5].put(send*.82+(f-p)*g-.14*tun*rock)
   lines[6].put(send*.51+(h-p)*g+.13*close*cavity)
   lines[7].put(send*-.67+(j-p)*g+earlyR*.089)
   const bloomR=tun*(.242*bloom+.19*cavity+.125*dry)
   const lens=.057+.21*inside+.06*s.hood
   this.l=earlyL+.519*(a-c+.67*e-.31*h+.53*b)+bloomR+lens*(glassL+.29*glassR)
   this.r=earlyR+.519*(b+d-.51*f+.74*j-.49*e)+bloomR+lens*(glassR-.24*glassL)
 }
}


export const idleState=()=>({
 frontScrub:0,rearScrub:0,tyrePan:0,returnL:80,returnR:80,
 rpm:950,rpmRate:0,gas:0,throttle:0,speed:0,brake:0,slip:0,rough:0,snow:0,
 flying:0,grass:0,boostAir:0,impact:0,scrape:0,shift:0,gear:1,limiter:0,inside:0,hood:0,
 tunnel:0,stone:0,trees:0,left:1,right:1,lateral:0,wide:3.88,water:0,mute:0,houses:0,bank:0,meadow:0,jolt:0,grip:0,edge:0,flow:0,front:0,external:0
})

// The flat six fires three times per revolution. The two collectors, mounts
// and inlet plenum radiate different mixtures of those six pulses. These are
// hand-tuned transfer curves (dB, per half engine order). The change around
// 4k and 6.5k represents the switchable resonance paths opening under load.
// No audio samples, precomputed rev sweeps or playback-rate conversion.
const REV=[950,1500,2150,2650,3250,3950,4530,5200,5760,6330,6650,6980,7350,7790,8100,8410,8710,9030]
const LEVEL=[
 // 0.5x and 1x. Torsional and mount vibration.
 [-29,-30,-24,-21,-21,-19,-19,-19,-16,-15,-15,-22,-18,-17,-15,-15,-14,-19],
 [-15,-16,-18,-20,-16,-13,-13,-15,-17,-18,-20,-19,-14,-19,-15,-14,-14,-13],
 // One bank, its neighbouring orders and the full sequence.
 [-15,-11,-10, -6,-10, -8, -8,-10,-12, -6, -7,-13,-12,-10, -8, -7,-10,-12],
 [-19,-17,-16,-19,-20,-15,-15,-17,-13,-21,-24,-26,-25,-21,-20,-17,-14,-17],
 [-21,-20,-20,-22,-16,-25,-26,-17,-19,-25,-24,-24,-22,-21,-18,-21,-22,-23],
 [ -5, -4, -3, -6, -3, -7, -4, -2, -3, -7, -4, -2, -1, -2, -3, -5, -3, -2],
 [-21,-23,-16,-19,-21,-23,-24,-23,-26,-20,-22,-21,-24,-27,-25,-22,-25,-29],
 [-15,-15,-14,-12,-17,-20,-15,-13,-13, -8,-10,-16,-17,-21,-19,-20,-19,-19],
 [-12,-12,-11,-11,-12,-10,-13,-15,-18,-16,-19,-22,-21,-18,-16,-14,-15,-16],
 [-24,-21,-22,-23,-23,-24,-24,-17,-19,-23,-26,-25,-21,-23,-24,-20,-24,-28],
 [-23,-21,-23,-25,-24,-24,-20,-23,-25,-27,-27,-26,-26,-27,-25,-24,-24,-26],
 // 6x is a strong exhaust formant. Its notch travels across the rev range.
 [ -7,-11, -9,-10, -9,-12,-10, -8,-11,-12,-10,-15,-17,-18,-15,-11,-15,-18],
 [-28,-22,-24,-25,-27,-28,-26,-28,-27,-28,-30,-32,-33,-31,-29,-26,-27,-30],
 [-23,-23,-25,-27,-26,-26,-25,-25,-26,-26,-27,-30,-29,-31,-29,-29,-27,-29],
 [-17,-17,-14,-15,-17,-21,-19,-25,-25,-21,-24,-28,-32,-28,-24,-23,-21,-23],
 [-27,-26,-29,-30,-28,-26,-28,-27,-28,-29,-31,-33,-31,-29,-27,-27,-28,-30],
 [-24,-22,-25,-29,-30,-32,-33,-33,-35,-35,-35,-35,-34,-32,-31,-31,-32,-33],
 [-12,-14,-16,-16,-16,-19,-15,-19,-20,-20,-17,-21,-24,-23,-19,-18,-17,-20],
]
// Higher, broadly resonant pressure lobes from single and paired headers.
const MODES=[21,24,27,30,33,36,39,42,45,48,54,60]
const COUNT=LEVEL.length+MODES.length
const toGain=db=>Math.exp(db*.11512925464970229)
function protect(x){
 const y=Math.abs(x)
 if(y<.61)return x
 const a=(y-.61)*2.86
 return Math.sign(x)*(.61+.347*a/Math.sqrt(1+a*a))
}

// A real microphone hears broadband flow through a complex path as well as
// the firing sequence. Each three-into-one collector has its own pressure,
// timing, turbulence, losses and a damped return from the tailpipe.
class Collector {
 constructor(rate,delay,pitch){
   this.returnPath=new Pipe(rate,delay,.39)
   this.body=new Mode(rate,pitch,2.1)
   this.res=new Mode(rate,pitch*2.7,2.8)
   this.wall=new Mode(rate,pitch*5.2,3.8)
   this.tick=new Mode(rate,pitch*10.8,2.45)
   this.charge=0;this.p=0;this.heat=0;this.out=0;this.top=0
   this.valve=this.inlet=this.second=0
   this.k=Math.min(1.35,48000/rate)
 }
 fire(force){
   this.charge+=force
   this.valve=force
   this.second+=force*.27
 }
 run(air,metal,rev,open){
   const k=this.k,returning=this.returnPath.read()
   this.p+=(this.charge-this.p)*.135*k
   this.charge*=1-(.032+.043*rev)*k
   this.heat+=(air-this.heat)*.137*k
   this.inlet+=(this.second-this.inlet)*.054*k
   this.second*=1-.011*k
   const gas=this.p*(1+.47*this.heat)+this.inlet*.33
   this.returnPath.put(gas-.49*returning)
   const tap=gas+.59*returning
   const top=this.valve*(.45+metal)
   this.valve*=1-.18*k
   const breath=(.046+.05*open)*this.heat
   this.out=this.body.run(tap+2*breath)*.41+this.res.run(tap+breath*1.1)*.201
   this.top=this.wall.run(.51*tap+breath)*.16+this.tick.run(top+air*this.inlet*.26)*.147
 }
}

export class FlatSix {
 constructor(sampleRate,seed=911992){
   this.sr=sampleRate;this.dt=1/sampleRate;this.k=Math.min(1.36,48000/sampleRate)
   this.heave=0;this.records=null;this.count=COUNT;this.seed=seed|0
   this.state=idleState();this.goal=idleState()
   this.keys=Object.keys(this.goal).filter(k=>!['gear','shift','rpm','rpmRate'].includes(k))
   this.bend=0;this.age=0;this.left=0;this.right=0;this.t=0;this.phase=0;this.lastStroke=-1
   this.shiftTime=10;this.shiftNo=0;this.gear=1;this.up=true;this.shiftLoad=0
   this.exhale=this.pop=this.knock=this.kick=this.boost=this.clank=0
   this.intake=0;this.load=0;this.fired=0;this.strike=0;this.justOff=0;this.after=0
   this.pulsation=this.accel=0
   this.n0=0;this.n1=0;this.n2=0;this.irregular=0;this.strokeRate=0
   this.cyclePower=1;this.ripple=0;this.cut=0
   this.vent=0;this.residual=0;this.coast=0
   this.size=32;this.remaining=0
   for(const name of ['sin','cos','dc','ds','angle','wander','level','osc'])this[name]=new Float64Array(COUNT)
   for(let i=0;i<this.count;i++){
     this.angle[i]=this.random()*PI
     this.level[i]=1;this.osc[i]=this.random()
   }
   this.angle[2]=1.345;this.angle[5]=.94;this.angle[8]=.87;this.angle[11]=-.51
   this.banks=[new Collector(sampleRate,2.827,231),new Collector(sampleRate,3.161,208)]
   this.space=new Space(sampleRate)
   const filter=(f,q)=>new Mode(sampleRate,f,q)
   this.blast=filter(107,.93)
   this.manifold=filter(355,2.93)
   this.trumpet=filter(1014,3.9)
   this.metal=filter(1820,2.7)
   this.spark=filter(3200,2.3)
   this.case=filter(1385,1.76)
   this.sub=filter(52,1.8)
   this.block=filter(86,1.3)
   this.tread=filter(158,1.4)
   this.rattle=filter(129,2.15)
   this.crack=filter(475,1.54)
   this.events={}
   this.cabinAir=filter(4050,.79);this.sprayAir=filter(4270,1.91);this.spray=filter(6470,1.14);this.snap=filter(3140,1.48)
   this.throat=filter(2460,4.2);this.howl=filter(3630,5)
   this.starter=filter(938,2);this.arch=filter(1460,2.4);this.joint=filter(73,1.42)
   this.events.ignition=this.events.starterPhase=this.events.catch=this.events.flash=this.events.rebound=this.events.fall=this.events.ping=this.events.bump=0
   this.events.bellTime=2.4;this.events.bellAge=10;this.events.bellHz=510
   this.events.handover=0;this.events.duration=.37;this.events.shape=1
   this.events.flare=0;this.events.colour=0;this.events.bright=0;this.events.attack=0;this.events.grain=0;this.events.nextPop=0;this.events.started=false
   this.motion=new Listener(sampleRate)
   this.hiss=filter(1734,1.7)
   this.mech=filter(4300,2.47)
   this.injector=filter(1830,5.75)
   this.ring=filter(3623,4.78)
   this.shim=filter(6740,4.23)
   this.intakeL=filter(642,3.8);this.intakeR=filter(737,3.35)
   this.harm=filter(1806,2.32)
   this.baffleL=filter(258,.83);this.baffleR=filter(293,.95)
   this.chassis=filter(87,1.23)
   this.dash=filter(615,1.54)
   this.bleed=filter(230,.79)
   this.susp=filter(65,.83)
   this.bedL=filter(105,.82);this.bedR=filter(113,.97)
   this.roadL=filter(460,.88);this.roadR=filter(437,.88)
   this.airL=filter(1325,.87);this.airR=filter(1390,.85)
   this.wind=filter(235,1.03)
   this.frontTread=filter(1530,1.92);this.rearTread=filter(685,1.58);this.loose=filter(3120,1.17)
   this.scrub=filter(837,3.21);this.whine=filter(1431,4.27);this.squeal=filter(2317,3.81)
   this.foam=filter(447,.84);this.shore=filter(1650,.66)
   this.brick=filter(1056,1.7)
   this.glassL=0;this.glassR=0;this.dcL=0;this.dcR=0;this.amp=0
   this.gravel=this.bird=this.birdPitch=this.reed=this.song=this.slideAngle=this.airwash=0
   this.birdWait=2.1;this.jet=0;this.pressDiff=0;this.stress=0
 }
 random(){
   let x=this.seed
   x^=x<<13;x^=x>>>17;x^=x<<5
   this.seed=x
   return x/2147483648
 }
 install(bank){
   this.records=new Recordings(bank,this.sr)
   if(this.t===0)this.records.mix=1
 }
 set(next){
   const prev=this.goal,r=this.records
   if(next.landing&&next.landing!==prev.landing){
     this.heave=.48+clip(Number(next.hard)||0)
     this.events.bump=1
   }
   if(r){
     r.style=next.voicing??1
     if(next.slip>.28&&next.speed>5&&r.skidTime<=0&&next.rough<.45){
       r.fire('tyre',4900+next.slip*1350+clip(next.speed/44)*1300,.41*next.slip,this.random())
       r.skidTime=.39+.095*this.random()
     }
     if(!this.events.started&&next.start&&next.rpm<1300&&next.speed<1&&next.throttle<.04)r.fire('start',1000,.58,this.random())
     if(next.pop> (prev.pop||0)+.12){
       r.fire('snap',next.rpm,.27*next.pop,this.random())
       this.pop=Math.max(this.pop,.94*next.pop);this.kick=Math.max(this.kick,next.pop*.87)
       this.events.flash=Math.max(this.events.flash,.56*next.pop)
     }
     if(next.limiter&&!prev.limiter&&r.dead<=0){r.fire('cut',next.rpm,.39,this.random());r.dead=.155}
   }
   if(!this.events.started){
     this.events.started=true
     this.events.ignition=next.start&&next.rpm<1300&&next.speed<1&&next.throttle<.04?0:4
   }
   if((next.jolt||0)>prev.jolt+.025)this.events.bump=clip(Math.abs(next.jolt)*1.6)
   if(next.limiter&&!prev.limiter){this.events.flash=.38;this.kick=.48}
   if(next.listener!==undefined)this.motion.set(next.listener)
   if(Number.isFinite(next.rate))this.motion.target=clip(next.rate,.25,1)

   if(next.shift!==undefined&&next.shift!==this.shiftNo){
     const engaged=next.shift>this.shiftNo&&(next.gear!==this.gear)
     this.shiftNo=next.shift
     if(engaged){
       this.up=next.gear>this.gear
       this.shiftTime=0
       const to=next.rpmTo||next.rpm
       if(r&&this.up&&prev.throttle>.17)r.fire('up',next.rpmFrom||prev.rpm,.89*prev.throttle,this.random())
       if(r&&!this.up&&to>2800){
         r.duck()
         const power=clip(to/7350)
         const throwRpm=to-(next.rpmFrom||prev.rpm)
         const attack=clip((throwRpm-900)/1950+.19*this.random())
         const weight=.71+.29*clip((next.brake||0)*1.3+(next.pop||0))
         r.braking=power*(.35+.4*r.style)
         r.fire('down',to*(.96+.06*attack),(.77+.49*attack)*power*weight,this.random())
         r.fire('bark',to*(1.015-.07*attack),(.85+.26*r.style-.29*attack-.18*next.inside)*power*weight,this.random())
         r.fire('tail',to*.945,(.24+.19*r.style)*power,this.random(),.144)
         if(r.style>0)r.fire('snap',to,.37*power,this.random(),.205+.052*this.random())
       }
       this.shiftLoad=this.up?Math.max(.14,this.state.gas,prev.throttle||0):.33+.36*clip(prev.rpm/7500)
       this.clank=.092+.19*this.shiftLoad
       this.knock=this.up?.195+.57*this.shiftLoad:.42
       this.kick=.15+.52*this.shiftLoad
       this.events.duration=.429+.052*this.random()
       this.events.shape=.92+.18*this.random()
       this.after=.93;this.events.flare=this.up?this.shiftLoad:.49*this.events.shape
       this.events.flash=this.up?1.08*this.shiftLoad:.29;this.events.rebound=this.up?.13*this.shiftLoad:.4
     }
   }
   this.gear=next.gear??this.gear
   if(next.throttle<.39&&prev.throttle>=.39&&prev.rpm>2200){
     if(r&&prev.rpm>5000)r.fire('lift',prev.rpm,.29,this.random())
     this.exhale=1;this.justOff=1
     this.events.fall=clip((prev.rpm-2600)/5400)*(.55+.45*this.random())*clip(this.residual+.15)
     this.events.flash=.19*this.events.fall;this.events.nextPop=.043+.024*this.random()
   }
   if((next.impact||0)>prev.impact+1)this.boost=Math.min(next.impact*.14,1.75)
   Object.assign(prev,next)
   prev.external=+this.motion.far;prev.front=this.motion.front
   this.age=0
 }

 control(){
   const s=this.state,g=this.goal,n=this.size,dt=n/this.sr
   for(let i=0;i<this.keys.length;i++){
     const k=this.keys[i]
     const rate=k==='tunnel'||k==='trees'||k==='stone'?12:k==='inside'||k==='hood'?14:k==='gas'?97:k==='mute'?32:45
     s[k]+=(g[k]-s[k])*(1-Math.exp(-dt*rate))
   }
   this.space.set(s,n)
   this.roadWind=Math.min(1.34,s.speed/53)**1.67*(1+.79*s.flying+1.62*s.boostAir)
   if(this.records?.mix===1){this.count=0;this.size=64}
   const rpm=s.rpm,rev=clip((rpm-950)/8050),lo=1-ease(1120,2200,rpm)
   const shift=this.shiftTime
   // During a PDK handover, one clutch preloads before spark is restored.
   const cut=this.up?ease(.000,.016,shift)*(1-ease(.061,.098,shift))*this.shiftLoad:0
   const catchUp=this.up?ease(.069,.096,shift)*(1-ease(.107,.193,shift))*this.shiftLoad:0
   this.events.handover=this.up?this.shiftLoad*this.events.shape*ease(0,.009,shift)*(1-ease(.133,this.events.duration,shift)):0
   const down=this.up?0:(.53+.39*this.shiftLoad)*this.events.shape*ease(.0,.037,shift)*(1-ease(.075,this.events.duration*.66,shift))
   const load=clip(s.gas*(1-cut)+.74*this.events.handover+down+catchUp*.24+this.events.catch*.74)
   this.cut=cut
   this.load+=(load-this.load)*(1-Math.exp(-dt*(load>this.load?97:67)))
   this.vent+=(ease(3490,4160,rpm)*ease(.025,.31,this.load)-this.vent)*(1-Math.exp(-dt*17))
   this.intake+=(ease(5920,6620,rpm)*ease(.12,.72,this.load)-this.intake)*(1-Math.exp(-dt*23))
   // The closed throttles cut combustion quickly. They do not stop the exhaust
   // column moving, the transmission back-driving the crank, or the mounts
   // and body resonating. Cylinder pressure follows the cam timing.
   this.residual=Math.max(this.load,this.residual*Math.exp(-dt*5.25))
   this.coast+=(ease(2110,3960,rpm)*(1-ease(.1,.76,this.load))*(1-s.limiter)*(1-cut)-this.coast)*(1-Math.exp(-dt*26))
   const hard=Math.sqrt(this.load)
   const trailing=this.coast*(.55+.16*s.inside+this.residual*.27)
   let j=0
   while(j<REV.length-2&&rpm>REV[j+1])j++
   const interp=clip((rpm-REV[j])/(REV[j+1]-REV[j]))
   const inside=s.inside,hood=s.hood,near=1-.18*inside-.13*hood
   const wake=.91+.09*this.vent+.1*this.intake
   const firing=(.056+.029*rev+.163*this.load+.024*this.vent+.034*this.intake+
     (.127+.02*hard)*lo+(.022+.021*rev)*trailing)*(.72+.32*rev)
   const short=clip((5-this.gear)/2)
   const crest=bell(rpm,8400,375),mid=bell(rpm,7190,580)
   this.stress=bell(rpm,7970,790)
   this.accel+=(Math.min(1,Math.abs(g.rpmRate||0)/12700)-this.accel)*(1-Math.exp(-dt*38))
   const breath=1+.078*mid*hard-.118*bell(rpm,6340,260)-.056*bell(rpm,8100,195)+.08*bell(rpm,8910,240)
   const scream=ease(7380,8480,rpm)
   const ram=bell(rpm,8230,181)+.63*bell(rpm,7520,175)+.38*bell(rpm,6370,119)
   this.events.grain=(.046+.055*rev+this.load*(.042+.59*ram+.36*scream+.17*ease(4350,8750,rpm)))*(1+.11*s.flow)
   // The inlet pressure wave reaches the cabin through a narrow opening.
   // Sweeping past its resonances changes brightness faster than loudness.
   this.events.colour=clip(this.load*(.013+.28*ram+.52*ease(5300,8500,rpm)+.31*scream)+.88*this.events.handover+.82*this.events.flare+.71*this.exhale+.38*s.slip)
   const engine=(1+.21*scream*hard-.25*bell(rpm,6810,365)*short+.115*inside*hard)*firing*near*breath*(1-.08*cut+.12*catchUp+.04*down)*(1-.24*s.limiter)
   // A changing, partly coherent pressure field. The mounts preferentially
   // transmit the lower orders into the cockpit. The shell blocks induction
   // and the higher partials. Each path's transit time is frequency dependent.
   for(let i=0;i<this.count;i++){
     const high=i>=LEVEL.length
     const idx=high?MODES[i-LEVEL.length]:i+1,hz=rpm*idx/120
     let db
     if(high){
       const header=idx%6===0
       const resonance=bell(hz,1190,141)*8.6+bell(hz,1530,180)*8.3+bell(hz,1980,259)*4
       const mass=bell(rpm,8120,690)*2.1+bell(rpm,6250,730)*1.57
       const path=2.9*Math.sin(hz*.0183+idx*.32)+1.4*Math.cos(hz*.0086+idx*.24)
       db=-21.8-(idx-21)*.42-(header?0:3.26)+mass+resonance+path-2.85*rev
       db-=inside*(11.9+5.83*rev)+hood*2.7+5.9*(1-hard)+4*(1-this.vent)*rev+(2.6+1.16*mid)*(1-inside)
       if(idx===21)db+=inside*(4.4-5.3*bell(rpm,7710,327))+crest*3.25
       if(idx===24)db-=inside*(3.92-3.1*bell(rpm,7190,242))
       if(idx===30)db+=inside*8.15*bell(rpm,7180,328)
       db-=9*ease(2910,4900,hz)
       db+=lo*(header?2.3:3.1)
     }else db=blend(LEVEL[i][j],LEVEL[i][j+1],interp)
     if(i===0)db+=inside*(2.5-2.9*short)+lo*3
     if(i===1)db+=inside*(2.2-4.1*short*bell(rpm,7880,458))+lo*4+crest*1.6
     if(i===2)db+=inside*(.42-4.7*mid)+(.74-1.6*inside)*(1-hard)+
       (2.9+short*2.27)*bell(rpm,8260,514)*hard+1.35*crest
     if(i===3)db+=inside*.23+2.35*crest
     if(i===5)db+=trailing*(5.2-2.59*inside)+-inside*(.26+3.1*crest)+1.2*mid+(this.vent-1)*1.3+(hard-1)*3*rev
     if(i===7)db-=inside*(.25+3.1*rev)+3*(1-hard)-this.intake*.29+5.5*bell(rpm,7660,385)
     if(i===8)db-=inside*(.95-4.15*crest)-1.5*crest
     if(i===11)db-=.84*(1-inside)-trailing*2.3+inside*(3.5+5.3*rev+3.5*crest-4.9*mid)+1.4*hood-1.6*lo
     if(i===14)db-=inside*5.7-(1-inside)*(3.1+5.7*bell(rpm,8450,355))*this.intake
     if(i===17)db-=inside*(4.8-3.61*mid)+1.6*hood-(2.31-1.44*inside)*trailing-(1-inside)*(.6+5.1*bell(rpm,7810,834))*this.intake-2.5*lo
     if(i>=5&&!high)db-=Math.max(0,1-hard-.27*trailing)*(1.3+.21*i)
     if(i>10)db-=1.1*(1-this.intake)*rev
     if(i===1||i===0)db+=inside*trailing*(i?1.12:2.44)
     if(i>11)db+=lo*(i>17?6.7:2.55)
     if(i===3)db+=inside*trailing*2
     if(i>10)db+=crest*1.23-1.4*mid
     // The inlet paths exchange dominance as the bypass flaps open.
     if(i>8){
       if(hz>1530)db+=this.intake*(4.4*Math.sin(hz*.0143)+1.55*Math.cos(hz*.044))
       db+=hard*(bell(hz,1620,83)*5+bell(hz,2390,98)*8+bell(hz,3190,132)*7+bell(hz,3930,106)*5-3.1+ram*3.1)
       db-=this.coast*5.7
     }
     if(i===11)db+=inside*hard*(6.7+4*scream)
     if(i===5)db-=1.4*trailing
     if(i<5)db+=this.coast*(i===2?3:-2)
     db+=s.front*(i<7?-4:1)+hood*(i<6?-2.4:2.1)
     db+=s.external*(i===11?3:i===5?1.8:i===17?4:i>18?-4:0)
     if(i===2||i===8)db+=(1-inside)*(1.55+bell(rpm,6830,410)*2.1)*hard
     if(i>=8)db+=inside*(6.6*ease(690,1000,hz)*(1-ease(1570,2010,hz))+1.8*bell(hz,1510,244))
     if(i===11)db-=inside*2.7
     if(i===5||i===11)db+=(1-inside)*(1.36-1.6*ease(7700,8650,rpm))
     if(i>=14)db-=(1-inside)*1.96
     if(i>=11)db+=lo*(i===11?2.4:i===17?5.8:3.3)
     // Full-load and closed-throttle waveforms have different attack phases.
     const arrival=.00218+.00051*(1-this.vent)-.00038*this.intake
     const fwd=hz*arrival*TAU
     const ring=bell(hz,417,115)*.44+bell(hz,726,86)*.81+bell(hz,1336,169)*.68
     this.osc[i]+=(this.random()-this.osc[i])*(i<6?.009:.019)
     this.wander[i]+=(this.random()-this.wander[i])*.004
     const wobble=this.wander[i]*(4.1-.64*inside)+this.osc[i]*.78
     const phi=this.angle[i]-fwd*(.63+.021*i)+ring+.35*Math.sin(hz*.024+i*.68)+
       (i===5?1.31:1.88)*wobble+this.osc[i]*.105*i
     const flutter=1+clip((i===5?1.12:2.08)*wobble+.051*i*this.osc[i],-.88,1.04)
     this.level[i]+=(flutter-this.level[i])*.22
     const hp=hz/(hz+18)
     const amp=toGain(db)*engine*this.level[i]*(i>=5?wake:1)*hp
     this.ds[i]=(amp*Math.cos(phi)-this.sin[i])/n
     this.dc[i]=(amp*Math.sin(phi)-this.cos[i])/n
   }
 }
 sample(){
   if(this.remaining--<=0){this.control();this.remaining=this.size-1}
   const s=this.state,g=this.goal,k=this.k,dt=this.dt
   const x=this.random(),y=this.random(),z=this.random(),w=this.random()
   this.t+=dt;this.age+=dt;this.shiftTime+=dt
   this.events.ignition+=dt*(g.throttle>.05||g.speed>1?14:1)
   const age=this.events.ignition,live=ease(.395,.49,age)
   this.events.catch=ease(.41,.6,age)*(1-ease(.64,1.29,age))
   const effective=clip(1730*this.events.catch+g.rpm+(g.rpmRate||0)*Math.min(.016,this.age),820,9060)
   this.bend+=(effective-s.rpm-this.bend)*.0085*k
   s.rpm+=this.bend*.00295*k
   const lo=1-ease(1200,2530,s.rpm),rev=clip((s.rpm-900)/8100)
   this.n0+=(w-this.n0)*.00068*k
   this.n1+=(x-this.n1)*.00186*k
   this.n2+=(y-this.n2)*.025*k
   this.irregular+=(this.strokeRate-this.irregular)*.041*k
   this.ripple+=(this.cyclePower-1-this.ripple)*.017*k
   this.pulsation+=(this.pressDiff-this.pulsation)*.031*k
   const rpm=s.rpm+this.irregular+this.n1*(210+230*rev)+(lo?lo*(11*Math.sin(this.t*8.46)+1090*this.n0):0)
   this.phase+=rpm*dt/120
   if(this.phase>=1)this.phase-=1
   const firing=Math.floor(this.phase*6)
   const load=this.load,shut=1-load,inside=s.inside,hood=s.hood
   if(firing!==this.lastStroke){
     this.lastStroke=firing
     const bank=firing%2,cut=clip(this.cut*.93+s.limiter*.85)
     const missed=(x+1)*.5<cut
     this.cyclePower=missed?.126:(1+z*(.091+.158*lo+.13*shut))
     this.strokeRate=(w*(16+28*rev+lo*32)+this.cyclePower*5-5)*(1+.46*cut)
     const force=this.cyclePower*(.29+.54*load+.28*rev)
     this.pressDiff=(x+.37*y)*(.36+.51*load+.29*lo)
     this.banks[bank].fire(force)
     this.fired=force
     this.strike=force*(1+.37*y)
     this.jet=.89+.35*x
     if(missed)this.pop+=.021+.019*y
     if(this.events.fall>.1&&this.events.nextPop<0&&load<.18){
       this.events.nextPop=.061+.127*(1+x)
       const pulse=this.events.fall*(.57+.37*y)
       this.pop+=pulse;this.events.flash+=pulse*.46;this.knock+=pulse*1.21;this.kick+=.7*pulse
     }
     if(this.after>.1&&this.shiftTime>.074){
       this.after=0
       this.events.flash+=this.events.rebound
       this.pop+=(this.up?.62:.28)*this.shiftLoad
       this.kick=.67*this.shiftLoad;this.clank=.37*this.shiftLoad
     }
   }
   if(this.count===0){
     // The bank supplies the high orders. Keep the low collector pulse,
     // intake air and mechanical transients without the full fallback model.
     const r=this.records
     const tape=r.run(s,rpm,load,x,this.gear)
     const pulse=Math.sin(TAU*3*this.phase)
     const fundamental=Math.sin(TAU*6*this.phase)
     const idle=lo?lo*(.041*Math.sin(TAU*12*this.phase)+.018*Math.sin(TAU*18*this.phase)+.021*this.n2):0
     const bottom=idle+(.089*fundamental+.059*pulse)*(1-load)*rev+(pulse*(.044+.05*load)+fundamental*.017)*(.54+.5*load+.29*lo)*(1-.33*rev)+.46*r.fill.run(z)*rev*(.52+.71*r.short)
     const hiss=this.manifold.run(this.n2)*(.16+.51*load)*this.events.grain
     const exhaust=this.blast.run(this.knock*(.66+w)+this.kick*(.48+y))*(this.up?1.3:1)
     const snap=this.crack.run(this.pop*(.26+x*.49)+this.clank*z)*.41
     const flash=this.events.flash*(.29*this.spray.run(w)+.31*this.snap.run(y)+.064*x)
     this.knock*=1-.0017*k;this.kick*=1-.0013*k
     this.pop*=1-.00126*k;this.clank*=1-.0028*k
     this.exhale*=1-.000145*k;this.justOff*=1-.000087*k
     this.events.flash*=1-.00115*k;this.events.flare*=1-.000178*k
     this.events.nextPop-=dt;this.events.fall*=1-.000036*k
     r.body=Math.min(1,r.body+dt*56)
     const start=age<.45?(1-ease(.25,.45,age))*ease(0,.026,age)*(.21*this.starter.run(x)+.048*w):0
     const sound=tape*(1-.64*this.cut-.48*s.limiter)+live*r.body*(bottom+hiss+exhaust+snap+flash)+start
     const side=.86*r.width+.118*(this.baffleL.run(sound)-this.baffleR.run(sound))+.12*hiss
     // Linked, soft-knee engine bus. Road and echoes remain independent.
     const power=sound*sound+side*side
     r.energy+=(power-r.energy)*dt*(power>r.energy?21:6)
     const trim=1.36/Math.sqrt(1+3.8*r.energy+1.49*power)
     this.mixRoad(sound*trim,side*trim,x,y,z,w)
     return
   }
   const a=TAU*this.phase,si=Math.sin(a),co=Math.cos(a)
   let sn=si,cs=co,tone=0,presence=0,bankOrder=0,thirdSin=0,thirdCos=0,sixthSin=0,sixthCos=0
   const as=this.sin,ac=this.cos
   for(let i=0;i<this.count;i++){
     as[i]+=this.ds[i];ac[i]+=this.dc[i]
     const partial=sn*as[i]+cs*ac[i]
     tone+=partial
     if(i>10)presence+=partial
     if(i===2||i===8||i===14||i===18||i===20)bankOrder+=partial
     let stepSin=si,stepCos=co
     if(i===2){thirdSin=sn;thirdCos=cs}
     if(i===5){sixthSin=sn;sixthCos=cs}
     if(i>=17){
       stepSin=i>=27?sixthSin:thirdSin
       stepCos=i>=27?sixthCos:thirdCos
     }
     const tmp=sn*stepCos+cs*stepSin
     cs=cs*stepCos-sn*stepSin;sn=tmp
   }
   const left=this.banks[0],right=this.banks[1]
   left.run(x,w,rev,load);right.run(y,z,rev,load)
   const burst=this.fired,mechanism=this.strike
   this.fired*=1-(.013+.019*rev)*k
   this.strike*=1-.14*k
   this.jet*=1-.088*k
   const air=(.13+.84*load+.23*this.vent)*(.43+.61*rev)
   const tearing=this.n2*(.33+.73*burst)+w*.027*mechanism
   const induction=this.manifold.run(tearing)*.34+this.trumpet.run(tearing)*.22
   const lash=this.metal.run(air*z*burst*.16+w*.052*mechanism)*.25+
     this.spark.run((w*.063+mechanism*.19)*burst)*.176+this.case.run(tearing*air)*.084
   const tick=this.mech.run(y*mechanism+burst*.14*x)*(.005+.017*rev)
   // Very short, uncorrelated valve and injection events above the exhaust.
   // Their spacing is locked to the crank, not to the render quantum.
   const clicking=this.injector.run(this.jet*(x+.13))*.123+this.ring.run(this.jet*w)*.074+
     this.shim.run(this.jet*y)*.034
   const clatter=this.events.grain*(1-.18*s.flow)*(.4+.84*rev)*(1-.49*inside)*(lash+tick)+clicking*(.26*lo+.035+.049*this.accel+.095*this.events.grain)*(1-.61*inside)
   const pressure=(.65+load*.37)*(.61+rev*.47)*(1-.72*inside)
   const inhale=(this.throat.run(x*burst)*.064+this.howl.run(z*burst)*.045)*this.events.grain
   const airbox=(1-.74*inside)*(.1+this.intake*1.52+.34*inside+.53*hood+.48*s.front)*(induction+inhale)*(.14+.86*load)
   const pump=(left.out+right.out)*(.548+.41*lo)*pressure
   const frame=this.sub.run(w)*(.145+.22*load+.24*rev)+this.rattle.run(z)*(.055+.215*rev)+
     (this.block.run(x)*.494+this.tread.run(z)*.323)*(.29+rev)*(.42+.74*inside)
   const surge=this.pulsation*(.24+.26*this.accel+.1*rev)
   const whistle=this.harm.run(tearing*burst+presence*surge)
   const ragged=(presence*.38+bankOrder*.174)*surge+whistle*(.17+.21*this.stress)*(.28+.72*load)
   const motor=tone*(1+this.ripple*.61+this.n0*5.7)+ragged+pump*(.72+.28*load)+airbox+clatter+frame*(.29+.68*load+.19*lo)
   this.events.flare*=1-.000178*k;this.events.nextPop-=dt;this.events.fall*=1-.000036*k
   this.events.starterPhase+=dt*(221+54*age%80+34*Math.sin(52*age))
   const crank=age<.54?(1-ease(.39,.54,age))*ease(0,.026,age)*(
     (.81+.37*Math.sin(69*age))*(.017*Math.sin(TAU*this.events.starterPhase)+.116*this.starter.run(x+.29*Math.sin(3*TAU*this.events.starterPhase))+.48*this.n2)+.087*w*(1-ease(.01,.04,age))):0
   // Flywheel acceleration, dog engagement and a short, hot exhaust pulse
   // are separate events. The exhaust return persists through the torque cut.
   const strike=this.crack.run(this.pop*(.26+x*.49)+this.clank*z)*.384
   const hit=this.blast.run(this.knock*(.66+w)+this.kick*(.48+y))*1.04
   const rasp=this.hiss.run(this.pop*x+this.clank*w)*.092
   this.events.bright+=(this.events.flash-this.events.bright)*.059*k
   this.events.attack+=(this.events.flare-this.events.attack)*.028*k
   const flash=this.events.bright*(.25*this.spray.run(w)+.27*this.snap.run(y)+.059*x)
   this.events.flash*=1-.00115*k
   const raspTail=this.events.handover*(.045*this.events.shape*z*(.66+.48*burst)+.83*presence+.34*bankOrder+.46*induction+.28*bankOrder*burst)
   const shiftAir=raspTail+this.events.attack*(induction*1.14+bankOrder*.53+.46*presence+.21*this.n2+.028*w)
   const gear=shiftAir+(hit+strike+rasp)*ease(0,.0009,this.shiftTime)+flash*(1-.36*inside)+this.exhale*(this.bleed.run(this.n2)*.35)
   this.knock*=1-.0017*k;this.kick*=1-.0013*k
   this.pop*=1-.00126*k;this.clank*=1-.0028*k
   this.exhale*=1-.000145*k;this.justOff*=1-.000087*k
   const direct=motor+gear+.14*this.pop*this.airwash
   const ps=(.48-.16*inside)*pressure
   const split=this.intakeL.run(left.out+presence)*.66-this.intakeR.run(right.out+presence)*.61
   const side=((left.out-right.out)*.148+(left.top-right.top)*.46+split*.33)*ps+
     bankOrder*(.154+.135*inside+.093*surge)+(.108+.23*inside)*(this.baffleL.run(tone)-this.baffleR.run(tone))
   const vents=(left.top+right.top)*(.55-.18*inside)*pressure
   const shell=this.chassis.run(direct)*.17+this.dash.run(direct)*.123
   const raceAir=this.events.grain*load*(.011+.056*ease(4600,8870,s.rpm))*(.36+.84*burst)
   const source=direct+vents+shell*inside+raceAir*this.sprayAir.run(z)
   const shelf=this.cabinAir.run(source)
   const near=live*(source+shelf*(inside*(1.04*this.events.colour-.86)+(.24+.54*load)*ease(4100,8900,s.rpm)-.21))+crank

   const rec=this.records
   if(rec){
     const tape=rec.run(s,rpm,load,x)
     const mix=rec.mix
     this.mixRoad(near*(1-mix)+mix*tape*(1-.64*this.cut-.48*s.limiter),live*side*(1-mix),x,y,z,w)
   }else this.mixRoad(near,live*side,x,y,z,w)
 }
 mixRoad(near,side,x,y,z,w){
   const s=this.state,k=this.k,dt=this.dt,inside=s.inside,hood=s.hood
   // Road and airflow excite broad, independent resonances on each side.
   const speed=Math.min(1.34,s.speed/53)
   const rolling=Math.sqrt(speed)*(1-s.flying)
   const wheelL=this.bedL.run(x)*.31+this.roadL.run(z)*.049*(1-.65*inside)
   const wheelR=this.bedR.run(y)*.31+this.roadR.run(w)*.049*(1-.65*inside)
   const wind=this.roadWind
   const airL=this.airL.run(x)*.022*wind*(1-.86*inside)
   const airR=this.airR.run(y)*.022*wind*(1-.86*inside)
   const bed=this.susp.run(z)*(.536+.36*inside)*rolling+this.wind.run(w)*(.165+.054*inside)*wind
   this.gravel+=(y-this.gravel)*.024*k
   this.airwash+=(z-this.airwash)*.113*k
   this.slideAngle+=dt*(708+99*this.gravel+74*Math.sin(23*this.t)+242*s.slip)
   this.slideAngle-=Math.floor(this.slideAngle)
   const song=Math.sin(TAU*this.slideAngle+5*this.airwash)
   const scrub=this.scrub.run(x*1.35+z*.91+song*.21)*.19+this.whine.run(z+song*.15)*.102
   const chatter=this.squeal.run(w*.095+.04*song)*.18
   // The front axle makes a fine hiss, the loaded rear a lower growl.
   const front=this.frontTread.run(z+.4*x)*s.frontScrub*(.112+.032*inside)
   const rear=this.rearTread.run(w+.35*y)*s.rearScrub*(.151-.039*inside)
   const grit=this.loose.run(x-y)*rolling*s.rough*(1-s.snow)*(.081-.065*s.grass)
   const tread=front+rear+grit
   const skid=(scrub+chatter)*(1.54*s.slip+.165*s.grip)*(.8+this.gravel)
   if(s.rough>.03&&x>1-.0043*s.rough*rolling*(1-.82*s.grass))this.events.ping=.31+.23*w
   const seam=this.joint.run((this.events.bump+this.heave)*(z+.37))*.91+this.heave*(.73*this.gravel+.15*x)
   this.heave*=1-.00056*k
   this.events.bump*=1-.0016*k
   const rough=(1-.83*s.snow)*(this.arch.run(this.events.ping*y)*.54+rolling*s.rough*(this.gravel*(.46+.33*s.grass)+.128*this.airwash*s.rough+.033*s.grass*x))+s.snow*.59*this.gravel
   this.events.ping*=1-.004*k
   const brakes=s.brake*(scrub*.073+chatter*.4+this.gravel*.16)*Math.min(1,speed*3)
   const impact=this.boost*(this.brick.run(y)*.38+this.gravel*1.29+this.airwash*.24)+s.scrape*(.178*this.airwash+scrub*.8)
   this.boost*=1-.00065*k
   this.birdWait-=dt
   if(this.birdWait<0){
     this.birdWait=this.song>0?.103+.04*z:3.75+2.7*x
     if(this.song<=0)this.song=2+Math.floor(1.8*(1+y))
     else this.song--
     this.bird=1;this.birdPitch=2770+506*z
   }
   this.reed+=dt*(this.birdPitch+885*this.bird+192*Math.sin(this.t*161))
   this.bird*=1-.00041*k
   const call=.0088*(1-.83*rolling)*Math.sin(this.reed*TAU)*this.bird*(1-this.bird)
   this.events.bellAge+=dt;this.events.bellTime-=dt
   if(this.events.bellTime<0){this.events.bellAge=0;this.events.bellHz=493+118*x;this.events.bellTime=1.79+1.24*w}
   const ba=this.events.bellAge,bp=ba*TAU*this.events.bellHz
   const bellTone=ba<2?s.meadow*.011*ease(0,.003,ba)*Math.exp(-ba*3.5)*(Math.sin(bp)+.6*Math.sin(bp*1.53)+.21*Math.sin(bp*3.17)):0
   const nature=(bellTone+.016*this.n2+this.shore.run(z)*(.0017+.029*s.water)+
     this.foam.run(y)*(.072+.023*Math.sin(5.3*this.t)+.023*Math.sin(1.7*this.t))*s.water+call*(.12+1.8*s.trees+1.24*s.meadow))*(1-s.tunnel)*(1-.73*inside)
   const base=1.55*seam+bed+1.48*rough+brakes+1.5*impact+skid*(1-.74*s.rough)+nature
   this.space.run(near+.23*base,s)
   const ambience=1-inside*.285-hood*.056+.262*s.tunnel
   const l=near+base-1.48*rough*s.edge*.79+side+this.space.l*ambience+wheelL*rolling+airL+tread*(1-.64*s.tyrePan)
   const r=near+base+1.48*rough*s.edge*.79-side+this.space.r*ambience+wheelR*rolling+airR+tread*(1+.64*s.tyrePan)
   const lp=Math.min(.99,(.56+inside*(.269*this.events.colour-.469)+.053*hood+.098*s.tunnel)*k)
   this.glassL+=(l-this.glassL)*lp;this.glassR+=(r-this.glassR)*lp
   this.dcL+=.0023*(this.glassL-this.dcL)*k
   this.dcR+=.0023*(this.glassR-this.dcR)*k
   this.amp+=(1-s.mute-this.amp)*.0028*k
   const master=this.amp*(.85+.26*inside)
   this.left=protect((this.glassL-this.dcL)*master)
   this.right=protect((this.glassR-this.dcR)*master)
 }
 render(left,right){
   this.motion.render(this,left,right)
 }
}

// Store the emission time and propagation interval together. Interpolating
// between arrivals gives f_received/f_source = c/(c - closing).
class Listener {
 constructor(sr){
   this.sr=sr;this.far=false;this.front=0;this.target=this.rate=1
   this.phase=this.a=this.b=this.l=this.r=this.mix=this.air=0
   this.mask=2**Math.ceil(Math.log2(sr*1.6))-1
   this.history=new Float32Array(this.mask+1);this.wave=new Float32Array(this.mask+1)
   this.arrival=new Float64Array(this.mask+1)
   this.transition=this.oldL=this.oldR=0
   this.head=this.read=this.distance=this.closing=this.pan=this.side=this.d=0
 }
 set(at){
   if(!at){this.front=0;this.far=false;return}
   const d=clip(at.distance,1,450)
   if(!this.far||at.cut||Math.abs(this.d-d)>14){
     if(this.head===0)this.mix=1
     this.transition=this.far?1:0;this.oldL=this.l;this.oldR=this.r
     this.origin=this.read=this.head;this.d=d;this.pan=at.side||0;this.air=0
   }
   this.far=true;this.distance=d;this.side=clip(at.side||0,-1,1)
   this.closing=clip(at.closing||0,-125,125)
   if(this.origin===this.head)this.initialSpeed=this.closing
   this.front=.5+.5*Math.cos(at.angle??PI/2)
 }
 tick(e){
   this.a=this.l;this.b=this.r
   e.sample()
   this.l=e.left;this.r=e.right
   this.mix+=((+this.far)-this.mix)*.004*e.k
   if(!this.far&&this.mix<.0001){
     this.history[this.head++&this.mask]=(this.l+this.r)*.5
     return
   }
   const m=this.mask,i=this.head++,j=i&m
   this.d=clip(this.d-this.closing/this.sr,1,450)
   this.distance=clip(this.distance-this.closing/this.sr,1,450)
   this.d+=clip((this.distance-this.d)*.0015,-22/this.sr,22/this.sr)
   this.pan+=(this.side-this.pan)*.003*e.k
   const loss=1/(1+.012*this.d)
   this.history[j]=(e.left+e.right)*.5
   this.air+=(this.history[j]-this.air)*loss*.87
   this.wave[j]=this.air*(1.23-.19*this.front)*12/(6+this.d)
   this.arrival[j]=i+this.d*this.sr/343
   let q=this.read
   while(q<i&&this.arrival[(q+1)&m]<=i)q++
   this.read=q
   const t=this.arrival[q&m],u=this.arrival[(q+1)&m]
   // A cut can reveal sound already in flight. Backfill the transit
   // interval from recent output until the new arrivals reach the mic.
   const past=q-(t-i)*343/(343-this.initialSpeed)
   const pos=Math.floor(past)
   const v=i<t?(pos<0?0:blend(this.history[pos&m],this.history[(pos+1)&m],past-pos)*Math.min(1,12/(6+this.d))):
     blend(this.wave[q&m],this.wave[(q+1)&m],(i-t)/(u-t))
   const distant=q-this.origin<this.sr*.234?0:this.wave[(q-Math.floor(this.sr*.234))&m]*.17*(1-e.state.trees)
   this.l=blend(this.l,protect(v*Math.sqrt(1-.8*this.pan)+distant),this.mix)
   this.r=blend(this.r,protect(v*Math.sqrt(1+.8*this.pan)+distant*.74),this.mix)
   if(this.transition>0){
     this.l=blend(this.l,this.oldL,this.transition)
     this.r=blend(this.r,this.oldR,this.transition)
     this.transition=Math.max(0,this.transition-.004*e.k)
   }
 }
 render(e,L,R){
   for(let i=0;i<L.length;i++){
     this.rate+=(this.target-this.rate)*.003*e.k
     this.phase+=this.rate
     if(this.phase>=1){this.phase--;this.tick(e)}
     L[i]=blend(this.a,this.l,this.phase);R[i]=blend(this.b,this.r,this.phase)
   }
 }
}

// Each grain contains an integer number of 720 degree cycles on either
// side of its centre. Both readers follow the same unwrapped crank angle.
// Move the crossfade by whole cycles so there is no pitch reset at a join.
function pcm(a,i){
 const n=i|0
 return (a[n]+(i-n)*(a[n+1]-a[n]))/32768
}
class Track {
 constructor(vary=false){
  this.vary=vary
  this.side=this.su=this.sv=0;this.u=this.v=this.du=this.dv=this.angle=this.span=this.hop=this.last=0
 }
 run(bank,wave,rpm,step,rnd){
  if(this.angle>=this.span){
   this.angle-=this.span
   this.u=this.v;this.du=this.dv;this.su=this.sv
   // Coasting at steady revs has only two takes per speed, and the ear finds
   // the pattern. The neighbours, played at this pitch, bring in others.
   const reach=this.vary?1.4+1.2*ease(7000,8000,rpm):.19
   const bin=bank[clip(Math.round((rpm-1000)/250+rnd*reach),0,32)]
   const count=bin[2].length
   const take=this.last=(this.last+1+Math.floor((rnd+1)*(count-.24)*.5))%count
   this.span=Math.min(this.hop||bin[1],bin[1])
   if(this.vary&&this.span>2)this.span-=Math.floor((1+rnd)*.499*(this.span-1))
   this.hop=bin[1];this.dv=bin[0]
   const pair=bin[2][take]
   this.v=pair[0]+(this.hop-this.span)*this.dv
   this.sv=pair[1]<0?0:pair[1]-pair[0]
   if(!this.du){this.du=this.dv;this.u=this.v;this.su=this.sv}
  }
  const f=this.angle/this.span
  const t=f*f*(3-2*f)
  const y=blend(pcm(wave,this.u),pcm(wave,this.v),t)
  this.side=blend(this.su?pcm(wave,this.u+this.su):0,this.sv?pcm(wave,this.v+this.sv):0,t)
  this.u+=step*this.du;this.v+=step*this.dv
  this.angle+=step
  return y
 }
}
// On a committed pull keep the original sequence of consecutive cycles.
// Follow the source's local firing rate instead of stepping through bins.
// Once the source and car diverge, release it and wait for another pull.
class Pull {
 constructor(rate){
  this.rate=48000/rate;this.dt=1/rate
  this.pitch=1;this.last=this.slope=this.p=this.depth=this.side=this.delta=this.cool=0
  this.run=null;this.speed=1;this.cursor=0;this.used=-1;this.gear=-1
 }
 control(bank,rpm,gas,gear){
  this.slope+=(clip((rpm-this.last)/(this.dt*128),-5000,5000)-this.slope)*.052
  this.last=rpm
  if(this.gear!==gear||gas<.32){this.used=-1;this.gear=gear}
  if(!this.run&&this.cool<=0&&gas>.66&&this.slope>215){
   const id=gear===1?(rpm<6000?0:3):gear===2?1:gear>=4?4:2
   const run=bank[id],map=run[4],i=Math.round((rpm-run[3])/25)
   if(id!==this.used&&i>=0&&i<map.length-8){
    this.used=id
    this.run=run;this.cursor=i;this.p=map[i];this.pitch=this.speed=1;this.release=false;this.sourceGear=gear
   }
  }
  if(!this.run)return
  const map=this.run[4]
  while(this.cursor<map.length-1&&map[this.cursor+1]<this.p)this.cursor++
  const j=this.cursor
  const pos=j+(this.p-map[j])/Math.max(1,(map[j+1]??this.p+1)-map[j])
  const ratio=rpm/(this.run[3]+25*pos)
  const left=(this.run[2]-this.p)/48000
  this.speed+=.47*(clip(ratio,.84,1.18)-this.speed)
  if(gear!==this.sourceGear||gas<.32||Math.abs(ratio-1)>.109||left<.085||this.slope< -230)this.release=true
  this.delta=(this.release?-1:1)*this.dt*(gas<.32||this.slope< -230?55:16)
 }
 read(w){
  if(!this.run)return 0
  const pair=this.run
  this.depth=clip(this.depth+this.delta,0,.985)
  if(this.p>=pair[2]-1||this.depth<=0&&this.release){
   this.run=null;this.cool=.085;this.depth=this.side=0;return 0
  }
  const i=pair[0]+this.p
  this.side=pair[1]<0?0:pcm(w,pair[1]+this.p)
  this.pitch+=(this.speed-this.pitch)*.018
  this.p+=this.rate*this.pitch
  return pcm(w,i)
 }
}
class Recordings {
 constructor(bank,sr){
  this.bank=bank.index;this.wave=bank.wave;this.dt=1/sr
  this.pull=new Pull(sr);this.frame=0;this.drive=new Track();this.lift=new Track(true)
  this.playing=0;this.events=Array.from({length:12},()=>({p:0,end:0,d:0,g:0,side:0,tyre:false}))
  this.short=this.highGear=0;this.capture=new Mode(sr,179,1.9);this.fill=new Mode(sr,112,1.14)
  this.rasp=new Mode(sr,2540,2.1);this.crest=new Mode(sr,1315,3.8)
  this.coastEnergy=.024;this.coastBody=new Mode(sr,400,1.4)
  this.energy=this.width=this.braking=this.grit=0;this.style=1
  this.skidTime=this.body=this.serial=this.head=this.mix=this.start=this.dead=this.air=0
 }
 duck(){
  // Give the next paddle priority over a release still ringing in the pipe.
  for(const e of this.events)if(e.p<e.end&&e.shifting)e.decay=1-49*this.dt
 }
 fire(name,rpm,level,rand,delay=0){
  const slot=this.head++%12,list=this.bank[name],e=this.events[slot]
  this.playing|=1<<slot
  const [offset,side,len,base]=list[(this.serial++ + Math.floor((1+rand)*1.99))%list.length]
  e.shifting=name==='down'||name==='bark'||name==='tail'||name==='snap';e.decay=1
  e.wait=delay/this.dt;e.side=side<0?0:side-offset;e.p=offset;e.end=offset+len;e.d=48000*this.dt*clip(rpm/base,.74,1.18)*(1+.028*rand);e.g=level;e.tyre=name==='tyre'
 }
 run(s,rpm,load,rnd,gear){
  const w=this.wave,bank=this.bank,cab=s.inside>.5,step=rpm*this.dt/120
  let a=this.drive.run(cab?bank.in:bank.out,w,rpm,step,rnd)
  const pull=this.pull
  if(!(this.frame++&127))pull.control(bank.runs,rpm,load,gear)
  pull.cool-=this.dt
  const real=pull.read(w),wet=pull.depth
  a=blend(a,real,wet)
  let b=this.lift.run(cab?bank.closed:bank.coast,w,rpm,step,-rnd)
  // Smooth the recorded road rumble during long high-speed engine braking.
  const body=this.coastBody.run(b)
  this.coastEnergy+=(b*b-this.coastEnergy)*(this.dt*112)
  const decel=ease(4850,7000,rpm)*(1-.65*this.braking)
  b=blend(b,(body*.32+b*.25)*Math.sqrt(.026/(.009+this.coastEnergy)),decel)
  const rev=clip((rpm-900)/8000)
  const open=clip(load*1.14)
  const gain=(.68+.46*rev+.48*rev*rev)*(1-.13*s.inside)
  const colour=1-.29*Math.max(0,1-Math.abs(rpm-4450)/1560)+.16*ease(6900,8800,rpm)
  this.braking*=1-this.dt*(1.31+load*2.7)
  this.short+=this.dt*24*(+(gear===2)-this.short)
  const coast=(.33+.26*rev+.22*s.brake+this.braking*.42)*(1-open)
  this.highGear+=this.dt*11*(+(gear>=4)-this.highGear)
  const chamber=blend(1-.44*this.short*(1-.45*ease(7900,8650,rpm))-.13*ease(6750,7250,rpm)*(1-ease(7360,7840,rpm)),.95,wet)
  const y=(a*open*colour*chamber+b*coast)*gain*(.74+.26*ease(1050,1600,rpm))
  this.air+=(y-this.air)*.17
  let sum=y+(y-this.air)*(.03+.46*rev+.76*this.highGear)*(1-.42*s.inside)+this.capture.run(y)*(.14+.19*this.short)
  const top=ease(7130,8780,rpm)*open
  sum+=top*((.83+.34*s.inside)*this.crest.run(y)+1.21*this.rasp.run(y))
  let side=(blend(this.drive.side,pull.side,wet)*open*colour*chamber+this.lift.side*coast)*gain
  for(let bits=this.playing;bits;bits&=bits-1){
   const i=31-Math.clz32(bits&-bits),e=this.events[i]
   if(e.p<e.end&&!(e.wait-- > 0)){
     e.g*=e.decay
     const g=e.g*(e.tyre?s.slip:1)
     sum+=pcm(w,e.p)*g
     if(e.side)side+=pcm(w,e.p+e.side)*g
     e.p+=e.d
     if(e.p>=e.end)this.playing&=~(1<<i)
   }
  }
  this.width=side
  this.mix=Math.min(1,this.mix+this.dt*8)
  this.dead-=this.dt;this.skidTime-=this.dt
  return sum
 }
}
