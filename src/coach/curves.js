// All dimensions in the coachwork drawings are millimetres. Convert to
// metres once on assembly. A longitudinal curve is shared by adjacent panels.
import {Kit,plus,normalize,cross,tau} from '../model.js'
import {add,mult} from '../graphics.js'
import {cloth} from './packed.js'
import {mix,smooth,clamp} from '../route.js'

// What fills the gap between two painted panels. finish.js knows it by this
// colour and shades it as paint that light hardly reaches, not as black.
export const shut=[8/255,9/255,11/255]
export const steel=[.419,.46,.501],deep=[.011,.012,.017],trim=[.139,.148,.158]
export const times=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
export function mount(dst,src){
 const k=dst.p.length/3
 // Use the mirror plane as an exact tangent condition in the centre of
 // symmetric stampings. One-sided finite differences there would leave a
 // visible break in the narrow clearcoat highlight.
 for(let i=0;i<src.p.length;i+=3){
   if(Math.abs(src.p[i])<.001&&Math.abs(src.n[i])<.66)src.n[i]=0
 }
 for(const x of src.p)dst.p.push(x*.001)
 for(const name of ['n','typ','col','uv']){
   const a=dst[name]
   for(const v of src[name])a.push(v)
 }
 for(const i of src.index)dst.index.push(k+i)
}
export function assembly(){
 const panel=new Kit(),glass=new Kit()
 return {panel,glass,finish:(p,g)=>{mount(p,panel);mount(g,glass)}}
}

// A natural cubic through a non-uniform set of measured ordinates. Solve the
// common tridiagonal system once for every channel. Unlike piecewise Hermite
// lofts, the curvature is continuous through section boundaries.
export function cubic(rows){
 const n=rows.length,m=rows[0].length-1
 const a=rows.map(r=>r.slice(1)),x=rows.map(r=>r[0])
 const h=x.map((v,i)=>i?x[i]-x[i-1]:0)
 const c=x.map(()=>new Float64Array(m)),d=new Float64Array(n)
 for(let j=1;j<n-1;j++){
  const p=h[j],q=h[j+1],denom=2*(p+q)-p*d[j-1]
  d[j]=q/denom
  for(let k=0;k<m;k++){
    const r=6*((a[j+1][k]-a[j][k])/q-(a[j][k]-a[j-1][k])/p)
    c[j][k]=(r-p*c[j-1][k])/denom
  }
 }
 for(let j=n-2;j>0;j--)for(let k=0;k<m;k++)c[j][k]-=d[j]*c[j+1][k]
 function value(t,out=new Array(m)){
   let j=0
   while(j<n-2&&t>x[j+1])j++
   const q=h[j+1],b=clamp((t-x[j])/q,0,1),p=1-b
   const l=(p*p*p-p)*q*q/6,r=(b*b*b-b)*q*q/6
   for(let k=0;k<m;k++)out[k]=a[j][k]*p+a[j+1][k]*b+c[j][k]*l+c[j+1][k]*r
   return out
 }
 return value
}
export const bez=(a,b,c,d,t)=>{const s=1-t;return a*s*s*s+3*b*t*s*s+3*c*s*t*t+d*t*t*t}
export const bezier=(a,b,c,d,t)=>a.map((v,i)=>bez(v,b[i],c[i],d[i],t))
export const hermite=(a,t,b,u,s)=>bezier(a,add(a,t,1/3),add(b,u,-1/3),b,s)
export const mirror=(p,s)=>[p[0]*s,p[1],p[2]]
export const arc=t=>.5-.5*Math.cos(t*Math.PI)
export function symmetric(rows){
 const reverse=rows.slice(1,6).reverse().map(([a,...p])=>[-a,...p.map(q=>mirror(q,-1))])
 return reverse.concat(rows)
}
export function linePatch(rows,spaced=false){
 const profile=cubic(rows.map(row=>[row[0],...row.slice(1).flat()]))
 const cache=new Map()
 return function(z,t){
   let fn=cache.get(z)
   if(!fn){
     const x=profile(z)
     const coords=[]
     let d=0
     for(let i=0;i<x.length;i+=3){
       if(i)d+=spaced?Math.max(.0001,Math.hypot(x[i]-x[i-3],x[i+1]-x[i-2],x[i+2]-x[i-1])):1
       coords.push([d,x[i],x[i+1],x[i+2]])
     }
     const curve=cubic(coords)
     fn=spaced?t=>{
       const a=clamp(Math.floor(t),0,coords.length-2)
       return curve(mix(coords[a][0],coords[a+1][0],t-a))
     }:curve
     if(cache.size<2048)cache.set(z,fn)
   }
   return fn(t)
 }
}
export function ribbon(dst,k,c,N,fn,offset,closed=false){
 dst.patch(k,c,N,1,(u,v)=>add(fn(u),typeof offset==='function'?offset(u):offset,v))
}
export function offset(fn,u,v,h=0,sign=1){
 const p=fn(u,v)
 if(!h)return p
 const a=add(fn(clamp(u+.0003,0,1),v),fn(clamp(u-.0003,0,1),v),-1)
 const b=add(fn(u,clamp(v+.0003,0,1)),fn(u,clamp(v-.0003,0,1)),-1)
 return add(p,normalize(cross(a,b)),h*sign)
}
export const toUV=(x,y,n=4)=>[Math.sign(x)*Math.abs(x)**(2/n),Math.sign(y)*Math.abs(y)**(2/n)]
export const rounded=(u,n=4)=>toUV(Math.cos(tau*u),Math.sin(tau*u),n)
export function edgePath(pts,n=36,closed=false){
 const path=[...pts]
 if(closed)path.push(pts[0])
 let d=0
 const f=cubic(path.map((p,j)=>{
   if(j)d+=Math.max(.0001,Math.hypot(...p.map((x,k)=>x-path[j-1][k])))
   return [d,...p]
 }))
 return times(n,u=>f(d*u))
}
// Mesh with tangents shared across a reveal. Pass a parametric coordinate
// function over the entire panel, then specify its u and v subdivision.
export function smoothPatch(dst,k,c,U,V,fn,coord=null,pad=.0008){
 const id=dst.p.length/3
 dst.patch(k,c,U,V,fn,coord)
 const normal=dst.n
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const u=i/U,v=j/V,a=fn(u-pad,v),b=fn(u+pad,v),d=fn(u,v-pad),e=fn(u,v+pad)
  const n=normalize(cross(add(b,a,-1),add(e,d,-1)))
  const h=3*(id+j*(U+1)+i)
  normal[h]=n[0];normal[h+1]=n[1];normal[h+2]=n[2]
 }
}
export function seam(dst,k,col,points,r=1.94){
 dst.tube(k,col,points,r,6)
}
export function darken(c,t){return mult(c,t)}


// Circular-looking radii on a laser-cut contour. A fourth member per point
// can override the number of segments on exceptionally short corners.
export function fillets(points,segments=5){
 const n=points.length,res=[]
 for(let i=0;i<n;i++){
   const [x,y,r=0,steps=segments]=points[i]
   if(!r){res.push([x,y]);continue}
   const direction=p=>{
      const dx=p[0]-x,dy=p[1]-y,len=Math.hypot(dx,dy)
      const scale=Math.min(r/len,.5)
      return [dx*scale,dy*scale]
   }
   const a=direction(points[(i+n-1)%n]),b=direction(points[(i+1)%n])
   for(let j=0;j<=steps;j++){
      const t=j/steps,v=1-t
      res.push([x+a[0]*v*v+b[0]*t*t,y+a[1]*v*v+b[1]*t*t])
   }
 }
 return res
}
export function mould(dst,k,c,outline,at,depth,holes=[],bead=0){
 const rings=[outline,...holes]
 const flat=rings.flat()
 const triangles=ShapeUtils.triangulateShape(...[rings[0].map(([x,y])=>new Vector2(x,y)),rings.slice(1).map(r=>r.map(([x,y])=>new Vector2(x,y)))])
 for(const z of [0,depth]){
   const id=dst.p.length/3,origin=at(0,0,z)
   const n=normalize(cross(add(at(10,0,z),origin,-1),add(at(0,10,z),origin,-1)))
   for(const p of flat)dst.vertex(at(p[0],p[1],z),n,c,k,...(cloth(k)?[p[0]*.1,p[1]*.1]:p))
   for(const [a,b,d]of triangles)dst.index.push(id+a,id+b,id+d)
 }
 for(const loop of rings){
   const closed=loop.concat([loop[0]])
   dst.patch(k,c,loop.length,1,(u,v)=>at(...closed[Math.round(u*loop.length)],v*depth))
   if(bead>0)for(const h of [0,depth])dst.tube(k,c,closed.map(p=>at(...p,h)),bead,5,true)
 }
}
import {ShapeUtils,Vector2} from 'three'
