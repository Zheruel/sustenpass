// Soft bodies: volumes joined without a seam, turned into triangles.
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
await MeshoptSimplifier.ready
export const S=MeshoptSimplifier
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),hyp=Math.hypot
export const noise=(()=>{const h=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};return (x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=v=>v*v*(3-2*v),a=f(x-X),b=f(y-Y),c=f(z-Z);let r=0;for(let i=0;i<8;i++)r+=h(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i>>1&1?b:1-b)*(i>>2?c:1-c);return r}})()

/** A cone with round ends. */
export const bone=(a,b,r,s=r,k=.02)=>{
 const d=b.map((v,i)=>v-a[i]),l=d.reduce((q,v)=>q+v*v,0)
 return {k,f:(x,y,z)=>{const px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*d[0]+py*d[1]+pz*d[2])/l);return hyp(px-d[0]*t,py-d[1]*t,pz-d[2]*t)-mix(r,s,t)}}
}
/** An egg, turned about x by `turn`. */
export const egg=(c,r,k=.03,turn=0)=>{
 const cs=Math.cos(turn),sn=Math.sin(turn),m=Math.min(...r)
 return {k,f:(x,y,z)=>{const px=(x-c[0])/r[0],Y=y-c[1],Z=z-c[2],py=(cs*Y-sn*Z)/r[1],pz=(sn*Y+cs*Z)/r[2],q=hyp(px,py,pz);if(q<1e-6)return -m;const g=hyp(px/r[0],py/r[1],pz/r[2]);return q*(q-1)/g}}
}
export const round=(d,e,k)=>{const h=Math.max(k-Math.abs(d-e),0)/k;return Math.min(d,e)-h*h*k*.25}
/** An ear: a thin leaf, hollow on its front. */
export const ear=(a,b,w,face)=>({k:.006,f:(x,y,z)=>{
 const d=b.map((v,i)=>v-a[i]),l=d.reduce((q,v)=>q+v*v,0),p=[x-a[0],y-a[1],z-a[2]],t=clamp((p[0]*d[0]+p[1]*d[1]+p[2]*d[2])/l),q=p.map((v,i)=>v-d[i]*t),n=q[0]*face[0]+q[1]*face[1]+q[2]*face[2]
 const width=w*Math.sin(Math.PI*Math.pow(clamp(t*.86+.14),.75))+.002,side=hyp(...q.map((v,i)=>v-n*face[i]));return Math.max(side-width,Math.abs(n+.35*w*(1-(side/width)**2))-.0042)*.8}})

/** The volume of one body. x is mirrored. */
export const field=list=>(x,y,z)=>{const X=Math.abs(x);let d=1e9;for(const q of list){const e=q.f(X,y,z);d=d>1e8?e:round(d,e,q.k||.001)}return d}
/** Surface nets, then every point is drawn onto the true surface. */
export function mesh(f,{cell:h,lo,hi}){
 const n=lo.map((v,i)=>Math.ceil((hi[i]-v)/h)+2),[nx,ny,nz]=n,at=(i,j,k)=>i+nx*(j+ny*k),v=new Float32Array(nx*ny*nz)
 // Only cells near the surface are worked out in full.
 const C=5;for(let k=0;k<nz;k+=C)for(let j=0;j<ny;j+=C)for(let i=0;i<nx;i+=C){
  const c=f(lo[0]+(i+2)*h,lo[1]+(j+2)*h,lo[2]+(k+2)*h),far=Math.abs(c)>h*C*1.6
  for(let c3=k;c3<Math.min(nz,k+C);c3++)for(let b=j;b<Math.min(ny,j+C);b++)for(let a=i;a<Math.min(nx,i+C);a++)v[at(a,b,c3)]=far?c:f(lo[0]+a*h,lo[1]+b*h,lo[2]+c3*h)}
 const id=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[]
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  let m=0,sx=0,sy=0,sz=0,c=0;const q=[];for(let e=0;e<8;e++){q[e]=v[at(i+(e&1),j+(e>>1&1),k+(e>>2))];if(q[e]<0)m|=1<<e}
  if(m===0||m===255)continue
  for(let e=0;e<8;e++)for(const b of [1,2,4])if(!(e&b)){const a=q[e],z=q[e|b];if(a<0===z<0)continue;const t=a/(a-z);sx+=(e&1)+(b===1?t:0);sy+=(e>>1&1)+(b===2?t:0);sz+=(e>>2)+(b===4?t:0);c++}
  id[at(i,j,k)]=P.length/3;P.push(lo[0]+(i+sx/c)*h,lo[1]+(j+sy/c)*h,lo[2]+(k+sz/c)*h)
 }
 const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
  const o=v[at(i,j,k)]<0
  if(o!==v[at(i+1,j,k)]<0)quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j-1,k)],id[at(i,j,k)],!o)
  if(o!==v[at(i,j+1,k)]<0)quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k-1)],id[at(i,j,k)],!o)
  if(o!==v[at(i,j,k+1)]<0)quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i-1,j,k)],id[at(i,j,k)],!o)
 }
 const p=Float32Array.from(P);for(let r=0;r<3;r++)for(let i=0;i<p.length;i+=3)settle(f,p,i,h);return {p,i:Uint32Array.from(I)}
}
export const slope=(f,x,y,z,e)=>{const a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e),l=hyp(a,b,c)||1;return [a/l,b/l,c/l]}
export function settle(f,p,i,h){const d=f(p[i],p[i+1],p[i+2]);if(Math.abs(d)>h)return;const n=slope(f,p[i],p[i+1],p[i+2],h*.3);for(let k=0;k<3;k++)p[i+k]-=n[k]*d*.8}

/** Collects typed arrays and says where each one starts. */
export function store(){
 const out=[];let size=0
 return {add(a){const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),o=size;out.push(b);size+=b.length;const pad=(4-size%4)%4;if(pad){out.push(Buffer.alloc(pad));size+=pad}return o},
  file(head){const json=Buffer.from(JSON.stringify(head)),start=Buffer.alloc(4);start.writeUInt32LE(json.length);return Buffer.concat([start,json,Buffer.alloc((4-json.length%4)%4),...out])}}
}
