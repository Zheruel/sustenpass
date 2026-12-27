// The whole pass in one look: what a frame costs and what it shows, every few
// hundred metres. node tools/route.mjs [build=dist] [out=.tmp/route]
// STEP=125 metres, VIEW=0|1|2, DIR=1|-1, MOOD=morning|golden|mist, FROM= TO=
// AT=420,3300 only these stations. PICTURES=0 only measures. Writes stations.json and contact sheets, and says
// which stations stand out from their neighbours in cost, light or colour.
import sharp from 'sharp'
import {mkdirSync,writeFileSync} from 'node:fs'
import {open} from './lab/index.mjs'
const [dir='dist',out='.tmp/route']=process.argv.slice(2),E=process.env
const step=+(E.STEP||125),view=+(E.VIEW||0),way=+(E.DIR||1),mood=E.MOOD||'morning',pictures=E.PICTURES!=='0'
const from=+(E.FROM||60),to=+(E.TO||16640)
mkdirSync(out,{recursive:true})
const at=E.AT?E.AT.split(',').map(Number):[];if(!E.AT){for(let s=from;s<=to;s+=step)at.push(s);if(way<0)at.reverse()}
const rows=[],W=1920,H=1080
await open([dir],async([p],errors)=>{
 await p.evaluate(()=>document.head.insertAdjacentHTML('beforeend','<style>body *{visibility:hidden}canvas#drive{visibility:visible!important}</style>'))
 for(const s of at){
  const r=await p.evaluate(async({s,view,way,mood})=>{
   const {stage:t,game:g}=susten,gl=t.renderer.getContext()
   if(t.moods.name!==mood){g.garage.light=mood;await t.mood(mood);g.moodNow=mood}
   if(t.fit.i!==7)t.fit.put(7)
   const v=Math.min(25,(g.plans?.[way]?.speed?.[s]||20)*.85)
   g.mode=view;g.jump(s-way*Math.round(v*.4),way,v,g.line[s]);g.pilotOn=true;g.frame(1/120);await t.ortho.ready();g.frame(1/120);await t.meadow.planted
   for(let i=0;i<24;i++)susten.simulate(1)
   lab.flush();const c=[]
   // The quietest of a few short bursts: others share this machine.
   for(let k=0;k<4;k++){const a=performance.now();for(let i=0;i<4;i++)g.frame(1/240);const b=performance.now();lab.flush();c.push([(performance.now()-a)/4,(b-a)/4])}
   c.sort((a,b)=>a[0]-b[0]);const {calls,triangles}=t.optics.stats
   return {s,at:Math.round(susten.c.s),ms:c[0][0],mid:c[2][0],cpu:c[0][1],calls,triangles,geometries:t.renderer.info.memory.geometries,textures:t.renderer.info.memory.textures,gl:gl.getError()}
  },{s,view,way,mood})
  if(pictures){
   const png=await p.screenshot({type:'png'}),small=await sharp(png).resize(480,270).removeAlpha().raw().toBuffer()
   let l=0,sat=0,black=0,white=0,edge=0;const n=480*270,Y=new Float32Array(n)
   for(let i=0;i<n;i++){const R=small[i*3],G=small[i*3+1],B=small[i*3+2],y=Y[i]=.2126*R+.7152*G+.0722*B,m=Math.max(R,G,B);l+=y;sat+=m?(m-Math.min(R,G,B))/m:0;black+=m<9;white+=Math.min(R,G,B)>250}
   for(let i=481;i<n;i++)edge+=Math.abs(Y[i]-Y[i-1])+Math.abs(Y[i]-Y[i-480])
   Object.assign(r,{light:l/n,sat:sat/n,black:black/n,white:white/n,detail:edge/n})
   await sharp(png).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(`${out}/${String(s).padStart(5,'0')}.jpg`)
  }
  rows.push(r)
 }
 if(errors.length)console.log('errors',errors.slice(0,5))
},{viewport:{width:W,height:H,deviceScaleFactor:1}})
rows.sort((a,b)=>a.s-b.s)
if(pictures)for(let k=0,n=0;k<rows.length;k+=20,n++){
 const part=rows.slice(k,k+20),w=640,h=360
 const tiles=await Promise.all(part.map(async(r,i)=>({left:w*(i%4),top:h*(i>>2),input:await sharp(`${out}/${String(r.s).padStart(5,'0')}.jpg`).resize(w,h).composite([{input:Buffer.from(`<svg width="${w}" height="${h}"><text x="10" y="26" font-family="Helvetica" font-size="22" font-weight="bold" fill="#fff" stroke="#000" stroke-width="4" paint-order="stroke">${r.s} m  ${r.ms.toFixed(1)} ms</text></svg>`)}]).toBuffer()})))
 await sharp({create:{width:w*4,height:h*Math.ceil(part.length/4),channels:3,background:'#000'}}).composite(tiles).jpeg({quality:88}).toFile(`${out}/sheet${n}.jpg`)
}
writeFileSync(out+'/stations.json',JSON.stringify(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,+(+v).toFixed(3)]))),null,0))
const q=(k,f)=>{const a=rows.map(r=>r[k]).sort((x,y)=>x-y);return a[Math.min(a.length-1,a.length*f|0)]}
for(const k of ['ms','cpu','calls','triangles',...(pictures?['light','sat','detail','black','white']:[])])console.log(k.padEnd(10),[0,.05,.5,.95,1].map(f=>q(k,f).toFixed(k==='calls'||k==='triangles'?0:3)).join('  '))
console.log('slowest',[...rows].sort((a,b)=>b.ms-a.ms).slice(0,10).map(r=>r.s+' '+r.ms.toFixed(1)).join(' | '))
if(pictures)for(const k of ['light','sat','detail','black','white']){
 const odd=rows.map((r,i)=>{const near=rows.slice(Math.max(0,i-3),i+4).map(x=>x[k]).sort((a,b)=>a-b),m=near[near.length>>1];return [r.s,r[k],r[k]-m]}),sd=Math.sqrt(odd.reduce((a,x)=>a+x[2]**2,0)/odd.length)
 console.log(k,'odd',odd.filter(x=>Math.abs(x[2])>2.6*sd).map(x=>x[0]+' '+x[1].toFixed(2)+(x[2]>0?'↑':'↓')).join(' | '))
}
console.log('gl errors',rows.filter(r=>r.gl).length)
