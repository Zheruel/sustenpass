import {decodeField,pcmBank,extendedBank} from './sound-decode.mjs'
// Fixed control trace. Use the actual installed worklet source and production bank.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const r4=process.argv.includes('--r4')
const before=process.argv.includes('--before'),root=r4?'.tmp/sound/r4base/':before?'.tmp/sound/before/':''
const dir=process.env.MIX|| (r4?'.tmp/sound/gt3/baseline':before?'.tmp/sound/original':'reports/sound')
mkdirSync(dir,{recursive:true})
const program=readFileSync(root+'src/engine.js','utf8')
const moduleFor=code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const {FlatSix,idleState}=await moduleFor(program)
let bank
global.window={sustenGT3(index,data){bank=pcmBank(index,data)}}
await import('../'+root+'public/sound/gt3.js')
const extra=before||r4||process.argv.includes('--core')?null:await extendedBank()
function install(engine){
 engine.install(bank)
 if(extra)engine.install(extra)
}
let field
if(!before){
 window.sustenField=(index,data)=>{field=decodeField(index,data)}
 await import('../public/sound/field.js')
}
const sr=48000,limit=x=>Math.max(0,Math.min(1,x))
function save(file,l,r){
 const b=Buffer.alloc(44+l.length*4)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22)
 b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34)
 b.write('data',36);b.writeUInt32LE(b.length-44,40)
 for(let i=0;i<l.length;i++){
  if(!(Math.max(Math.abs(l[i]),Math.abs(r[i]))<1))throw Error(file+' invalid at '+i)
  b.writeInt16LE(Math.round(l[i]*32767),44+i*4);b.writeInt16LE(Math.round(r[i]*32767),46+i*4)
 }
 writeFileSync(file+'.wav',b)
}
function drive(t,p){
 const u=t%28
 p.inside=+(t>=28&&t<56);p.start=1;p.trees=+(u<6);p.meadow=p.herd=+(u<5);p.herdPan=.8
 if(t>=56)return pass(t-56,p)
 if(u<3)return
 const up=[3,6,9,12.5,16],down=[19,20.5,22,23.5]
 p.gear=up.filter(x=>x<=u).length-down.filter(x=>x<=u).length
 p.shift=9*Math.floor(t/28)+p.gear+2*down.filter(x=>x<=u).length
 const a=up[p.gear-1],b=up[p.gear]||18
 p.rpm=u<18?(p.gear===1?950:6350)+(p.gear===1?8020:2620)*limit((u-a)/(b-a)):u<19?8970-3560*(u-18):u<23.5?7850-2600*((u-19)%1.5)/1.5:7850-6900*limit((u-23.5)/3.3)
 p.gas=p.throttle=+(u<18);p.brake=+(u>=18&&u<26)*.76
 p.speed=limit((u-3)/15)*68*limit((26-u)/8)
 p.pop=+(u>=18&&u<18.1);p.slip=.56*limit(1-Math.abs(u-21));p.grip=p.slip
 p.stone=+(u>5&&u<13);p.tunnel=+(u>9&&u<12.5);p.water=+(u>24)
 p.jolt=+(u>14&&u<14.06);p.rough=+(u>23&&u<24)*.62
}
function pass(t,p){
 const x=42*(t-3.5),d=Math.hypot(x,5)
 Object.assign(p,{speed:42,rpm:6900+t*200,gear:3,gas:.88,throttle:.88,listener:{distance:d,side:x/d,closing:-42*x/d,angle:Math.acos(-x/d)}})
}
const scenes={
 paddles:[10,(t,p)=>drive(17+t,p)],
 cabin:[12,(t,p)=>drive(31+t,p)],
 holds:[80,(t,p)=>{p.rpm=[3000,5000,7500,8800][t/20|0];p.gas=p.throttle=.34+.19*(t/20|0);p.speed=p.rpm*.006}],
 brakes:[7,(t,p)=>{p.speed=24*(1-t/7)**2;p.rpm=920+144*p.speed;p.brake=.72}],
 hood:[7,(t,p)=>{p.hood=1;p.rpm=2200+840*t;p.speed=12+4*t;p.gas=p.throttle=.83}],
 signs:[6,(t,p)=>{p.material=t<3?'sign':'post';p.speed=28;p.rpm=6600;p.gear=3;p.gas=p.throttle=.78;p.knocked=1+(t/1.5|0)}],
 loaded:[9,(t,p)=>{p.material=t<4?'rail':'rock';p.speed=29;p.rpm=7150;p.gear=3;p.gas=p.throttle=.87;p.impact=t%4>.95&&t%4<1.04?9:0;p.scrape=+(t%4>1&&t%4<2.8)}],
 materials:[15,(t,p)=>{p.material=['rail','wall','rock','post','fence'][t/3|0];p.speed=25;p.impact=t%.75<.04?7:0;p.scrape=+(t<9&&t%.75<.36);p.hitPan=.5;p.rpm=2200}],
 ignition:[5,(t,p)=>p.start=1],
 gears:[14,(t,p)=>{p.gear=Math.min(7,1+(t/2|0));p.shift=p.gear-1;p.speed=9+t*5;p.rpm=6450+2500*(t%2)/2;p.gas=p.throttle=1}],
 coast:[9,(t,p)=>{p.gas=p.throttle=t<2?1:t>6?.18:0;p.speed=38;p.rpm=t<2?8800:t<6?8800-1200*(t-2):4000;p.pop=+(t>=2&&t<2.1);p.limiter=+(t<2&&t% .16<.085)}],
 spaces:[10,(t,p)=>{p.rpm=5400;p.speed=32;p.gas=p.throttle=.6;p.stone=+(t<6);p.tunnel=t<2?0:t<4?.48:+(t<6);p.returnL=t<6?9:60;p.inside=+(t>8)}],
 pass:[7,pass],
 surfaces:[10,(t,p)=>{p.speed=21;p.rpm=2320;p.rough=+(t>2);p.kerb=+(t>2&&t<4);p.grass=+(t>=6&&t<8);p.snow=+(t>=8);p.edge=.5}],
 tyres:[8,(t,p)=>{p.speed=26;p.rpm=4350;p.brake=+(t<2);p.slip=limit(1-Math.abs(t-5)/3);p.frontScrub=p.slip*.8;p.rearScrub=p.slip;p.grip=.65*p.slip}],
 wind:[8,(t,p)=>{p.speed=70*limit(t/4);p.rpm=2950;p.tunnel=+(t>5&&t<7)}],
 hits:[10,(t,p)=>{p.speed=19;p.rpm=3100;p.jolt=+(t% .65<.04&&t<2)*.52;p.flying=+(t>2&&t<2.7);p.landing=+(t>=2.7);p.hard=.62;const a=t%2;p.impact=t>=4&&a<.05?9:0;p.material=t<6?'rail':t<8?'rock':'post';p.scrape=+(t>=4&&t<8&&a<1.38);p.hitPan=.7}],
 pasture:[10,(t,p)=>{p.meadow=p.herd=1;p.trees=.5;p.herdPan=-.8}],
 water:[8,(t,p)=>{p.water=limit(1-Math.abs(t-4)/4);p.waterPan=.75;p.falls=limit((t-3)/2)*p.water}],
 drive:[63,drive]
}
const wildlife=['birds','insects','bells','brook','falls']
for(const name of wildlife)scenes[name]=name==='brook'||name==='falls'?scenes.water:scenes.pasture
const requested=process.argv.slice(2).filter(x=>!x.startsWith('--'))
if(!requested.length||requested.some(name=>['alpine','gt3-drive','gt3-cabin'].includes(name))){
 const {Vehicle}=await import('../src/dynamics.js')
 const {Pilot}=await import('../src/pilot.js')
 const {Road,STRIDE}=await import('../src/route.js')
 const {driverSound}=await import('../src/sound-state.js')
 const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),JSON.parse(readFileSync('public/data/spans.json')))
 // Four contiguous manoeuvres using the 120 Hz gearbox, tyre model and
 // Sustenpass pilot. The plateau test at the end uses explicit shaft speed.
 function showpiece(inside){
  const data=new Float32Array(4000*STRIDE)
  for(let i=0;i<4000;i++){data[i*STRIDE]=i;data[i*STRIDE+7]=500}
  const flat=new Road(data,[])
  const car=new Vehicle(flat,200),turn=new Vehicle(road,14390),pilot=new Pilot(road)
  turn.reset(14390,1,25)
  const state=idleState(),events=[]
  let serial=0,previous=0
  function snap(c,params={}){
    driverSound(c,inside?2:0,1/120,state,0)
    if(c.shiftSerial!==previous){serial++;previous=c.shiftSerial}
    events.push({...state,shift:serial,start:1,...params})
  }
  for(let i=0;i<120*24;i++){
    const t=i/120
    if(t>21.1&&!car.inHand)car.auto=false
    const gas=t<4.7?0:t<18.7?1:t<21?0:limit(.12+.37*(22.22-car.u))
    const brake=t>=18.94&&car.u>22.35?Math.min(.94,.22*(car.u-22.22)):0
    car.step({gas,brake,analog:true})
    snap(car)
  }
  for(let i=0;i<120*23;i++){
    turn.step(pilot.command(turn))
    if(i<120*10){previous=turn.shiftSerial;continue}
    snap(turn)
  }
  // Held engine loads, then stay in first against the actual cut.
  const clutch=new Vehicle(flat,200)
  clutch.auto=false
  for(let i=0;i<120*5;i++){
    clutch.step({gas:1,analog:true})
    if(clutch.limiter)break
  }
  for(let i=0;i<120*23;i++){
    const t=i/120
    if(t>=18){
      clutch.step({gas:+(t<20.1),brake:t>20.3?.48:0,analog:true})
      previous=clutch.shiftSerial
      snap(clutch)
    }else{
      const k=t/4.5|0
      const rpm=[3000,5000,7500,8800][k],next=[5000,7500,8800,9000][k]
      const f=limit((t%4.5-3.42)/1.08),speed=(rpm+(next-rpm)*f)/427
      const gas=[.32,.52,.73,.92][k]+(1-[.32,.52,.73,.92][k])*Math.min(1,f*19)
      events.push({...idleState(),rpm:speed*427,rpmRate:f>0?(next-rpm)/1.08:0,gas,throttle:gas,speed,shift:serial,inside,gear:1})
    }
  }
  if(events.length!==7200)throw Error('short drive')
  if(process.argv.includes('--trace'))writeFileSync(dir+'/drive.json',JSON.stringify(events))
  return [60,(t,p)=>Object.assign(p,events[Math.round(t*120)])]
 }
 scenes['gt3-drive']=showpiece(0)
 scenes['gt3-cabin']=showpiece(1)
 const water=readFileSync('public/data/soundings.bin'),pilot=new Pilot(road),car=new Vehicle(road,4200)
 car.reset(4210,1,25)
 const state=idleState()
 let tick=0
 scenes.alpine=[40,(t,p)=>{
   while(tick<=Math.round(t*120)){car.step(pilot.command(car));tick++}
   driverSound(car,t>20?2:0,1/75,state,water[car.s|0]/255)
   Object.assign(p,state)
 }]
}
// The tyre takes pass through the engine compressor. Keep their contribution
// in the road stem and suppress the motor upstream of the road mix.
const motor=await moduleFor(program
 .replace('if(rolling>.1&&--this.road','if(false&&--this.road')
 .replace('this.contacts=contact+air','this.contacts=contact')
 .replace('e.tyre?s.slip:1','e.tyre?0:1').replace(/const base=.*\*seam.*/, 'const base=0')
 .replace(/const l=near\+base.*/, 'const l=near+side+(field?field.contacts:0)')
 .replace(/const r=near\+base.*/, 'const r=near-side+(field?field.contacts:0)'))
const stems=await moduleFor(program
 .replace('mixRoad(near,side,x,y,z,w){','mixRoad(near,side,x,y,z,w){near=this.records.solo||0;side=this.records.tyreSide||0')
 .replace('const wind=this.roadWind','const wind=+(this.stem===1)*this.roadWind')
 .replace('const bed=this.susp.run(z)', 'const bed=+(this.stem===0)*this.susp.run(z)')
 .replaceAll('wheelL*rolling','wheelL*rolling*+(this.stem===0)')
 .replaceAll('wheelR*rolling','wheelR*rolling*+(this.stem===0)')
 .replace('if(s.rpm<1280&&s.gas<.12', 'if(false&&s.rpm<1280&&s.gas<.12')
 .replace('if(rolling>.1&&--this.road','if(this.stem===0&&rolling>.1&&--this.road')
 .replace('this.contacts=contact+air','this.contacts=contact+(this.stem===1?air:0)')
 .replace('side-=open*','side-=+(this.stem===3)*open*')
 .replace('if(this.p<this.q){',"if(this.p<this.q&&(!this.focus||this.focus==='birds')){")
 .replace('if(this.bp<this.bq){',"if(this.bp<this.bq&&(!this.focus||this.focus==='bells')){")
 .replace('if(s.meadow>.01',"if((!this.focus||this.focus==='insects')&&s.meadow>.01")
 .replace('if(s.water>.001)',"if(s.water>.001&&this.focus!=='falls')")
 .replace('if(s.falls>.001)',"if(s.falls>.001&&this.focus!=='brook')")
 .replace('const spray=.7*s.water+.59*s.falls',"const spray=this.fields?.focus==='brook'?.7*s.water:this.fields?.focus==='falls'?.59*s.falls:.7*s.water+.59*s.falls")
 .replace('const nature=', 'const nature=+(this.stem===3)*')
 .replace('for(let bits=this.playing;', 'this.solo=0;for(let bits=this.playing;')
 .replace('const x=pcm(w,e.p)','const x=pcm(w,e.p);if(e.tyre)this.solo+=x*g'))
const only=requested
for(const [name,[duration,scene]] of Object.entries(scenes)){
 if(only.length&&!only.includes(name))continue
 const engineOnly=['ignition','gears','coast','spaces','pass','hood','holds','paddles','cabin'].includes(name)
 for(const solo of ['drive','alpine','gt3-drive','gt3-cabin'].includes(name)?[false]:[false,true]){
  if(!solo&&wildlife.includes(name))continue
  const engine=new (solo?(engineOnly?motor:stems).FlatSix:FlatSix)(sr)
  engine.stem=name==='surfaces'?0:name==='wind'?1:name==='water'||name==='pasture'||wildlife.includes(name)?3:2
  install(engine);if(field&&(!solo||!engineOnly||name==='ignition'||name==='pass'))engine.field(field)
  if(engine.fields)engine.fields.stem=engine.stem
  if(solo&&engine.fields&&wildlife.includes(name))engine.fields.focus=name
  const l=new Float32Array(sr*duration),r=l.slice(),p=idleState()
  const start=performance.now()
  for(let i=0;i<l.length;i+=128){
   if(i%640===0){Object.assign(p,idleState());scene(i/sr,p);engine.set(p)}
   engine.render(l.subarray(i,i+128),r.subarray(i,i+128))
  }
  // Two edits between independent fixtures and a fade at the end.
  if(name.startsWith('gt3-')){
    for(const cut of [24,37,60]){
      const n=sr*(cut===60?.22:.1)
      for(let j=-n;j<n&&cut*sr+j<l.length;j++){
        const gain=Math.sin(j/n*Math.PI/2)**2
        l[cut*sr+j]*=gain;r[cut*sr+j]*=gain
      }
    }
  }
  console.log(name,solo?'solo':'mix',((performance.now()-start)/duration).toFixed(2),'ms/s')
  save(name==='drive'?(before?'reports/sound/before':dir+'/after'):dir+'/'+name+(solo?'-solo':''),l,r)
 }
}
if(before){
 const clips=['start','runs','tyre','up','down','lift','cut'].map(k=>{const [off,,n]=bank.index[k][0];return bank.wave.slice(off,off+n)})
 const ref=Float32Array.from(clips.flatMap(x=>[...x,...new Int16Array(7200)]),x=>x/32768)
 save(dir+'/reference',ref,ref)
}

if(process.argv.includes('--voices')&&!before){
 const {OfflineAudioContext}=await import(process.env.OFFLINE_AUDIO||'node-web-audio-api')
 const {Hearing}=await import('../src/play/hearing.js')
 const {Jingle}=await import('../src/play/jingle.js')
 const {marmot}=await import('../src/play/whistle.js')
 let seed=1234
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const name of ['crowd','marmot','best','back']){
   const len=sr*4,ctx=new OfflineAudioContext(3,len,sr)
   Object.defineProperty(ctx,'state',{value:'running'})
   const audio={enabled:true,context:ctx,bus:ctx.createGain(),motor:ctx.createGain()},c={x:0,z:0,yaw:0,u:15,s:4000}
   const split=ctx.createChannelSplitter(2),mix=ctx.createChannelMerger(3),one=ctx.createConstantSource()
   audio.bus.connect(split);split.connect(mix,0,0);split.connect(mix,1,1)
   one.connect(audio.motor).connect(mix,0,2);one.start();mix.connect(ctx.destination)
   const [a,b]=field.index.crowd[0]
   audio.crowd=ctx.createBuffer(1,b-a,44100)
   audio.crowd.copyToChannel(Float32Array.from(field.wave.subarray(a,b),x=>x/32768),0)
   audio.marmots=field.index.marmot.map(([start,end])=>{
     const call=ctx.createBuffer(1,end-start,44100)
     call.copyToChannel(Float32Array.from(field.wave.subarray(start,end),x=>x/32768),0)
     return call
   })
   for(const key of ['back','lever','watch','split']){
     const [lo,hi]=field.index[key][0],clip=ctx.createBuffer(1,hi-lo,44100)
     clip.copyToChannel(Float32Array.from(field.wave.subarray(lo,hi),x=>x/32768),0)
     audio[key]=clip
   }
   const h=new Hearing({audio,mode:0,c}),j=new Jingle(audio)
   h.calls.push(marmot(ctx,1,false))
   if(name==='crowd'){h.cheer(0,0,.8);h.audience(c,0,false)}
   else if(name==='marmot')h.whistle(18,14,.91)
   else j.play(name)
   const sound=await ctx.startRendering()
   const engine=new FlatSix(sr);install(engine)
   const p={...idleState(),speed:17,rpm:4480,gear:2,gas:.36,throttle:.36,returnL:38}
   const bus=[new Float32Array(len),new Float32Array(len)],solo=bus.map(x=>x.slice())
   for(let i=-51200;i<len;i+=128){
     engine.set(p)
     engine.render(...bus.map(x=>i<0?x.subarray(0,128):x.subarray(i,i+128)))
   }
   for(let k=0;k<2;k++){
     const samples=sound.getChannelData(k),motor=sound.getChannelData(2)
     for(let i=0;i<len;i++){
       const x=bus[k][i]*(motor[i-12000]??1)+(solo[k][i]=samples[i-12000]||0)
       bus[k][i]=Math.sign(x)*(Math.min(.77,Math.abs(x))+.207*Math.tanh(Math.max(0,Math.abs(x)-.77)/.207))
     }
   }
   save(dir+'/'+name,...bus);save(dir+'/'+name+'-solo',...solo)
 }
}
