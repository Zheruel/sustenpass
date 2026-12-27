// Where along the road is the car really in the picture of every place in
// src/play/scenes.js? Counts its pixels: node tools/scenes.mjs dist [--write]
import {readFileSync,writeFileSync} from 'node:fs'
import {open} from './lab/index.mjs'
const [dir='dist']=process.argv.slice(2).filter(x=>x[0]!=='-'),write=process.argv.includes('--write'),FILE='src/play/scenes.js'
const {SCENES}=await import('../'+FILE)
await open([dir],async([p])=>{
 const out=await p.evaluate(async list=>{
  const {stage:t,game:g}=susten,cam=t.camera,o=t.optics,r=t.renderer;susten.freeze=true;t.fit.hold=true;t.economy(0);if(g.state!=='drive')g.open('drive');g.mode=0;g.pilotOn=false
  const half=v=>{const e=v>>10&31,m=v&1023;return e?2**(e-15)*(1+m/1024):0},res=[]
  for(const q of list){
   const seen=[]
   for(let s=Math.max(5,q.a-30);s<=q.b+30;s+=8){
    g.jump(s,1,12,g.line[Math.round(s)]);g.car.update(g.c,0);cam.near=.5
    g.film.director.set(cam,q.x,q.y,q.z,q.x+Math.cos(q.yaw)*Math.cos(q.pitch)*50,q.y+Math.sin(q.pitch)*50,q.z+Math.sin(q.yaw)*Math.cos(q.pitch)*50,q.mm)
    t.view=0;t.lens={mm:q.mm,stop:5.6,focus:50,grain:0,spot:{x:g.c.x,y:g.c.y,z:g.c.z}};o.clock=Infinity;t.render(g.c,0)
    const {width:w,height:h}=o.history,rt=o.history,gl=r.getContext(),b=new Uint16Array(w*h*4)
    r.readRenderTargetPixels(rt,0,0,w,h,b,undefined,1)
    let n=0;for(let i=2;i<b.length;i+=4)if(half(b[i])>.8)n++
    seen.push([Math.round(s),n])
   }
   res.push(seen)
  }
  t.lens=null
  return res
 },SCENES)
 // At 960 by 540 a car of 60 pixels is the least one still follows by eye.
 let text=readFileSync(FILE,'utf8')
 out.forEach((seen,i)=>{
  let best=null,run=null
  for(const [s,n] of seen){if(n<60){run=null;continue}run||={a:s,b:s,sum:0};run.b=s;run.sum+=n;if(!best||run.b-run.a>best.b-best.a)best=run}
  const q=SCENES[i];console.log(q.name.padEnd(34),q.a,q.b,'->',best?best.a+' '+best.b:'never',' ',seen.map(x=>x[1]).join(' '))
  if(write&&best)text=text.replace(`['${q.name}',${q.a},${q.b},`,`['${q.name}',${best.a},${best.b},`)
 })
 if(write)writeFileSync(FILE,text)
},{viewport:{width:960,height:540,deviceScaleFactor:1}})
