import {decodeField,pcmBank,extendedBank} from './sound-decode.mjs'
import {existsSync} from 'node:fs'
import * as next from '../src/engine.js'
const base='../.tmp/sound/r4base/'
const compare=existsSync(new URL(base+'src/engine.js',import.meta.url))
const old=compare?await import(base+'src/engine.js'):null
let bank,field,prior,oldField
global.window={
 sustenGT3(index,data){bank=pcmBank(index,data)},
 sustenField(index,data){field=decodeField(index,data)}
}
if(compare){await import(base+'public/sound/gt3.js');prior=bank}
await import('../public/sound/gt3.js')
const extra=await extendedBank()
if(compare){await import(base+'public/sound/field.js');oldField=field}
await import('../public/sound/field.js')
const L=new Float32Array(128),R=L.slice()
function bench(lib){
 const e=new lib.FlatSix(48000),p=lib.idleState()
 e.install(lib===old?prior:bank);if(lib!==old)e.install(extra);e.field?.(lib===old?oldField:field)
 const begin=performance.now()
 for(let n=0;n<375*15;n++){
   if(n%5===0){
     const t=n/375
     p.rpm=4850+3660*Math.sin(t*1.67);p.speed=28+17*Math.sin(t);p.gas=p.throttle=.55+.4*Math.sin(t*2.7)
     p.slip=.77*Math.max(0,Math.sin(t*2));p.inside=+(t<5);p.water=.55;p.herd=.7;p.trees=.32;p.tunnel=+(t>3&&t<7)
     p.scrape=+(t>=8&&t<9);p.material='rail';p.impact=9*p.scrape
     p.listener=t>10?{distance:Math.hypot(7,32*(t-12)),closing:32*Math.sign(12-t),side:.3}:null
     e.set(p)
   }
   e.render(L,R)
 }
 return (performance.now()-begin)/15
}
if(compare)bench(old)
bench(next)
let a=[],b=[]
for(let i=0;i<7;i++){
 if(i%2){b.push(bench(next));if(compare)a.push(bench(old))}
 else {if(compare)a.push(bench(old));b.push(bench(next))}
}
for(const v of compare?[a,b]:[b])console.log(v.map(x=>+x.toFixed(2)),v.sort((a,b)=>a-b)[3])
