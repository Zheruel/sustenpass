// How far behind a rock cut the land stands: setback at heights along the face.
import {test} from './browser.mjs'
await test(async page=>{
 console.log(await page.evaluate(async()=>{
  const g=susten,w=g.stage.world,r=g.road,{clearance,boundary}=await import('/src/margin.js')
  const us=[.15,.3,.45,.6,.75,.9],got=us.map(()=>[]);let cuts=0
  for(let s=50;s<r.end-50;s+=2.5){const p=r.at(s);for(const side of [-1,1]){
   if(boundary(r,Math.floor(s),side)!==4)continue
   const ht=side<0?p.lh:p.rh;if(ht<1.5)continue;cuts++
   const e=p.width+clearance(s,side,false)
   us.forEach((u,k)=>{let d=0;for(;d<6;d+=.1){const l=(e+d)*side;if(w.land(p.x-p.sn*l,p.z+p.c*l)>p.y+u*ht)break}got[k].push(d)})
  }}
  // Points of the built face that end up inside the land.
  const {profile,against}=await import('/src/fracture.js');against(w);let n=0,hid=0;const worst=[]
  for(let s=50.25;s<r.end-50;s+=2.5){const p=r.at(s);for(const side of [-1,1]){
   if(boundary(r,Math.floor(s),side)!==4||(side<0?p.lh:p.rh)<1.5)continue
   profile(r,p,side,false).slice(1,21).forEach(v=>{n++;const d=w.land(v[0],v[2])-v[1];if(d>.05){hid++;worst.push([d,s|0,side])}})
  }}
  worst.sort((a,b)=>b[0]-a[0]);const at={};for(const[,s]of worst)at[s-s%250]=(at[s-s%250]||0)+1
  const note=`face points inside the land: ${hid} of ${n} = ${(hid/n*100).toFixed(2)}%, most at `+Object.entries(at).sort((a,b)=>b[1]-a[1]).slice(0,6).map(a=>a.join(':')).join(' ')
  const q=(a,f)=>+a.sort((x,y)=>x-y)[Math.floor(a.length*f)].toFixed(1)
  return note+'\n'+cuts+' cuts\n'+us.map((u,k)=>`u ${u}: 2% ${q(got[k],.02)}  10% ${q(got[k],.1)}  25% ${q(got[k],.25)}  50% ${q(got[k],.5)}  90% ${q(got[k],.9)}`).join('\n')
 }))
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:200})
