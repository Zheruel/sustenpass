import * as T from 'three'
import {add} from '../graphics.js'
import {mix} from '../route.js'
import {Kit,plus,cross,normalize,BLACK,RUBBER,ink,black} from '../model.js'
import {canopy} from './roof.js'
import {hoodBack} from './bonnet.js'
import {cowl} from './sections.js'
import {deep,times} from './curves.js'
import {blades,bladeLine,tilt,run,motor} from './sweep.js'

// Intersect a normal to the drawing plane with the same cubic sections as
// the laminated glass. The bowed screen would otherwise poke through the
// blade as it crosses the widest part of the passenger side.
function contact(x,h){
 let q=cowl+h*.62,p
 for(let i=0;i<5;i++){
   p=canopy(x/canopy(1,q)[0],q)
   q+=.614*(h-(p[1]-882)*tilt-(p[2]+965)*run)
 }
 return p
}
export function rubber(blade,position){
 const [x,y,a,b]=bladeLine(blade,position)
 const at=(d)=>contact(x+d*a,y+d*b)
 // Keep the length along the rubber constant as it bends.
 let span=blade.length
 for(let i=0;i<2;i++){
   let total=0,p=at(-.5*span)
   for(let j=1;j<=6;j++){
     const next=at((j/6-.5)*span)
     total+=Math.hypot(...add(p,next,-1));p=next
   }
   span*=blade.length/total
 }
 return times(24,t=>at((t-.5)*span))
}

function frame(points,i){
 const p=points[i],x=p[0]*.001
 const axis=normalize(add(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)],-1))
 const across=normalize(cross([x*(.4+.68*x*x),run,-tilt],axis))
 const out=cross(axis,across)
 return (w,h)=>add(add(p,across,w),out,h)
}
// Folded strip with hard edges, closed caps and a tapered section.
function strip(kit,kind,col,sections){
 const n=sections.length-1,m=sections[0].length
 for(let j=0;j<m;j++)kit.patch(kind,col,1,n,(u,v)=>sections[Math.round(v*n)][(j+u)%m])
 const a=sections[0],b=sections[n]
 kit.quad(kind,col,a[3],a[2],a[1],a[0])
 kit.quad(kind,col,...b)
}
function arm(kit,blade,position){
 const pts=rubber(blade,position),frames=pts.map((_,i)=>frame(pts,i))
 strip(kit,RUBBER,deep,frames.map(f=>[f(-.7,0),f(.7,0),f(3.2,6),f(-3.2,6)]))
 strip(kit,BLACK,ink,frames.map((f,i)=>{
   const h=10+6*Math.sin(Math.PI*i/24)
   return [f(-7,5.6),f(7,5.6),f(5.2,h-2),f(-3,h)]
 }))
 const mid=frames[12],u=blade.spindle,spindle=plus(hoodBack(u),canopy(u,cowl),.44)
 const cap=add(spindle,[0,20,0]),clip=mid(0,21)
 kit.shell(BLACK,deep,spindle,cap,15,12,16)
 kit.shell(BLACK,black,cap,add(cap,[0,2,0]),7,6,12)
 const link=frames.slice(10,15)
 strip(kit,BLACK,ink,link.map((f,i)=>{
   const h=i===0||i===4?19:25
   return [f(-9,8),f(9,8),f(8,h),f(-8,h)]
 }))
 // Rectangular forged root, pinned hinge and the narrower spring arm.
 const rod=add(plus(cap,clip,.34),[0,16,-14]),wrist=frames[9](10,23)
 const curve=[cap,rod,plus(rod,wrist,.06),add(plus(rod,wrist,.53),[0,5,-4]),wrist,mid(1,23)]
 const socket=frame(curve,1)
 strip(kit,BLACK,ink,curve.map((_,i)=>{
   const f=frame(curve,i),w=i<2?11:5,h=i<2?7.2:3.85
   return [f(-w,-h),f(w,-h),f(w,h),f(-w,h)]
 }))
 kit.shell(BLACK,black,socket(-12,0),socket(12,0),5,5,9)
}
function assembly(position){
 const kit=new Kit()
 for(const blade of blades)arm(kit,blade,position)
 return kit
}

// Sample the flexible parts once and interpolate the two enclosing poses.
// The cabin, photo mode, exterior and shadow all see this same geometry.
export function wipers(stage,ext,material){
 const count=26,poses=[],turn=motor(),state=stage.optics.u.wiper.value
 const mesh=assembly(0).build(ext,material)
 mesh.name='windscreen wipers'
 const g=mesh.geometry
 g.scale(.001,.001,.001)
 g.boundingSphere.set(new T.Vector3(0,1.04,-.62),.91)
 const {position,normal}=g.attributes
 for(const a of [position,normal])a.setUsage(T.DynamicDrawUsage)
 g.setAttribute('ambient',new T.BufferAttribute(new Uint8Array(2*position.count).fill(211),2,true))
 poses[0]=[position.array.slice(),normal.array.slice()]
 function pose(i){
   if(!poses[i]){
     const k=assembly(i/count)
     poses[i]=[Float32Array.from(k.p,x=>x*.001),new Float32Array(k.n)]
   }
   return poses[i]
 }
 let previous=0
 return function wipe(c){
   turn(state,c.time,stage.u.rain.value,c.shelter)
   if(previous===state.x)return
   previous=state.x
   const x=count*state.x,i=Math.min(count-1,Math.floor(x)),t=x-i
   const a=pose(i),b=pose(i+1)
   for(const [j,attr] of [position,normal].entries()){
     const out=attr.array,start=a[j],end=b[j]
     for(let k=0;k<out.length;k++)out[k]=mix(start[k],end[k],t)
     attr.needsUpdate=true
   }
 }
}
