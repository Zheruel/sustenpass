import {pos} from '../graphics.js'
import {hash} from '../margin.js'
import {heaveAt,clamp,mix} from '../route.js'

// The height the road mesh itself has: straight between its five seams.
function deck(p,lat){
  const half=p.width*.5,u=clamp(lat/half,-2,2),i=Math.min(1,Math.floor(u)),f=u-i
  return mix(heaveAt(p.s,i*half,p.tunnel),heaveAt(p.s,(i+1)*half,p.tunnel),f)
}

// A broken stone: five or six uneven corners on the ground, the same ones drawn
// in at its own shoulder height, and a tilted face on top.
function stone(batch,p,q,along,lat,r,c,seed){
  const a=hash(seed+1)*6.28,long=.7+.75*hash(seed+2),n=r>.03?6:5
  // Past the deck's edge the mesh falls away to the shoulder.
  const out=Math.abs(lat)-p.width,side=Math.sign(lat)
  const ground=v=>out>0?mix(deck(v,side*v.width),-.048,Math.min(1,out/.44)):deck(v,lat)
  const from=pos(p,lat,ground(p)),to=pos(q,lat,ground(q)),o=from.map((v,i)=>mix(v,to[i],along))
  const turn=hash(seed+13)*6.28,ct=Math.cos(turn),st=Math.sin(turn)
  const at=(u,v,h)=>{const f=u*ct-v*st,x=u*st+v*ct;return [o[0]-q.sn*x+q.c*f,o[1]+h+.002+q.bank*x+q.grade*f,o[2]+q.c*x+q.sn*f]}
  if(r>.042)return boulder(batch,at,r,long,c,seed)
  const high=r*(.5+.55*hash(seed+5)),tilt=hash(seed+6)*6.28
  const corner=Array.from({length:n},(_,k)=>[a+(k+.7*hash(seed+31+k))*6.283/n,r*(.72+.5*hash(seed+7+k))])
  const foot=corner.map(([t,w])=>at(w*1.12*long*Math.cos(t),w*1.12*Math.sin(t),.0006))
  const low=corner.map(([t,w])=>at(w*long*Math.cos(t),w*Math.sin(t),-.002))
  const top=corner.map(([t,w],k)=>{const s=w*(.5+.34*hash(seed+51+k));return at(s*long*Math.cos(t),s*Math.sin(t),high*(.82+.3*Math.cos(t-tilt)+.1*hash(seed+61+k)))})
  // A little shade where it touches the road, so that it sits there.
  const dark=[.225,.221,.215],flat=[[0,6],[1,6],[.51,6.122]]
  for(let k=1;k<n-1;k++)batch.tri(foot[k],foot[0],foot[k+1],dark,flat)
  for(let k=0;k<n;k++){
    const j=(k+1)%n,shade=c.map(v=>v*(.78+.3*hash(seed+11+k)))
    batch.tri(low[j],low[k],top[k],shade,flat);batch.tri(low[j],top[k],top[j],shade,flat)
  }
  const crown=c.map(v=>v*(1.02+.12*hash(seed+17)))
  for(let k=1;k<n-1;k++)batch.tri(top[k],top[0],top[k+1],crown,flat)
}

// A stone the size of a fist or more: a lump that has split along flat faces,
// with worn edges between them. The faces decide the normals too, so few points
// are enough.
const lumps=new Map(),RINGS=4,ROUND=10
function lump(kind){
  if(lumps.has(kind))return lumps.get(kind)
  const cuts=Array.from({length:10},(_,k)=>{
    const t=(k*2.4+1.3*hash(kind*31+k))%6.283,y=k<2?.62+.35*hash(kind*37+k):-.2+.8*hash(kind*41+k),w=Math.sqrt(1-y*y)
    return [w*Math.cos(t),y,w*Math.sin(t),(k<2?.42:.5)+.34*hash(kind*43+k)]
  })
  const p=[],n=[],faces=[],add=(up,t)=>{
    const d=[Math.cos(up)*Math.cos(t),Math.sin(up),Math.cos(up)*Math.sin(t)],m=d.map(v=>v*.6);let sum=1
    for(const [x,y,z,h] of cuts){
      const f=d[0]*x+d[1]*y+d[2]*z;if(f<=.05)continue
      const w=(f/h)**22;sum+=w;m[0]+=x*w;m[1]+=y*w;m[2]+=z*w
    }
    const l=Math.hypot(...m);p.push(d.map(v=>v*sum**(-1/22)));n.push(m.map(v=>v/l))
  }
  for(let j=0;j<RINGS;j++)for(let i=0;i<ROUND;i++)add(-.3+1.5*j/RINGS,(i+.5*(j&1)+.5*(hash(kind*53+j*ROUND+i)-.5))/ROUND*6.283)
  add(1.571,0)
  const last=p.length-1
  for(let j=0;j<RINGS;j++)for(let i=0;i<ROUND;i++){
    const a=j*ROUND+i,b=j*ROUND+(i+1)%ROUND,e=a+ROUND,f=b+ROUND
    if(j===RINGS-1)faces.push(a,last,b);else if(j&1)faces.push(a,e,f,a,f,b);else faces.push(a,e,b,b,e,f)
  }
  const made={p,n,faces};lumps.set(kind,made);return made
}
function boulder(batch,at,r,long,c,seed){
  const {p,n,faces}=lump(Math.floor(hash(seed+71)*12)),high=r*(.8+.4*hash(seed+5)),wide=r*1.2,first=batch.p.length/3
  const o=at(0,0,0),X=at(1,0,0).map((v,i)=>v-o[i]),Z=at(0,1,0).map((v,i)=>v-o[i])
  p.forEach(([x,y,z],i)=>{
    const [a,b,e]=n[i],v=[0,1,2].map(k=>X[k]*a/long+Z[k]*e+(k===1?b*wide/high:0)),l=Math.hypot(...v)
    // It darkens towards the ground it sits in.
    const shade=(.64+.42*clamp(y*1.9+.4,0,1))*(.93+.14*hash(seed+80+i))
    batch.vertex(at(x*wide*long,z*wide,y*high+.1*r),v.map(q=>q/l),i&1,i%3?6:6.12,c.map(q=>q*shade))
  })
  for(const i of faces)batch.indices.push(first+i)
}

// Granite from the cuttings, some of it rusty, some of it quartz.
function tone(seed){
  const v=.3+.28*hash(seed+21)**1.4+(hash(seed+22)>.93?.16:0),w=hash(seed+23)
  return w<.3?[v*1.09,v*.99,v*.86]:[v,v*.99,v*.95]
}

/** Where stones lie about: 0 to 1 for one side of the road at s. Below rock
 * that sheds them, on the inside of bends where wheels cut the verge, and
 * where tractors come out of a field. */
function litter(road,q,s,side,curve){
  const kind=side<0?q.left:q.right
  if(kind===7||kind===5)return 0
  // They gather in places: a few metres of much, then little.
  const heap=(k,m)=>hash(Math.floor((s+k)/m)*977+side*3+k)
  const bend=clamp((Math.abs(curve)-.12)*1.9,0,1),inside=curve*side>0
  const rock=kind===4?.04+.8*(Math.max(0,heap(3,11)-.55)/.45)**1.6:0
  let gate=0
  if(s>690)for(let k=-5;k<=5;k++)gate=Math.max(gate,(road.openings[side>0?1:0][clamp(s+k,0,road.end)]>.24?1:0)*(1-Math.abs(k)/7))
  return clamp(Math.max(rock,bend*(inside?.16+heap(5,7)**2:.05+.3*heap(5,7)**2),gate*(.3+.7*heap(9,3))),0,1)
}

/** Stones on the road: they come to rest along its edges, clear of the line
 * that is driven. Fist-sized ones stay on the shoulder. */
export function thrownStones(batch,p,q,road,driven){
  const s=Math.round(q.s),curve=(q.curve+road.val(s+15,4)*.43)*14
  if(q.tunnel||q.bridge||s>10955&&s<11040)return
  const w=q.width,line=driven?.[s]||0
  for(const side of [-1,1]){
    const much=litter(road,q,s,side,curve)
    if(!much)continue
    const n=Math.floor(15*much+hash(s*31+side*5)),rock=(side<0?q.left:q.right)===4
    for(let i=0;i<n;i++){
      const seed=s*211+side*37+i*17,reach=hash(seed)**(rock?3:2.1)
      const lat=side*(w+.34-reach*(1.05+.5*much))
      if(Math.abs(Math.abs(lat-line)-.784)<.24)continue // swept out of the wheel tracks
      const out=Math.abs(lat)-w,big=hash(seed+10)
      let r=.012+.026*hash(seed+9)**2
      if(big>.86)r+=.032*hash(seed+6)*(1-.6*reach)
      if(big>.955&&out>-.2)r+=(rock?.03:.018)*hash(seed+12)
      stone(batch,p,q,hash(seed+8),lat,r,tone(seed),seed)
    }
  }
}

// An upright-sided block from road coordinates, open underneath.
function block(batch,p,l0,l1,f0,f1,h0,h1,c,v){
  const at=(f,l,h)=>pos(p,l,h,f)
  const quad=(a,b,d,e,u0,u1)=>{
    batch.tri(a,b,d,c,[[u0,v],[u1,v],[u1,v]]);batch.tri(a,d,e,c,[[u0,v],[u1,v],[u0,v]])
  }
  const [a,b]=l0<l1?[l0,l1]:[l1,l0]
  quad(at(f0,a,h1),at(f0,b,h1),at(f1,b,h1),at(f1,a,h1),p.s+f0,p.s+f1)
  quad(at(f0,a,h0),at(f0,b,h0),at(f0,b,h1),at(f0,a,h1),a,b)
  quad(at(f1,b,h0),at(f1,a,h0),at(f1,a,h1),at(f1,b,h1),a,b)
  quad(at(f0,b,h0),at(f1,b,h0),at(f1,b,h1),at(f0,b,h1),p.s+f0,p.s+f1)
  quad(at(f1,a,h0),at(f0,a,h0),at(f0,a,h1),at(f1,a,h1),p.s+f0,p.s+f1)
}

// Footway style of the object material: these bands of uv are its finishes.
const CONCRETE=.24,RUST=3.6,BLACK=5.4,CAST=7

/** Where the hill drains under the road: a walled sump with a grating at the
 * foot of the uphill side, and a headwall with its pipe below the other. */
export function culvert(batch,p,road,stage){
  const s=Math.round(p.s)
  if(s%11||hash(s*3+901)>.055||p.tunnel||p.bridge||s<900)return
  const height=side=>{const a=pos(p,side*(p.width+4));return stage.world.height(a[0],a[2])-a[1]}
  const left=height(-1),right=height(1)
  if(Math.abs(left-right)<1.4)return
  if(road.openings[0][s]>.1||road.openings[1][s]>.1)return
  const up=left>right?-1:1,w=p.width
  const kind=up<0?p.left:p.right
  if(kind===7||kind===2)return
  // The sump keeps off the lane, between the edge line and what stands there:
  // a concrete surround, and in it a cast grating bedded in its frame.
  const lat=d=>up*(w+d),grey=[.6,.59,.55],iron=[.72,.68,.63]
  block(batch,p,lat(.02),lat(.07),-.45,.45,-.12,.012,grey,CONCRETE)
  block(batch,p,lat(.38),lat(.43),-.45,.45,-.12,.05,grey,CONCRETE)
  for(const f of [-.45,.37])block(batch,p,lat(.07),lat(.38),f,f+.08,-.12,.014,grey,CONCRETE)
  block(batch,p,lat(.07),lat(.38),-.37,.37,-.4,-.06,[.45,.45,.45],BLACK)
  for(const [x,y] of [[.07,.095],[.355,.38],[.217,.233]])block(batch,p,lat(x),lat(y),-.37,.37,-.03,x===.217?-.004:.003,iron,RUST)
  for(const f of [-.37,.345])block(batch,p,lat(.095),lat(.355),f,f+.025,-.03,.003,iron,RUST)
  for(let f=-.311;f<.33;f+=.047)block(batch,p,lat(.095),lat(.355),f-.011,f+.011,-.03,-.003,iron,RUST)
  // Below the other edge the water comes out again: a headwall set back into
  // the slope and two wings that fall with it, cast in one piece. Everything
  // is measured on the ground it stands in.
  const out=-up
  if(height(out)>-.5||(out<0?p.left:p.right)===7)return
  const x=out*(w+1.9),soil=(l,f)=>{const a=pos(p,l,0,f);return stage.world.height(a[0],a[2])-a[1]}
  const across=l=>[soil(l,-1),soil(l,0),soil(l,1)]
  const face=x+out*.3,end=x+out*1.15,back=across(x),front=across(face),toe=across(end)
  const foot=Math.min(...front),top=Math.min(Math.max(foot+.72,Math.max(...back)+.07),foot+1.25)
  if(top>-.12)return
  const deep=Math.min(foot,...toe)-.45
  block(batch,p,x,face,-1.08,1.08,deep,top-.09,grey,CAST)
  block(batch,p,x-out*.03,face+out*.05,-1.13,1.13,top-.09,top,[.66,.65,.6],CAST) // coping
  for(const side of [-1,1]){
    // From the headwall's height down to a hand above the ground at its end.
    const f0=side*.88,f1=side*1.08,tip=Math.min(top-.2,soil(end,side*.98)+.12)
    const at=(l,f,h)=>pos(p,l,h,f),uv=[[0,CAST],[1,CAST],[1,CAST]]
    const face4=(a,b,c,d)=>{for(const t of [[a,b,c],[a,c,d]]){batch.tri(...t,grey,uv);batch.tri(t[0],t[2],t[1],grey,uv)}}
    for(const f of [f0,f1])face4(at(face,f,deep),at(end,f,deep),at(end,f,tip),at(face,f,top-.09))
    face4(at(face,f0,top-.09),at(end,f0,tip),at(end,f1,tip),at(face,f1,top-.09))
    face4(at(end,f0,deep),at(end,f1,deep),at(end,f1,tip),at(end,f0,tip))
  }
  // The pipe: its rim stands a little proud of the wall, dark inside.
  const mid=foot+.3
  for(let k=0;k<16;k++){
    const t=k/16*Math.PI*2,u=(k+1)/16*Math.PI*2
    const ring=(t,r,l)=>pos(p,l,mid+r*Math.sin(t),r*Math.cos(t)),lip=face+out*.05,uv=[[0,CAST],[1,CAST],[1,CAST]]
    const both=(a,b,c,tone,v)=>{batch.tri(a,b,c,tone,v);batch.tri(a,c,b,tone,v)}
    both(ring(t,.3,lip),ring(u,.3,lip),ring(u,.24,lip),grey,uv);both(ring(t,.3,lip),ring(u,.24,lip),ring(t,.24,lip),grey,uv)
    both(ring(t,.3,face),ring(u,.3,face),ring(u,.3,lip),grey,uv);both(ring(t,.3,face),ring(u,.3,lip),ring(t,.3,lip),grey,uv)
    both(ring(t,.24,face+out*.006),ring(u,.24,face+out*.006),ring(0,0,face+out*.006),[.3,.3,.3],[[0,BLACK],[1,BLACK],[.5,BLACK]])
  }
  // Washed stones fan out below.
  for(let i=0;i<34;i++){
    const seed=s*97+i*13,reach=hash(seed)*1.7,spread=(hash(seed+1)-.5)*(.5+reach*.7)
    const c=pos(p,face+out*(.1+reach),0,spread),y=stage.world.height(c[0],c[2]),r=.04+.1*hash(seed+2)**2
    const t=hash(seed+3)*6.28,v=tone(seed)
    const corner=k=>[c[0]+r*Math.cos(t+k*2.1),y-.02,c[2]+r*Math.sin(t+k*2.1)]
    const top=[c[0],y+r*.7,c[2]]
    for(let k=0;k<3;k++)batch.tri(corner(k+1),corner(k),top,v,[[0,6],[1,6],[.51,6.122]])
  }
}
