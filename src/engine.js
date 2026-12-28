/*
 * Six cylinders over 720 degrees. The same renderer runs in the AudioWorklet,
 * the legacy fallback, and the offline analysis harness.
 */
const LIGHT=/^(post|sign|picket|bin|bike|bench|mail|garden|fence|snow)$/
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
   this.t=0;this.travel=0;this.early=new Float64Array(12)
   this.inc=new Float64Array(12)
   this.k=Math.min(1.36,48000/sr)
   this.decay=0;this.hang=0
   this.hall=[22.31,26.83,33.77,39.46,43.23,51.57,57.78,68.21].map((t,i)=>new Pipe(sr,t,.44+.13*Math.sin(i*3.79)))
   this.diffL=new Pipe(sr,4.93,.1);this.diffR=new Pipe(sr,6.17,.13)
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
   const rate=i===11?.23:i===6||i===7?.087:i>5?.0047:.049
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
   const dl=2.916*(Math.sqrt(4*left*left+rear*rear)-rear),dr=2.916*(Math.sqrt(4*right*right+rear*rear)-rear)
   const echo=.62+.52*s.tunnel+.22*s.portal
   // Car-to-wall-to-ear path minus the direct car-to-ear path. The smaller
   // perturbations represent the irregular walls at different heights.
   this.path(0,dl+.3*Math.sin(t*.118)+.22*Math.sin(time*1.02)+.26*s.tunnel*Math.cos(t*.18),n)
   this.path(1,dr+.34*Math.cos(t*.164)+.29*Math.sin(time*.78),n)
   this.path(2,dl*.73+dr*.42+5.73+.37*Math.sin(t*.0527),n)
   this.path(3,dr*.92+dl*.51+9.34+.42*Math.cos(t*.0817),n)
   this.path(4,dl*.34+33.32+Math.sin(t*.073)*1.23,n)
   this.path(5,dr*.21+46.66+Math.cos(t*.067)*1.38,n)
   // Round trip in air. The open valley produces a softer distant return.
   this.path(6,clip(5.83*s.returnL,44,466),n)
   this.path(7,clip(5.83*s.returnR,44,466),n)
   this.path(8,322.2+Math.cos(t*.0041)*11.8+.91*Math.sin(time*.8),n)
   this.path(9,1.19,n);this.path(10,2.428,n)
   // As the mouth of a tunnel approaches its first echo closes on
   // the direct sound. The hall takes over just inside the entrance.
   this.path(11,14+5.83*22*(1-s.portal),n)
   this.ready=true
   this.hang=Math.max(s.tunnel,this.hang*Math.exp(-dt*1.94))
   this.decay=.68+.245*this.hang-.28*s.trees*(1-this.hang)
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
   this.last+=(dry-this.last)*(.47+.25*tun-.21*s.bank-.17*wood*(1-tun))*this.k
   this.line[this.head]=this.last
   const l1=this.tap(0),r1=this.tap(1),l2=this.tap(2),r2=this.tap(3)
   const l3=this.tap(4),r3=this.tap(5),farL=this.tap(6),farR=this.tap(7),remote=this.tap(8)
   const glassL=this.tap(9),glassR=this.tap(10)
   const mouth=this.tap(11)*s.portal*(1-tun)*.23
   this.head=(this.head+1)&this.mask
   const open=(1-.71*s.external)*(1-tun)*(1-wood*.91)*(1-.68*s.bank)*(1+.22*s.flow)*(1-.7*s.houses)
   const close=stone*(1-tun)*(1-.69*s.bank)
   const town=s.houses*(1-tun)
   const earlyL=mouth+tun*(l1*.31*this.wallL+r2*.2+l2*.23-l3*.16)+
     town*(.35*l3+.16*r2)+close*(.53*l1+.14*l3+.082*r2)*s.left*this.wallL+open*(.105*r3+(.07+.28/(1+s.returnL*.068))*farL+.077*remote)
   const earlyR=.78*mouth+tun*(r1*.33*this.wallR+l2*.24+r2*.17-r3*.148)+
     town*(.39*r3+.12*l2)+close*(.51*r1+.17*r3+.079*l2)*s.right*this.wallR+open*(.118*l3+(.07+.28/(1+s.returnR*.068))*farR+.049*farL)
   const dl=this.diffL.read(),dr=this.diffR.read()
   this.diffL.put(earlyL+.29*dl);this.diffR.put(earlyR+.27*dr)
   const rock=this.rock.run(dry)*.62+this.air.run(dry)*.45
   const cavity=.67*this.low.run(dry)+.83*this.deep.run(dry)
   const send=(.092*open+.138*close+.021*wood+.085*town)*dry+tun*.43*dry+mouth*.58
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
   const bloomR=tun*.058*dry
   const lens=.057+.07*inside+.04*s.hood
   this.l=earlyL*(1-.38*tun)+dl*(.34*tun+.25*close+.13*open)+.519*(a-c+.67*e-.31*h+.53*b)+bloomR+lens*(glassL+.29*glassR)
   this.r=earlyR*(1-.41*tun)+dr*(.37*tun+.23*close+.14*open)+.519*(b+d-.51*f+.74*j-.49*e)+bloomR+lens*(glassR-.24*glassL)
 }
}


export const idleState=()=>({
 herd:0,herdPan:0,waterPan:0,falls:0,kerb:0,hitPan:0,frontScrub:0,rearScrub:0,tyrePan:0,returnL:80,returnR:80,
 wheelFL:0,wheelFR:0,wheelRL:0,wheelRR:0,
 rpm:950,rpmRate:0,gas:0,throttle:0,speed:0,brake:0,slip:0,rough:0,snow:0,
 flying:0,grass:0,boostAir:0,impact:0,scrape:0,shift:0,gear:1,limiter:0,inside:0,hood:0,
 portal:0,tunnel:0,stone:0,trees:0,left:1,right:1,lateral:0,wide:3.88,water:0,mute:0,houses:0,bank:0,meadow:0,grade:0,jolt:0,grip:0,edge:0,flow:0,front:0,external:0
})

// The flat six fires three times per revolution. The two collectors, mounts
// and inlet plenum radiate different mixtures of those six pulses. These are
// hand-tuned transfer curves (dB, per half engine order). The change around
// 4k and 6.5k represents the switchable resonance paths opening under load.
// Only used while the first recording is in flight or if loading failed.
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
   this.rail=filter(718,48);this.shell=filter(184,8);this.tin=filter(2147,24)
   this.floorHit=filter(74,5.1);this.bulkhead=filter(133,10);this.bodyHit=filter(92,2.1);this.clatter=filter(578,3.8)
   this.ringOut=this.chip=this.rearHit=this.trail=this.wheel=this.dust=this.bounce=0
   this.dragPulse=0;this.flare=1470+310*this.random();this.catchTime=1.28+.17*this.random()
   this.wanderLoad=this.loadTarget=this.hunt=this.mesh=this.pad=this.nextLoad=0
   this.release=this.spring=this.springAge=this.patch=this.buffet=0
   this.pedal=filter(174,6)
   this.floorImpulse=0;this.steel=this.light=false;this.fields=null;this.gate=1
   this.shock=this.unload=0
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
   this.scrub=filter(837,2.95);this.whine=filter(1431,4.27);this.squeal=filter(2317,3.81)
   this.foam=filter(447,.84);this.shore=filter(1650,.66)
   this.brick=filter(1056,1.7)
   this.glassL=0;this.glassR=0;this.dcL=0;this.dcR=0;this.amp=0
   this.gravel=this.slideAngle=this.airwash=0
   this.jet=0;this.pressDiff=0;this.stress=0
 }
 random(){
   let x=this.seed
   x^=x<<13;x^=x>>>17;x^=x<<5
   this.seed=x
   return x/2147483648
 }
 field(bank){this.fields=new Field(bank,this.sr)}
 install(bank){
   if(bank.index.sync){this.records?.add(bank);return}
   this.records=new Recordings(bank,this.sr,this.seed)
   if(this.t===0)this.records.mix=1
 }
 set(next){
   const prev=this.goal,r=this.records
   if(!this.events.started&&!next.start&&next.rpm)this.state.rpm=next.rpm
   if(next.epoch!==prev.epoch&&this.events.started){
     if(this.fields)this.fields.mask=0
     if(r)r.reset()
     this.shock=this.unload=0
     this.floorImpulse=this.release=this.spring=this.boost=this.heave=this.ringOut=this.chip=this.trail=this.rearHit=this.bounce=this.events.bump=0
     this.space.line.fill(0);this.space.diffL.buf.fill(0);this.space.diffR.buf.fill(0)
     this.space.ready=false;this.space.hang=this.space.last=0
     for(const f of [this.floorHit,this.bulkhead])f.x=f.x1=f.y=f.z=0
     for(const line of this.space.hall){line.buf.fill(0);line.value=0}
     this.motion.head=this.motion.read=this.motion.returnHead=0;this.motion.far=false;this.motion.mix=0
     this.shiftNo=next.shift||0;this.shiftTime=10;this.gear=next.gear
     this.knock=this.kick=this.pop=this.events.flash=this.events.fall=0
   }
   if(next.epoch===prev.epoch&&prev.brake>.12&&next.brake<.08&&next.speed<7){
     this.release=prev.brake
     this.fields?.play('pedal',.074*prev.brake,.85,this.random())
   }
   if(next.landing&&next.landing!==prev.landing){
     this.heave=.19+.66*clip(Number(next.hard)||0)
     this.events.bump=1;this.bounce=.105
     this.spring=this.heave;this.springAge=0
     this.fields?.play('chassis',.5*this.heave,.86,this.random(),.064)
     this.fields?.play('axle',.39*this.heave,.86,this.random(),.029)
     this.fields?.play('shock',this.heave*.33,.66,this.random())
     this.fields?.play('joint',this.heave*.23,.78,this.random(),.076)
     this.fields?.play('plastic',this.heave*.15,.74,this.random(),.154)
   }
   if(r){
     if(next.slip>.15&&next.speed>5&&r.skidTime<=0&&next.rough<.45){
       r.fire('tyre',4560+next.slip*1880+clip(next.speed/44)*1160,.44,this.random())
     }
     if(!this.events.started&&next.start&&next.rpm<1300&&next.speed<1&&next.throttle<.04)r.fire('start',950,.82,this.random())
     if(next.pop>(prev.pop||0)+.12&&(next.shift??this.shiftNo)===this.shiftNo&&!r.shift&&!next.limiter){
       const hot=r.shots.spit&&next.rpm>4850
       r.fire(hot?'spit':'snap',hot?4300:next.rpm,((hot?.129:.25)+.072*this.random())*next.pop,this.random())
       this.pop=Math.max(this.pop,.94*next.pop);this.kick=Math.max(this.kick,next.pop*.87)
       this.events.flash=Math.max(this.events.flash,.56*next.pop)
     }
     if(next.limiter&&!prev.limiter)r.limit(this.random(),next.rpm)
   }
   if(!this.events.started){
     if(!r&&next.start&&next.speed<1&&next.rpm<1300)this.fields?.play('starter',.075,1.37,this.random())
     this.events.started=true
     this.events.ignition=next.start&&next.rpm<1300&&next.speed<1&&next.throttle<.04?0:4
   }
   if((next.jolt||0)>prev.jolt+.025){
     this.events.bump=clip(Math.abs(next.jolt)*1.6)
     if(next.speed>4)this.rearHit=2.46/next.speed
     if(this.fields&&next.jolt>.14){
       this.spring=.51*this.events.bump;this.springAge=0
       this.fields.play('joint',.11*this.events.bump,.63+.004*next.speed,this.random())
       this.fields.play('axle',.19*this.events.bump,.91,this.random(),2.46/Math.max(5,next.speed))
     }
   }
   if(next.limiter&&!prev.limiter){this.events.flash=.38;this.kick=.48}
   if(next.listener?.closing>12&&next.listener.distance<30&&prev.listener?.distance>=30&&!next.listener.cut)
     this.fields?.play('pass',.11,1,this.random())
   if(next.listener!==undefined){
     this.motion.set(next.listener)
     if(r)r.passing(this.motion,next.speed)
   }
   if(Number.isFinite(next.rate))this.motion.target=clip(next.rate,.25,1)

   if(next.shift!==undefined&&next.shift!==this.shiftNo){
     const engaged=next.shift>this.shiftNo&&(next.gear!==this.gear)
     this.shiftNo=next.shift
     if(engaged){
       this.up=next.gear>this.gear
       this.shiftTime=0
       const to=next.rpmTo||next.rpm
       if(r&&(this.up?prev.throttle>.17:to>2800)){
         r.shiftTo(this.up,next.rpmFrom||prev.rpm,to,prev.throttle,next.brake,next.inside,this.random())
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
     this.exhale=1;this.justOff=1
     this.events.fall=clip((prev.rpm-2600)/5400)*(.55+.45*this.random())*clip(this.residual+.15)
     this.events.flash=.19*this.events.fall;this.events.nextPop=.043+.024*this.random()
   }
   if(next.material){
     this.steel=next.material==='rail'||next.material==='bridge'||next.material==='sign'||next.material==='car'
     this.light=LIGHT.test(next.material)
     if(this.fields)this.fields.steel=this.steel
   }
   const prop=next.knocked&&next.knocked!==prev.knocked
   if((next.impact||0)>prev.impact+.68||prop){
     this.boost=Math.max(this.boost,prop?.76:clip(next.impact*.135,0,1.6))
     this.shock=Math.max(this.shock,clip(this.boost)*(this.light?.27:1))
     // Load the floor once at contact. Keep this low resonance centred
     // while flying fragments and the scraping panel stay at the wall.
     this.floorImpulse=Math.max(this.floorImpulse,this.boost*(this.light?.11:this.steel?.61:.69))
     if(this.fields){
       const f=this.fields,kind=next.material,level=this.boost,rate=.66+clip(next.speed/60)*.28
       const wood=kind==='fence'||kind==='picket'||kind==='bench'
       f.hitPan=(next.hitPan||0)*.62
       if(this.light){
         const sign=kind==='sign'
         f.play(wood?'timber':sign?'rail':'plastic',level*(wood?.65:.77),rate,this.random())
         f.play(wood?'break':sign?'sign':'shock',level*(sign?.36:.51),rate*.91,this.random(),.027+.018*this.random())
         f.play(wood?'snapwood':sign?'panel':'shock',level*.24,rate*.76,this.random(),.15+.09*this.random())
         f.play(wood?'wood':sign?'sign':'post',level*.135,rate*1.17,this.random(),.39+.14*this.random())
       }else{
         const hard=ease(.53,1.52,level)
         f.play(this.steel?'rail':'stone',level*(this.steel?.65:.72),rate,this.random())
         f.play(this.steel?'panel':'buckling',level*.64,rate*.78,this.random(),.008+.024*this.random())
         if(hard>.03)f.play('crumple',hard*.72,rate*.88,this.random(),.049+.032*this.random())
         if(level>1.05)f.play('fracture',hard*.31,rate,this.random(),.084+.026*this.random())
         // A second load through the axle follows the panel failure.
         const delay=.06+.095*(1-hard)+.038*this.random()
         f.play(this.steel?'axle':'chassis',level*(.18+.28*hard),rate*.83,this.random(),delay)
         // Steel sheds a short shower of fast chips. On rock a
         // second, heavier spill follows the first as the car slides.
         f.hitPan*=.72
         if(this.steel){
           f.play('chips',.13*level,rate*1.35,this.random(),.12+.05*this.random())
           f.hitPan*=-.61
           f.play('panel',.14*hard,rate*.81,this.random(),.29+.12*this.random(),.23)
         }else{
           f.play('stones',.21*level,rate*.89,this.random(),.15+.09*this.random())
           f.hitPan*=-.84
           f.play('scatter',.18*level,rate*1.16,this.random(),.41+.22*this.random(),.34+.14*hard)
         }
       }
       f.hitPan=0
     }
     this.ringOut=this.boost;this.trail=.04+.013*this.random()
   }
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
   if((this.nextLoad-=dt)<=0){
     this.nextLoad=.24+.149*this.random()
     this.loadTarget=this.random()*.78+clip(s.grade*4,-.4,.4)
   }
   this.wanderLoad+=(this.loadTarget-this.wanderLoad)*dt*6
   this.hunt+=(this.wanderLoad-this.hunt)*dt*4
   this.patch+=(this.wanderLoad-this.patch)*dt*2
   this.buffet=Math.sin(this.space.travel*.057)*.19+.38*this.hunt
   this.space.set(s,n)
   this.roadWind=Math.min(1.34,s.speed/53)**1.67*(1+.79*s.flying+1.62*s.boostAir)*(1-.59*s.tunnel)*(1-.74*s.external)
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
   if(this.records){
     this.records.control(s,this.load,n,this.hunt,this.wanderLoad,this.gear)
     if(!this.count)return
   }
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
   this.events.catch=ease(.41,.6,age)*(1-ease(.64,this.catchTime,age))
   const effective=clip((this.count?this.flare*this.events.catch:0)+g.rpm+(g.rpmRate||0)*Math.min(.016,this.age),820,9060)
   this.bend+=(effective-s.rpm-this.bend)*.0085*k
   s.rpm+=this.bend*.00295*k
   const lo=1-ease(1200,2530,s.rpm),rev=clip((s.rpm-900)/8100)
   this.n0+=(w-this.n0)*.00068*k
   this.n1+=(x-this.n1)*.00186*k
   this.n2+=(y-this.n2)*.025*k
   if(!this.count){
     const r=this.records
     const tape=r.run(s)
     this.events.flare*=1-.000178*k;this.exhale*=1-.000145*k
     this.mixRoad(tape,r.side,x,y,z,w)
     return
   }
   this.irregular+=(this.strokeRate-this.irregular)*.041*k
   this.ripple+=(this.cyclePower-1-this.ripple)*.017*k
   this.pulsation+=(this.pressDiff-this.pulsation)*.031*k
   const rpm=s.rpm+this.hunt*(28+rev*26)+this.wanderLoad*33+this.irregular+this.n1*(119+198*rev)+(lo?lo*(6*Math.sin(this.t*8.46+this.hunt)+886*this.n0):0)
   this.phase+=rpm*dt/120
   if(this.phase>=1)this.phase-=1
   const firing=Math.floor(this.phase*6)
   const load=this.load,shut=1-load,inside=s.inside,hood=s.hood
   if(firing!==this.lastStroke){
     this.lastStroke=firing
     const bank=firing%2,cut=clip(this.cut*.93+s.limiter*(.79+.18*w))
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
     const tape=rec.run(s)
     const mix=rec.mix
     this.mixRoad(near*(1-mix)+mix*tape,live*side*(1-mix)+mix*rec.side,x,y,z,w)
   }else this.mixRoad(near,live*side,x,y,z,w)
 }
 mixRoad(near,side,x,y,z,w){
   const s=this.state,k=this.k,dt=this.dt,inside=s.inside,hood=s.hood
   // Road and airflow excite broad, independent resonances on each side.
   const speed=Math.min(1.34,s.speed/53)
   const rolling=Math.sqrt(speed)*(1-s.flying)
   const texture=(.085+.058*speed+.06*s.grip)*(1-.42*inside)
   const wheelL=this.bedL.run(x)*.34+this.roadL.run(z)*texture
   const wheelR=this.bedR.run(y)*.34+this.roadR.run(w)*texture
   const wind=this.roadWind*(1+2*this.n0+.51*this.patch)
   const airL=this.airL.run(x)*wind*(.056-.035*inside)*(1+this.buffet)
   const airR=this.airR.run(y)*wind*(.056-.035*inside)*(1-this.buffet)
   const bed=this.susp.run(z)*(.536+.36*inside)*rolling+this.wind.run(w)*(.165+.054*inside)*wind
   this.gravel+=(y-this.gravel)*.024*k
   this.airwash+=(z-this.airwash)*.113*k
   this.slideAngle+=dt*(681+155*this.gravel+64*this.hunt+323*s.slip+98*(s.frontScrub-s.rearScrub))
   this.slideAngle-=Math.floor(this.slideAngle)
   const song=Math.sin(TAU*this.slideAngle+5*this.airwash)
   const scrub=this.scrub.run(x*1.35+z*.91+song*.14)*.21+this.whine.run(z+song*.098)*.113
   const chatter=this.squeal.run(w*.095+.04*song)*.18
   // The front axle makes a fine hiss, the loaded rear a lower growl.
   const front=this.frontTread.run(z+.4*x)*s.frontScrub*(.112+.032*inside)
   const rear=this.rearTread.run(w+.35*y)*s.rearScrub*(.151-.039*inside)
   const gravel=s.rough*(1-s.kerb)*(1-s.snow)
   const grit=this.loose.run(x-y)*rolling*gravel*(.016-.013*s.grass)
   const tread=front+rear+grit
   const skid=(scrub+chatter)*(.81*s.slip+.21*s.grip+.24*s.frontScrub)*(.8+this.gravel)
   if(gravel>.03&&x>1-.0011*gravel*rolling*(1-.92*s.grass))this.events.ping=.25+.21*w
   if(s.kerb>.05){
     this.wheel+=s.speed*dt/1.07
     if(this.wheel>1){this.wheel--;this.events.bump+=s.kerb*rolling*(.37+.21*z)}
   }
   if(this.bounce>0&&(this.bounce-=dt)<=0)this.heave+=.21
   if(this.rearHit>0&&(this.rearHit-=dt)<=0)this.events.bump+=.39
   let rebound=0
   if(this.spring>.001){
     this.springAge+=dt
     const t=this.springAge
     rebound=this.spring*(.23*this.rattle.run(x)+.19*this.gravel)*(.59+.41*Math.cos(75*t))*(1+.29*Math.sin(9.42*t))
     this.spring*=1-.000285*k
   }
   const seam=rebound+this.joint.run((this.events.bump+this.heave)*(z+.37))*.91+this.heave*(.32*this.gravel+.042*x+this.rattle.run(y)*.88)
   this.heave*=1-.00083*k
   this.events.bump*=1-.0016*k
   this.dust+=(x-this.dust)*.003*k
   const rough=this.arch.run(this.events.ping*y)*.47+rolling*(
     gravel*(this.gravel*(.173+.081*s.grass)+(.037+.022*s.grass)*this.airwash+.94*this.dust*s.grass)+
     s.snow*(.19*this.gravel+.042*this.airwash)+s.kerb*this.gravel*.14)
   this.events.ping*=1-.004*k
   let brakes=0
   if(s.brake>.001&&s.speed>.03){
     this.pad+=dt*s.speed/2.1;this.pad-=Math.floor(this.pad)
     const rub=s.brake*ease(.03,1.1,s.speed)*(.76+.24*Math.sin(TAU*this.pad))
     brakes=rub*(.049*scrub+.034*this.gravel+.25*this.pedal.run(y)*(1-ease(2,8,s.speed)))
   }
   if(this.release>.001){brakes+=this.clatter.run(this.release*z)*.137;this.release*=1-.004*k}
   let impact=0
   if(this.ringOut>.0001||s.scrape>.0001||this.boost>.0001){
     this.dragPulse+=s.speed*dt/(this.steel?3.92:1.13)
     if(this.dragPulse>1){this.dragPulse--;this.chip+=s.scrape*(.29+.17*w)}
     const drag=s.scrape*(this.light?.043:.58)*clip(.34+4.7*this.dust+7*this.n0+.51*this.gravel)
     if(this.trail>0&&(this.trail-=dt)<=0){
       this.chip+=this.ringOut*(.7+.35*x)
       if(this.ringOut>.085)this.trail=.053+.034*y
     }
     if(z>1-.003*drag)this.chip+=.19+.13*w
     const strike=this.boost+.58*this.chip
     const crush=this.bodyHit.run((strike+drag*.31)*(y+.52))*(this.light?.41:1.27)
     const grind=this.clatter.run((x-z)*(this.chip+.46*drag)+this.boost*y)
     const plate=this.shell.run((this.ringOut+drag)*z)*1.3
     const rasp=this.steel?this.rail.run((this.ringOut+drag*.32)*x)*1.61+this.tin.run((strike+drag)*w)*.58:0
     impact=crush+plate+rasp+grind*(this.light?.73:.53)+this.airwash*(strike*.18+drag*.28)
     this.chip*=1-.0024*k;this.boost*=1-.00132*k;this.ringOut*=1-(this.steel?.00016:.00032)*k
   }
   const open=(1-s.tunnel)*(1-.73*inside)
   // Body shock briefly masks the drivetrain. Let it recover more
   // slowly than the sharp initial strike, without touching vehicle RPM.
   this.shock*=1-.000083*k
   this.unload+=(this.shock-this.unload)*.009*k
   const mask=(1-.89*this.unload)*(1-.46*s.scrape)
   near*=mask;side*=mask
   const field=this.fields
   if(field){field.recorded=!!this.records;field.run(s,x,y,rolling)}
   const spray=.7*s.water+.59*s.falls
   const rush=this.shore.run(z)*(.0017+.011*spray)+this.foam.run(y)*(.054+.96*this.n0)*spray
   const nature=open*(.016*this.n2+rush+(field?field.mid:0))
   side-=open*(rush*.49*s.waterPan+(field?field.pan:0))+impact*s.hitPan*.55+(field?field.side:0)
   // The floor flexes first. Its motion excites a shorter, higher
   // vibration in the bulkhead, audible over the debris in the cabin.
   const flex=this.floorHit.run(this.floorImpulse)
   const floor=flex*1.31+this.bulkhead.run(flex+this.floorImpulse)*(3.45+1.75*inside)
   this.floorImpulse=this.floorImpulse<1e-6?0:this.floorImpulse*(1-.0053*k)
   const base=floor*(.78+.22*inside)+1.79*seam+1.35*bed+1.58*rough+brakes+1.45*(field?field.contacts*(1+.18*s.scrape)+impact:1.5*impact)+skid*(1-.74*s.rough)+nature
   this.space.run(near+.23*base,s)
   const ambience=1-inside*.285-hood*.056+.25*s.tunnel+.21*this.space.hang*(1-s.tunnel)
   const l=near+base-1.48*rough*s.edge*.79+side+this.space.l*ambience+wheelL*rolling+airL+tread*(1-.64*s.tyrePan)
   const r=near+base+1.48*rough*s.edge*.79-side+this.space.r*ambience+wheelR*rolling+airR+tread*(1+.64*s.tyrePan)
   // Keep the cockpit muffled during a closed-pedal rev match.
   const colour=this.events.colour*(1-.44*(this.records?.blip||0)*(1-s.throttle))
   const lp=Math.min(.99,(.59+inside*(.17*colour-.438)+.053*hood+.098*s.tunnel)*k)
   this.glassL+=(l-this.glassL)*lp;this.glassR+=(r-this.glassR)*lp
   this.dcL+=.0023*(this.glassL-this.dcL)*k
   this.dcR+=.0023*(this.glassR-this.dcR)*k
   this.amp+=(1-this.amp)*.0028*k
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
   this.reflected=new Float64Array(this.mask+1)
   this.slopeWave=new Float32Array(this.mask+1)
   this.returnHead=this.farAir=0
   this.ridge=new Pipe(sr,41,.116)
   this.scree=new Pipe(sr,107,.073)
   this.transition=this.oldL=this.oldR=0
   this.head=this.read=this.distance=this.closing=this.pan=this.side=this.d=0
 }
 set(at){
   if(!at){this.front=0;this.far=false;return}
   const d=clip(at.distance,1,450)
   if(!this.far||at.cut||Math.abs(this.d-d)>14){
     if(this.head===0)this.mix=1
     this.transition=this.far?1:0;this.oldL=this.l;this.oldR=this.r
     this.returnHead=this.origin=this.read=this.head
     this.farAir=this.ridge.value=this.scree.value=0
     this.ridge.buf.fill(0);this.scree.buf.fill(0)
     this.d=d;this.pan=at.side||0;this.air=0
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
   const loss=1/(1+(.013+.031*(1-this.front))*this.d)
   this.history[j]=(e.left+e.right)*.5
   this.air+=(this.history[j]-this.air)*loss*(.87-.32*this.front)
   this.wave[j]=this.air*(1.46-.74*this.front)*12/(6+this.d)
   this.arrival[j]=i+this.d*this.sr/343
   // The reflected wave leaves the car at the same instant, but its
   // distance, arrival time and air losses follow the longer path.
   const path=Math.hypot(this.d,87)
   this.reflected[j]=i+path*this.sr/343
   this.farAir+=(this.air-this.farAir)*(.18*e.k)
   this.slopeWave[j]=this.farAir*(1.32-.46*this.front)*10/path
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
   // Reflections off the far slope travel farther than the direct path.
   // Their pitch changes more slowly through closest approach.
   let a=this.returnHead
   while(a<i&&this.reflected[(a+1)&m]<=i)a++
   this.returnHead=a
   const start=this.reflected[a&m],end=this.reflected[(a+1)&m]
   const distant=i<start?0:blend(this.slopeWave[a&m],this.slopeWave[(a+1)&m],(i-start)/(end-start))*.69*(1-e.state.trees)
   // Stagger the softer returns from neighbouring faces. Delay
   // remains tied to the reflected path as the car recedes.
   const ridge=this.ridge.read(),scree=this.scree.read()
   this.ridge.put(distant);this.scree.put(distant)
   this.l=blend(this.l,protect(v*Math.sqrt(1-.8*this.pan)+.79*distant+.17*ridge+.47*scree),this.mix)
   this.r=blend(this.r,protect(v*Math.sqrt(1+.8*this.pan)+.38*distant+.59*ridge-.23*scree),this.mix)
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
     e.gate=clip(e.gate+(e.goal.mute?-.0018:.0012)*e.k)
     L[i]=e.gate*blend(this.a,this.l,this.phase);R[i]=e.gate*blend(this.b,this.r,this.phase)
   }
 }
}

// Each map entry gives crank speed at 10 ms in the original 48 kHz tape.
// Preserve the individual firings between measurements, including small
// changes in their spacing. Both cursors follow the same shaft during a join.
function pcm(a,i){
 const n=i|0
 return (a[n]+(i-n)*(a[n+1]-a[n]))/32768
}
class Cursor {
 constructor(){
   this.take=null;this.p=0;this.rate=1;this.slew=0
 }
 rpm(){
   const a=this.take.map,t=(this.p-this.take.start)/480,i=t|0
   return i>=a.length-1?a[a.length-1]:blend(a[i],a[i+1],t-i)
 }
 tune(rpm,step,n){
   this.slew=(step*clip(rpm/this.rpm(),.72,1.42)-this.rate)/n
 }
 // Side and centre share a cursor, including during a crossfade.
 stereo(){
   const t=this.take
   return t?.side?pcm(t.wave,t.side+Math.min(this.p,t.end-2)-t.start):0
 }
 read(){
   const value=pcm(this.take.wave,Math.min(this.p,this.take.end-2))
   this.p+=this.rate+=this.slew
   return value
 }
}

// A second microphone follows the same crank. Keep only the upper register
// so two uncorrelated recordings never fight over the exhaust fundamental.
class UpperMic {
 constructor(sr){
   this.step=48000/sr
   this.a=new Cursor();this.b=new Cursor()
   this.takes=[]
   this.glass=new Pipe(sr,.73,.65)
   this.fade=this.delta=this.side=this.gain=0
 }
 control(bank,rpm,n,active){
   if(!active||rpm<3200||!this.takes.length){
     this.a.take=null;this.fade=this.gain=0
     return
   }
   const old=this.a,step=this.step
   if(old.take){
     old.tune(rpm,step,n)
     if(this.fade>0){this.b.tune(rpm,step,n);return}
     if(old.take.end-old.p>3100*old.rate/step&&Math.abs(rpm/old.rpm()-1)<.126)return
   }
   let best=Infinity,chosen=null,at=0
   const future=rpm+.25*clip(bank.slope,-2700,3400)
   for(const t of this.takes){
     const map=t.map
     // Keep each real limiter burst intact, alternating the two takes.
     if(t.kind==='limit'){
       const score=t===old.take?1:-map.length
       if(score<best){best=score;chosen=t;at=1}
       continue
     }
     const reuse=clip(1-(bank.clock-t.used)/1.1)*450
     for(let j=2;j<map.length-14;j+=3){
       const d=Math.abs(map[j]-rpm)
       const score=d-(t.side?365*ease(t.min-360,t.min,rpm):0)+.57*Math.abs(map[Math.min(j+25,map.length-1)]-future)+reuse+
         (d>rpm*.101?1600:0)+bank.random()*230
       if(score<best){best=score;chosen=t;at=j}
     }
   }
   if(!chosen)return
   chosen.used=bank.clock
   this.a=this.b;this.b=old
   this.a.take=chosen;this.a.p=chosen.start+480*at
   this.a.rate=step*clip(rpm/chosen.map[at],.72,1.42);this.a.slew=0
   if(old.take){
     this.fade=1
     this.delta=1/Math.max(1,Math.min(2250/step,(old.take.end-old.p)*.8/old.rate))
   }
 }
 run(amount){
   let side=this.a.stereo()
   let x=this.a.take?this.a.read():0
   if(this.fade>0){
     const t=this.fade
     const gain=1+1.5*t*(1-t)
     side=blend(side,this.b.stereo(),t)*gain
     x=blend(x,this.b.read(),t)*gain
     this.fade-=this.delta
   }
   this.gain+=((this.a.take?amount:0)-this.gain)*.004*this.step
   const y=this.gain*x
   this.side=side*this.gain+.16*(this.glass.read()-y)
   this.glass.put(y)
   return y
 }
}

// Approximate mesh cycles per metre for reverse and seven forward gears.
const GEAR_MESH=[96,105,86,74,65,57,51,46]
class Recordings {
 constructor(bank,sr,seed){
   this.dt=1/sr;this.step=48000/sr
   this.upper=new UpperMic(sr)
   this.induction=new UpperMic(sr)
   this.grit=new UpperMic(sr)
   this.braking=new UpperMic(sr)
   this.breaker=new UpperMic(sr)
   this.mics={edge:this.upper,induction:this.induction,grit:this.grit,braking:this.braking,limit:this.breaker}
   this.breakLevel=this.gritLevel=this.brakeLevel=0
   this.bite=this.side=this.boxPhase=this.boxRate=this.boxLevel=this.valveLevel=this.tyreSide=this.tyreLoad=0
   this.recovery=261
   this.takes=[];this.shots={};this.add(bank)
   this.now=new Cursor();this.last=new Cursor()
   this.next=0
   this.clock=this.fading=this.fadeStep=this.overlap=this.slope=this.time=this.hold=0
   this.rpm=0;this.mode='idle';this.cabin=false
   this.level=this.air=this.mix=this.skidTime=0;this.lastTyre=-1;this.tyreCorner=0
   this.open=this.low=this.high=this.release=0
   this.playing=this.head=0
   this.events=Array.from({length:12},()=>({p:0,end:0,d:0,g:0,tyre:false}))
   this.shift=null;this.start=null;this.limiter=this.cutTime=this.drop=this.notch=0;this.edge=1
   this.cutDepth=0;this.pressure=.3;this.approach=false
   this.cabinTime=-100;this.cabinMic=null
   this.throat=new Mode(sr,1730,1.52)
   this.collector=new Mode(sr,810,2.7)
   this.bankTone=new Mode(sr,202,1.85)
   this.pipeNote=new Mode(sr,357,1.2)
   this.plenum=new Mode(sr,1190,5.6)
   this.horn=new Mode(sr,3080,6.6)
   this.bloom=this.ring=this.bark=this.breathing=0
   this.exhaustBrake=0
   this.trumpet=new Mode(sr,2630,1.2)
   this.valves=new Mode(sr,4110,1.4)
   this.draw=this.rasp=this.overrun=this.blip=this.pressureTail=0
   this.mount=new Mode(sr,93,2.2)
   this.mesh=new Mode(sr,570,1.3)
   this.clutch=this.catchIn=this.pulse=this.miss=this.breakup=this.spread=0
   this.seed=seed
 }
 add({index,wave}){
   for(const [start,kind,min,max,map,mic,source,side] of index.takes){
     const list=this.mics[kind]?.takes??this.takes
     list.push({start,kind,min,max,map,mic,source,side,wave,end:start+(map.length-1)*480,used:-100})
   }
   for(const name in index){
     if(name==='takes'||name==='sync')continue
     const sounds=this.shots[name]??=[]
     for(const [p,n,rpm,other,apex,endRpm,source,follow] of index[name])
       sounds.push({wave,p,n,rpm,other,apex,endRpm,source,follow,used:-100})
   }
 }
 reset(){
   this.playing=this.limiter=this.cutTime=this.drop=0;this.edge=1;this.shift=this.start=null;this.cutDepth=this.exhaustBrake=0
   this.now.take=null;this.fading=this.rpm=0;this.approach=false;this.cabinTime=-100
   this.draw=this.rasp=this.overrun=this.blip=this.pressureTail=0
   this.breakLevel=this.gritLevel=this.brakeLevel=0
   for(const mic of Object.values(this.mics)){
     mic.a.take=mic.b.take=null;mic.fade=mic.gain=mic.side=0
     mic.glass.buf.fill(0);mic.glass.value=0
   }
   this.bite=this.side=this.boxPhase=this.boxRate=this.boxLevel=this.valveLevel=this.tyreSide=this.tyreLoad=0
   this.tyreCorner=0
   this.bloom=this.ring=this.bark=this.breathing=0
   this.clutch=this.catchIn=this.pulse=this.miss=this.breakup=this.skidTime=this.hold=0
 }
 random(){
   this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
   return this.seed/4294967296
 }
 // Match a little more than a firing period at low revs and several firing
 // periods at redline. Search one complete 720 degree cycle, so even a
 // different microphone can meet the dominant orders in phase.
 match(p,take,speed,rpm){
   const old=this.last,a=old.take.wave,b=take.wave
   const cycle=5760000/rpm
   const size=Math.min(1080,Math.max(620,cycle*.48))
   const stride=size/48,step=cycle/60
   let best=-2,at=p
   for(let j=0;j<60;j++){
     const start=p+j*step
     let xx=1,yy=1,xy=0
     for(let i=0;i<48;i++){
       const x=a[Math.min(old.take.end-1,(old.p+i*stride*old.rate/this.step)|0)]
       const y=b[(start+i*stride*speed)|0]
       xx+=x*x;yy+=y*y;xy+=x*y
     }
     const score=xy/Math.sqrt(xx*yy)
     if(score>best){best=score;at=start}
   }
   this.overlap=clip(1-best,0,.94)
   return at
 }
 seek(rpm,mode,cab,hood){
   const old=this.now,drive=mode==='power',coast=mode==='coast'
   let best=Infinity,chosen=null,at=0
   // Look ahead through the measured pitch contour. Among equally useful
   // runs prefer a fresh region, with the right mic and throttle position.
   const slope=clip(this.slope,-4200,4400)
   // A slow climb at the end of a held note still belongs to that
   // microphone. A brief switch to a pull here sounds like a second cut.
   const sustain=old.take?.kind==='steady'&&Math.abs(slope)<750&&drive
   const holding=this.hold>.24||this.limiter>0||sustain
   const horizon=holding?.55+this.random()*.93:clip(rpm*.000245,.18,1.3)
   for(let k=0;k<this.takes.length;k++){
     const t=this.takes[k],kind=t.kind
     if(rpm<t.min*.72||rpm>t.max*1.43)continue
     let cost=0
     if(mode==='idle'){
       if(kind!=='idle')continue
     }else if(kind==='steady'){
       // A clutch exchange briefly levels the shaft speed. Don't switch
       // to a long sixth-gear hold in the middle of an accelerating run.
       if(!holding||this.shift||!drive||rpm<t.min*.935||rpm>t.max*1.065)continue
       const preferred=cab?'lap':'173346'
       if(!cab&&t.mic==='lap')continue
       cost-=t.mic===preferred?9:4
     }else if(kind==='idle')continue
     else if(kind==='power'||kind==='cabin'){
       if(coast&&rpm>1550&&rpm<8350)continue
       if(cab!==(kind==='cabin'))cost+=3.8
       if(!drive)cost+=mode==='roll'?2.4:5
       if(cab&&t.mic==='lap')cost-=1.7
       // Launch control holds the shaft while the wheels catch up.
       // Retain the same exhaust through that short plateau.
       if(drive&&!cab&&(!holding||this.hold<1.6&&rpm<6850)){
         if(hood&&t.mic===(rpm<4650?'tour':'298509'))cost-=3.5
         if(!hood&&t.mic==='rear')cost-=1.7
         // Retain a continuous pull as far as the pitch map allows.
         // Prefer the closer exhaust under sustained acceleration.
         if(!hood&&t.source==='ak15242_1')cost-=4.6*ease(2550,4550,rpm)
         // The 991.2 full-load sweep has a rougher texture in higher
         // gears. Keep the 991 on quick climbs and launch.
         if(!hood&&t.source==='a9'&&rpm>6400&&slope<1750)cost-=9.5
         if(t.source===old.take?.source&&old.take.kind==='power')cost-=1.75
       }
       if(holding&&kind==='power'&&!cab&&rpm>6980)cost+=.4
     }else if(kind==='roll'){
       if(coast||drive&&(!holding||rpm>5350))continue
       if(drive)cost+=.58
     }else{
       if(drive||mode==='roll'&&rpm>2350)continue
       if(cab!==(kind==='trail'))cost+=3.6
       if(cab&&t.mic==='lap')cost-=1.9
       if(!coast)cost+=2.2
       if(!cab&&t.source===old.take?.source)cost-=1.25
       if(!cab&&coast&&t.source==='ak15242_1'){
         // Retain the same collector on a long descent from the limiter.
         cost-=3.9*ease(4300,6350,rpm)+9*ease(8110,8750,rpm)
       }
     }
     if(old.take&&mode===this.mode&&cab===this.cabin&&old.take.mic!==t.mic)
       cost+=holding&&kind==='roll'?.47:2.85
     if(this.shift?.source===t.source)cost-=coast?7:1.95
     if(t.mic==='173346'&&kind==='roll')cost+=2
     if(holding&&kind==='roll')cost-=1.9
     cost+=.76*clip(1-(this.clock-t.used)/6)+this.random()*.38
     const map=t.map,limit=map.length-1,span=Math.ceil(horizon*100)
     const space=Math.ceil(12000/rpm)+5
     const stride=rpm<2300?1:3
     // Vary the point of entry within a steady stretch independently of
     // the jump time. The same sound should not introduce each join.
     const steady=kind==='steady'
     let first=1,last=limit-space
     if(holding&&(steady||kind==='roll')){
       // Sample the playable region. Drawing from a whole accelerating
       // run would keep clamping to its first usable high-rev frame.
       while(first<last&&Math.abs(rpm/map[first]-1)>.058)first+=stride
       while(last>first&&Math.abs(rpm/map[last]-1)>.058)last-=stride
     }
     const pick=first+this.random()*Math.max(1,last-first-(steady?124:69))
     for(let i=1;i<limit-space;i+=stride){
       const ratio=rpm/map[i],error=Math.abs(ratio-1)
       if(error>.32&&mode!=='idle')continue
       let value=cost
       if(holding){
         value+=(steady?5:1.87)*Math.abs(i-pick)/Math.max(60,last-first)
         if(i+(steady?170:55)>=limit)value+=1.2
       }
       if(mode!=='idle'){
         value+=(holding?1:6)*error+200*Math.max(0,error-.052)
         if(value>best)continue
         // Penalise takes that would force another splice a moment later.
         for(let j=1;j<=4;j++){
           const h=Math.round(span*j*j/16)
           const target=clip(rpm+h*.01*slope,930,9000)
           const diff=Math.abs(target/map[Math.min(limit,i+h)]-1)
           if(i+h>=limit||diff>.062)value+=holding?.83:1.38
           else value+=diff*(holding?.2:2)
         }
       }else if(limit-i<105)value+=2
       if(value>best)continue
       const p=t.start+i*480
       const repeat=t===old.take&&Math.abs(old.p-p)<(holding?15800:3100)?2:0
       const score=value+repeat+this.random()*(holding?.38:.55)
       if(score<best){best=score;chosen=t;at=i}
     }
   }
   if(!chosen)return
   this.next=.48+this.random()*1.14
   if(chosen.kind==='steady')this.next=1.67+this.random()*4.4
   if(chosen.kind==='roll')this.next=1.17+this.random()*1.45
   if(mode==='idle')this.next=.68+this.random()*1.2
   this.time=0;this.mode=mode;this.cabin=cab
   this.now=this.last;this.last=old
   const next=this.now
   next.take=chosen
   let p=chosen.start+at*480
   if(old.take){
     const speed=rpm/chosen.map[at]
     p=this.match(p,chosen,speed,rpm)
     const left=(old.take.end-old.p)/Math.max(old.rate,.01)
     const change=holding||coast&&old.take.source!==chosen.source
     const room=(chosen.end-p-2)/speed/48000
     const length=Math.min(room,change?(coast?.165:.106):clip(218/rpm,.024,.051))
     this.fadeStep=1/Math.max(1,Math.min(left*.88,length/this.dt))
     this.fading=1
   }
   next.p=p;next.slew=0;next.rate=this.step*clip(rpm/next.rpm(),.72,1.42)
   chosen.used=this.clock
 }
 control(s,load,n,hunt,wander,gear){
   const dt=n*this.dt
   // The flywheel loses a little speed on each interruption. The model
   // already accounts for shaft speed, so cap the extra dip at high revs.
   const off=this.cutTime>0
   const previousShaft=this.rpm+this.drop
   this.drop+=((off?this.notch:0)-this.drop)*Math.min(1,dt*(off?90:72))
   // The physics runs individual ignition cuts. Dampen only the
   // repeated high-frequency bounce in the rotating assembly.
   const shaft=this.limiter>0&&this.rpm>8500&&s.rpm>8600?
     blend(previousShaft,s.rpm,1-Math.exp(-dt*15)):s.rpm
   const rpm=shaft-this.drop*ease(8050,8480,s.rpm)
   // Load and unload the contact patch over successive blocks. Wheel
   // spin and lock add a local pitch change to the selected tyre take.
   this.tyreLoad+=(s.slip-this.tyreLoad)*(1-Math.exp(-dt*12))
   const shift=this.shift
   if(shift){
     // The first part belongs to the real clutch exchange. Once the clutch
     // bites, draw its tail down to the actual wheel-driven engine speed.
     const map=shift.follow
     let source
     if(map&&shift.p>=shift.coupled){
       const frame=(shift.p-shift.coupled)/480,i=Math.min(map.length-2,frame|0)
       source=blend(map[i],map[i+1],clip(frame-i))
     }else{
       const t=clip((shift.p-shift.apex)/(shift.coupled-shift.apex))
       source=blend(shift.entry,shift.exit,t)
     }
     const target=clip(rpm/source,.66,1.3)
     const exchange=(shift.p-shift.from)/(shift.apex-shift.from)
     const grip=shift.up?ease(.28,1.08,exchange):ease(.66,1.13,exchange)
     const engage=shift.up?blend(shift.ratio,target,ease(.56,1.08,exchange)):target
     const rate=blend(shift.speed,engage,grip)
     shift.slew=(rate*this.step-shift.d)/n
   }
   const slope=this.rpm?(rpm-this.rpm)/dt:0
   this.slope+=(slope-this.slope)*Math.min(1,dt*32)
   this.hold=Math.abs(this.slope)<185&&!shift?this.hold+dt:0
   this.rpm=rpm
   const cab=s.inside>.48||s.external>.5&&s.front>.54
   // Pressure lingers in the exhaust after the throttle closes. The two
   // heads must still follow the wheels as that energy dies away.
   const pedalLoad=clip(this.limiter>0?Math.max(s.throttle,load):shift?.up?load:s.gas)
   const decay=this.overrun>.2?16-7*this.spread:29
   this.pressureTail=Math.max(pedalLoad,this.pressureTail*Math.exp(-dt*decay))
   const gas=this.pressureTail
   let mode='power'
   if(rpm<998)mode='idle'
   else if(gas<(this.mode==='coast'?.135:.065))mode='coast'
   else if(gas<(this.mode==='roll'?.47:.36)&&rpm<5620)mode='roll'
   // Keep the wheels driving the same coast mic under a braking blip.
   // If a new take is needed on the way up, cue it near the peak.
   const matching=shift&&!shift.up&&s.throttle<.12
   if(matching)mode='coast'
   const t=this.now.take
   // Keep the subtlety of the original driver's small changes in load.
   // Both cursors see the same crank throughout a join.
   const steady=t&&(t.kind==='steady'||t.kind==='roll')&&this.limiter<=0
   const breath=steady?(.67*wander+.33*hunt)*ease(600,150,Math.abs(this.slope)):0
   if(t){
     const target=rpm*(1+.011*breath)
     this.now.tune(target,this.step,n)
     if(this.fading>0)this.last.tune(target,this.step,n)
   }
   if(this.fading<=0){
     const limit=mode==='idle'?1.5:matching?.23:mode==='coast'?(rpm>8100?.155:.105):
       shift?.up&&shift.p<shift.apex?.27:t?.kind==='steady'?.09:.071
     const end=t&&(t.end-this.now.p)<(rpm<4200?2680:1560)*this.now.rate/this.step
     const slip=t&&Math.abs(rpm/this.now.rpm()-1)>limit&&this.time>.04
     const change=this.time>this.next&&this.hold>.24
     if(!t||end||slip||change||mode!==this.mode||cab!==this.cabin){
       if(matching&&shift.p<shift.apex){
         this.seek(Math.max(rpm,.945*shift.peak),mode,cab,s.hood>.5)
         if(this.now.take)this.now.rate=this.step*clip(rpm/this.now.rpm(),.72,1.42)
       }else this.seek(rpm,mode,cab,s.hood>.5)
     }
   }
   const rev=clip((rpm-1000)/7900)
   const pedal=Math.sqrt(gas)
   this.overrun*=Math.exp(-dt*(3.48-2.14*this.spread))
   this.blip*=Math.exp(-dt*5.2)
   // The exhaust remains hot after the intake closes. The wider the
   // ratio step, the longer the high orders persist on engine braking.
   const trailing=ease(2850,5300,rpm)*(1-s.throttle)*(.43*s.brake+.57*this.overrun)
   this.exhaustBrake+=(trailing-this.exhaustBrake)*(1-Math.exp(-dt*(trailing>this.exhaustBrake?28:10+22*s.throttle)))
   const coast=.204+.5*rev+.23*s.brake+.09*this.exhaustBrake+this.overrun*(.59+.02*s.inside)
   const loud=.62+.4*rev+.31*rev*rev
   const idle=1-ease(1050,1820,rpm)
   const volume=blend(coast,loud,matching?.24*pedal:pedal)*(1-this.blip*(.19*s.inside+.08))+.15*idle*(1-gas)+.22*this.exhaustBrake
   const front=s.external*s.front
   this.level=volume*(1-.19*s.inside-.07*s.hood)*(1+.17*s.external-.27*front)*(1+.12*breath)
   this.open=.355+(.09+.2*ease(6320,8200,rpm))*gas+.067*rev+.19*breath-.14*s.external
   this.high=.08*this.overrun+(matching?.12:gas)*(.04+.17*ease(6550,8430,rpm))+.13*s.hood+.29*breath-.14*s.external+.055*front
   // Open throttles expose the intake runners. Excite them with the
   // actual microphone signal so individual firings and misses survive.
   const wide=ease(.16,.95,gas)*(1-this.blip*(.84+.08*s.inside))
   const draw=(.11*ease(4800,6250,rpm)+.89*ease(6250,7540,rpm))*Math.max(wide,this.overrun*.61)
   const rasp=ease(7330,8690,rpm)*wide
   // As harmonics pass through the inlet resonances, the lower one
   // gives way to the upper one. Leave their centres fixed in Hz so
   // they catch successive orders instead of whistling with the crank.
   const flow=wide*(1-this.cutDepth*.9)
   const reach=ease(6590,8040,rpm)
   const bloom=flow*reach*(1-.84*ease(7900,8690,rpm))
   const ring=flow*ease(7700,8650,rpm)
   this.bloom+=(bloom-this.bloom)*(1-Math.exp(-dt*36))
   this.ring+=(ring-this.ring)*(1-Math.exp(-dt*42))
   this.breathing=clip((wander-hunt)*1.6,-.65,.65)
   const gulp=matching?ease(0,2000,shift.p-shift.from)*ease(2500,0,shift.p-shift.apex):0
   this.bark+=(gulp*(.25+.8*this.spread)-this.bark)*(1-Math.exp(-dt*115))
   this.draw+=(draw-this.draw)*(1-Math.exp(-dt*51))
   this.rasp+=(rasp-this.rasp)*(1-Math.exp(-dt*44))
   // Different exhaust orders come through the tailpipes at different
   // speeds. Keep this layer low at launch and ease it back on the cut.
   this.bite=(.045*bell(rpm,6960,385)+.115*bell(rpm,8210,440))*wide
   this.upper.control(this,rpm,n,this.draw>.003||this.exhaustBrake>.005)
   this.induction.control(this,rpm,n,this.draw>.003&&rpm>5100)
   // Follow the load through distinct power and trailing-throttle mics.
   // Preserve the flutter of a sustained limiter burst on its own clock.
   const cutting=this.limiter>0&&s.throttle>.4&&rpm>8450
   this.breakLevel+=((cutting?1:0)-this.breakLevel)*(1-Math.exp(-dt*(cutting?14:62)))
   this.breaker.control(this,8880,n,this.breakLevel>.002)
   this.gritLevel=wide*ease(4200,6450,rpm)*(.22+.39*reach+.132*ring+.15*bell(rpm,7040,380))*(1-.64*this.breakLevel)
   this.brakeLevel=this.exhaustBrake*(.74+.28*this.overrun)*ease(3380,5100,rpm)
   this.grit.control(this,rpm,n,this.gritLevel>.002||this.grit.gain>.002)
   this.braking.control(this,rpm,n,this.brakeLevel>.002||this.braking.gain>.002)
   // The cam train keeps turning on a closed throttle. The induction
   // roar, in contrast, follows pedal opening and fades through a lift.
   this.valveLevel=ease(5300,8850,rpm)*(.033+.039*wide)
   // Approximate gear mesh from rear wheel speed and the selected gear.
   // Keep the shaft turning during a blip, with the load off the teeth.
   const wheel=Math.abs(s.speed+.5*(s.wheelRL+s.wheelRR))
   const ratio=GEAR_MESH[gear]||GEAR_MESH[1]
   const hz=wheel*ratio
   const engaged=shift?ease(.015,.15,(shift.p-shift.apex)/48000):1
   this.boxRate+=(Math.min(4900,hz)*this.dt-this.boxRate)*(1-Math.exp(-dt*160))
   const whine=ease(6,23,wheel)*(.002+.018*s.inside)*(.44+.42*s.throttle+.58*s.brake)
   this.boxLevel+=(whine*engaged-this.boxLevel)*(1-Math.exp(-dt*65))
 }
 passing(motion,speed){
   // Time the broadband peak to the closest approach. Emission still
   // goes through the listener's propagation delay and moving pan.
   if(!motion.far||speed<9||motion.front<.51){this.approach=false;return}
   const time=motion.distance*(2*motion.front-1)/speed
   if(this.approach||motion.closing<8||time>.64||time<.04||motion.distance>48)return
   this.approach=true
   this.fire('rush',7600,.39*clip(speed/42,0,1.42),0,0,.64-time)
 }
 fire(name,rpm,level,rand,other=0,offset=0){
   const list=this.shots[name]
   if(!list)return
   let take=null,score=Infinity
   if(name==='tyre'){
     this.lastTyre=(this.lastTyre+1+Math.floor((1+rand)*.499*(list.length-1)))%list.length
     take=list[this.lastTyre]
   }else for(const q of list){
     const d=other?Math.abs(other/rpm-q.other/q.rpm)*9:0
     // Keep a pull on one exhaust mic. A short stack of close-ratio
     // cabin shifts benefits from changing the intake recording.
     const match=q.source&&q.source===this.now.take?.source
     const sustained=name==='down'&&(q.source==='a2'||q.source==='ak15242_1')
     const cut=name==='up'&&rpm>7900&&q.source==='ak15242_1'
     const repeat=name==='insideUp'&&other/rpm>.73&&this.clock-this.cabinTime<4.2&&q.source===this.cabinMic
     const cost=d+Math.abs(rpm/q.rpm-1)*4+2.6*clip(1-(this.clock-q.used)/10)+this.random()*.64-(match?1.5:0)-(sustained?1.32:0)-(cut?1.79:0)+(repeat?1.38:0)-(q.follow?.length?1.2:0)
     if(cost<score){score=cost;take=q}
   }
   take.used=this.clock
   if(name==='insideUp'){this.cabinMic=take.source;this.cabinTime=this.clock}
   const slot=this.head++%this.events.length,e=this.events[slot]
   if(e===this.shift)this.shift=null
   if(e===this.start)this.start=null
   this.playing|=1<<slot
   e.p=e.from=take.p+48000*offset;e.end=take.p+take.n;e.wave=take.wave
   e.g=level;e.tyre=name==='tyre';e.rush=name==='rush';e.fade=1;e.attack=1;e.slew=0
   const change=!!other
   const speed=e.tyre?clip(rpm/take.rpm,.74,1.18)*(1+.028*rand):
     name==='start'?1:clip(rpm/take.rpm,change?.76:.93,change?1.14:1.07)
   e.d=this.step*speed
   if(e.tyre){
     // Stagger the four corners, alternating axles and sides.
     e.corner=this.tyreCorner++&3
     e.bias=rand*.072
     this.skidTime=(.46+.12*rand)*take.n/(speed*48000)
   }

   if(change){
     if(this.shift){
       this.shift.g*=this.shift.weight
       this.shift.fade=1-this.dt*126
     }
     this.shift=e
     e.weight=0
     e.up=name==='up'||name==='insideUp'
     e.speed=speed;e.source=take.source;e.peak=rpm
     e.ratio=clip(other/take.other,.74,1.26)
     e.apex=take.p+(take.apex?48*take.apex:take.n*.56)
     // Remove pre-roll, not pitch. The PDK blip peaks at 55% of
     // its 140 ms stroke, with a little more time for wider splits.
     const lead=e.up?(take.source==='ak15242_1'?.153:.112):.060+.039*this.spread+.009*rand
     e.p=e.from=Math.max(e.from,e.apex-48000*speed*lead)
     e.tail=e.end-e.apex
     e.follow=take.follow
     e.coupled=e.end-(e.follow?(e.follow.length-1)*480:0)
     e.entry=e.up?take.other:take.rpm
     e.exit=e.follow?e.follow[0]:take.endRpm||e.entry
   }
   if(name==='start')this.start=e
 }
 shiftTo(up,from,to,throttle,brake,inside,rnd){
   const cabin=inside>.5&&(up?from>7150:to>5500)
   const key=up?(cabin?'insideUp':'up'):(cabin?'insideDown':'down')
   const level=up?(.54+.81*throttle)*clip(from/8100,.49,1)*(1-.13*inside):
     (1.05+.28*brake+.29*clip((to-from)/2500)+.08*rnd)*(1-.24*inside)*clip(to/6900,.5,1)
   if(!up){
     // Gear spacing controls the time available for the blip. A
     // larger ratio step pushes a longer pulse through the mounts.
     this.spread=ease(.16,.36,(to-from)/Math.max(950,from))
     this.overrun=clip(to/8000)*(.44+.24*this.spread+.32*brake)
     this.blip=1-.31*this.spread
   }
   this.catchIn=up?.097:.076+.045*this.spread+.028*(1-brake)
   this.torque=(up?throttle:.84+.66*brake)*clip(Math.abs(to-from)/2200,.38,1)
   this.fire(this.shots[key]?key:up?'up':'down',up?from:to,level,rnd,up?to:from)
 }
 limit(rnd,rpm){
   // Cut pressure, never retrigger a firecracker for each spark cut.
   const repeated=this.limiter>0
   this.limiter=.14
   const excess=ease(8710,9025,rpm)
   // The physics interrupts torque every 90 ms. Residual pressure
   // can bridge a short cut. A longer interruption clears the bank
   // and takes longer to refill on the next firing strokes.
   const severity=repeated?this.random()**1.4:.5
   this.cutTime=repeated?.012+.052*severity+.006*rnd:.026+.011*excess+.018*rnd
   this.pressure=repeated?.93-.42*severity:.51-.19*excess+.33*this.random()
   this.recovery=repeated?315-195*severity:130+145*this.random()+95*(1-excess)
   this.notch=repeated?8+60*severity:29+21*excess+13*rnd
 }
 run(s){
   const dt=this.dt
   this.time+=dt;this.clock+=dt
   this.mix=Math.min(1,this.mix+dt*8)
   this.skidTime-=dt;this.cutTime-=dt;this.limiter-=dt
   let y=this.now.take?this.now.read():0
   if(this.fading>0){
     const t=this.fading*this.fading*(3-2*this.fading)
     y=blend(y,this.last.read(),t)*(1+1.39*this.overlap*t*(1-t))
     this.fading-=this.fadeStep
   }
   this.air+=(y-this.air)*Math.min(.95,this.open*this.step)
   this.low+=(y-this.low)*(.095*this.step)
   this.release+=(this.level-this.release)*dt*195
   const tone=this.air+(y-this.low)*this.high
   const cut=this.cutTime>0
   // During a cut individual firing opportunities drop out. Leave
   // induction and the low orders turning between those impulses.
   if(this.limiter>0){
     this.pulse+=s.rpm*dt/20
     if(this.pulse>=1){
       this.pulse--
       this.miss=cut&&this.random()>this.pressure?1:0
     }
   }else this.miss=0
   this.cutDepth+=((this.limiter>0?1:0)-this.cutDepth)*dt*41
   this.breakup+=(this.miss-this.breakup)*dt*2700
   this.edge+=((cut?this.pressure:1)-this.edge)*Math.min(1,dt*(cut?134:this.recovery))
   // Low pressure in the collectors outlasts the high-frequency firing edge.
   const firing=tone-(tone-this.low)*(.21*this.cutDepth+.115*this.breakup)
   const body=firing*this.edge+this.low*(.49+.22*this.edge)*(1-this.edge)
   let sum=0,duck=1,change=0
   this.tyreSide=0
   for(let bits=this.playing;bits;bits&=bits-1){
     const i=31-Math.clz32(bits&-bits),e=this.events[i],w=e.wave
     let weight=1
     if(e===this.start){
       if(s.throttle>.05||s.speed>1)e.fade=1-50*dt
       const left=e.end-e.p
       e.d=this.step*(1+.17*ease(105600,17200,left))
       weight=clip(left/18700)
       duck*=1-e.attack*weight
     }else if(e.rush){
       weight=s.external*(.28+2.88*s.front*(1-s.front))*clip((e.p-e.from)/740)
     }else if(e===this.shift){
       // A clutch exchange is a single acoustic event. Cross into the
       // recorded shift through the opening, stay on that mic through
       // the catch, then return to the wheel-driven take on the tail.
       const attack=ease(0,e.up?540:360+980*this.spread,e.p-e.from)
       const tail=ease(0,e.up?.69:1.25-.77*this.spread+.16*s.brake,(e.end-e.p)/e.tail)
       const grab=ease(.03,.64,s.throttle)*ease(0,4200,e.p-e.apex)
       const follow=e.up?.995:(.33+.16*this.spread+.48*ease(0,1770,e.p-e.apex))*(1-.76*grab)
       e.weight=weight=attack*tail*follow
       duck*=Math.sqrt(1-weight*weight)
       change=pcm(w,e.p)*e.g*weight
       e.d+=e.slew
     }else if(e.tyre){
       weight=clip(Math.min(e.p-e.from,e.end-e.p)/5400)*ease(.04,.44,s.slip)*(1-s.rough)
       const front=!(e.corner&1),right=e.corner===1||e.corner===2
       const wheel=front?(right?s.wheelFR:s.wheelFL):(right?s.wheelRR:s.wheelRL)
       const load=front?s.frontScrub:s.rearScrub
       const slip=clip(wheel/17,-1,1)
       const patch=clip((s.slip-this.tyreLoad)*9,-1,1)
       // Tread unloads in patches on the way back to grip. Each corner
       // has its own pitch and falls away at a different rate.
       const release=Math.max(0,-patch)
       const tread=e.corner<2?this.breathing:-this.breathing
       const pitch=.51+.428*s.slip+.17*load+.13*clip(s.speed/44)+(front?.051:-.055)
         +.19*slip+e.bias*(1+.7*release)+.104*patch+.043*this.tyreLoad*patch*s.tyrePan+.094*tread
       weight*=(1-release*(front?.17:.32))*(1+.45*tread)
       const target=this.step*clip(pitch,.51,1.28)
       e.d+=(target-e.d)*dt*(target>e.d?17:front?11:7)
       e.pan=(right?.25:-.25)+.38*s.tyrePan
       weight*=clip(.58+.42*load+.23*Math.abs(slip)+2.2*(s.slip-this.tyreLoad),.34,1.18)
     }
     e.attack*=e.fade
     if(e!==this.shift){
       const g=e.g*e.attack*weight*(e.tyre?s.slip:1)
       const x=pcm(w,e.p)
       if(e.tyre)this.tyreSide-=x*g*e.pan
       sum+=x*g
     }
     e.p+=e.d
     if(e.p>=e.end||e.attack<.0004){
       this.playing&=~(1<<i)
       if(e===this.shift)this.shift=null
       if(e===this.start)this.start=null
     }
   }
   const burst=this.breakLevel
   const raw=body*this.release*duck*(1-.05*burst)+change
   const pipe=this.pipeNote.run(raw)
   const motor=raw-(this.exhaustBrake*.44+.23*this.rasp+this.bloom*(.37+.18*this.breathing))*pipe
   const throat=this.throat.run(motor),trumpet=this.trumpet.run(motor)
   const open=this.draw*(1-.26*this.cutDepth)*(1-.18*s.inside+.16*s.hood+.12*s.front)
   // Ease the strong sixth order as it crosses 810 Hz. Retain the
   // half-order growl beneath it, particularly on the exterior mic.
   const exhaust=this.bankTone.run(motor)*.56-this.collector.run(motor)*.35
   const tail=this.exhaustBrake*(throat*.24+trumpet*.1+.45*exhaust)
   const intake=open*(.09*throat+.14*trumpet)+this.rasp*(.055*throat+.038*trumpet)
   const bright=open*(.133+this.bite)+this.rasp*(.19+.13*this.breathing)
   const brake=.114*this.exhaustBrake+.095*this.overrun*ease(3200,4600,this.rpm)
   const flow=(duck+.23*(1-duck)*this.exhaustBrake)*(.17+.83*this.edge)*(1-.34*burst)
   const edge=this.upper.run((bright+brake)*flow*(1-.54*this.cutDepth)*(1-.64*s.inside))
   // The onboard mic adds the upper firing orders to the exhaust.
   // Let the last thousand revs open the airbox even in the cockpit.
   const intakeGain=(.126*open+.24*this.rasp)*(1-.36*this.breathing)*ease(5100,6250,this.rpm)
   const induction=this.induction.run(intakeGain*duck*(1-.12*s.inside)*(1-.26*this.cutDepth))
   const valves=this.valves.run(tone)*(this.valveLevel+(.07*open+.18*this.rasp)*duck)*(1-.65*this.cutDepth)
   const plenum=this.plenum.run(motor+induction)
   const horn=this.horn.run(motor+edge)
   const surge=plenum*(1.44*this.bloom+.62*this.bark)*(1+.72*this.breathing)
     +horn*(.79*this.ring+.45*this.bark)*(1-.67*this.breathing)
   const grit=this.grit.run(this.gritLevel*duck*(1-.5*s.inside)*(1.16+.42*this.breathing))
   const braking=this.braking.run(this.brakeLevel*(.4+.6*duck)*(1-.58*s.inside))
   const limiter=this.breaker.run(.275*burst*(1-.46*s.inside))
   this.side=this.upper.side+this.induction.side*.87+this.tyreSide+.63*this.grit.side+.44*this.braking.side
   this.boxPhase+=this.boxRate
   if(this.boxPhase>=1)this.boxPhase--
   const gearbox=this.boxLevel*Math.sin(TAU*this.boxPhase)
   // The clutch closing puts an impulse through the mounts. Its bass
   // travels through the body even in the middle of a torque cut.
   let catchSound=0
   if(this.catchIn>0&&(this.catchIn-=dt)<=0)this.clutch=this.torque
   if(this.clutch>.00001){
     const drive=this.clutch
     this.clutch*=1-(this.shift?.up?81:76-31*this.spread)*dt
     catchSound=this.mount.run(drive)*(1.54+1.2*s.inside)+this.mesh.run(drive+motor*drive)*.91
   }
   return motor*(1-.045*this.draw)+exhaust*open*(1-.63*s.inside)+intake+tail
     +edge+induction+surge+valves+gearbox+catchSound+sum+grit+braking+limiter
 }
}

// Distant calls run independently of engine speed. Overlap the stream at
// different positions so its individual splashes do not mark a loop point.
class Field {
 constructor({index,wave},sr){
   this.index=index;this.wave=wave;this.step=44100/sr;this.sr=sr
   this.bird=1.61*sr;this.bell=.46*sr;this.birdNo=this.bellNo=0
   this.mid=this.pan=this.voice=this.clank=this.p=this.q=this.bp=this.bq=this.birdSide=0
   this.water=index.brook[0][0];this.water2=this.water+90037
   this.chirp=this.stop=0;this.fall=index.falls[0][0];this.insect=index.insect[0][0]
   this.buzz=this.brake=this.tick=this.road=this.roll=this.fleck=0;this.gust=index.gust[0][0];this.steel=false;this.contacts=this.mask=this.slot=this.grains=0
   this.last=Object.create(null)
   for(const name in index)this.last[name]=0
   this.side=this.hitPan=0
   this.bassRate=1-Math.exp(-TAU*135/sr)
   this.voices=Array.from({length:16},()=>({p:0,end:0,d:0,g:0,wait:0,low:0,alpha:0,start:0,fade:0,idle:false,pan:0}))
 }
 play(name,level,pitch,x,delay=0,grain=0){
   const list=this.index[name],n=list.length,last=this.last[name]||0
   const j=this.last[name]=(last+1+Math.floor((x+1)*.499*(n-1)))%n
   // Dense tyre grains should not cut off a longer impact or debris tail.
   const free=~this.mask&65535
   const i=free?31-Math.clz32(free):this.slot++&15
   const pair=list[j],v=this.voices[i]
   this.mask|=1<<i
   v.p=pair[0];v.end=pair[1];v.d=this.step*pitch*(1+.147*x)
   v.idle=name==='idle';v.fade=0
   v.pan=this.hitPan
   v.bass=0
   v.heavy=name==='stone'||name==='stones'||name==='buckling'||name==='crumple'||name==='chassis'||name==='shock'
   v.origin=v.p
   // Leave short scrape grains and loose chips intact. Heavy contact
   // recordings carry a long rolling tail that stacks with the scrape.
   v.damp=v.heavy&&!grain?1/(v.end-v.p):0
   if(grain){
     const length=Math.min(grain*44100,(v.end-v.p)*.72)
     v.p+=(v.end-v.p-length)*(.49+.33*x)
     v.start=v.p;v.end=v.p+length;v.fade=5/length
   }
   v.g=level;v.wait=this.sr*delay;v.low=0;v.alpha=clip(pitch*.79,.21,.97)
 }
 run(s,x,y,rolling){
   const w=this.wave,step=this.step
   if(rolling>.1&&--this.road<=0){
     this.road=this.sr*(.253+.068*x)/(rolling+.25)
     this.play('road',rolling*(.043+.025*s.grip)*(1-.64*s.rough),.45+.56*rolling,y)
   }
   if(rolling>.04&&s.rough>.04&&s.kerb<.1&&--this.roll<=0){
     const snow=s.snow>.2,grass=s.grass>.2
     this.roll=this.sr*(.021+.014*x)/(.59+rolling)
     this.play(snow?'snowpack':grass?'blades':'pebbles',s.rough*rolling*(snow?.086:grass?.077:.122),snow?.81:grass?.88:.83+.37*rolling,y,0,.063+.038*x)
     if(this.fleck<=0){
       this.fleck=this.sr*(.39+.14*y)
       this.play(snow?'powder':grass?'turf':'track',s.rough*rolling*(snow?.21:grass?.14:.18),snow?.86:.68+.59*rolling,x,0,snow?.41:0)
     }
   }
   if(this.fleck>0)this.fleck--
   if((s.scrape>.06||s.kerb>.1)&&rolling>.04&&--this.grains<=0){
     if(s.scrape>.06){
       this.hitPan=s.hitPan*.59
       this.grains=this.sr*(.12+.071*y)/(.52+rolling)
       const name=this.steel?(x>.44?'skate':'steel'):x>.09?'scatter':'stones'
       if(!this.steel&&y>.31)this.play('stone',.12*rolling*s.scrape,1.22+.46*x,y,0,.12)
       this.play(name,(.49+.17*y)*s.scrape*rolling,.62+.49*rolling,x,0,.23+.091*y)
       this.hitPan=0
     }else{
       this.grains=this.sr*2.14/Math.max(6,s.speed)
       this.play('axle',.22*s.kerb*rolling,1.37,x,0,.074)
       this.play('strip',.42*s.kerb*rolling,.51+.74*rolling,x,0,.53)
       this.play(y>.54?'ridge':'kerb',.219*s.kerb*rolling,.51+.67*rolling,y,2.46/Math.max(4,s.speed),.28)
     }
   }
   if(s.brake>.09&&s.speed>.21&&s.speed<12&&--this.brake<0){
     this.brake=this.sr*(.09+.05*x)
     this.play('rub',.042*s.brake*(1-s.speed/12),.51+.038*s.speed,y,0,.24)
   }
   if(s.rpm<1280&&s.gas<.12&&!this.recorded&&--this.tick<=0){
     this.tick=this.sr*(1.21+.11*y)
     this.play('idle',.073*(1-s.gas),1.16,x)
   }
   let contact=0
   this.side=0
   for(let bits=this.mask;bits;bits&=bits-1){
     const i=31-Math.clz32(bits&-bits),v=this.voices[i]
     if(v.wait-->0)continue
     v.low+=(pcm(w,v.p)-v.low)*v.alpha
     if(v.idle&&s.rpm>1280)v.g*=1-36/this.sr
     // Keep the initial body thump. Long low-frequency tails on the
     // rock and chassis recordings can otherwise mask the debris.
     let value=v.low
     if(v.heavy){
       v.bass+=(value-v.bass)*this.bassRate
       value-=v.bass*(.18+.59*ease(1750,9600,v.p-v.origin))
       if(v.damp)value*=1-ease(.31,.85,(v.p-v.origin)*v.damp)
     }
     const sample=v.g*value*(v.fade?Math.min(1,(v.p-v.start)*v.fade,(v.end-v.p)*v.fade):1)
     contact+=sample;this.side+=sample*v.pan;v.p+=v.d
     if(v.p>=v.end)this.mask&=~(1<<i)
   }
   const gust=this.index.gust[0]
   const air=pcm(w,this.gust)*(.003+.007*rolling)*(1-s.tunnel)*(1-.8*s.inside)
   this.gust+=step*.81
   if(this.gust>=gust[1])this.gust=gust[0]
   this.contacts=contact+air
   if(--this.bird<0){
     this.birdNo=(this.birdNo+1+Math.floor((1+x)*2.49))%6
     const pair=this.index.bird[this.birdNo]
     this.p=pair[0];this.q=pair[1];this.voice=step*(1+.076*y)
     this.birdSide=x*.77;this.bird=(9+3.7*y)*this.sr
   }
   if(--this.bell<0){
     this.bellNo=(this.bellNo+(y>0?1:3))%4
     const pair=this.index.bell[this.bellNo]
     this.bp=pair[0];this.bq=pair[1];this.clank=step*(.96+.069*x)
     this.bell=(pair[1]-pair[0])/this.clank+(1.7+1.49*y)*this.sr
   }
   let bird=0,bell=0,brook=0,bank=0
   if(this.p<this.q){
     bird=pcm(w,this.p)*(.001+.025*s.trees+.032*s.meadow)*(1-.57*rolling)
     this.p+=this.voice
   }
   if(this.bp<this.bq){bell=pcm(w,this.bp)*s.herd*.059;this.bp+=this.clank}
   if(s.water>.001){
     const pair=this.index.brook[0]
     // The nearby bank is distinct from the broader spray beyond it.
     const near=pcm(w,this.water),far=pcm(w,this.water2)
     bank=(near-far)*s.water*.028
     brook=(near+far*.63)*s.water*.122
     this.water+=step*.94;this.water2+=step*1.058
     if(this.water>=pair[1])this.water=pair[0]
     if(this.water2>=pair[1])this.water2=pair[0]
   }
   if(s.falls>.001){
     const pair=this.index.falls[0]
     brook+=pcm(w,this.fall)*s.falls*.165
     this.fall+=step
     if(this.fall>=pair[1])this.fall=pair[0]
   }
   if(s.meadow>.01&&rolling<.34){
     if(--this.buzz<=0){
       const call=this.index.buzz[Math.min(2,Math.floor(1.5*(1+x)))]
       this.chirp=call[0];this.stop=call[1];this.buzz=(5+1.6*y)*this.sr
     }
     if(this.chirp<this.stop){
       bird+=pcm(w,this.chirp)*.038*s.meadow*(1-rolling/.34)
       this.chirp+=step
     }
     const pair=this.index.insect[0]
     bird+=pcm(w,this.insect)*s.meadow*.017*(1-rolling/.34)*(.63+.37*Math.sin(this.insect*.000013))
     this.insect+=step
     if(this.insect>=pair[1])this.insect=pair[0]
   }
   this.mid=bird+bell+brook
   this.pan=bird*this.birdSide+bell*.65*s.herdPan+brook*.48*s.waterPan+bank
 }
}
