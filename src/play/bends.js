import {clamp} from '../route.js'

/** Bends worth learning, for one direction. A bend is a place where a good
 * driver has to slow down. Stations are where the car meets them: brake,
 * turn in, apex, exit. The rest of the road looks after itself. */
export function findBends(road,plan,dir,{from=560,to=16101,fast=37,drop=2.4}={}){
  const {speed:v,curve}=plan,list=[],lo=Math.max(6,from),hi=Math.min(road.end-6,to)
  const forward=(s,m)=>clamp(s+dir*m,lo,hi)
  const mins=[]
  for(let s=lo+4;s<hi-4;s++){
    let low=true
    for(let k=1;k<=16&&low;k++)if(v[s]>v[Math.max(lo,s-k)]||v[s]>=v[Math.min(hi,s+k)]&&k<2&&v[s]!==v[Math.min(hi,s+k)])low=false
    for(let k=1;k<=16&&low;k++)if(v[s]>v[Math.min(hi,s+k)])low=false
    if(low&&v[s]<fast)mins.push(s)
  }
  if(dir<0)mins.reverse()
  let last=null
  for(const apex of mins){
    let peak=v[apex],brake=apex
    // Walk back to where the speed was last higher than it is about to be.
    for(let m=1;m<230;m++){
      const s=apex-dir*m
      if(s<=lo||s>=hi||last&&(s-last.apex)*dir<=0)break
      if(v[s]>peak+.02){peak=v[s];brake=s}
      else if(v[s]<peak-2.2)break
    }
    if(peak-v[apex]<drop){
      // A second apex in the same bend, not a new one.
      if(last&&Math.sign(curve[apex])===last.side&&Math.abs(apex-last.exit)<26&&v[apex]<last.v+2)last.exit=forward(apex,12)
      continue
    }
    const side=Math.sign(curve[apex])||1,tight=Math.abs(curve[apex])
    let a=apex,b=apex,turn=0
    while(Math.sign(curve[a]||0)===side&&Math.abs(curve[a])>.22*tight&&Math.abs(a-apex)<90&&a>lo&&a<hi){turn+=curve[a];a-=dir}
    while(Math.sign(curve[b]||0)===side&&Math.abs(curve[b])>.22*tight&&Math.abs(b-apex)<110&&b>lo&&b<hi){turn+=curve[b];b+=dir}
    last={id:0,apex,entry:a,exit:b,brake:(brake-a)*dir>0?a:brake,v:v[apex],peak,side,turn:Math.abs(turn),dir}
    list.push(last)
  }
  // Neighbours share the metre where the road is straightest between them.
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i]
    if((a.exit-b.entry)*dir<=0)continue
    let cut=a.apex,best=9
    for(let s=a.apex+dir*4;(b.apex-s)*dir>4;s+=dir){const k=Math.abs(curve[s]);if(k<best){best=k;cut=s}}
    a.exit=cut;b.entry=cut
    if((b.entry-b.brake)*dir<0)b.brake=b.entry
  }
  list.forEach((b,i)=>b.id=i)
  return list
}
