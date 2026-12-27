// Chooses how dense the probes of each tile have to be and packs the atlas.
// Every tile starts with probes 8 m apart. The tiles where that is most wrong
// are refined to 4 and 2 m until none is off by more than TOLERANCE or the
// atlas is full.
import {CELL,PW,PH,RANGE} from '../src/world/probes.js'
import {MOODS} from '../src/fx/mood.js'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
export {CELL}
export const TOLERANCE=.035
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
/** Two numbers for everything the traced light depends on. They travel with
 * the probes, so a test can tell when the land has moved on without them. */
export function fingerprint(){
 const h=createHash('sha256')
 for(const f of ['line.bin','spans.json','junctions.json','land0.bin','land1.bin','forest.bin','buildings.json','valley.jpg'])h.update(readFileSync('public/data/'+f))
 for(const m of [MOODS.morning,MOODS.golden])h.update(JSON.stringify([m.sun,m.sunTint,m.skyTint]))
 const d=h.digest();return [d.readInt32LE(0),d.readInt32LE(4)]
}
/** Largest shelf-packed layout that fits: tiles are n wide and 2n high. */
export function shelves(sizes,top){
 const spots=new Array(sizes.length),order=sizes.map((_,i)=>i).sort((a,b)=>sizes[b]-sizes[a])
 let x=0,y=top,row=0
 for(const i of order){
  const n=sizes[i]
  if(row&&row!==2*n||x+n>PW){x=0;y+=row;row=0}
  if(!row)row=2*n
  spots[i]=[x,y];x+=n
 }
 return {spots,height:y+row}
}
export function pack({W,H,N,cols,rows,ox,oz,tiles,places,traced,away,STEP,inputs}){
 // Values per place: weight, ground, open, then rgb and x, z for each sun.
 const V=13,g=new Float32Array(W*H*V),ok=new Uint8Array(W*H),want=new Uint8Array(W*H)
 places.forEach((k,n)=>{
  const t=traced.subarray(n*15,n*15+15);want[k]=1;ok[k]=t[0]>.5?1:0
  if(ok[k])g.set([1-smooth(26,38,away[k]),t[1],t[2],t[3],t[4],t[5],t[6],t[8],t[9],t[10],t[11],t[12],t[14]],k*V)
 })
 // Places inside a house take over the light around it.
 for(let round=0;round<14;round++){
  const next=[]
  for(const k of places)if(!ok[k]){
   const near=[k-1,k+1,k-W,k+W].filter(q=>q>=0&&q<W*H&&ok[q]);if(near.length)next.push([k,near])
  }
  for(const [k,near] of next)for(let c=0;c<V;c++)g[k*V+c]=near.reduce((s,q)=>s+g[q*V+c],0)/near.length
  for(const [k] of next)ok[k]=1
 }
 const root=(k,c)=>Math.sqrt(Math.max(0,g[k*V+c]))
 // Worst wrong square root of light, or of a tenth part of open sky, when a
 // tile keeps every step-th probe. Four neighbours calm the grain of the trace.
 const error=(c,r,step)=>{
  const at=(i,j)=>(r*N+j)*W+c*N+i,off=[]
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const k=at(i,j);if(!g[k*V])continue
   const a=Math.min(N-step,Math.floor(i/step)*step),b=Math.min(N-step,Math.floor(j/step)*step),u=(i-a)/step,v=(j-b)/step
   const q=[at(a,b),at(a+step,b),at(a,b+step),at(a+step,b+step)],w=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]
   let e=0
   for(const ch of [4,9]){let s=0;for(let n=0;n<4;n++)s+=w[n]*root(q[n],ch);e=Math.max(e,Math.abs(s-root(k,ch)))}
   let s=0;for(let n=0;n<4;n++)s+=w[n]*g[q[n]*V+2];e=Math.max(e,Math.abs(s-g[k*V+2])*.3)
   off.push(e*g[k*V])
  }
  off.sort((x,y)=>x-y);return off[Math.floor(off.length*.95)]||0
 }
 const STEPS=[8/STEP,4/STEP,1],sizes=STEPS.map(s=>N/s+1)
 const list=tiles.map(([c,r])=>({c,r,level:0,off:[error(c,r,STEPS[0]),error(c,r,STEPS[1]),0]}))
 const fits=()=>shelves(list.map(t=>sizes[t.level]),rows).height<=PH
 // Refine in batches, worst first, and take back what no longer fits.
 for(let batch=128;batch>=1;){
  const todo=list.filter(t=>t.level<2&&t.off[t.level]>TOLERANCE&&!t.stuck).sort((a,b)=>b.off[b.level]-a.off[a.level]).slice(0,batch)
  if(!todo.length)break
  for(const t of todo)t.level++
  if(!fits()){for(const t of todo)t.level--;if(batch===1)todo[0].stuck=true;else batch>>=1}
 }
 const {spots,height}=shelves(list.map(t=>sizes[t.level]),rows)
 const index=new Uint16Array(cols*rows*3)
 list.forEach((t,i)=>{index.set([...spots[i],sizes[t.level]],(t.r*cols+t.c)*3)})
 // Probes follow in the order of the index.
 list.sort((a,b)=>a.r*cols+a.c-b.r*cols-b.c)
 const count=list.reduce((s,t)=>s+sizes[t.level]**2,0),pad=index.byteLength&2
 const bytes=new Uint8Array(32+index.byteLength+pad+count*15),head=new Int32Array(bytes.buffer,0,8)
 head.set([cols,rows,ox,oz,list.length,count,...inputs]);bytes.set(new Uint8Array(index.buffer),32)
 const base=32+index.byteLength+pad,ground=new Uint16Array(bytes.buffer,base,count)
 let p=0
 const byte=x=>Math.round(clamp(x,0,1)*255),signed=x=>Math.round(clamp(x,-1,1)*127)+128
 for(const t of list){
  const n=sizes[t.level],s=STEPS[t.level]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++,p++){
   const k=((t.r*N+j*s)*W+t.c*N+i*s)*V
   ground[p]=Math.round(clamp(g[k+1],0,4095)*16);bytes[base+count*2+p]=byte(g[k])
   for(let m=0;m<2;m++){
    const q=k+3+m*5
    bytes.set([...[0,1,2].map(c=>byte(Math.sqrt(Math.max(0,g[q+c])/RANGE))),byte(g[k+2]),signed(g[q+3]),signed(g[q+4])],base+count*3+(m*count+p)*6)
   }
  }
 }
 const at=[0,1,2].map(l=>list.filter(t=>t.level===l).length),left=list.filter(t=>t.off[t.level]>TOLERANCE).length
 let sum=[0,0,0,0,0,0],n=0;for(const k of places)if(g[k*V]>.9){n++;for(let c=0;c<3;c++){sum[c]+=g[k*V+3+c];sum[c+3]+=g[k*V+8+c]}}
 return {bytes,report:`field: ${list.length} tiles, ${at[0]} at 8 m, ${at[1]} at 4 m, ${at[2]} at 2 m, ${count} probes of ${places.length}, atlas ${height}/${PH}, ${left} above tolerance, ${bytes.length} bytes, mean ${sum.map(v=>(v/n).toFixed(3))}`}
}
