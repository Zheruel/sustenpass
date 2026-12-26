// Fixed 120 Hz physics runs and stereo recordings from the game's actual mixer.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {Vehicle,DT} from '../../src/dynamics.js'
import {Pilot} from '../../src/pilot.js'
import {Road,STRIDE,clamp} from '../../src/route.js'
import {FlatSix,idleState} from '../../src/engine.js'
import {driverSound} from '../../src/sound-state.js'
import {road,drive} from '../drivers.mjs'

const out=process.argv[2]||'.tmp/road-test'
mkdirSync(out,{recursive:true})
const pilot=new Pilot(road),data=new Float32Array(2000*STRIDE)
for(let i=0;i<2000;i++){data[i*STRIDE]=i;data[i*STRIDE+7]=500}
const flat=new Road(data,[])
const fix=x=>+x.toFixed(3)
let bank
runInNewContext(readFileSync('public/sound/gt3.js','utf8'),{window:{sustenGT3(index,payload){
 const raw=Buffer.from(payload,'base64')
 bank={index,wave:new Int16Array(raw.buffer.slice(raw.byteOffset+44,raw.byteOffset+raw.length))}
}}})
function record(name,states){
 const sr=48000,block=Math.round(DT*sr),engine=new FlatSix(sr),params=idleState(),l=new Float32Array(block),r=l.slice()
 engine.install(bank)
 const b=Buffer.alloc(44+states.length*block*4)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28)
 b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40)
 let peak=0,sum=0,quiet=0,side=0,p=44
 for(const state of states){
  Object.assign(params,state);engine.set(params);engine.render(l,r)
  let e=0
  for(let i=0;i<block;i++){
   e+=l[i]**2+r[i]**2;side+=(l[i]-r[i])**2
   for(const v of [l[i],r[i]]){
    peak=Math.max(peak,Math.abs(v));b.writeInt16LE(Math.round(clamp(v,-1,1)*32767),p);p+=2
   }
  }
  if(e<1e-8)quiet++
  sum+=e
 }
 const result={peak:fix(peak),rms:fix(Math.sqrt(sum/(states.length*block*2))),quiet,stereo:fix(Math.sqrt(side/(states.length*block)))}
 console.log(name,result)
 assert.ok(peak<1&&quiet===0&&result.stereo>0)
 writeFileSync(out+'/'+name+'.wav',b)
}
const recorded=new Set(['acceleration-lift','slide','trail','tunnel','cockpit'])
function run(name,speed,seconds,input,analog=false,from=0,view=0){
 const c=new Vehicle(from?road:flat,from||600),states=[],rows=[],sound=idleState()
 c.assist=1;c.reset(from||600,1,speed/3.6,0)
 if(!from)c.texture=()=>0
 for(let i=0;i<seconds/DT;i++){
  const t=i*DT
  c.step({...input(t,c,rows),analog})
  rows.push([t,c.s,c.u*3.6,c.steer,c.ay/9.81,c.slide*180/Math.PI,c.scrubF,c.scrubR,c.brake,c.throttle,c.gear,c.path.tunnel?1:0,c.r].map(fix))
  if(!analog&&recorded.has(name))states.push({...driverSound(c,view,DT,sound)})
 }
 writeFileSync(out+'/'+name+(analog?'-pad':'')+'.csv','t,s,kmh,rack,latG,slipDeg,front,rear,brake,throttle,gear,tunnel,yawRate\n'+rows.map(a=>a.join(',')).join('\n'))
 const peak=i=>Math.max(...rows.map(a=>Math.abs(a[i])))
 const stop=rows.find(a=>a[2]<.5)
 const last=rows.at(-1),start=rows.at(-121)
 console.log(JSON.stringify({name,analog,stop:stop&&fix(stop[1]-600),peakG:peak(4),peakSlip:peak(5),finalSlip:last[5],front:peak(6),rear:peak(7),gear:peak(10),tunnel:peak(11),end:last[1],radius:last[12]?fix(last[2]/3.6/last[12]):null,finalG:[start[4],last[4]]}))
 assert.ok(rows.every(a=>a.every(Number.isFinite)))
 if(name==='braking')assert.ok(stop&&stop[1]-600>28&&stop[1]-600<38)
 if(name==='slalom')assert.ok(peak(4)>.55&&peak(5)<5&&start[4]*last[4]<0)
 if(name==='slide')assert.ok(peak(5)>17&&peak(5)<40&&Math.abs(last[5])<1&&peak(7)>.9)
 if(name==='radius')assert.ok(Math.abs(start[4]-last[4])<.02&&last[4]>.85&&last[4]<1.1)
 if(name==='acceleration-lift')assert.ok(peak(10)>=3&&last[9]<.01)
 if(name==='trail')assert.ok(rows.some(a=>a[8]>.1&&a[4]>.35))
 if(name==='tunnel')assert.ok(!rows[0][11]&&peak(11)&&!last[11])
 if(states.length)record(name,states)
 return rows
}
for(const analog of [false,true]){
 run('braking',100,4,()=>({brake:1}),analog)
 run('slalom',80,8,t=>({steer:analog?.39*Math.sin(t*Math.PI):Math.sign(Math.sin(t*Math.PI))*(Math.abs(Math.sin(t*Math.PI))>.74),gas:analog?.17:+(t%.5<.12)}),analog)
 run('slide',65,4,(t,c,a)=>{
  const seen=a.at(-26)?.[5]||0
  return t<.6?{steer:1,handbrake:true}:{gas:.7,steer:seen<-14?-1:seen>7?1:0}
 },analog)
}
run('radius',65,7,(t,c)=>({steer:.55,gas:clamp(.17+(18-c.u)*.45,0,1)}),true)
run('acceleration-lift',18,9,t=>({gas:+(t<7)}))
run('trail',115,4,t=>({brake:t<.55?.85:clamp(1.25-t,0,1),steer:+(t>.48&&t<1.6),gas:+(t>2)}))
run('tunnel',85,7,(t,c)=>pilot.command(c),false,4260)
run('cockpit',65,6,(t,c)=>pilot.command(c),false,1950,2)
for(const dir of [1,-1]){
 let peak=0,min=Infinity,max=0
 const result=drive(dir,{input:c=>pilot.command(c)},{from:dir>0?241:16490,to:dir>0?16101:241,each(c){
  if(dir<0&&c.s>1950&&c.s<3250){min=Math.min(c.u*3.6,min);max=Math.max(c.u*3.6,max);peak=Math.max(peak,Math.abs(c.ay/9.81))}
 }})
 console.log(JSON.stringify({dir,...result,hairpins:dir<0?[min,max,peak].map(fix):undefined}))
 assert.ok(dir>0?result.s>=16101:result.s<=241)
 assert.equal(result.hits,0);assert.ok(result.off<1&&result.maxSlip<6)
 if(dir<0)assert.ok(min<50&&max>90&&peak>.8)
}
