import {smooth} from '../route.js'

// Orthophotography sees the tarmac across a ravine. The land below the
// arch is another surface. Recover its natural shoulder distance and keep
// a separate mask for the gravel and shade beneath the deck.
export function underpass(road,x,z,size,points,colour){
 if(size>768)return
 const p={}
 for(const [a,b,type] of road.spans){
   if(type!=='Bruecke')continue
   const middle=(a+b)*.5,r=(b-a)*.5+17
   const X=road.val(middle,0),Z=road.val(middle,2)
   if(X<x-r||X>x+size+r||Z<z-r||Z>z+size+r)continue
   for(let j=0;j<points.length;j+=3){
     const u=points[j],v=points[j+2]
     if(Math.abs(u-X)>r||Math.abs(v-Z)>r)continue
     road.locate(u,v,middle,p)
     const end=Math.min(p.s-a,b-p.s),depth=p.y+p.bank*p.lateral-points[j+1]
     const strength=smooth(-1.6,1.6,end)*smooth(.21,1.11,depth)*smooth(12,5.75,Math.abs(p.lateral))
     if(!strength)continue
     colour[j+1]=Math.max(colour[j+1],Math.round(155*strength))
     colour[j+2]=Math.round(255*strength)
   }
 }
}

// The same sections place the surface, stone meshes and bed material.
// A low-resolution spatial index keeps mask queries out of the survey's
// distant tiles. At either end the detailed water fades into the atlas.
export class Streams{
 constructor(buffer){
   const view=new DataView(buffer)
   this.courses=[]
   this.cells=new Map()
   const f=i=>view.getFloat32(i,true),u=i=>view.getUint16(i,true),s=i=>view.getInt16(i,true)
   for(let b=0;b<buffer.byteLength;){
     const rows=u(b),cols=u(b+2),step=f(b+4),width=f(b+8),count=view.getUint32(b+12,true)
     b+=16
     const points=[]
     const spacing=Math.round(1.17/step)
     for(let i=0;i<rows;i++,b+=16){
       const end=Math.min(i,rows-1-i)*step
       const p={x:f(b),y:f(b+4),z:f(b+8),c:s(b+12)/32767,s:s(b+14)/32767,fade:smooth(0,8,end)}
       points.push(p)
     }
     const water=new DataView(buffer,b,rows*cols*6)
     b+=water.byteLength
     const stones=new DataView(buffer,b,count*12)
     b+=stones.byteLength
     const course={rows,cols,step,width,points,water,stones}
     this.courses.push(course)
     for(let i=0;i<rows;i+=spacing)this.register(course,i)
   }
 }
 register(course,i){
   const {width,points}=course,p=points[i]
   const r=width+2.42,item={p,width,course,i}
   for(let i=Math.floor((p.x-r)/8);i<=Math.floor((p.x+r)/8);i++)
     for(let j=Math.floor((p.z-r)/8);j<=Math.floor((p.z+r)/8);j++){
       const key=65536*i+j
       if(!this.cells.has(key))this.cells.set(key,[])
       this.cells.get(key).push(item)
     }
 }
 // Project the contact patch into the nearest surveyed cross section.
 // The wheel rides on the bed. The depth changes its drag and spray.
 depth(x,z){
   const cells=this.cells.get(65536*Math.floor(x/8)+Math.floor(z/8))
   if(!cells)return 0
   let nearest,d2=Infinity
   for(const cell of cells){
     const q=(cell.p.x-x)**2+(cell.p.z-z)**2
     if(q<d2){d2=q;nearest=cell}
   }
   const {p,course,i}=nearest,{points,cols,rows,step,water}=course
   const row=i+Math.round(((x-p.x)*p.c+(z-p.z)*p.s)/step)
   if(row<0||row>=rows)return 0
   const r=points[row],col=(cols-1)/2+Math.round(((z-r.z)*r.c-(x-r.x)*r.s)/step)
   if(col<0||col>=cols)return 0
   return r.fade*water.getUint8((row*cols+col)*6+2)/353
 }
 cover(x,z){
   const cells=this.cells.get(65536*Math.floor(x/8)+Math.floor(z/8))
   if(!cells)return 0
   let cover=0
   for(const {p,width} of cells){
     const d2=(p.x-x)**2+(p.z-z)**2
     if(d2>(width+2.42)**2||p.fade<=cover)continue
     cover=Math.max(cover,smooth(2.42,.84,Math.sqrt(d2)-width)*p.fade)
     if(cover>=1)break
   }
   return cover
 }
}
