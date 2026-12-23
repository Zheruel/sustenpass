import {readFileSync,writeFileSync} from 'node:fs'
import {Vehicle,DT} from '../src/dynamics.js'
import {Road,SUMMIT} from '../src/route.js'
import {Pilot} from '../src/pilot.js'
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),JSON.parse(readFileSync('public/data/spans.json')))
const pilot=new Pilot(road)
for(let dir of [1,-1]){
 const c=new Vehicle(road)
 c.reset(dir===1?210:road.end-10,dir)
 let logs=[],hits=0,peak=0,peakAy=0,peakAx=0,maxSlip=0,margin=9,vPeak=0,minS=0
 let latest=0,finish=0
 const contacts=[]
 for(let i=0;i<1400/DT;i++){
  const input=pilot.command(c)
  c.step(input)
  if(i%12===0)logs.push([c.time,c.s,c.u*3.6,c.lateral,c.r,c.ay/9.81,c.steer,c.gear,c.rpm,c.ax/9.81,c.slide,input.gas,input.brake,c.path.curve,c.contact].map(v=>Math.round(v*1000)/1000))
  peak=Math.max(peak,Math.abs(c.lateral))
  peakAy=Math.max(peakAy,Math.abs(c.ay))
  peakAx=Math.max(peakAx,Math.abs(c.ax))
  maxSlip=Math.max(maxSlip,Math.abs(c.slide))
  vPeak=Math.max(vPeak,c.u)
  margin=Math.min(margin,c.path.width-.91-Math.abs(c.lateral))
  if(c.contact){hits++;if(!contacts.length||Math.abs(c.s-contacts.at(-1))>5)contacts.push(~~c.s)}
  if(c.s>SUMMIT&&finish===0)finish=c.time
  if(dir===1?c.s>=road.end-2:c.s<4)break
  if(i%1200===0){
    if(i>0&&Math.abs(latest-c.s)<2)break
    latest=c.s
  }
 }
 console.log({dir,s:c.s,time:c.time,finish,hits,peak,peakAy,peakAx,maxSlip,margin,vPeak:vPeak*3.6,contacts:contacts.slice(0,25)})
 writeFileSync('reports/'+(dir===1?'up':'down')+'.csv','time,s,speed,lateral,yawRate,ay,steer,gear,rpm,ax,beta,gas,brake,curve,contact\n'+logs.map(row=>row.join(',')).join('\n'))
}

