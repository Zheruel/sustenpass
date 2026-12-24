import {Batch,add,obox} from './graphics.js'
import {beam,encode} from './joinery.js'

const concrete=[.48,.475,.449],soffit=[.337,.338,.317]
const zinc=encode(18,[.481,.502,.49]),iron=encode(18,[.268,.276,.269])
const edge=encode(16,[.518,.508,.466]),recess=[.141,.135,.131]
const grip=encode(25,[.431,.416,.39]),rust=[.342,.227,.162]

export function crossingDeck(b,span){
 const p=(s,l)=>span.point(s,l)
 const {sections,half}=span
 for(let j=1;j<sections.length;j++){
  const a=sections[j-1][0],d=sections[j][0]
  for(const l of [-half,half])b.quad(p(a,0),p(d,0),p(d,l),p(a,l),grip,d-a,l,a,0)
 }
}

// Single lane to the dairy over the Steinwasser. Cross girders tie the
// two rolled steel beams together below the thin concrete wearing slab.
export function dairySpan(stage,b,f){
 const span=stage.world.spur
 const {half,c,sn}=span
 const p=(s,l,h=0)=>span.point(s,l,h)
 const run=(batch,s,t,l,y,w,h,col)=>beam(batch,p(s,l,y),p(t,l,y),w,h,col)
 const cross=(batch,s,a,d,y,w,h,col)=>beam(batch,p(s,a,y),p(s,d,y),w,h,col)
 const pad=(batch,s,l,y,length,w,h,color)=>obox(batch,p(s,l,y),[c*length*.5,0,sn*length*.5],[0,h*.5,0],[-sn*w*.5,0,c*w*.5],color)
 const deck=new Batch()
 crossingDeck(deck,span)
 stage.meadow.exclude(deck.geom())
 crossingDeck(b,span)
 const s0=3.73,s1=30.59,sections=span.sections
 for(let j=1;j<sections.length;j++){
  const a=sections[j-1][0],d=sections[j][0]
  for(const l of [-half,half]){
   b.quad(p(a,l),p(d,l),p(d,l,-.238),p(a,l,-.238),edge,d-a,.238)
   b.quad(p(a,0,-.238),p(d,0,-.238),p(d,l,-.238),p(a,l,-.238),soffit)
  }
 }
 // Bearings and the abutments buried in the two steep banks.
 for(const sign of [-1,1]){
  const front=sign<0,s=front?s0:s1
  const height=front?2.301:2.964
  pad(b,s+sign*.262,0,-height*.5-.846,1.323,3.682,height,encode(16,concrete))
  pad(b,s+sign*.168,0,-.79,1.478,3.863,.234,edge)
  for(const side of [-1,1]){
   const l=side*1.435
   pad(b,s+sign*.334,l,-.46,1.304,.375,.561,edge)
   pad(f,s,l*.68,-.715,.333,.482,.149,recess)
   pad(f,s,l*.68,-.803,.468,.482,.066,iron)
   const start=p(s-.124*sign,side*1.55,-.782)
   const end=p(s+sign*3.722,side*1.947,-.674)
   beam(b,start,end,.406,1.379,encode(16,soffit))
   beam(b,add(start,[0,.634,0]),add(end,[0,.618,0]),.489,.186,edge)
  }
  // An expansion strip runs to the outside of each kerb.
  for(const l of [-half,half]){
   const a=s+.141*sign
   b.quad(p(a,0,.002),p(a+.05,0,.002),p(a+.05,l,.002),p(a,l,.002),recess)
   cross(f,a+.004,0,l,.006,.02,.012,zinc)
  }
  const l=sign*.961
  for(const d of [-.298,-.652])run(b,s0,s1,l,d,.289,.059,iron)
  run(b,s0,s1,l,-.466,.051,.365,iron)
  for(let i=0;i<17;i++){
   const j=s0+i*(s1-s0)/16
   pad(f,j,l,-.466,.046,.263,.352,iron)
   pad(f,j,l+sign*.083,-.607,.061,.116,.061,rust)
  }
  for(const side of [1,-1]){
   const start=front?s-3.117:s
   const end=front?s:s+3.478
   run(b,start,end,side*1.251,-.513,.719,.603,encode(16,concrete))
  }
 }
 for(let i=1;i<8;i++){
  const s=s0+(s1-s0)*i/8
  cross(b,s,-.961,.961,-.376,.123,.27,iron)
  if(i<7){
   const t=s+(s1-s0)/8
   beam(f,p(s,-.946,-.594),p(t,.945,-.594),.065,.047,iron)
   beam(f,p(s,.946,-.578),p(t,-.945,-.578),.065,.047,iron)
  }
 }
 // Folded post saddles, three rails and uprights. Keep the two wheel
 // paths clear of the separate light stone kerbs.
 const n=18,a=1.756,d=33.116
 for(const sign of [-1,1]){
  const l=sign*1.52
  for(let i=0;i<=n;i++){
   const s=a+(d-a)*i/n
   pad(b,s,l,.156,.198,.186,.064,iron)
   beam(b,p(s,l,.14),p(s,l,1.104),.069,.074,zinc)
   for(const k of [-1,1])pad(f,s+.064*k,l,.196,.03,.046,.025,zinc)
   beam(f,p(s,l-.026,.172),p(s+.069,l-.026,.251),.026,.028,iron)
   if(i===n)continue
   const t=a+(d-a)*(i+1)/n
   run(b,s+.004,t-.004,l,.064,.242,.143,edge)
   run(b,s,t,l,1.108,.104,.067,zinc)
   for(const y of [.408,.739])run(b,s,t,l,y,.051,.052,zinc)
   for(let j=1;j<5;j++){
    const u=s+(t-s)*j/5
    beam(f,p(u,l,.152),p(u,l,1.082),.023,.024,iron)
   }
  }
 }
}
