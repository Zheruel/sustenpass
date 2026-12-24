import {clamp,smooth} from './route.js'

// Distances from painted pavement edge. The physics solver uses the same
// plough line, broken rock toe and run ends as the road builder.
export function hash(i){
 let x=Math.imul(i^0x79a47,1597334677)
 x=Math.imul(x^(x>>>16),2246822519)
 return ((x^(x>>>13))>>>0)/4294967296
}
export function ridge(x){
 const i=Math.floor(x),w=x-i
 return hash(i)+(hash(i+1)-hash(i))*w*w*(3-2*w)
}
export function clearance(s,side,snow){
 const t=s+side*259.3
 return snow?.307+.226*ridge(t*.138)+.083*ridge(t*.83)+.044*ridge(t*3.1)
            :.355+.221*ridge(t*.296)+.121*ridge(t*.86)
}
export function boundary(road,s,side){
 const j=side<0?10:12
 const i=clamp(Math.floor(s),0,road.end-1)
 const kind=road.data[14*i+j]
 const openings=road.openings?.[side>0?1:0]
 if(kind!==7&&openings?.[i]>.24)return 0
 return kind
}
export const crossings=[384,491]
// Top of a kerbstone at a whole-metre road section. Keep the dropped kerbs
// at driveways and the two zebra crossings common to rendering and tyres.
export function kerbLevel(road,s,side){
 const distance=Math.min(Math.abs(s-crossings[0]),Math.abs(s-crossings[1]))
 const mouth=road.openings?.[side>0?1:0]?.[s]||0
 return .105-.084*Math.max(mouth,smooth(3.2,1.92,distance))
}
export function run(road,s,side,kind,span){
 const i=Math.floor(s)
 // A cut against retaining masonry continues to its wing wall.
 const connected=j=>{
   const neighbor=boundary(road,j,side)
   return neighbor===kind||(kind===4&&neighbor===3)
 }
 let back=span,front=span
 for(let k=1;k<=span;k++){
   if(i-k<0||!connected(i-k)){back=k-1+s-i;break}
 }
 for(let k=1;k<=span;k++){
   if(i+k>=road.end||!connected(i+k)){front=k-s+i;break}
 }
 return smooth(0,span,Math.min(back,front))
}
export const bridgePipes=[.302,.516,.73,.943]
// The Bernese ramp has linked rounded stones below Feldmoos and
// closer, free-standing split granite markers on the high pass.
export const linkedGuide=(s,side)=>s>=5780&&s<6053||s>=6232&&s<6387||side<0&&s>=6924&&s<7082
export const railOnBridge=(road,s)=>!!road.data[Math.floor(s)*14+9]
export function guideAt(road,s,side){
 if(s<0||s>=road.end||boundary(road,s,side)!==8)return false
 const spacing=road.data[s*14+1]<1630?4:3
 const before=boundary(road,s-1,side)!==8,after=boundary(road,s+1,side)!==8
 return before||after||s%spacing===0&&boundary(road,s-2,side)===8&&boundary(road,s+2,side)===8
}

export function roadGap(road,s,side,radius,kind){
 if(kind===4||kind===5){
   const snow=kind===5
   const taper=run(road,s,side,kind,snow?4:3)
   if(taper<(snow?.093:.027))return 1.12
   return clearance(s,side,snow)+(1-taper)*.37
 }
 if(kind===8){
   if(linkedGuide(s,side))return .39
   let gap=1.233
   for(let i=Math.floor(s)-1;i<=Math.ceil(s)+1;i++){
     if(!guideAt(road,i,side))continue
     const d=Math.abs(s-i),r=radius+.165
     if(d<r)gap=Math.min(gap,.513+radius-Math.sqrt(r*r-d*d))
   }
   return gap
 }
 if(kind===1){
   const ramp=run(road,s,side,kind,4)
   return ramp<.24?1.12:.393+.303*(1-ramp)
 }
 return [1.233,.393,.445,.445,.42,.45,.45,.1,1.233][kind]
}

