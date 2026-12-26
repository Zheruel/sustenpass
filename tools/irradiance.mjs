import {readFileSync} from 'node:fs'
import {smooth,clamp} from '../src/route.js'

// Local one-metre height field. Only allocate blocks around the road. A
// surface stores its elevation and material, trees store the top of a crown.
export function bake(road,read){
 const cells=new Map()
 const at=(x,z)=>cells.get((x>>6)*4096+(z>>6))
 const slot=(x,z)=>(x&63)+64*(z&63)
 for(let s=0;s<road.end;s+=8){
  const {x,z}=road.at(s)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const k=((x>>6)+i)*4096+(z>>6)+j
   if(!cells.has(k))cells.set(k,{y:new Float32Array(4096),kind:new Uint8Array(4096)})
  }
 }
 function put(x,z,y,kind){
  const c=at(x,z),i=slot(x,z)
  if(c&&c.y[i]<y){c.y[i]=y;c.kind[i]=kind}
 }
 function triangle(ax,ay,az,bx,by,bz,cx,cy,cz,kind){
  const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-ex*dz
  if(Math.abs(det)<.001)return
  const x1=Math.max(ax,bx,cx),z1=Math.max(az,bz,cz)
  for(let z=Math.ceil(Math.min(az,bz,cz));z<=z1;z++)
   for(let x=Math.ceil(Math.min(ax,bx,cx));x<=x1;x++){
    const u=((x-ax)*ez-(z-az)*ex)/det,v=(dx*(z-az)-dz*(x-ax))/det
    if(u>=0&&v>=0&&u+v<=1)put(x,z,ay+(by-ay)*u+(cy-ay)*v,kind)
   }
 }
 for(const file of ['land0','land1']){
  const buf=read(file),v=new DataView(buf)
  for(let p=0;p<buf.byteLength;){
   const n=v.getUint32(p,true),m=v.getUint32(p+4,true),size=v.getUint32(p+8,true)
   const x=v.getFloat32(p+12,true),y=v.getFloat32(p+16,true),z=v.getFloat32(p+20,true),step=v.getFloat32(p+24,true)
   p+=28
   const q=new Uint16Array(buf,p,n*5),index=new Uint16Array(buf,p+n*10,m*3)
   p+=n*10+m*6
   if(size>768)continue
   for(let i=0;i<index.length;i+=3){
    const a=5*index[i],b=5*index[i+1],c=5*index[i+2]
    triangle(x+q[a]*step,y+q[a+1]*step,z+q[a+2]*step,x+q[b]*step,y+q[b+1]*step,z+q[b+2]*step,x+q[c]*step,y+q[c+1]*step,z+q[c+2]*step,0)
   }
  }
 }
 const forest=new Float32Array(read('forest'))
 for(let i=0;i<forest.length;i+=8){
  const [x,y,z,h,w]=forest.subarray(i,i+5),r=Math.max(.6,w*.79)
  if(forest[i+6]>60)continue
  for(let a=Math.ceil(x-r);a<=x+r;a++)for(let b=Math.ceil(z-r);b<=z+r;b++){
   const f=Math.hypot(a-x,b-z)/r
   if(f<1)put(a,b,y+h*(1-.49*f),1)
  }
 }
 for(const [[x,y,z],,,stone,v,,roof] of JSON.parse(readFileSync('public/data/buildings.json'))){
  const points=[]
  for(let k=0;k<v.length;k+=3)points.push([x+v[k]/100,y+v[k+1]/100,z+v[k+2]/100])
  for(let k=0;k<roof.length;k+=3)triangle(...points[roof[k]],...points[roof[k+1]],...points[roof[k+2]],stone?3:2)
 }
 // Integrate directions over each shoulder at three lateral positions and
 // two heights. Rays from the hit towards the sun test for secondary shade.
 const result=new Uint8Array((1+Math.ceil(road.end/4))*48)
 const materials=[[.15,.22,.07],[.055,.122,.043],[.38,.191,.084],[.61,.54,.43],[.29,.306,.32],[.55,.62,.71]]
 function hit(x,y,z){
  const a=Math.round(x),b=Math.round(z),c=at(a,b),i=slot(a,b)
  if(!c||c.y[i]<y)return -1
  return c.kind[i]||(y>2400?5:y>1900||c.y[i]>y+1.4?4:0)
 }
 // Diffuse second bounce. Integrate the visible ring around a hit
 // once per 2 m cell and height band, then reuse it for adjacent probes.
 const indirect=new Map()
 function reflected(x,y,z){
  const key=(Math.floor(x/2)*16384+Math.floor(z/2))*2048+Math.floor(y/3)
  if(indirect.has(key))return indirect.get(key)
  const rgb=[0,0,0]
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a)
   for(let r=2;r<=18;r+=3){
    const u=x+dx*r,v=z+dz*r,h=y+1.1+r*(i%2?.21:-.31)
    const m=hit(u,h,v)
    if(m<0)continue
    let sun=1
    for(let d=2;d<=16;d+=4)if(hit(u+d,h+.729*d,v+.179*d)>=0){sun=.24;break}
    for(let c=0;c<3;c++)rgb[c]+=materials[m][c]*sun/(8+.023*r*r)
    break
   }
  }
  indirect.set(key,rgb)
  return rgb
 }
 for(let i=0;i<result.length/48;i++){
  const p=road.at(i*4)
  for(let j=0;j<12;j++){
   const side=j%2?1:-1,h=j%4<2?.34:1.55,offset=((j>>2)-1)*2.65
   const o=road.position(p.s,offset,h)
   const e=[0,0,0];let covered=0,total=0
   for(let k=-5;k<=5;k++){
    const angle=p.h+side*Math.PI/2+k*.25,dx=Math.cos(angle),dz=Math.sin(angle)
    for(const slope of [-.29,.06,.36,.78,1.58]){
     const w=Math.cos(k*.25)/(1+slope*slope)
     total+=w
     for(let r=1;r<42;r+=r<10?1:2){
      const x=o.x+dx*r,y=o.y+slope*r,z=o.z+dz*r
      const lateral=offset+side*r*Math.cos(k*.25)
      if(Math.abs(lateral)<p.width)continue
      let m=hit(x,y,z)
      const wall=side>0?p.right:p.left
      if(wall===4&&Math.abs(lateral)<p.width+2&&y<p.y+(side>0?p.rh:p.lh))m=4
      if(m<0)continue
      const weight=w/(1+.0018*r*r)
      if(slope>0)covered+=weight
      let sun=.23+.77*Math.max(0,-dx*.8-dz*.14+(m===0?.52:0))
      for(let t=2;t<=24;t+=3)if(hit(x+t,y+.729*t,z+.179*t)>=0){sun*=.25;break}
      const second=reflected(x,y,z)
      for(let c=0;c<3;c++)e[c]+=materials[m][c]*weight*(.43+.76*sun+.86*second[c])
      break
     }
    }
   }
   const soil=smooth(1800,2300,p.y),base=[.038+.021*soil,.053,.019+.05*soil]
   const rgba=[...e.map((v,k)=>base[k]+v/total*1.04),Math.min(.86,covered/total*1.42)]
   result.set(rgba.map(x=>Math.round(clamp(x,0,1)*255)),i*48+j*4)
  }
 }
 return result
}
