// Path traced light for everything beside the road, for both suns:
//  public/data/probes.bin            adaptive probe field, see src/world/probes.js
//  public/data/indirect.bin          car probes, morning sun
//  public/data/indirect-evening.bin  car probes, evening sun
// Usage: node tools/light-probes.mjs [rays per probe]. KEEP=1 packs the last trace again.
import {readFileSync,writeFileSync,mkdirSync,openSync,writeSync,closeSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import sharp from 'sharp'
import {Road,clamp} from '../src/route.js'
import {pack,CELL,fingerprint} from './probe-pack.mjs'
import {MOODS} from '../src/fx/mood.js'
const T0=Date.now(),dir='.tmp/gi',RAYS=+process.argv[2]||256
mkdirSync(dir,{recursive:true})
const read=n=>new Uint8Array(readFileSync('public/data/'+n+'.bin')).buffer
const json=n=>JSON.parse(readFileSync('public/data/'+n+'.json'))
const road=new Road(new Float32Array(read('line')),json('spans'))
road.setOpenings(json('junctions'))

// Suns and skies as the game has them. Clouds take part of the sun.
const CLOUD=.87,TONE=[1.282,1.245,1.168],ABOVE=[.20,.262,.352],LIGHTS=[MOODS.morning,MOODS.golden]
const ink=m=>[m.sun,TONE.map((v,i)=>(v*m.sunTint[i])**2*CLOUD),ABOVE.map((v,i)=>v*m.skyTint[i]**2)]

// ---- which places get a probe: 32 m tiles within reach of the road, 2 m apart.
const REACH=40,STEP=2,N=CELL/STEP
let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9
for(let s=0;s<=road.end;s++){const p=road.at(s);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}
const ox=Math.floor((x0-REACH)/CELL)*CELL,oz=Math.floor((z0-REACH)/CELL)*CELL
const cols=Math.ceil((x1+REACH-ox)/CELL),rows=Math.ceil((z1+REACH-oz)/CELL)
const W=cols*N+1,H=rows*N+1
// Distance to the road and its height, on the grid of the probes.
const away=new Float32Array(W*H).fill(1e9),deck=new Float32Array(W*H).fill(-1)
for(let s=0;s<=road.end;s++){
 const p=road.at(s),i0=Math.floor((p.x-REACH-ox)/STEP),j0=Math.floor((p.z-REACH-oz)/STEP),R=2*REACH/STEP+2
 for(let j=Math.max(0,j0);j<=Math.min(H-1,j0+R);j++)for(let i=Math.max(0,i0);i<=Math.min(W-1,i0+R);i++){
  const dx=ox+i*STEP-p.x,dz=oz+j*STEP-p.z,d=Math.hypot(dx,dz),k=j*W+i
  if(d<away[k]){away[k]=d;const l=-dx*p.sn+dz*p.c;deck[k]=d<p.width+.4&&!p.tunnel?p.y+p.bank*l:-1}
 }
}
const wanted=new Uint8Array(W*H),tiles=[]
for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
 let near=1e9
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)near=Math.min(near,away[(r*N+j)*W+c*N+i])
 if(near>REACH-1)continue
 tiles.push([c,r])
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)wanted[(r*N+j)*W+c*N+i]=1
}
const places=[];for(let k=0;k<W*H;k++)if(wanted[k])places.push(k)
const field=new Float32Array(places.length*3)
places.forEach((k,n)=>{field[n*3]=ox+k%W*STEP;field[n*3+1]=deck[k];field[n*3+2]=oz+Math.floor(k/W)*STEP})
// ---- the car's probes, every metre at three lanes and two heights.
const banks=new Float32Array((road.end+1)*36)
for(let i=0,n=0;i<=road.end;i++)for(let j=0;j<6;j++){
 const p=road.position(i,(j%3-1)*2.65,j<3?.34:1.55);banks.set([p.x,p.y,p.z,p.c,0,p.sn],n);n+=6
}

const inputs=fingerprint(),stamp=dir+'/inputs.json',keep=process.env.KEEP&&existsSync(dir+'/light.bin')
// Never pass an old trace off as one of the present land and suns.
if(keep&&readFileSync(stamp,'utf8')!==JSON.stringify(inputs))throw Error('The surveys or suns changed since the last trace. Run without KEEP.')
if(!keep){
 const aerial=await sharp('public/data/valley.jpg',{limitInputPixels:false}).resize(4000,3200).removeAlpha().raw().toBuffer()
 const smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 // measured() in src/world/ortho.js, then squared: reflectance.
 function ground(x,z){
  const k=3*(clamp(Math.round((z+7000)/5),0,3199)*4000+clamp(Math.round((x+10000)/5),0,3999))
  let c=[aerial[k]/255,aerial[k+1]/255,aerial[k+2]/255]
  const l=Math.max(.3*c[0]+.55*c[1]+.15*c[2],.02),f=smoothstep(.16,.36,(c[1]-c[2])/l)*smoothstep(.72,.5,l)*smoothstep(.86,1.04,c[0]/Math.max(c[1],.02))*.62
  c=[c[0]+(l*.93-c[0])*f,c[1]+(l*1.10-c[1])*f,c[2]+(l*.62-c[2])*f]
  const g=.905*Math.max(.2126*c[0]**2+.7152*c[1]**2+.0722*c[2]**2,.0005)**.139
  return c.map(v=>(v*g)**2)
 }
 const P=[],A=[],K=[]
 let count=0,cap=1<<22,pos=new Float32Array(cap*9),col=new Float32Array(cap*3),kind=new Uint8Array(cap)
 const tri=(a,b,c,rgb,k)=>{
  if(count===cap)throw Error('Too many triangles')
  pos.set(a,count*9);pos.set(b,count*9+3);pos.set(c,count*9+6);col.set(rgb,count*3);kind[count++]=k
 }
 // Kinds: 0 land, 1 road, 2 wall and bore, 3 building.
 for(const name of ['land0','land1']){
  const raw=read(name),v=new DataView(raw)
  for(let p=0;p<raw.byteLength;){
   const n=v.getUint32(p,true),m=v.getUint32(p+4,true),x=v.getFloat32(p+12,true),y=v.getFloat32(p+16,true),z=v.getFloat32(p+20,true),k=v.getFloat32(p+24,true)
   p+=28;const q=new Uint16Array(raw,p,n*5),ids=new Uint16Array(raw,p+n*10,m*3);p+=n*10+m*6
   const at=i=>[x+k*q[5*i],y+k*q[5*i+1],z+k*q[5*i+2]]
   for(let i=0;i<ids.length;i+=3){const a=at(ids[i]),b=at(ids[i+1]),c=at(ids[i+2]);tri(a,b,c,ground((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3),0)}
  }
 }
 const land=count,asphalt=[.092,.092,.09],stone=[.21,.205,.195],shot=[.30,.30,.29]
 const quad=(a,b,c,d,rgb,k)=>{tri(a,b,c,rgb,k);tri(a,c,d,rgb,k)}
 const place=(s,l,h)=>{const p=road.at(s);return [p.x-p.sn*l,p.y+p.bank*l+h,p.z+p.c*l]}
 for(let s=0;s<road.end;s++){
  const p=road.at(s),q=road.at(s+1),e=s+1,a=p.width+.3,b=q.width+.3
  quad(place(s,-a,.03),place(e,-b,.03),place(e,b,.03),place(s,a,.03),asphalt,1)
  if(p.tunnel){
   const arch=(at,i)=>{const t=i*Math.PI/8;return place(at,4.125*Math.cos(t),2.31+3.22*Math.sin(t))}
   for(let i=0;i<8;i++)quad(arch(s,i),arch(e,i),arch(e,i+1),arch(s,i+1),shot,2)
   for(const l of [-4.125,4.125])quad(place(s,l,-.2),place(e,l,-.2),place(e,l,2.31),place(s,l,2.31),shot,2)
   continue
  }
  for(const [side,what,h0,h1,open] of [[-1,p.left,p.lh,q.lh,road.openings[0][s]],[1,p.right,p.rh,q.rh,road.openings[1][s]]]){
   if(open>.24||![2,3,4,5].includes(what))continue
   const u=what===2?.72:h0,w=what===2?.72:h1
   if(u<.15&&w<.15)continue
   quad(place(s,side*(a+.05),-.2),place(e,side*(b+.05),-.2),place(e,side*(b+.12),w),place(s,side*(a+.12),u),stone,2)
  }
 }
 for(const [[x,y,z],,,rock,v,walls,roof] of json('buildings')){
  const at=i=>[x+v[3*i]/100,y+v[3*i+1]/100,z+v[3*i+2]/100]
  for(let i=0;i<walls.length;i+=3)tri(at(walls[i]),at(walls[i+1]),at(walls[i+2]),rock?[.46,.43,.37]:[.20,.13,.08],3)
  for(let i=0;i<roof.length;i+=3)tri(at(roof[i]),at(roof[i+1]),at(roof[i+2]),[.14,.11,.095],3)
 }
 const f=new Float32Array(read('forest')),crowns=new Float32Array(f.length/8*6)
 for(let i=0,k=0;i<f.length;i+=8,k+=6){
  const [x,y,z,h,w,broad]=f.subarray(i,i+6)
  crowns.set([x,y+h*(broad?.58:.53),z,Math.max(.4,w*(broad?.5:.42)),h*(broad?.42:.46),broad],k)
 }
 const file=openSync(dir+'/scene.bin','w'),put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<b.length;)i+=writeSync(file,b,i,Math.min(b.length-i,1<<26))}
 put(new Uint32Array([count,crowns.length/6,places.length,banks.length/3,RAYS,RAYS*2,6,0]))
 put(new Float32Array(LIGHTS.flatMap(ink).flat()))
 for(const a of [pos.subarray(0,count*9),col.subarray(0,count*3),kind.subarray(0,count),crowns,field,banks])put(a)
 closeSync(file)
 console.log(`scene: ${land} land, ${count-land} built triangles, ${crowns.length/6} crowns, ${tiles.length} tiles, ${places.length} places, ${((Date.now()-T0)/1000).toFixed(1)} s`)
 execFileSync('clang++',['-O3','-std=c++20','-ffast-math','-mcpu=native','tools/pathtrace.cpp','-o',dir+'/pathtrace'],{stdio:'inherit'})
 execFileSync(dir+'/pathtrace',[dir+'/scene.bin',dir+'/light.bin'],{stdio:'inherit'})
 writeFileSync(stamp,JSON.stringify(inputs))
}
const raw=new Uint8Array(readFileSync(dir+'/light.bin')).buffer
const traced=new Float32Array(raw,0,places.length*15),sides=new Float32Array(raw,places.length*60)
const {bytes,report}=pack({W,H,N,cols,rows,ox,oz,tiles,places,traced,away,STEP,inputs})
writeFileSync('public/data/probes.bin',bytes);console.log(report)

// ---- car: 24 samples of rgb and lost sky per metre, in the order that
// Stage.render() reads. The shader multiplies by the tint of the hour.
const GAIN=2.6
for(const [m,name] of ['indirect','indirect-evening'].entries()){
 const to=new Uint8Array((road.end+1)*96),tint=LIGHTS[m].sunTint,sum=[0,0,0,0]
 for(let i=0;i<=road.end;i++)for(let j=0;j<24;j++){
  const lane=(j%12)>>2,high=j%4>1?3:0,face=(j<12?0:2)+(j&1),o=[0,0,0,0]
  // A binomial over three metres takes the last grain out of the trace.
  for(const [d,w] of [[-1,.25],[0,.5],[1,.25]]){
   const q=(clamp(i+d,0,road.end)*6+lane+high)*28+face*7
   for(let c=0;c<3;c++)o[c]+=w*sides[q+1+3*m+c];o[3]+=w*sides[q]
  }
  const rgba=[...[0,1,2].map(c=>GAIN*o[c]/tint[c]**2),Math.min(.86,o[3]*.62)]
  rgba.forEach((v,c)=>{sum[c]+=v;to[(j<12?0:to.length/2)+i*48+(j%12)*4+c]=Math.max(c<3?1:0,Math.round(255*clamp(v,0,1)))})
 }
 writeFileSync('public/data/'+name+'.bin',to);console.log(name,sum.map(v=>+(v/(road.end+1)/24).toFixed(3)).join(' '))
}
console.log('done',((Date.now()-T0)/1000).toFixed(1),'s')
