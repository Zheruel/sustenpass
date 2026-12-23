// The cabin is drawn in millimetres. Spin axes, folded leather seams and
// printed legends keep their local frames when installed in the bodyshell.
import * as T from 'three'
import {part} from '../coach/packed.js'
import {Kit,tau,cross,normalize,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,clamp,smooth} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath} from '../coach/curves.js'

export const SUEDE=24,HIDE=25,VINYL=26,SATIN=27,PIANO=28,THREAD=29,PILE=30,KNURLED=31,
 BUTTON=32,PRINT=33,MX=34,PERF=35,TWILL=36,FABRIC=37,BRIGHT=38,STITCHING=39,HELMET=40
export const anthracite=[.148,.153,.168],black=[.077,.078,.086],deep=[.026,.028,.034],
  hide=[.163,.169,.184],matte=[.126,.133,.151],fabric=[.231,.233,.245],
  gunmetal=[.35,.361,.389],steel=[.583,.602,.623],light=[.754,.768,.778],
  accent=[.067,.39,.806],thread=[.114,.475,.863],silver=[.826,.847,.861],warm=[.951,.946,.917],
  stitchGrey=[.356,.366,.377],cream=[.836,.829,.792]
export const mm=a=>mult(a,.001)
export const move=(a,b,c)=>[a,b,c]
export const group=(parent,name='',position=[0,0,0],rotation=[0,0,0])=>{
  const g=new T.Group()
  g.name=name
  g.position.fromArray(mm(position))
  g.rotation.set(...rotation)
  parent.add(g)
  return g
}
export function attach(kit,parent,material,name,cast=false){
  return part(parent,name,material,()=>{
    const g=(typeof kit==='function'?kit():kit).geom()
    g.scale(.001,.001,.001)
    g.computeBoundingSphere()
    return g
  },cast)
}
export function transform(kit,start,at){
  // at is a positive or reflected orthonormal transform in local units.
  const shift=at(0,0,0)
  for(let i=start;i<kit.p.length;i+=3){
    const p=at(kit.p[i],kit.p[i+1],kit.p[i+2]),n=at(kit.n[i],kit.n[i+1],kit.n[i+2])
    for(let k=0;k<3;k++){
      kit.p[i+k]=p[k]
      kit.n[i+k]=n[k]-shift[k]
    }
  }
}
export const rectangle=(w,h,r=2,n=4)=>fillets([[-w/2,-h/2,r],[w/2,-h/2,r],[w/2,h/2,r],[-w/2,h/2,r]],n)
export const loop=pts=>[...pts,pts[0]]
export const rim=(kit,k,c,at,pts,r=1.1,z=0,N=6)=>kit.tube(k,c,loop(pts).map(([x,y])=>at(x,y,z)),r,N,true)
export function border(kit,k,c,at,a,b,d,e,n=2){
  const p=loop(a),q=loop(b)
  kit.patch(k,c,p.length-1,n,(u,v)=>{
    const i=Math.round(u*(p.length-1))
    return at(mix(p[i][0],q[i][0],v),mix(p[i][1],q[i][1],v),mix(d,e,v))
  })
}
export function revolve(kit,k,c,crossSection,at=(x,y,z)=>[x,y,z],N=48){
  const pts=crossSection
  kit.patch(k,c,N,pts.length-1,(u,v)=>{
    const [r,h]=pts[Math.round(v*(pts.length-1))]
    return at(r*Math.cos(tau*u),r*Math.sin(tau*u),h)
  })
}
export function emboss(kit,k,c,path,at,depth=2,fillet=.51,n=3){
  const outline=fillets(path,n)
  mould(kit,k,c,outline,at,depth,[],fillet)
}
export function curved(kit,k,c,fn,n,p1,p2,bevel=0){
  const section=cubic(p1.map((p,j)=>[j,...p]))
  kit.patch(k,c,n,p2,(u,v)=>fn(u,...section(v*(p1.length-1))))
}
// A stitch is a continuous thread, sinking under the cover at small
// intervals. The length along the seam, not a local UV span, sets pitch.
export function stitch(kit,c,points,r=.59,period=4.25){
 const start=kit.typ.length
 kit.tube(THREAD,c,points,r,5)
 let d=0
 for(let j=0;j<points.length;j++){
    if(j)d+=Math.hypot(...add(points[j],points[j-1],-1))
    for(let i=0;i<6;i++)kit.uv[(start+6*j+i)*2+1]=d/period
 }
}
export function shaft(kit,k,c,start,end,r,r1=r,n=16){kit.shell(k,c,start,end,r,r1,n)}
export function decalUV(kit,k,c,at,w,h,[x,y,dx,dy],sub=1){
  kit.patch(k,c,sub,sub,(u,v)=>at(w*(u-.5),h*(v-.5),0),(u,v)=>[(x+dx*u)/2048,1-(y+dy*(1-v))/1024])
}
export const project=(o,[ax,ay,az])=>{
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(ax,ay,az)).elements
  return (x,y,z)=>[o[0]+x*m[0]+y*m[4]+z*m[8],o[1]+x*m[1]+y*m[5]+z*m[9],o[2]+x*m[2]+y*m[6]+z*m[10]]
}
export const flat=[0,0,0]
export const rearward=o=>(x,y,z)=>[o[0]+x,o[1]+y,o[2]+z]
export const upward=o=>(x,y,z)=>[o[0]+x,o[1]+z,o[2]-y]

