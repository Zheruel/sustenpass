import {boundary} from '../margin.js'
import {clamp} from '../route.js'

const CELL=64,FAR=95,HALF=2.27,SIDE=.93
/** People and animals. No car ever touches one: it brakes and turns away
 * early enough, by itself, whoever drives. */
export class Folk{
  constructor(world,road){
    this.road=road;this.map=new Map();this.list=[];const p={}
    for(const cell of world.marks.values())for(const m of cell)if(m.kind==='crowd'||m.kind==='cow'){
      let s=0,best=1e18;for(let k=0;k<=road.end;k+=24){const d=(road.val(k,0)-m.x)**2+(road.val(k,2)-m.z)**2;if(d<best){best=d;s=k}}
      const l=road.locate(m.x,m.z,s,p),side=l.lateral>0?1:-1,kind=boundary(road,l.s,side)
      // Behind a wall or a rail nobody on the road can get to them.
      const q={x:m.x,z:m.z,y:world.height(m.x,m.z),r:m.kind==='cow'?1.4:.42,cow:m.kind==='cow',fenced:kind!==0&&kind!==7,s:l.s};this.list.push(q)
      const k=this.key(m.x,m.z);if(!this.map.has(k))this.map.set(k,[]);this.map.get(k).push(q)
    }
  }
  key(x,z){return Math.floor(x/CELL)*65536+Math.floor(z/CELL)}
  near(x,z,r=FAR){
    const out=[],n=Math.ceil(r/CELL),u=Math.floor(x/CELL),v=Math.floor(z/CELL)
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const q of this.map.get((u+i)*65536+v+j)||[])if((q.x-x)**2+(q.z-z)**2<r*r)out.push(q)
    for(const q of this.walking||[])if((q.x-x)**2+(q.z-z)**2<r*r)out.push(q)
    return out
  }
  guard(c,dt){
    if(c.backing>0)return
    if((c.folkAt=(c.folkAt||0)+1)%12===1||!c.seenFolk)c.seenFolk=this.near(c.x,c.z)
    const list=c.seenFolk;if(!list.length){c.shy=0;return}
    const off=c.away||c.hop>.25||Math.abs(c.lateral)>c.path.width+.2,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
    let vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v,v=Math.hypot(vx,vz)
    if(v>1.5){
      const ux=vx/v,uz=vz/v,bend=clamp(c.ay/(v*v),-.12,.12);let need=0,lean=0
      for(const q of list){
        if(q.fenced&&!off)continue
        const dx=q.x-c.x,dz=q.z-c.z,along=dx*ux+dz*uz;if(along<-2||Math.abs(q.y-c.y+c.hop)>6+along*.5)continue
        // Along the curve the car is on now, not along its nose.
        const k=Math.min(along,40),miss=dz*ux-dx*uz-.5*bend*k*k,R=q.r+1.05+Math.abs(Math.sin(Math.atan2(c.v,Math.abs(c.u)+.1)))*1.35
        if(Math.abs(miss)>R+(c.shy>0?1.3:.35))continue
        const a=v*v/(2*Math.max(.25,along-R-1.6));lean+=miss*a;if(a>need)need=a
      }
      const limit=off?19:32
      if(need>limit||c.shy>0&&need>8){
        if(!(c.shy>0))c.shySide=lean>0?-1:1
        c.shy=.35
        // Lose exactly as much speed as it takes, and use the rest to turn.
        const k=Math.max(0,1-need*1.08*dt/v),w=c.shySide*Math.min(2.6,need*.05)*dt*Math.min(1,v/6),co=Math.cos(w),si=Math.sin(w)
        const x=(vx*co-vz*si)*k,z=(vx*si+vz*co)*k;vx=x;vz=z;v*=k;c.yaw+=w*.9
      }
    }
    c.shy=Math.max(0,(c.shy||0)-dt)
    const a=Math.cos(c.yaw),b=Math.sin(c.yaw);c.u=a*vx+b*vz;c.v=-b*vx+a*vz
  }
  /** The last word, after everything else has moved the car: its outline
   * stays a hand away from everybody. */
  keep(c){
    const list=c.seenFolk;if(!list?.length)return
    let hit=false,clear=true
    for(let pass=0;pass<4;pass++){
      const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);let deep=0,nx=0,nz=0
      for(const q of list){
        const dx=q.x-c.x,dz=q.z-c.z;if(dx*dx+dz*dz>20||Math.abs(q.y-c.y+c.hop)>6)continue
        const f=dx*cs+dz*sn-.15,r=-dx*sn+dz*cs,a=f-clamp(f,-HALF,HALF),b=r-clamp(r,-SIDE,SIDE),d=Math.hypot(a,b),R=q.r+.1
        if(d>=R||R-d<=deep)continue
        // Out through the side that is nearest.
        let x=a/d,y=b/d,o=R-d;if(d<1e-3){const e=SIDE-Math.abs(r),g=HALF-Math.abs(f);if(e<g){x=0;y=Math.sign(r)||1;o=R+e}else{x=Math.sign(f)||1;y=0;o=R+g}}
        deep=o;nx=-(cs*x-sn*y);nz=-(sn*x+cs*y)
      }
      clear=deep===0;if(clear)break
      hit=true;c.x+=nx*deep;c.z+=nz*deep
      let vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v;const into=-(vx*nx+vz*nz);if(into>0){vx+=nx*into;vz+=nz*into;c.u=cs*vx+sn*vz;c.v=-sn*vx+cs*vz}
      c.r*=.7
    }
    c.blocked=hit&&c.throttle>.2&&Math.hypot(c.u,c.v)<1.2?(c.blocked||0)+1/120:hit?c.blocked:0
    if(c.blocked>.45){
      c.blocked=0;c.backing=1;let left=0;const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
      for(const q of list){const dx=q.x-c.x,dz=q.z-c.z,d=dx*dx+dz*dz;if(d<90&&dx*cs+dz*sn>0)left+=(dz*cs-dx*sn>0?1:-1)/(2+d)}
      c.backWay=left>0?-1:1
    }
    const p=c.lastKept||(c.lastKept={x:c.x,z:c.z,yaw:c.yaw,on:false})
    if(clear){p.x=c.x;p.z=c.z;p.yaw=c.yaw;p.on=true}
    else if(p.on&&(p.x-c.x)**2+(p.z-c.z)**2<16){c.x=p.x;c.z=p.z;c.yaw=p.yaw;c.r=0
      // Turned back along the row of people, with what is left of the speed.
      const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);let vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v,ax=0,az=0
      for(const q of list){const dx=c.x-q.x,dz=c.z-q.z,d=dx*dx+dz*dz;if(d<40){ax+=dx/(d*d);az+=dz/(d*d)}}
      const a=Math.hypot(ax,az)||1;ax/=a;az/=a;const v=Math.hypot(vx,vz),into=-(vx*ax+vz*az);if(into>0){vx+=ax*into;vz+=az*into}
      const t=Math.hypot(vx,vz),k=t>.5?Math.min(v*.6,Math.max(t,v*.45))/t:0;vx=vx*k+ax*Math.min(4,v*.15);vz=vz*k+az*Math.min(4,v*.15)
      c.u=cs*vx+sn*vz;c.v=-sn*vx+cs*vz}
    return hit
  }
}
