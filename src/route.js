export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
export const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt))
export const angle=a=>a-Math.round(a/(2*Math.PI))*Math.PI*2
// Shared by the deck mesh and suspension contact patches.
export const heaveAt=(s,l,tunnel)=>tunnel?0:.0021*Math.sin(.53*s+.41*l)*Math.sin(.067*s-.7)*smooth(.2,1.3,Math.abs(l))
export const STATIONS=[241,11762,14798,15705]
export const SUMMIT=16101
// Paired village signs for each approach, also read by the dashboard.
export const gadmenSigns={up:[253,706],down:[710,257]}
export function postedLimit(s,dir){
 const [enter,exit]=dir>0?gadmenSigns.up:gadmenSigns.down
 return (s-enter)*dir>=0&&(exit-s)*dir>0?50:null
}
export const STRIDE=14
export class Road {
  constructor(data,spans) {
    this.data=data
    this.end=data.length/STRIDE-1
    this.spans=spans
    this.tunnels=spans.filter(span=>span[2]==='Tunnel')
  }
  // The wall bake, the rendered edges and the vehicle all need the same
  // easing and the same threshold where two neighbouring drives meet.
  setOpenings(junctions){
    this.openings=[new Float32Array(this.end+1),new Float32Array(this.end+1)]
    for(const [s,side,r] of junctions){
      const row=this.openings[side>0?1:0]
      for(let i=Math.max(0,s-9);i<Math.min(s+10,row.length);i++)
        row[i]=Math.max(row[i],smooth(r+2.25,r+.24,Math.abs(i-s)))
    }
  }
  val(s,j) {
    const d=clamp(s,0,this.end-1e-4),i=(d|0)*STRIDE
    return mix(this.data[i+j],this.data[i+j+STRIDE],d%1)
  }
  at(s,p={}) {
    s=clamp(s,0,this.end-1e-5)
    const i=(s|0)*STRIDE,b=s%1,a=1-b,r=this.data,k=i+STRIDE,j=b<.5?i:k
    p.s=s
    p.x=a*r[i]+b*r[k]
    p.y=a*r[i+1]+b*r[k+1]
    p.z=a*r[i+2]+b*r[k+2]
    p.h=a*r[i+3]+b*r[k+3]
    p.c=Math.cos(p.h);p.sn=Math.sin(p.h)
    p.curve=a*r[i+4]+b*r[k+4]
    p.grade=a*r[i+5]+b*r[k+5]
    p.bank=a*r[i+6]+b*r[k+6]
    p.width=a*r[i+7]+b*r[k+7]
    p.tunnel=r[j+8]
    p.bridge=r[j+9]
    p.left=r[j+10];p.lh=a*r[i+11]+b*r[k+11]
    p.right=r[j+12];p.rh=a*r[i+13]+b*r[k+13]
    return p
  }
  locate(x,z,guess,p={}) {
    for(let n=0;n<4;n++){
      this.at(guess,p)
      const dx=x-p.x,dz=z-p.z
      p.lateral=-dx*p.sn+dz*p.c
      const step=(dx*p.c+dz*p.sn)/Math.max(.4,1-p.lateral*p.curve)
      if(Math.abs(step)<.002||n===3)break
      guess=clamp(p.s+step,0,this.end)
    }
    return p
  }
  shelter(s) {
    let v=-1e4
    for(const [a,b] of this.tunnels)v=Math.max(v,Math.min(s-a,b-s))
    return v
  }
  position(s,l=0,y=0,p={}) {
    this.at(s,p)
    p.x-=p.sn*l;p.z+=p.c*l;p.y+=p.bank*l+y
    return p
  }
}

