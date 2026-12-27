import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,shut,trim,seam,rounded,edgePath,ribbon} from './curves.js'
import {frontJoint,frontAxle,rearAxle,rearJoint,flankZ,flank,arch,archY,belt,section,point,spatTop} from './sections.js'
import {frontWing} from './optics.js'

const edges=[-1676,-916,775,1547]
function sideSkin(body,glass,s){
 frontWing(body,glass,s)
 // Upper flanks. A common rail at t=6 separates them from the side panels
 // pierced by the wheelarches. Redistribute rings near the rear flare.
 const dorsal=(q,t)=>mirror(flank(q,t),s)
 body.patch(PAINT,blue,146,32,(u,v)=>dorsal(mix(frontAxle,rearJoint,u),6*v))
 const top=times(40,u=>mix(frontJoint,frontAxle,u)).concat(times(146,u=>mix(frontAxle,rearJoint,u)).slice(1))
 const outer=top.map(q=>flank(q,6)[2])
 for(const zc of [frontAxle,rearAxle]){
   const [z,y,h,r]=arch(zc)
   const bottom=side=>flank(flankZ(z+side*r),12)[1]
   const strip=times(64,u=>[z-r*Math.cos(Math.PI*u),y+h*Math.sin(Math.PI*u)])
   // Put a station at the top of the bumper spat so the moulding can
   // continue around the exposed edge, right through to the liner.
   const stop=zc===frontAxle?8:0
   if(stop)strip[stop]=[z-r*Math.sqrt(1-((spatTop-y)/h)**2),spatTop]
   for(let j=1;j<=9;j++){
     strip.unshift([z-r,mix(y,bottom(-1),j/9)])
     strip.push([z+r,mix(y,bottom(1),j/9)])
   }
   const rim=strip.map(([z,y])=>point(z,y,s))
   const lip=(u,d)=>{
     const q=rim[Math.round(u*(rim.length-1))]
     const a=normalize([0,Math.max(0,q[1]-y)/h,(q[2]-z)/r])
     return add([s*(Math.abs(q[0])-d[0]),q[1],q[2]],a,d[1])
   }
   const lipSection=[[-.1,2.4],[.012,0],[.6,-1.7],[2.65,-2.61],[7.2,-2.67],[11,-1.8],[15,-.1],[19,4]]
   const split=stop?stop+9:0
   const roll=(k,c,start,end)=>body.patch(k,c,end-start,lipSection.length-1,(u,v)=>
     lip(mix(start,end,u)/(rim.length-1),lipSection[Math.round(v*(lipSection.length-1))]))
   if(split)roll(45,[.109,.112,.12],0,split)
   roll(PAINT,blue,split,rim.length-1)
   body.patch(RUBBER,ink,rim.length-1,3,(u,v)=>{
     const q=lip(u,[mix(9,285,v),mix(1,23,v)])
     if(v===1)q[0]=s*566
     return q
   })
   for(const depth of [39,62,138,209]){
     body.tube(RUBBER,[.079,.081,.088],times(rim.length-1,u=>lip(u,[depth,1+22*(depth-9)/276])),2.2,5)
   }
   // Screws and ribs belong to the black liner. The painted flange in front of
   // it is bare and folds behind it after 15 mm, as on the real car.
   for(let j=12;j<rim.length-10;j+=10){
     const u=j/(rim.length-1)
     const clip=o=>lip(u,[82,1+22*(82-9)/276+o])
     body.shell(BLACK,black,clip(-1),clip(-4.5),4.1,3.8,8)
   }
   // Ribbed wheel well, captive clips and the return behind the tyre.
   for(const j of [2,6,12,22,32,49,60,70,76,80]){
     const u=j/(rim.length-1)
     const fastener=(d,o)=>lip(u,[d,1+22*(d-9)/276+o])
     body.tube(RUBBER,[.104,.108,.117],times(8,t=>fastener(30+t*179,-2)),3.1,7)
     for(const d of [51,170]){
       body.shell(BLACK,black,fastener(d,-1),fastener(d,-6),8.1,7.3,10)
       body.shell(METAL,steel,fastener(d,-6),fastener(d,-7),3.7,3.55,6)
     }
   }
   body.patch(RUBBER,deep,rim.length-1,1,(u,v)=>plus([s*556,276,z],lip(u,[346,56]),v))
   // Manufacture the lateral arch with exactly the same stations as the
   // flange. No T-junctions at the top even at the tightest part of the cut.
   const shell=strip.slice(9,-9).map(([z,y])=>{
     const q=flankZ(z)
     return [q,section(q,y)]
   })
   body.patch(PAINT,blue,shell.length-1,11,(u,v)=>{
     const [q,t]=shell[Math.round(u*(shell.length-1))]
     return dorsal(q,mix(6,t,v))
   })
 }
 for(const [a,b,n] of [[-1730,edges[0],6],[edges[1],edges[2],88],[edges[3],rearJoint,4]]){
   // The arch beside it has other rows, so a shared edge shows pinholes.
   // Reach 1.5 mm under the arch and a quarter of a millimetre in.
   const under=u=>u===0&&a!==-1730?-1:u===1&&b!==rearJoint?1:0
   const qs=times(n,u=>flankZ(mix(a,b,u)+1.5*under(u))),side=(u,t)=>{const p=dorsal(qs[Math.round(u*n)],t);if(under(u))p[0]-=s*.25;return p}
   if(a!==edges[3]){body.patch(PAINT,blue,n,27,(u,v)=>side(u,6+6*v));continue}
   // Behind the rear wheel the black valance reaches round to the arch.
   const cut=qs.map(q=>section(q,212-.2*(rearJoint-q)))
   body.patch(PAINT,blue,n,22,(u,v)=>{const i=Math.round(u*n);return side(u,mix(6,cut[i],v))})
   body.patch(45,[.168,.171,.18],n,5,(u,v)=>{const i=Math.round(u*n);return side(u,mix(cut[i],12,v))})
 }
 // Shut line between quarter panel and bumper, from the lamp to the arch.
 body.tube(RUBBER,shut,times(40,u=>{const z=mix(1579,1268,u),y=mix(756,713,Math.pow(u,1.5));return point(z,y,s,.2)}),1.5,5)
 // One narrow inner transition buries any sub-millimetre tessellation gap
 // between the cut panels, shadowed like the return of a pressed wing.
 body.patch(PAINT,blue,top.length-1,1,(u,v)=>{
   const p=dorsal(top[Math.round(u*(top.length-1))],5.92+.19*v)
   p[0]-=s*.6
   return p
 })
}

function shutLines(body,s){
 // Frameless doors, including the slight reverse curvature in the sill.
 const outline=[[-690,854],[-731,805],[-757,751],[-772,680],[-776,597],[-774,487],[-766,383],[-752,296],[-747,251],[-743,231],[-736,228],[-712,228],
   [-665,228],[-558,229],[-444,230],[-260,232],[-83,234],[82,238],[168,252],[233,264],[296,294],[351,346],[397,416],
   [447,512],[486,611],[510,711],[504,793],[472,853],[442,884]]
 const path=edgePath(outline.map(p=>[...p,0]),169)
 const reveal=(u,r,h)=>{
   const i=Math.round(u*(path.length-1)),p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
   const [dz,dy]=normalize([b[1]-a[1],a[0]-b[0],0])
   const width=1+.22*smooth(322,223,p[1])-.12*smooth(642,842,p[1])
   return point(p[0]+dz*r*width,p[1]+dy*r*width,s,h)
 }
 body.patch(RUBBER,shut,path.length-1,3,(u,v)=>reveal(u,(v-.5)*3.3,.52+.23*Math.abs(2*v-1)))
 for(const side of sides){
   const edge=[[1.41,.57],[1.55,1.08],[1.89,1.29],[2.43,1.23],[3.1,.94],[4,.01]]
   body.patch(PAINT,blue,path.length-1,5,(u,v)=>{
     const [w,h]=edge[Math.round(v*5)]
     return reveal(u,side*w,h)
   })
 }
 // Flush, spring-loaded pull. A shadowed finger recess sits inside the
 // lower lip of the painted cap.
 const handle=(u,v,d=0)=>{
   const z=mix(209,439,u)+7*v
   const y=692-3.5*(1-u)+v*20
   return point(z,y,s,d)
 }
 const shade=(u,v,d=0)=>{
   const f=Math.max(.001,Math.sin(Math.PI*u))**.35
   return handle(u,mix(-1.36,-.45,v)*f-1.+.8*f,1.2+d)
 }
 body.patch(BLACK,deep,25,4,(u,v)=>shade(u*.81+.125,v,Math.sin(v*Math.PI)*.9))
 const shape=(u,v,d=0)=>{
   const k=(u-.5)*2
   const h=Math.max(0,1-Math.abs(k)**6)**.265
   return handle(u,.92*v*h-.45*(1-u)**5,3+d)
 }
 body.patch(PAINT,blue,27,6,(u,v)=>shape(u,v*2-1,Math.sin(v*Math.PI)*1.12))
 for(const t of sides){
   body.tube(BLACK,shut,times(32,u=>shape(u,t)),1.44,6)
   body.patch(PAINT,blue,27,1,(u,v)=>shape(u,t,-3.3*v))
 }
 if(s>0){
   // Front offside, flush fuel filler. Locate each part of the seal on
   // the actual doubly-curved fender rather than a flat tangent plane.
   const ring=times(72,u=>{
     const a=tau*u,y=753+58.5*Math.sin(a)-3*Math.cos(a)
     const p=point(-988+101*Math.cos(a),y,s,1.12)
     p[1]+=1.3
     return p
   })
   body.tube(BLACK,shut,ring,2.1,6,true)
 }
}
function sills(body,s){
 const skirtX=(u)=>flank(mix(edges[1],edges[2],u),12)
 const section=[[-9,9],[0,2],[4,-1],[5,-5],[6,-10],[2,-29],[-12,-38],[-85,-38],[-208,-34]]
 body.patch(45,[.085,.088,.095],62,section.length-1,(u,v)=>{
   const [x,y,z]=skirtX(u),[a,b]=section[Math.round(v*(section.length-1))]
   return [s*(x+a),y+b,z]
 })
 const lip=[[-55,-9],[-15,-3],[8,-4],[17,-6],[22,-9],[22,-14],[17,-16],[-26,-19],[-52,-22]]
 body.patch(45,[.115,.118,.126],64,lip.length-1,(u,v)=>{
   const k=.037+.916*u
   const [x,y,z]=skirtX(k),[a,b]=lip[Math.round(v*(lip.length-1))]
   const f=Math.min(1,Math.sin(Math.PI*u)*3.9)**.66
   return [s*(x+a*f+mix(-17,5,f)),y+b*f-9,z]
 })
 const z0=edges[1],z1=edges[2]
 body.patch(RUBBER,ink,56,1,(u,v)=>{
   const [x,y,z]=skirtX(u)
   return [s*mix(514,x-12,v),y-37,z]
 })
 for(const [i,d] of [[z0,1],[z1,-1]]){
   body.solid(RUBBER,black,[s*809,139,i+d*10],[158,49,21],[0,0,0],4,2)
 }
}
function sideLight(body,glass,s){
 const shape=cubic([
   [0,872,549,-1784],[.16,887,552,-1749],[.35,897,555,-1710],
   [.6,909,558,-1659],[.82,918,560,-1615],[1,922,561,-1589]
 ])
 const fn=(u,v,d)=>{
   const p=shape(u)
   const f=Math.min(1,Math.sqrt(Math.max(0,1-(1-u)**10)))
   p[0]+=(-.5+2.7*(1-u))*v+.67+2*v*u**3
   p[1]+=(28+6*u)*v*f
   p[2]+=18*v*(1-u)**12+29*v*u**4
   return mirror(add(p,[.92,.17,-.41],d),s)
 }
 body.patch(BLACK,deep,28,5,(u,v)=>fn(u,v,1.5))
 body.patch(ALLOY,[.081,.089,.098],28,5,(u,v)=>fn(.06+.93*u,.1+.768*v,2.7))
 body.patch(METAL,[.243,.254,.266],28,3,(u,v)=>fn(.09+.852*u,.302+.28*v,3.8))
 body.patch(44,[.303,.314,.322],28,4,(u,v)=>fn(.124+.772*u,.312+.228*v,4.2),(u,v)=>[u*.13,v])
 glass.patch(LENS,trim,28,6,(u,v)=>fn(u,v,5+1.6*Math.sin(v*Math.PI)))
}
export function sidePanels(body,glass){
 for(const s of sides){
   sideSkin(body,glass,s)
   shutLines(body,s)
   sills(body,s)
   sideLight(body,glass,s)
   body.solid(RUBBER,ink,[s*731,129,-52],[194,21,1530],[0,0,0],8,2)
   for(let z=-745;z<=685;z+=178)body.shell(METAL,deep,[s*791,120,z],[s*791,116,z],7,6,8)
 }
 body.solid(CARBON,ink,[0,138,0],[1070,43,3380],[0,0,0],12,2)
 body.solid(BLACK,deep,[0,277,-1353],[1180,298,1110],[0,0,0],44,2)
 body.solid(BLACK,deep,[0,317,1350],[1110,339,1100],[0,0,0],36,2)
 body.solid(BLACK,ink,[0,145,-79],[1580,58,1520],[0,0,0],21,2)
}
