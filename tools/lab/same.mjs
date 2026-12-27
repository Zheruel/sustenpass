// Do two builds draw the same picture? Same place, clock, sample pattern and
// random numbers in both. Give one directory twice to see the noise.
// node tools/lab/same.mjs [new=dist] [old=.tmp/base] [out]   writes old | new | difference x8
import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
import {open,go} from './index.mjs'
const [now='dist',old='.tmp/base',out='.tmp/same']=process.argv.slice(2);mkdirSync(out,{recursive:true})
const VIEWS=[[840,0,'morning'],[3480,2,'morning'],[395,0,'morning'],[14390,0,'golden'],[11000,2,'golden'],[5340,0,'mist'],[9000,0,'morning'],[12700,1,'morning'],[4040,2,'golden'],[9100,0,'morning']].filter(v=>!process.env.AT||process.env.AT.split(',').includes(String(v[0])))
// Camera and car hang on springs. Both builds get the very same ones.
const where=p=>p.evaluate(()=>{const {stage:t,c}=susten,k=t.camera;return {p:k.position.toArray(),q:k.quaternion.toArray(),fov:k.fov,near:k.near,c:Object.fromEntries(Object.entries(c).filter(([,v])=>typeof v==='number')),v:(l=>{t.vehicle.traverse(o=>o.name!=='shadow'&&l.push([...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()]));return l})([])}})
const steady=(p,at)=>p.evaluate(at=>{const {stage:t,game:g,c}=susten,k=t.camera;t.fit.hold=true
 const still=()=>{Object.assign(c,at.c);k.position.fromArray(at.p);k.quaternion.fromArray(at.q);k.fov=at.fov;k.near=at.near;k.updateProjectionMatrix();k.updateMatrixWorld();t.u.t.value=100}
 Object.assign(c,at.c);g.frame(1/120);still()
 let i=0;t.vehicle.traverse(o=>{if(o.name==='shadow')return;const a=at.v[i++];o.position.fromArray(a,0);o.quaternion.fromArray(a,3);o.scale.fromArray(a,7)})
 t.fx.forget();t.fx.update=()=>{};t.clouds.update=()=>{};for(const k of ['cloudDrift','driftBefore'])t.u[k]?.value.set(0,0)
 t.optics.frame=0;t.optics.clock=Infinity;if(t.shadowCache)t.shadowCache.age=1e9;t.ridgeCenter.set(1e6,0,0);t.u.grass.value=1;t.u.exposure.value=1
 for(let i=0;i<64;i++){still();t.render(c,1/120)}lab.flush()
 document.head.insertAdjacentHTML('beforeend','<style>body *{visibility:hidden}canvas#drive{visibility:visible!important}</style>')},at)
await open([old,now],async pages=>{
 for(const [s,mode,mood] of VIEWS){
  const shots=[];let at;for(const p of pages){await go(p,s,mode,mood,7);at??=await where(p);await steady(p,at);shots.push(await p.screenshot({type:'png'}))}
  const [a,b]=await Promise.all(shots.map(x=>sharp(x).removeAlpha().raw().toBuffer({resolveWithObject:true}))),{width,height}=a.info,n=width*height
  const d=Buffer.alloc(n*3),h=new Uint32Array(256);let sum=0,bias=0
  for(let i=0;i<n;i++){let m=0;for(let c=0;c<3;c++){const e=b.data[i*3+c]-a.data[i*3+c];bias+=e;m=Math.max(m,Math.abs(e));d[i*3+c]=Math.min(255,Math.abs(e)*8)}h[m]++;sum+=m}
  const part=q=>{let k=0,v=0;while(v<255&&(k+=h[v])<n*q)v++;return v}
  console.log(`${s} ${mood} view ${mode}`.padEnd(24),'mean',(sum/n).toFixed(3),'bias',(bias/n/3).toFixed(3),'99%',part(.99),'99.9%',part(.999),'over 16:',(100*h.slice(17).reduce((x,y)=>x+y,0)/n).toFixed(3)+'%')
  await sharp({create:{width:width*3,height,channels:3,background:'#000'}}).composite([{input:shots[0],left:0,top:0},{input:shots[1],left:width,top:0},{input:d,raw:{width,height,channels:3},left:width*2,top:0}]).jpeg({quality:88}).toFile(`${out}/${s}-${mode}-${mood}.jpg`)
 }
},{setup:p=>p.evaluateOnNewDocument(()=>{let s=1;Math.random=()=>(s=s*16807%2147483647)/2147483647})})
