import {pos,box,face,mult} from './graphics.js'

const radius=4.125,leg=2.31,rise=3.22,count=22
const pale=[1.06,1.08,1.09],granite=[1.19,1.18,1.14],concrete=[.92,.963,1.]
const at=(p,x,h)=>pos(p,x,h-x*p.bank)
const arch=(p,i,r=0)=>{
  const theta=i*Math.PI/count
  return at(p,(radius+r)*Math.cos(theta),leg+(rise+r)*Math.sin(theta))
}
// Exhaust blackens the crown of the vault behind each mouth.
const smoked=(road,k,a)=>1-.9*Math.max(0,Math.sin(a))**1.7*(1-Math.min(1,Math.max(0,road.shelter(k.s))/21))**1.2
function inner(supports,p,q,road){
  // Continuous normals along the elliptical barrel, with the local axis along grade.
  for(let i=0;i<=count;i++){
    const a=i/count*Math.PI
    let j
    for(const k of [p,q]){
      const x=-Math.cos(a)/radius,h=-Math.sin(a)/rise
      const n=[-k.sn*x-k.c*k.grade*h,h,k.c*x-k.sn*k.grade*h]
      const tint=mult(concrete,(.76+.24*(1.-Math.sin(a)))*smoked(road,k,a))
      j=supports.vertex(arch(k,i),n,k.s/3,.77+i*.176,tint)
    }
    if(i>0)supports.join(j-3)
  }
  for(const side of [-1,1]){
    const x=radius*side
    function wall(z,h1,h2,tint,top=false){
      const a=at(p,z,h1),b=at(q,z,h1)
      const c=at(q,top?z+.42*side:z,h2),d=at(p,top?z+.42*side:z,h2)
      const n=face(a,b,d)
      const i=supports.vertex(a,n,p.s/3,h1/3,mult(tint,top?1:.59))
      supports.vertex(b,n,q.s/3,h1/3,mult(tint,top?1:.59))
      supports.vertex(c,n,q.s/3,h2/3,tint)
      supports.vertex(d,n,p.s/3,h2/3,tint)
      supports.indices.push(i,i+1,i+2,i,i+2,i+3)
    }
    wall(x,-.54,leg,concrete)
    wall(x-.39*side,-.51,.224,pale)
    wall(x-.39*side,.224,.224,pale,true)
  }
}
function masonry(batch,point,points,tint){
  const vs=points.map(a=>point(...a)),n=face(vs[0],vs[1],vs[2])
  const index=batch.p.length/3
  for(let i=0;i<points.length;i++){
    const [x,h]=points[i]
    batch.vertex(vs[i],n,x/3.82,-h/3.82-64,mult(tint,.71+.29*Math.min(Math.max(h*.55,0),1)))
  }
  batch.indices.push(index,index+1,index+2,index,index+2,index+3)
}
function mouth(bs,m,f,road){
  const front=road.at(m.s+f*1.168),lip=road.at(m.s+f*1.266),inside=road.at(m.s-f*1.05)
  const point=(x,h)=>at(front,x,h)
  const summit=m.s>16000,early=m.s<5300,mode=(m.s*13+(f>0?1:0))%5
  const height=summit?7.34:6.46+mode*.176,width=summit?6.532:5.513+.252*mode
  const head=summit?.559:early?.276:.296+.06*mode
  const slab=mode===2||mode===4
  const casing=slab?bs[2]:bs[1]
  const stone=mult(slab?concrete:granite,.856+.072*mode)
  const flat={...front,bank:0}
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI,b=(i+1)/count*Math.PI
    const px=radius*Math.cos(a),hx=leg+rise*Math.sin(a),qx=radius*Math.cos(b),hy=leg+rise*Math.sin(b)
    masonry(casing,point,[[px,hx],[qx,hy],[qx,height],[px,height]],stone)
    // Project individual voussoirs ahead of the blockwork.
    // The ring of the arch is blackest at its crown.
    const color=mult(slab?[1.034,1.127,1.211]:[1.108,1.093,1.032],(.822+.031*mode+Math.cos(i*175.294)*.103)*(1-.74*Math.sin((i+.5)*Math.PI/count)**2.2))
    const span=i===count/2?head+.137:head
    const r=arch(lip,i),u=arch(lip,i+1),t=arch(lip,i+1,span),v=arch(lip,i,span)
    bs[2].quad(r,u,t,v,color,.34,.248,.42*i,.71*i)
    const sooty=1-.7*Math.sin((i+.5)*Math.PI/count)**3
    bs[2].quad(t,v,arch(front,i,span),arch(front,i+1,span),mult(pale,sooty))
    bs[0].quad(v,r,arch(lip,i+.064),arch(lip,i+.064,span),[.245,.24,.221])
    bs[2].quad(r,u,arch(front,i+1),arch(front,i),mult(concrete,sooty))
  }
  for(const side of [-1,1]){
    const x=side*radius,w=side*width
    masonry(casing,point,[[x,-1.55],[w,-1.55],[w,height],[x,height]],stone)
    masonry(casing,point,[[0,-.96],[x,-.96],[x,-.94],[0,-.94]],stone)
    const flank=casing
    flank.quad(point(w,-2.16),at(inside,w,-2.16),at(inside,w,height),point(w,height),granite,.61,2.38)
    const block=leg/6
    for(let i=-1;i<6;i++)box(bs[2],lip,x+side*head*.5,(i+.5)*block-(x+side*head*.5)*lip.bank,0,head,block-.007,.218,mult(pale,.931+.042*Math.sin(i*42)))
    // The stone retaining returns continue to the terrain on the mountain side.
    flank.quad(at(inside,x+side*.169,-2.16),at(inside,w,-2.16),at(inside,w,height),at(inside,x+side*.169,height),granite,.564,2.28)
    flank.quad(at(m,x+side*.169,-1.01),at(inside,x+side*.169,-1.01),at(inside,x+side*.169,height),at(m,x+side*.169,height),granite,.274,2.05)
  }
  const behind=road.at(m.s-f*.64)
  bs[1].quad(at(behind,-width,5.91),at(behind,width,5.91),at(behind,width,height),at(behind,-width,height),granite,3.8,.31)
  bs[2].quad(point(-width,height),point(width,height),at(inside,width,height),at(inside,-width,height),pale,4,.63)
  // Slabs of the coping, blackened in the middle.
  for(let i=0,n=13,w=(width*2+.28)/n;i<n;i++){const x=(i+.5-n/2)*w;box(bs[2],{...front,bank:0},x,height+.04,-f*.48,w,.166,1.36,mult(pale,(1-.52*Math.exp(-((x/2.7)**2)))*(.95+.1*Math.abs(Math.sin(i*7.3+m.s)))))}
  for(const side of [-1,1]){
    const x=(width-.178)*side
    if(!slab)box(bs[2],flat,x,height*.5,-f*.036,.367,height+.035,.242,mult(stone,.977))
    if(mode===3||summit){
      box(bs[6],flat,x-side*.326,height*.482,f*.122,.12,height*.958,.131,[.487,.477,.44])
      for(let j=0;j<4;j++)box(bs[0],flat,x-side*.326,.37+j*1.72,f*.174,.162,.061,.163,[.226,.211,.187])
    }
    const atX=side*(radius+head*.5)
    box(bs[0],flat,atX,.914,f*.237,.155,1.514,.041,[.192,.174,.149])
    for(let i=0;i<5;i++)box(bs[0],flat,atX,.31+i*.286,f*.269,.138,.136,.029,[.904,.86,.744])
    if(summit||mode===1){
      box(bs[0],flat,side*1.629,height-.682,f*.169,.274,.427,.216,[.132,.144,.139])
      box(bs[7],flat,side*1.629,height-.711,f*.285,.114,.117,.044,[.13,.599,.361])
    }
  }
  if(summit||mode===0||mode===3){
    for(let j=0;j<=8;j++)box(bs[6],flat,(j/4-1)*width,height+.579,-f*.46,.059,1.026,.061,[.512,.535,.542])
    for(const y of [.64,1.071])box(bs[6],flat,0,height+y,-f*.46,2*width,.061,.061,[.541,.562,.564])
  }
  const lip0=road.at(m.s+f*1.14)
  inner(bs[5],f<0?lip0:m,f<0?m:lip0,road)
}
export function bore(bs,p,q,road){
  const distance=road.shelter(p.s+.5)
  if(distance<0)return
  inner(bs[5],p,q,road)
  if(p.s%10===0){
    for(const side of [-1,1])box(bs[7],p,(radius-.044)*side,.881,0,.059,.142,.106,[1,.851,.69])
  }
  if(p.s%12===0){
    const side=p.s%24===0?1:-1
    const loc={...p,bank:0}
    box(bs[0],loc,side*2.7,4.59,0,.292,.283,1.063,[.094,.093,.091])
    box(bs[7],loc,side*2.63,4.47,0,.288,.052,1.046,[1,.825,.617])
    box(bs[7],loc,side*2.545,4.517,0,.02,.095,1.02,[1,.916,.697])
  }
  for(const side of [-1,1]){
    const loc={...p,bank:0},next={...q,bank:0}
    const x=side*3.97
    bs[0].quad(at(loc,x,2.46),at(next,x,2.46),at(next,x,2.53),at(loc,x,2.53),[.066,.062,.054])
  }
  if(distance<1){
    const start=road.shelter(p.s)===0
    mouth(bs,start?p:q,start?-1:1,road)
  }
}

