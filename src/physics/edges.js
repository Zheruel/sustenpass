import {angle,clamp,smooth,STRIDE} from '../route.js'
import {boundary,linkedGuide,railOnBridge,roadGap,run} from '../margin.js'
// What stands beside the road, and what it can take. A rail bends until its
// posts shear; masonry holds longer and then goes all at once; rock does not
// care. most: newtons before it gives way, limit: metres before it is gone.
export const WALL={
 1:{name:'rail',top:.76,most:105e3,limit:.62,mu:.24,e:.10,wide:4.2,thick:.35},
 2:{name:'parapet',top:.74,most:330e3,limit:.24,mu:.42,e:.08,wide:2.6,thick:.44},
 3:{name:'wall',mu:.40,e:.08},4:{name:'rock',mu:.46,e:.08},
 6:{name:'fence',top:.80,most:36e3,limit:.55,mu:.24,e:.06,wide:3.4,thick:.2}
}
const BRIDGE={...WALL[1],top:.98,thick:.15,most:125e3}
const PIPE={...WALL[1],top:.79,thick:.285,most:84e3,limit:.44}
function barrier(road,s,side,kind){
 if(kind===2&&railOnBridge(road,s))return BRIDGE
 if(kind===8&&linkedGuide(s,side))return PIPE
 return WALL[kind]
}
const TUNNEL={name:'tunnel',mu:.38,e:.08}
/** What single things can take. */
const SOLID={most:1e9}
const POST={tree:{most:1e9},rock:{most:1e9},house:{most:1e9},car:{most:1e9},trailer:{most:1e9},stone:{most:210e3,limit:.30},
 bench:{most:18e3,limit:.4},bin:{most:4e3,limit:.2},bike:{most:3e3,limit:.2},mail:{most:9e3,limit:.3},garden:{most:9e3,limit:.4},laundry:{most:3e3,limit:.2},logs:{most:1e9},picket:{most:9e3,limit:.25},post:{most:3.2e3,limit:.10},sign:{most:8e3,limit:.16},snow:{most:1.2e3,limit:.08}}
const HL=2.265,HM=.150,HW=.93,ROUND=.34
export class Edges{
 constructor(road){
  this.road=road;this.p={};this.bend={[-1]:new Float32Array(road.end+2),1:new Float32Array(road.end+2)}
  // Broken: a hole in the rail. Everything that changed, with its time.
  this.gone={[-1]:new Uint8Array(road.end+2),1:new Uint8Array(road.end+2)};this.log=[];this.serial=0
 }
 kind(s,side){const i=clamp(Math.floor(s),0,this.road.end);return this.gone[side][i]?0:boundary(this.road,s,side)}
 /** Contacts for the next step: planes that points of the car may meet. */
 near(c,ring){
  const {road,p}=this,out=[],{F,R,U,P}=c,sn=Math.sin(angle(c.yaw-c.path.h)),l=c.lateral,w=c.path.width
  if(!(c.past>.5)&&(Math.abs(l)+1.0+1.6*Math.abs(sn)+.35>w)&&Math.abs(l)<w+5)for(const [f,r,h0] of ring){
   const h=h0-.455,x=P[0]+F[0]*f+R[0]*r+U[0]*h,y=P[1]+F[1]*f+R[1]*r+U[1]*h,z=P[2]+F[2]*f+R[2]*r+U[2]*h
   road.locate(x,z,c.s+f*Math.cos(c.yaw-c.path.h),p)
   const side=p.lateral>0?1:-1,at=Math.abs(p.lateral),i=clamp(Math.round(p.s),0,road.end)
   let kind,q,gap
   if(road.data[i*STRIDE+8]){q=TUNNEL;kind=9;gap=3.705}
   else{
    kind=this.kind(p.s,side)
    q=barrier(road,p.s,side,kind)
    if(!q)continue
    gap=p.width+roadGap(road,p.s,side,.3,kind)+this.bend[side][i]
    const top=q.top??(side<0?p.lh:p.rh),lift=y-(p.y+p.bank*p.lateral);if(lift>top+.05||lift<-.6)continue
    // Where a rail comes out of the ground it is a ramp, not a wall.
    if((kind===1||kind===6)&&run(road,p.s,side,kind,4)<.5)continue
    if(kind>2&&kind<5&&run(road,p.s,side,kind,3)<.12)continue
   }
   const inside=Math.abs(l)<gap+.1||kind>2&&kind<5||kind===9
   if(inside){
    if(at<gap-.22||at>gap+.75)continue
    const nx=p.sn*side,nz=-p.c*side
    out.push({f,r,h,nx,nz,d:(p.x*nx+p.z*nz)-gap,side,wall:side,s:p.s,kind:q.name,q,pen:0,vn:0,j:0,e:q.e,mu:q.mu,most:q.most||1e9})
   }else if(q.top){
    const back=gap+q.thick;if(at>back+.22||at<back-.6)continue
    const nx=-p.sn*side,nz=p.c*side
    out.push({f,r,h,nx,nz,d:p.x*nx+p.z*nz+back,side:-side,wall:side,out:true,s:p.s,kind:q.name,q,pen:0,vn:0,j:0,e:q.e,mu:q.mu,most:q.most})
   }
  }
  // Single things: the outline of the car against a circle.
  const world=c.field;if(world?.around)for(const m of world.around(c.x,c.z,3.4)){
   const o=m.group||m;if(o.gone||m.kind==='crowd'||m.kind==='cow')continue
   const spec=POST[m.kind]||SOLID,dx=m.x-P[0],dz=m.z-P[2],cs=Math.cos(c.yaw),si=Math.sin(c.yaw),a=dx*cs+dz*si-HM,b=-dx*si+dz*cs
   const ca=clamp(a,-HL+ROUND,HL-ROUND),cb=clamp(b,-HW+ROUND,HW-ROUND);let ex=a-ca,ez=b-cb,d=Math.hypot(ex,ez)
   if(d-ROUND-m.r>.25)continue
   m.y??=world.land(m.x,m.z);if(m.y>-1e3&&(c.y>m.y+m.h||c.y+1.2<m.y-.3))continue
   if(d<.02){ex=Math.abs(a)/HL>Math.abs(b)/HW?Math.sign(a)||1:0;ez=ex?0:Math.sign(b)||1;d=1;if(ex)ex*=1}
   ex/=d;ez/=d;const reach=Math.min(ROUND,Math.hypot(a-ca,b-cb)+m.r),f=ca+HM+ex*ROUND,r=cb+ez*ROUND
   // Towards the car, in the world.
   const nx=-(cs*ex-si*ez),nz=-(si*ex+cs*ez),bx=m.x+nx*(m.r-(o.bent||0)),bz=m.z+nz*(m.r-(o.bent||0))
   out.push({f,r,h:-.05,nx,nz,d:bx*nx+bz*nz,side:r>0?1:-1,kind:m.kind,mark:m,q:spec,pen:0,vn:0,j:0,e:.10,mu:.3,most:spec.most||1e9,reach})
  }
  return out
 }
 /** After a step: what was pushed further than it can spring back stays there. */
 settle(c,hits,dt){
  const now=c.damage.clock?.()??c.time
  for(const h of hits)if(h.j>0&&h.q.limit&&h.pen>.012&&h.vn>.3){
   if(h.mark){
    const m=h.mark,o=m.group||m,was=o.bent||0;if(o.gone)continue;o.bent=was+h.pen
    if(o.bent>h.q.limit){o.gone=true;o.bent=was;this.log.push({t:now,mark:o,bent:was});this.say({type:'mark',mark:m,kind:m.kind,x:m.x,z:m.z,vx:c.V[0],vz:c.V[2],n:[-h.nx,-h.nz]})}
    else this.log.push({t:now,mark:o,bent:was,soft:true})
    continue
   }
   const side=h.wall,b=this.bend[side],w=h.q.wide,i=clamp(Math.round(h.s),0,this.road.end)
   if(this.gone[side][Math.floor(h.s)])continue
   const deep=(h.out?-1:1)*(h.pen)+b[i]
   if(Math.abs(deep)>h.q.limit){this.tear(c,h,now);continue}
   const [i0,i1]=this.interval(h,Math.ceil(h.s-w),Math.floor(h.s+w))
   const old=b.slice(i0,i1+1)
   for(let k=i0;k<=i1;k++){const v=deep*smooth(w,0,Math.abs(k-h.s));if(Math.abs(v)>Math.abs(b[k]))b[k]=v}
   this.log.push({t:now,side,i0,old});this.say({type:'bend',side,a:i0,b:i1,kind:h.kind})
  }
 }
 interval(h,i0,i1){
  const side=h.wall
  i0=Math.max(0,i0);i1=Math.min(this.road.end,i1)
  // A steel span ends at a masonry abutment, even if both use the same
  // survey code. Never throw parts across a material change or a drive.
  const matches=i=>barrier(this.road,i,side,this.kind(i,side))===h.q
  const centre=Math.floor(h.s)
  for(let i=centre-1;i>=i0;i--)if(!matches(i)){i0=i+1;break}
  for(let i=centre+1;i<i1;i++)if(!matches(i)){i1=i;break}
  return [i0,i1]
 }
 tear(c,h,now){
  const side=h.wall,g=this.gone[side],b=this.bend[side],fast=Math.hypot(c.V[0],c.V[2]),reach=(h.kind==='parapet'?1.8:3.2)+Math.min(3,fast*.09)
  // Rails come off from joint to joint, walls stone by stone.
  const length=h.kind==='rail'?4:1
  const [i0,i1]=this.interval(h,Math.floor((h.s-reach)/length)*length,Math.ceil((h.s+reach)/length)*length)
  this.log.push({t:now,side,i0,gone:g.slice(i0,i1),old:b.slice(i0,i1)})
  g.fill(1,i0,i1)
  this.say({type:'tear',side,a:i0,b:i1,kind:h.kind,s:h.s,vx:c.V[0],vz:c.V[2],x:c.x,z:c.z})
 }
 say(e){this.serial++;this.hear?.(e)}
 /** As it was at time t. */
 back(t){
  let any=false
  while(this.log.length&&this.log.at(-1).t>t){
   const q=this.log.pop();any=true
   if(q.mark){q.mark.gone=false;q.mark.bent=q.bent}
   else{this.bend[q.side].set(q.old,q.i0);if(q.gone)this.gone[q.side].set(q.gone,q.i0)}
  }
  if(any)this.say({type:'back',t})
 }
 mend(){this.back(-1e9);for(const s of [-1,1]){this.bend[s].fill(0);this.gone[s].fill(0)}this.say({type:'back',t:-1e9})}
}
