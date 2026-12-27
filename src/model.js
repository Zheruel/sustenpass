import * as T from 'three'
import {vec,face,add,mult} from './graphics.js'
import {mix,clamp,smooth} from './route.js'
import {cloth} from './coach/packed.js'

// Parametric surfaces for the car. Dimensions use metres, +Z is the tail.
export const PAINT=1, BLACK=2, RUBBER=3, METAL=4, GLASS=5, TAIL=6, LED=7, GRILL=8,
  LEATHER=9, CARBON=10, MIRROR=11, TREAD=12, ROTOR=13, ALLOY=14, STOP=15,
  CABIN=16, FOG=17, LENS=18
export const blue=[.027,.387,.771],white=[.92,.94,.96],ink=[.025,.028,.034],silver=[.68,.7,.74],black=[.087,.092,.102]
export const tau=Math.PI*2
export const sides=[-1,1]
export const plus=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
export const normalize=a=>mult(a,1/(Math.hypot(...a)||1))
export function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
export function line(table,x,j=1){
  let i=0
  while(i<table.length-2&&x>table[i+1][0])i++
  const a=table[i],b=table[i+1]
  return mix(a[j],b[j],clamp((x-a[0])/(b[0]-a[0]),0,1))
}
// Hermite interpolation with monotonic tangents through dimensioned control sections.
export function spline(q,x,j=1){
  let i=0
  while(i<q.length-2&&x>q[i+1][0])i++
  const a=q[i],b=q[i+1],p=q[Math.max(0,i-1)],f=q[Math.min(q.length-1,i+2)]
  const t=clamp((x-a[0])/(b[0]-a[0]),0,1)
  const dx=b[0]-a[0],d=b[j]-a[j]
  const g=(v,w)=>v*w<=0?0:2*v*w/(v+w)
  const u=i===0?d:g(d,(a[j]-p[j])/(a[0]-p[0])*dx)
  const v=i===q.length-2?d:g(d,(f[j]-b[j])/(f[0]-b[0])*dx)
  return mix(a[j],b[j],t*t*(3-2*t))+t*(1-t)*((1-t)*u-t*v)
}
export function curve(points,n=20,closed=false){
  const c=new T.CatmullRomCurve3(points.map(([x,y,z])=>vec(x,y,z)),closed)
  return c.getPoints(n).map(p=>p.toArray())
}
export class Kit {
  constructor() {
    this.p=[];this.n=[];this.col=[];this.typ=[];this.uv=[];this.index=[]
  }
  vertex(p,n,col,kind,u,v){
    this.p.push(...p);this.n.push(...n);this.col.push(...col);this.typ.push(kind);this.uv.push(u,v)
    return this.p.length/3-1
  }
  quad(k,c,a,b,d,e){
    const l=(p,q)=>cloth(k)?Math.min(127,Math.hypot(...add(p,q,-1))*.1):1,w=l(a,b),h=l(a,e)
    const n=face(a,b,e),i=this.vertex(a,n,c,k,0,0)
    this.vertex(b,n,c,k,w,0);this.vertex(d,n,c,k,w,h);this.vertex(e,n,c,k,0,h)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  patch(k,c,U,V,func,uv=null){
    const id=this.p.length/3
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      const u=i/U,v=j/V,p=func(u,v)
      this.vertex(p,[0,0,0],typeof c==='function'?c(u,v):c,k,...(uv?uv(u,v):[u,v]))
      if(j&&i){
        const z=id+j*(U+1)+i
        this.index.push(z-U-2,z-U-1,z,z-U-2,z,z-1)
      }
    }
    if(!uv&&cloth(k))this.lay(id,U,V)
    const p=this.p
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      const z=3*(id+j*(U+1)+i)
      const l=z-(i?3:0),r=z+(i<U?3:0),b=z-(j?3*(U+1):0),a=z+(j<V?3*(U+1):0)
      const x=p[r]-p[l],y=p[r+1]-p[l+1],z1=p[r+2]-p[l+2]
      const x2=p[a]-p[b],y2=p[a+1]-p[b+1],z2=p[a+2]-p[b+2]
      let ax=x,ay=y,az=z1,bx=x2,by=y2,bz=z2
      // A one-sided quadratic derivative at a patch boundary removes the
      // half-cell bias between smooth adjoining panels.
      if((k===PAINT||k===GLASS||k===LENS)&&(i*j===0||i===U||j===V)){
        if(U>3&&(i===0||i===U)){
          const h=i===0?3:-3,s=i===0?1:-1
          ax=s*(4*p[z+h]-3*p[z]-p[z+2*h])
          ay=s*(4*p[z+h+1]-3*p[z+1]-p[z+2*h+1])
          az=s*(4*p[z+h+2]-3*p[z+2]-p[z+2*h+2])
        }
        if(V>3&&(j===0||j===V)){
          const s=j===0?1:-1,h=3*(U+1)*s
          bx=s*(4*p[z+h]-3*p[z]-p[z+2*h])
          by=s*(4*p[z+h+1]-3*p[z+1]-p[z+2*h+1])
          bz=s*(4*p[z+h+2]-3*p[z+2]-p[z+2*h+2])
        }
      }
      const nx=ay*bz-by*az,ny=az*bx-ax*bz,nz=ax*by-bx*ay
      const len=Math.hypot(nx,ny,nz)||1
      this.n[z]=nx/len;this.n[z+1]=ny/len;this.n[z+2]=nz/len
    }
    return this
  }
  /** Lays cloth on the patch just made: uv in centimetres from its middle.
   * The cabin is modelled in millimetres. */
  lay(id,U,V){
    const {p,uv}=this,W=U+1,a=U>>1,b=V>>1,gap=(i,j)=>Math.hypot(p[3*i]-p[3*j],p[3*i+1]-p[3*j+1],p[3*i+2]-p[3*j+2])*.1
    // Every piece is cut from another place of the hide.
    const x0=id*.618%1*40-20,y0=id*.414%1*40-20
    // Rows of different length shear against each other. Round a closed ring
    // that adds up to long streaks, so there all rows share one width.
    const far=j=>{let x=0;for(let i=1;i<=U;i++)x+=gap(id+j*W+i,id+j*W+i-1);return x},rows=[];for(let j=0;j<=V;j++)rows.push(far(j))
    const long=Math.max(...rows),ring=gap(id+b*W,id+b*W+U)<.02*long&&Math.min(...rows)>.6*long
    const mean=i=>{let x=0;for(let j=0;j<=V;j++)x+=gap(id+j*W+i,id+j*W+i-1);return x/(V+1)},shared=ring?Array.from({length:U+1},(_,i)=>i?mean(i):0):null
    let y=0;const rise=[0];for(let j=1;j<=V;j++)rise.push(y+=gap(id+j*W+a,id+(j-1)*W+a))
    for(let j=0;j<=V;j++)for(const s of [1,-1])for(let i=a,x=0;i>=0&&i<=U;i+=s){
      const z=id+j*W+i;if(i!==a)x+=s*(shared?shared[s>0?i:i+1]:gap(z,z-s))
      uv[2*z]=clamp(x0+x,-127,127);uv[2*z+1]=clamp(y0+rise[j]-rise[b],-127,127)
    }
  }
  solid(k,col,center,size,rot=[0,0,0],round=.0,segments=3){
    const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot))
    const b=size.map(v=>v*.5)
    round=Math.min(round,...b)
    const xy=[0,1,2],np=vec()
    for(const axis of xy)for(const d of sides){
      const U=(axis+1)%3,V=(axis+2)%3
      const pt=(u,v)=>{
        const local=[]
        local[axis]=b[axis]*d
        local[U]=(u*2-1)*b[U];local[V]=(v*2-1)*b[V]
        if(round>0){
          const q=local.map((x,j)=>clamp(x,-b[j]+round,b[j]-round))
          const diff=normalize(local.map((x,j)=>x-q[j]))
          for(let j=0;j<3;j++)local[j]=q[j]+round*diff[j]
        }
        np.fromArray(local).applyMatrix4(mat)
        return add(np.toArray(),center)
      }
      if(round){
        const a=t=>t<=segments?round*t/segments:1
        const nn=segments*2+1
        function remap(t,r){return t>.5?1-remap(1-t,r):a(t*nn)/r*.5}
        this.patch(k,col,nn,nn,(u,v)=>pt(remap(u,b[U]),remap(v,b[V])))
      }else this.quad(k,col,pt(0,0),pt(1,0),pt(1,1),pt(0,1))
    }
    return this
  }
  tube(k,col,pts,r=.005,N=6,closed=false){
    let axis=null
    const frames=pts.map((p,i)=>{
      const a=i?pts[i-1]:closed?pts[pts.length-2]:pts[0]
      const b=i<pts.length-1?pts[i+1]:closed?pts[1]:p
      const t=normalize(add(b,a,-1))
      if(!axis)axis=Math.abs(t[1])<.9?[0,1,0]:[1,0,0]
      const l=normalize(cross(t,axis))
      axis=normalize(cross(l,t))
      return [axis,l]
    })
    this.patch(k,col,N,pts.length-1,(u,v)=>{
      const i=Math.round((pts.length-1)*v),a=u*tau
      const [x,y]=frames[i],h=typeof r==='function'?r(v):r
      return add(add(pts[i],x,h*Math.cos(a)),y,h*Math.sin(a))
    })
    return this
  }
  oval(k,col,o,a,b,d,r0=0,r1=1,height=()=>0,n=40,m=2) {
    this.patch(k,col,n,m,(u,v)=>{
      const theta=u*tau,x=mix(Math.max(.0001,r0),r1,v)
      return add(add(add(o,a,x*Math.cos(theta)),b,x*Math.sin(theta)),d,height(x,u))
    })
    return this
  }
  ellipsoid(k,col,center,size,n=20,m=12){
    this.patch(k,col,n,m,(u,v)=>{
      const t=u*tau,p=(v-.5)*Math.PI
      return [center[0]+size[0]*Math.cos(t)*Math.cos(p),center[1]+size[1]*Math.sin(p),center[2]+size[2]*Math.sin(t)*Math.cos(p)]
    })
  }
  shell(k,col,a,b,r0,r1=r0,n=24,caps=true){
    const f=normalize(add(b,a,-1))
    const side=normalize(cross(f,Math.abs(f[1])>.8?[1,0,0]:[0,1,0]))
    const up=cross(f,side)
    this.patch(k,col,n,1,(u,v)=>{
      const t=u*tau,r=mix(r0,r1,v)
      return add(add(plus(a,b,v),side,r*Math.sin(t)),up,r*Math.cos(t))
    })
    if(caps)for(const [o,r] of [[a,r0],[b,r1]])this.oval(k,col,o,mult(side,r),mult(up,r),f,0,1,()=>0,n,1)
  }
  prism(k,c,outline,side){
    const n=outline.length
    const a=outline,b=outline.map(p=>add(p,side))
    for(let i=0;i<n;i++)this.quad(k,c,a[i],a[(i+1)%n],b[(i+1)%n],b[i])
    for(const row of [a,b]){
      let m=[0,0,0]
      for(const q of row)m=add(m,q,1/n)
      for(let i=0;i<n;i++)this.quad(k,c,row[i],row[(i+1)%n],m,m)
    }
  }
  geom(){
    const g=new T.BufferGeometry()
    for(const [key,a,n] of [['position',this.p,3],['normal',this.n,3],['color',this.col,3],['kind',this.typ,1],['uv',this.uv,2]]){
      if(a.length)g.setAttribute(key,new T.Float32BufferAttribute(a,n))
    }
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
  build(parent,material,cast=true){
    const m=new T.Mesh(this.geom(),material)
    if(cast)m.layers.enable(1)
    parent.add(m)
    return m
  }
}
export function decal(parent,material,w,h,location,rotation){
  const item=new T.Mesh(new T.PlaneGeometry(w,h),material)
  item.position.fromArray(location);item.rotation.set(...rotation)
  parent.add(item)
  return item
}
export function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  draw(ctx,w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function sticker(map,alpha=true){
  return new T.MeshBasicMaterial({map,transparent:alpha,alphaTest:alpha?.2:0,depthWrite:!alpha,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}

