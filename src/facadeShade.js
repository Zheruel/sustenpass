import * as T from 'three'

// A small mask in the plane of each facade. The frame, sills and balconies
// stamp their footprints here as they are built. Only indirect light needs
// this mask, the sun already casts a moving shadow from the actual mesh.
export function facadeShade(buildings,ground=[]){
 const pages=new Map(),W=2048
 for(const [index,[p,,d,,vertices,walls,,sections]] of buildings.entries()){
  if(d>153)continue
  // Foundations on sloping plots can extend several metres below the
  // surveyed sill. Include every wall vertex so UVs stay on this page.
  let low=p[1],high=p[1]
  for(const id of walls){
   const y=p[1]+vertices[3*id+1]/100
   low=Math.min(low,y);high=Math.max(high,y)
  }
  for(const [j,section] of sections.entries()){
   const [x,z,theta,width,lo,H]=section,scale=d<52?10:4
   const bottom=Math.min(low,lo),height=Math.max(high,...H)-bottom
   const w=Math.ceil(width*scale)+6,h=Math.ceil(height*scale)+6
   pages.set(section,{x,z,c:Math.cos(theta),s:Math.sin(theta),bottom,width,H,scale,w,h,base:p[1],land:ground[index]?.[j]})
  }
 }
 let left=0,top=0,row=0
 for(const a of [...pages.values()].sort((a,b)=>b.h-a.h)){
  if(left+a.w>W){top+=row;row=0;left=0}
  a.i=left+3;a.j=top+3;left+=a.w;row=Math.max(row,a.h)
 }
 const height=Math.max(1,top+row),pixels=new Uint8Array(W*height*2)
 const map=new T.DataTexture(pixels,W,height,T.RGFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 for(const a of pages.values()){
  const {H,scale,width,i,j,bottom,land}=a
  for(let u=0;u<=a.w-6;u++){
   const k=Math.min(H.length-1,Math.max(0,(u/scale-.05)/(width-.1)*(H.length-1)))
   const edge=H[Math.floor(k)]*(1-k%1)+H[Math.ceil(k)]*(k%1)
   const end=(edge-bottom)*scale
   for(let v=Math.max(0,Math.floor(end-scale*1.65));v<=Math.min(a.h-6,Math.ceil(end)+1);v++){
    const gap=Math.max(0,(end-v)/scale)
    pixels[2*((j+v)*W+i+u)]=Math.round(123*Math.exp(-2.3*gap))
   }
   // Distance to the actual ground along the wall. The two sides of
   // a house on a hillside may start more than a floor apart.
   if(land?.length){
    const m=Math.min(land.length-1,u*(land.length-1)/(scale*width))
    const foot=a.base-bottom+land[Math.floor(m)]*(1-m%1)+land[Math.ceil(m)]*(m%1)
    for(let v=0;v<=Math.min(a.h-6,Math.ceil((foot+1.6)*scale));v++){
     const gap=Math.max(0,v/scale-foot)
     pixels[2*((j+v)*W+i+u)+1]=Math.round(255*Math.exp(-3.3*gap))
    }
   }
  }
  a.stamp=(x,y,w,h,depth,strength)=>{
   const cx=x*scale,cy=(a.base+y-bottom)*scale,rx=w*scale*.5,ry=h*scale*.5,r=depth*scale
   const x0=Math.max(0,Math.floor(cx-rx-r)),x1=Math.min(a.w-6,Math.ceil(cx+rx+r))
   const y0=Math.max(0,Math.floor(cy-ry-r)),y1=Math.min(a.h-6,Math.ceil(cy+ry+r))
   for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
    const dx=Math.max(0,Math.abs(u-cx)-rx),dy=Math.max(0,Math.abs(v-cy)-ry)
    const falloff=Math.max(0,1-Math.sqrt(dx*dx+dy*dy)/r)
    const at=2*((j+v)*W+i+u)
    pixels[at]+=Math.round((255-pixels[at])*strength*falloff*falloff)
   }
  }
 }
 // The survey stores triangulated walls and a separate list of continuous
 // vertical planes. Match once per triangle, tolerating centimetre rounding.
 function project(sections,points,n,out){
  const [x,,z]=points[0]
  const wall=sections.find(sec=>{
   const a=pages.get(sec)
   if(!a||Math.abs(n[0]*a.s-n[2]*a.c)<.99)return false
   if(Math.abs((x-a.x)*a.s-(z-a.z)*a.c)>.08)return false
   return points.every(([px,,pz])=>{
    const f=(px-a.x)*a.c+(pz-a.z)*a.s
    return f>-.12&&f<a.width+.12
   })
  })
  if(!wall){out.push(0,0,0,0,0,0);return}
  const a=pages.get(wall)
  for(const [x,y,z] of points){
   const u=(x-a.x)*a.c+(z-a.z)*a.s
   out.push((a.i+.5+u*a.scale)/W,(a.j+.5+(y-a.bottom)*a.scale)/height)
  }
 }
 return {map,project,stamp:sec=>pages.get(sec).stamp}
}
