import {writeFileSync,readFileSync,existsSync,mkdirSync} from 'node:fs'
import {Vehicle,DT} from '../src/dynamics.js'
import {FlatSix,idleState} from '../src/engine.js'
import {driverSound} from '../src/sound-state.js'
import {Pilot} from '../src/pilot.js'
import {Road,STRIDE,smooth} from '../src/route.js'
import {pcmBank,extendedBank,decodeField} from './sound-decode.mjs'
let core,field
global.window={
 sustenGT3(index,data){core=pcmBank(index,data)},
 sustenField(index,data){field=decodeField(index,data)}
}
await import('../public/sound/gt3.js')
const extra=await extendedBank()
await import('../public/sound/field.js')
const sr=48000
const output=process.env.MIX||'reports'
mkdirSync(output,{recursive:true})
const subset=process.argv.slice(2)
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),JSON.parse(readFileSync('public/data/spans.json')))
const pilot=new Pilot(road)
function wave(file,a,b){
 const bin=Buffer.alloc(44+a.length*4)
 bin.write('RIFF',0);bin.writeUInt32LE(bin.length-8,4);bin.write('WAVEfmt ',8)
 bin.writeUInt32LE(16,16);bin.writeUInt16LE(1,20);bin.writeUInt16LE(2,22)
 bin.writeUInt32LE(sr,24);bin.writeUInt32LE(sr*4,28);bin.writeUInt16LE(4,32);bin.writeUInt16LE(16,34)
 bin.write('data',36);bin.writeUInt32LE(bin.length-44,40)
 for(let i=0;i<a.length;i++){
   if(!Number.isFinite(a[i]+b[i])||Math.max(Math.abs(a[i]),Math.abs(b[i]))>=1)throw Error('Invalid signal '+i)
   bin.writeInt16LE(Math.round(a[i]*32767),44+4*i)
   bin.writeInt16LE(Math.round(b[i]*32767),46+4*i)
 }
 writeFileSync(file,bin)
}
function render(name,duration,source){
 if(subset.length&&!subset.includes(name))return
 const engine=new FlatSix(sr),p=idleState(),size=duration*sr,a=new Float32Array(size),b=new Float32Array(size)
 engine.install(core);engine.install(extra);engine.field(field)
 const ts=performance.now(),s=[]
 for(let i=0;i<size;i+=800){
   const t=i/sr
   source(t,p)
   s.push([t,p.rpm,p.gas,p.speed,p.tunnel,p.shift,p.gear,p.slip,p.inside,p.throttle].map(x=>Math.round(x*1e4)/1e4))
   engine.set(p)
   engine.render(a.subarray(i,i+800),b.subarray(i,i+800))
 }
 console.log(name,duration,'s in',Math.round(performance.now()-ts),'ms')
 wave(output+'/'+name+'.wav',a,b)
 writeFileSync(output+'/'+name+'.csv','time,rpm,gas,speed,tunnel,shift,gear,slip,inside,throttle\n'+s.map(q=>q.join(',')).join('\n'))
}
const flat=new Float32Array(4000*STRIDE)
for(let i=0;i<4000;i++){flat[i*STRIDE]=i;flat[i*STRIDE+7]=500}
const track=new Road(flat,[])
let c=new Vehicle(track,200)
render('launch',17,(t,p)=>{
  const driver={gas:t>=1&&t<12?1:0,brake:t>14?.7:0}
  for(let n=0;n<2;n++)c.step(driver)
  driverSound(c,0,1/60,p)
})
c=new Vehicle(road,4200)
c.reset(4210,1,25)
render('tunnels',20,(t,p)=>{
 for(let n=0;n<2;n++)c.step(pilot.command(c))
 driverSound(c,t>12?2:0,1/60,p)
})
render('orders',22,(t,p)=>{
 const s=t%11
 p.gas=t<11?.97:.106
 p.throttle=p.gas
 p.rpm=950+8050*smooth(.5,9.5,s)
 p.speed=0
})
render('bench',24,(t,p)=>{
 const i=Math.floor(t/2)
 p.gas=i%2?.13:1;p.throttle=p.gas
 p.rpm=[950,2400,4050,6100,8400,8995][i>>1]
})
render('spaces',16,(t,p)=>{
 p.gas=.75;p.throttle=.75;p.rpm=6600
 p.trees=t<3?1:0;p.stone=t>=3&&t<6?1:0
 p.tunnel=t>=6&&t<10?1:0;p.inside=t>=13?1:0
})
// Human comparisons using levels and rpm, no samples read.
if(existsSync('.tmp/laptrace.json')){
 const trace=JSON.parse(readFileSync('.tmp/laptrace.json','utf8'))
 for(const mode of [0,2])render(mode===2?'nord':'external',Math.floor(trace.length/60),(t,p)=>{
  const [rpm,throttle,brake,gear,speed,shift]=trace[Math.round(t*60)]
  p.rpmRate=Math.max(-26000,Math.min(19000,(rpm-p.rpm)*60))
  Object.assign(p,{rpm,throttle,brake,gas:throttle,speed,gear,shift,inside:mode===2?1:0})
 })
}
c=new Vehicle(track,200)
c.auto=false
render('staged',15,(t,p)=>{
 let gas=(t>.95&&t<1.23||t>1.91&&t<2.53||t>3.32&&t<5.35||t>6.04&&t<11.63?.999:t>13&&t<13.8?.4:0)
 const input={gas,handbrake:t<6,brake:t>12?.15:0}
 for(let i=0;i<2;i++)c.step(input)
 driverSound(c,0,1/60,p)
})
c=new Vehicle(road,14390)
c.reset(14390,1,24)
render('hairpin',42,(t,p)=>{
 for(let n=0;n<2;n++)c.step(pilot.command(c))
 driverSound(c,t>21?2:0,1/60,p)
})
c=new Vehicle(track,200)
render('launchCab',17,(t,p)=>{
 const driver={gas:t>=1&&t<12?1:0,brake:t>14?.7:0}
 for(let n=0;n<2;n++)c.step(driver)
 driverSound(c,2,1/60,p)
})
render('idle',12,(t,p)=>{
 p.rpm=950
 p.inside=t>6?1:0
 p.trees=.5
 p.water=.1
})
render('light',18,(t,p)=>{
 p.rpm=950+8050*smooth(.9,10,t)
 if(t>10)p.rpm=9000-8050*smooth(10.3,17,t)
 p.gas=.06+.38*smooth(1,9,t)
 if(t>10)p.gas=.0
 p.throttle=p.gas
 p.speed=p.rpm*.0033
})

render('transitions',20,(t,p)=>{
  const phase=t%4
  p.throttle=p.gas=phase<1.38?.94:phase<2.32?.19:phase<3.19?.04:.61
  p.rpm=2300+5900*smooth(.0,1.42,phase)*(1-smooth(1.75,3.98,phase))
  p.speed=p.rpm*.004
  p.inside=+(t%3>.84&&t%3<1.84);p.hood=+(t%3>1.84)
  p.stone=t%4<1.93?.89:0
  p.water=(t>16?1:0)
  p.rough=phase>2.29&&phase<2.83?.84:0
  p.tunnel=+(phase>.62&&phase<2.89)
  p.brake=phase>1.43&&phase<2.26?.89:0
  p.slip=phase>1.48&&phase<2.27?.56:0
  p.lateral=2.27*Math.sin(t*1.94)
})
