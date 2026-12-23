import {clamp,mix,smooth} from '../route.js'
import {torque} from '../dynamics.js'

const STEP=3,G=9.80665
/** The best line through a stretch of road is the one that bends least. Move
 * every node sideways inside the tarmac until neither neighbour can improve
 * it. The result is symmetric, so both directions share one line. */
export function bestLine(road,margin=.42,keep=0){
  const n=Math.floor(road.end/STEP)+1
  const px=new Float64Array(n),pz=new Float64Array(n),nx=new Float64Array(n),nz=new Float64Array(n)
  const lo=new Float64Array(n),hi=new Float64Array(n),l=new Float64Array(n),p={}
  for(let i=0;i<n;i++){
    road.at(i*STEP,p)
    px[i]=p.x;pz[i]=p.z;nx[i]=-p.sn;nz[i]=p.c
    const room=Math.max(.3,p.width-.93-margin)
    lo[i]=-room;hi[i]=room
  }
  const X=i=>px[i]+nx[i]*l[i],Z=i=>pz[i]+nz[i]*l[i]
  // Projected successive over-relaxation of the squared second differences.
  for(let pass=0;pass<2600;pass++)for(let k=2;k<n-2;k++){
    const i=pass&1?n-1-k:k
    const gx=X(i-2)-4*X(i-1)-4*X(i+1)+X(i+2),gz=Z(i-2)-4*Z(i-1)-4*Z(i+1)+Z(i+2)
    const best=(-(gx+6*px[i])*nx[i]-(gz+6*pz[i])*nz[i]-keep*0)/(6+keep)
    l[i]=clamp(l[i]+1.45*(best-l[i]),lo[i],hi[i])
  }
  const N=road.end+1,line=new Float32Array(N)
  for(let s=0;s<N;s++){const f=Math.min(n-1.001,s/STEP),i=f|0;line[s]=mix(l[i],l[i+1],f-i)}
  return line
}
/** Signed curvature of a line, per metre of road, with the metre ratio. */
export function shape(road,line){
  const N=road.end+1,curve=new Float32Array(N),ratio=new Float32Array(N),p={}
  const x=new Float64Array(N),z=new Float64Array(N)
  for(let s=0;s<N;s++){road.position(s,line[s],0,p);x[s]=p.x;z[s]=p.z}
  const w=5
  for(let s=0;s<N;s++){
    const a=Math.max(0,s-w),b=Math.min(N-1,s+w),m=clamp(s,w,N-1-w)
    const ux=x[m]-x[m-w],uz=z[m]-z[m-w],vx=x[m+w]-x[m],vz=z[m+w]-z[m]
    const lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz)
    curve[s]=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)/((lu+lv)/2)
    ratio[s]=Math.hypot(x[b]-x[a],z[b]-z[a])/Math.max(1,b-a)
  }
  return {curve,ratio}
}
/** The fastest speed at each metre that still makes everything ahead.
 * grip is the share of the tyres in use, brake and power the share of each. */
export function envelope(road,line,dir,{grip=.9,brake=.8,power=1,top=75}={}){
  const N=road.end+1,{curve,ratio}=shape(road,line),v=new Float32Array(N)
  const a0=G*1.075*grip
  for(let s=0;s<N;s++){
    const k=curve[s],bank=-Math.sign(k)*road.val(s,6)
    const a=a0+bank*G
    // Aerodynamic load helps a little in the fast bends.
    v[s]=Math.min(top,Math.sqrt(a/Math.max(1e-5,Math.abs(k)-.292/1510*1.07*grip)))
    if(!(v[s]>0))v[s]=top
  }
  const share=(s,u)=>Math.sqrt(Math.max(.05,1-Math.min(1,(u*u*Math.abs(curve[s])/a0))**2))
  for(let j=1;j<N;j++){
    const i=dir>0?N-1-j:j,next=i+dir
    const u=v[next],a=(10.9*brake*share(i,u)+.0003*u*u+G*road.val(i,5)*dir)*ratio[i]
    v[i]=Math.min(v[i],Math.sqrt(u*u+2*Math.max(1,a)))
  }
  const limit=v.slice()
  for(let j=1;j<N;j++){
    const i=dir>0?j:N-1-j,u=Math.max(4,v[i-dir])
    const thrust=Math.min(9.2*share(i,u),torque(7600)*7600*Math.PI/30*.86/1540/u)*power
    v[i]=Math.min(v[i],Math.sqrt(u*u+2*Math.max(.2,thrust-.0003*u*u-G*road.val(i,5)*dir)*ratio[i]))
  }
  return {speed:v,limit,curve}
}
