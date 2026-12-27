// What the mountains are made of and what lies on them, for the whole map.
// node tools/geology.mjs        writes public/data/geology.bin (two 1024² RGBA layers)
// Layer 1: R limestone, G granite, B glacier ice thickness, A water flow
// Layer 2: R snow, G slope facing away from the sun, B steepness, A wet drop
// Maps © swisstopo, fetched once into .tmp/geo.
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import sharp from 'sharp'
import {tiles,road} from './lib/survey.mjs'

const X0=-10000,Z0=-7000,WIDE=20000,TALL=16000,CELL=10,W=WIDE/CELL,H=TALL/CELL,N=1024
const cache='.tmp/geo';mkdirSync(cache,{recursive:true})
async function chart(layer){
 const file=`${cache}/${layer}.png`
 if(!existsSync(file)){
  const url=`https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.${layer}&STYLES=&CRS=EPSG:2056&BBOX=2663000,1167000,2683000,1183000&WIDTH=${W}&HEIGHT=${H}&FORMAT=image/png&TRANSPARENT=true`
  const r=await fetch(url);if(!r.ok||!r.headers.get('content-type').includes('png'))throw Error(layer+': '+r.status)
  writeFileSync(file,Buffer.from(await r.arrayBuffer()))
 }
 return sharp(file).resize(W,H,{kernel:'nearest'}).ensureAlpha().raw().toBuffer()
}

// ---- Heights on a 10 m grid, from the very triangles the game draws.
const height=new Float32Array(W*H).fill(NaN)
for(const {position:p,index:I} of tiles()){
 for(let t=0;t<I.length;t+=3){
  const [a,b,c]=[I[t]*3,I[t+1]*3,I[t+2]*3]
  const ax=(p[a]-X0)/CELL-.5,az=(p[a+2]-Z0)/CELL-.5,bx=(p[b]-X0)/CELL-.5,bz=(p[b+2]-Z0)/CELL-.5,cx=(p[c]-X0)/CELL-.5,cz=(p[c+2]-Z0)/CELL-.5
  const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(det)<1e-9)continue
  for(let j=Math.max(0,Math.ceil(Math.min(az,bz,cz)));j<=Math.min(H-1,Math.floor(Math.max(az,bz,cz)));j++)
  for(let i=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));i<=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)));i++){
   const u=((bz-cz)*(i-cx)+(cx-bx)*(j-cz))/det,v=((cz-az)*(i-cx)+(ax-cx)*(j-cz))/det
   if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue
   height[j*W+i]=u*p[a+1]+v*p[b+1]+(1-u-v)*p[c+1]
  }
 }
}
/** Give empty cells the value of their nearest filled neighbours. */
function fill(a,empty){
 let holes=[];for(let i=0;i<a.length;i++)if(empty(i))holes.push(i)
 const known=new Uint8Array(a.length).fill(1);for(const i of holes)known[i]=0
 while(holes.length){
  const next=[],found=[]
  for(const i of holes){
   const x=i%W,y=i/W|0;let sum=0,n=0
   for(const j of [x?i-1:-1,x<W-1?i+1:-1,y?i-W:-1,y<H-1?i+W:-1])if(j>=0&&known[j]){sum+=a[j];n++}
   if(n)found.push([i,sum/n]);else next.push(i)
  }
  if(!found.length)break
  for(const [i,v] of found){a[i]=v;known[i]=1}
  holes=next
 }
}
fill(height,i=>Number.isNaN(height[i]))

const slope=new Float32Array(W*H),north=new Float32Array(W*H),hollow=new Float32Array(W*H)
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const h=(x,y)=>height[Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x))]
 const gx=(h(i+1,j)-h(i-1,j))/(2*CELL),gz=(h(i,j+1)-h(i,j-1))/(2*CELL),k=j*W+i,l=Math.hypot(gx,gz,1)
 slope[k]=Math.atan(Math.hypot(gx,gz))*180/Math.PI
 north[k]=gz/l // the ground rises to the south: it faces north
 hollow[k]=(h(i-4,j)+h(i+4,j)+h(i,j-4)+h(i,j+4))/4-h(i,j)
}

// ---- Where water runs: fill the pits, then pour downhill.
const order=new Int32Array(W*H),level=Float32Array.from(height),down=new Int32Array(W*H).fill(-1)
{
 const heap=[],push=i=>{heap.push(i);let k=heap.length-1;while(k){const p=(k-1)>>1;if(level[heap[p]]<=level[i])break;heap[k]=heap[p];k=p}heap[k]=i}
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let k=0;for(;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&level[heap[c+1]]<level[heap[c]])c++;if(level[heap[c]]>=level[last])break;heap[k]=heap[c];k=c}heap[k]=last}return top}
 const seen=new Uint8Array(W*H)
 for(let i=0;i<W;i++)for(const k of [i,(H-1)*W+i]){seen[k]=1;push(k)}
 for(let j=1;j<H-1;j++)for(const k of [j*W,j*W+W-1]){seen[k]=1;push(k)}
 let n=0
 while(heap.length){
  const k=pop();order[n++]=k;const x=k%W,y=k/W|0
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const X=x+dx,Y=y+dy,j=Y*W+X;if(X<0||Y<0||X>=W||Y>=H||seen[j])continue
   seen[j]=1;down[j]=k;level[j]=Math.max(height[j],level[k]+.01);push(j)
  }
 }
}
const flow=new Float32Array(W*H).fill(CELL*CELL)
for(let n=order.length-1;n>=0;n--){const k=order[n];if(down[k]>=0)flow[down[k]]+=flow[k]}

// ---- Snow at the start of July: more falls and stays high up and on northern
// slopes, slides off faces steeper than about 45 degrees and piles below them.
let snow=new Float32Array(W*H)
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
for(let k=0;k<snow.length;k++){
 const line=2720-330*north[k]
 snow[k]=smooth(line-260,line+330,height[k])*(1+.6*smooth(0,9,hollow[k])-.5*smooth(0,7,-hollow[k]))
}
for(let pass=0;pass<3;pass++){
 // From the top down, so that one sweep carries a slide all the way.
 const moved=Float32Array.from(snow)
 for(let n=order.length-1;n>=0;n--){
  const k=order[n],to=down[k];if(to<0)continue
  const slides=moved[k]*smooth(40,55,slope[k])*.9
  moved[k]-=slides;moved[to]+=slides*(1-.04*smooth(25,45,slope[to]))
 }
 for(let k=0;k<snow.length;k++)snow[k]=Math.min(1.6,moved[k])
}

// ---- Rock, from the lithological map, and ice.
const [litho,ice]=await Promise.all([chart('geologie-geotechnik-gk500-lithologie_hauptgruppen'),chart('geologie-gletschermaechtigkeit')])
const ROCK=[[[102,153,204],1,0],[[102,153,153],1,0],[[0,255,153],1,0],[[102,255,102],1,0],
 [[255,102,255],0,1],[[255,102,102],0,0],[[255,102,0],0,0],[[102,51,102],0,0],[[153,51,51],0,0]]
const lime=new Float32Array(W*H).fill(-1),granite=new Float32Array(W*H),thick=new Float32Array(W*H)
for(let k=0;k<W*H;k++){
 const c=litho.subarray(k*4,k*4+3);let best=900
 if(litho[k*4+3]>200)for(const [rgb,l,g] of ROCK){const d=Math.abs(c[0]-rgb[0])+Math.abs(c[1]-rgb[1])+Math.abs(c[2]-rgb[2]);if(d<60&&d<best){best=d;lime[k]=l;granite[k]=g}}
 const [r,g,b,a]=ice.subarray(k*4,k*4+4)
 if(a<128)continue
 // Green survey lines cross the thickness colours: patch them from around.
 thick[k]=g>b?-1:r>164?.2:r>120?.4:r>80?.6:r>44?.8:1
}
const hole=i=>lime[i]<0
for(let k=0;k<W*H;k++)if(hole(k))granite[k]=-1
fill(granite,i=>granite[i]<0);fill(lime,hole)
fill(thick,i=>thick[i]<0)

// ---- Pack. A blur of a few cells keeps borders and channels from showing steps.
function blur(a,r){
 const t=new Float32Array(W*H),out=new Float32Array(W*H)
 for(let j=0;j<H;j++){let s=0;for(let i=-r;i<=r;i++)s+=a[j*W+Math.max(0,i)];for(let i=0;i<W;i++){t[j*W+i]=s/(2*r+1);s+=a[j*W+Math.min(W-1,i+r+1)]-a[j*W+Math.max(0,i-r)]}}
 for(let i=0;i<W;i++){let s=0;for(let j=-r;j<=r;j++)s+=t[Math.max(0,j)*W+i];for(let j=0;j<H;j++){out[j*W+i]=s/(2*r+1);s+=t[Math.min(H-1,j+r+1)*W+i]-t[Math.max(0,j-r)*W+i]}}
 return out
}
const channel=Float32Array.from(flow,v=>smooth(Math.log(1500),Math.log(400000),Math.log(v)))
const steep=Float32Array.from(slope,v=>smooth(20,70,v))
const drop=Float32Array.from(flow,(v,k)=>smooth(Math.log(4000),Math.log(60000),Math.log(v))*smooth(42,58,slope[k]))
const layers=[[blur(lime,3),blur(granite,3),blur(thick,1),blur(channel,1)],
 [blur(snow,1),Float32Array.from(blur(north,2),v=>v*.5+.5),blur(steep,1),blur(drop,1)]]
const out=new Uint8Array(N*N*8)
layers.forEach((channels,layer)=>channels.forEach((a,c)=>{
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=Math.max(0,Math.min(W-1.001,(i+.5)/N*W-.5)),y=Math.max(0,Math.min(H-1.001,(j+.5)/N*H-.5)),X=x|0,Y=y|0,f=x-X,g=y-Y
  const v=(a[Y*W+X]*(1-f)+a[Y*W+X+1]*f)*(1-g)+(a[(Y+1)*W+X]*(1-f)+a[(Y+1)*W+X+1]*f)*g
  out[(layer*N*N+j*N+i)*4+c]=Math.round(255*Math.max(0,Math.min(1,v)))
 }
}))
writeFileSync('public/data/geology.bin',out)
// ---- Waterfalls near the road: where much water meets a long drop. The game
// lets water go at each and follows it down the land as drawn.
const R=road(),points=[];for(let s=0;s<R.end;s+=60){const p=R.at(s);if(!p.tunnel)points.push([p.x,p.y,p.z])}
const inlet=new Int32Array(W*H).fill(-1) // the largest stream into each cell
for(let k=0;k<W*H;k++){const t=down[k];if(t>=0&&(inlet[t]<0||flow[k]>flow[inlet[t]]))inlet[t]=k}
const cliff=k=>slope[k]>44&&flow[k]>30000
const found=[]
for(let k=0;k<W*H;k++){
 if(!cliff(k)||inlet[k]>=0&&cliff(inlet[k]))continue
 let end=k,length=0;while(down[end]>=0&&slope[down[end]]>34){end=down[end];if(++length>60)break}
 const drop=height[k]-height[end];if(drop<28)continue
 const x=X0+(k%W+.5)*CELL,z=Z0+((k/W|0)+.5)*CELL
 let near=1e9,below=0;for(const [a,b,c] of points){const d=Math.hypot(a-x,c-z);if(d<near){near=d;below=b}}
 if(near>950||height[k]<below-90)continue
 found.push({x,z,drop,flow:flow[k],near,score:drop*Math.log(flow[k]/10000)/(1+near/350)})
}
found.sort((a,b)=>b.score-a.score)
const falls=[];for(const f of found)if(falls.every(o=>Math.hypot(o.x-f.x,o.z-f.z)>170)&&falls.length<34)falls.push(f)
writeFileSync('public/data/falls.json',JSON.stringify(falls.map(f=>[Math.round(f.x),Math.round(f.z),+Math.min(4.6,1.3+Math.sqrt(f.flow)/190).toFixed(1),Math.round(f.drop)])))
console.log('waterfalls',falls.length,'of',found.length,'candidates')
const share=(a,t)=>(100*a.reduce((n,v)=>n+(v>t),0)/a.length).toFixed(1)+' %'
console.log('limestone',share(lime,.5),'granite',share(granite,.5),'ice',share(thick,.05),'snow',share(snow,.5),'channels',share(channel,.3),'falls',share(drop,.3))
if(process.argv[2]==='preview'){
 const show=(l,c)=>sharp(Buffer.from(out.filter((_,i)=>i>=l*N*N*4&&i<(l+1)*N*N*4&&i%4===c)),{raw:{width:N,height:N,channels:1}}).resize(800,640,{fit:'fill'}).toColourspace('b-w').raw().toBuffer()
 const tile=[];for(let l=0;l<2;l++)for(let c=0;c<4;c++)tile.push({input:await show(l,c),raw:{width:800,height:640,channels:1},left:c*800,top:l*640})
 await sharp({create:{width:3200,height:1280,channels:3,background:'#000'}}).composite(tile).jpeg().toFile(`${cache}/preview.jpg`)
}
