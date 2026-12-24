import * as T from 'three'
import {Batch,obox,mult,add,rand} from './graphics.js'
import {beam,encode} from './joinery.js'
import {cafe} from './cafe.js'

const iron=[.163,.172,.177],steel=[.506,.527,.544],nickel=[.669,.678,.681]
const mortar=[.298,.287,.253]
const granite=[.554,.538,.505]
export const deck=-.577
const left=11.081,right=25.33,front=-11.674,back=6.246
const stairLeft=17.411,stairRight=20.457,going=.328,count=14

export function stairProfile(frame,land){
 const foot=front-going*count
 const base=frame.at(0,0,0)[1]
 const height=u=>{
  const [x,,z]=frame.at(u,0,foot)
  return land(x,z)-base
 }
 const start=Math.min(height(stairLeft),height(stairRight))-.012
 const rise=(deck-start)/count
 return {foot,start,rise,count,stairLeft,stairRight,left,right,front,back}
}

// A continuous boundary round the stepped terrace, including the cheeks
// of the stairs. The bays in front remain open all the way to the kerb.
export function terraceEdges(frame,land){
 const {at}=frame,{foot}=stairProfile(frame,land)
 const outline=[[left,front],[stairLeft,front],[stairLeft,foot],[stairRight,foot],
  [stairRight,front],[right,front],[right,back],[15.4,back]]
 const marks=[]
 for(let i=1;i<outline.length;i++){
  const [x0,z0]=outline[i-1],[x1,z1]=outline[i]
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.374)
  for(let j=0;j<n;j++){
   const k=(j+.5)/n
   const [x,top,z]=at(x0+(x1-x0)*k,deck+.71,z0+(z1-z0)*k)
   marks.push([x,z,.219,Math.max(.7,top-land(x,z))])
  }
 }
 return marks
}

// Contact under the cast iron feet and along the inside faces of the wall.
// The solar shadow still comes from the same furniture as the visible mesh.
export function terraceShade(){
 const w=512,h=640,pixels=new Uint8Array(w*h*2).fill(255)
 const map=new T.DataTexture(pixels,w,h,T.RGFormat)
 map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.needsUpdate=true
 // The two restaurants share a sampler, each with its own local bounds.
 function brush(channel,x0,z0,x1,z1){
  const sx=w/(x1-x0),sz=h/(z1-z0)
  return (x,z,rx,rz,strength)=>{
   const u=(x-x0)*sx-.5,v=(z-z0)*sz-.5,a=rx*sx,c=rz*sz
   for(let j=Math.max(0,Math.floor(v-c));j<=Math.min(h-1,v+c);j++)
    for(let i=Math.max(0,Math.floor(u-a));i<=Math.min(w-1,u+a);i++){
     const r=Math.max(0,1-((u-i)/a)**2-((v-j)/c)**2),k=2*(i+j*w)+channel
     pixels[k]=Math.round(pixels[k]*(1-strength*r*r))
    }
  }
 }
 const dab=brush(0,left,front,right,back)
 for(let x=left;x<right+.25;x+=.24){
  if(x<stairLeft||x>stairRight)dab(x,front+.18,.35,.72,.477)
  dab(x,back-.18,.35,x<15.5?1.31:.72,.47)
 }
 for(let z=front;z<back+.25;z+=.24){
  dab(left+.052,z,1.61,.38,.55)
  dab(right-.18,z,.72,.38,.47)
 }
 return {map,dab,brush}
}

export function restaurantTerrace(stage,b,f,frame,dab){
 const {at,across,inward}=frame
 const land=(x,z)=>stage.world.land(x,z)
 const {foot,start,rise}=stairProfile(frame,land)
 const rng=rand(90413)
 const solid=batch=>(c,x,y,z,w,h,d)=>obox(batch,at(x,y,z),mult(across,w/2),[0,h/2,0],mult(inward,d/2),c)
 const box=solid(b),trim=solid(f)
 const rail=(a,d,w,col,batch=f)=>beam(batch,at(...a),at(...d),w,w,encode(18,col))
 for(const [x,z,r,h] of terraceEdges(frame,land))stage.world.mark(x,z,r,'house',h)
 const mat=encode(15,[.452,.433,.404]),footprint=new Batch()
 function surface(x0,x1,y,z0,z1){
  const corners=[at(x0,y,z0),at(x1,y,z0),at(x1,y,z1),at(x0,y,z1)]
  b.quad(...corners,mat)
  footprint.quad(...corners)
 }
 surface(left,right,deck,front,back)
 footprint.quad(at(stairLeft,deck,foot),at(stairRight,deck,foot),at(stairRight,deck,front),at(stairLeft,deck,front))
 stage.meadow.exclude(footprint.geom())

 function wall(x0,x1,z0,z1,bottom){
  // Mortared rubble, a staggered face and broad separate coping stones.
  const length=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/length,dz=(z1-z0)/length
  const segment=(batch,u,v,y,h,d,t,c)=>{
   const m=(u+v)/2
   const p=(u,y,t)=>at(x0+dx*u+dz*t,y,z0+dz*u-dx*t)
   const a=p(u,y,t),q=p(v,y,t),r=p(m,y,t+d*.5),o=p(m,y,t)
   obox(batch,o,mult(add(q,a,-1),.5),[0,h*.5,0],add(r,o,-1),c)
  }
  const cap=deck+.28
  segment(b,0,length,.5*(cap+bottom),cap-bottom,.44,-.149,mortar)
  for(let y=cap;y>bottom;){
   const h=.172+rng()*.108
   for(let u=0;u<length-.022;){
    let v=u+.247+rng()*.432
    if(v>length-.231)v=length
    const off=rng()*.048
    segment(b,u+.005,v-.005,y-h*.5,h-.013,.227,off,encode(16,mult(granite,.761+.36*rng())))
    u=v
   }
   y-=h
  }
  const n=Math.ceil(length/.959)
  for(let i=0;i<n;i++)segment(b,i*length/n+.004,(i+1)*length/n-.004,cap+.047,.098,.584,-.082,encode(16,mult(granite,1.061+.101*rng())))
 }
 wall(left,stairLeft,front,front,-3.277)
 wall(stairRight,right,front,front,-3.41)
 wall(right,right,front,back,-2.433)
 wall(right,15.46,back,back,-1.62)
 // The left parapet, rendered on both the street side and the return.
 // The lower courses remain exposed above the sloping car park.
 const last=16.48,span=last-left,midpoint=(last+left)*.5
 box(encode(23,[.782,.771,.723]),midpoint,deck-.466,front-.115,span,1.438,.153)
 trim(encode(16,granite),midpoint,deck-1.189,front-.106,span+.036,.074,.221)
 box(encode(23,[.772,.751,.704]),left+.064,deck-1.024,front+.129,.18,2.528,.622)
 // The sidewalk drops nearly two and a half metres here. Let the bottom
 // riser enter the actual pavement instead of hovering over the camber.
 const width=stairRight-stairLeft,mid=.5*(stairLeft+stairRight)
 for(let i=1;i<=count;i++){
  const z=foot+(i-.5)*going,y=start+rise*i
  const slab=encode(16,mult(granite,.868+.193*rng()))
  box(slab,mid,y-.159,z,width,.318,going+.002)
  trim(encode(16,mult(granite,1.14)),mid,y-.029,z-.5*going,width+.014,.058,.081)
  trim(mortar,mid,y-.068,z-.5*going-.005,width,.013,.024)
 }
 for(const [x,sign] of [[stairLeft,-1],[stairRight,1]]){
  const side=x+.131*sign
  for(let i=0;i<count;i++){
   const z=foot+i*going,top=start+rise*(i+1)+.221
   box(encode(16,granite),side,(top+start)*.5,z+.5*going,.268,top-start,going+.001)
  }
  const high=deck+.972,low=start+.972
  const y=z=>low+(high-low)*(z-foot)/(front-foot)
  const a=[side,low,foot],d=[side,high,front]
  rail(a,d,.049,nickel,b)
  rail([side,low,foot-.212],a,.049,nickel)
  rail(d,[side,high,front+.506],.049,nickel)
  for(const z of [foot+.08,foot+going*5,foot+going*9,front-.087]){
   rail([side,y(z)-.786,z],[side,y(z),z],.042,steel,b)
   trim(encode(18,iron),side,y(z)-.721,z,.097,.043,.105)
  }
  rail([side,low-.391,foot],[side,high-.391,front],.026,steel)
 }
 cafe(b,f,frame,deck,dab)
 rockGarden(stage,b,at,land)
}

// The moraine rises quite abruptly to the right of the stairs. Seat the
// boulders on the actual bank and grow low tussocks between the stones.
function rockGarden(stage,b,at,land){
 const rng=rand(54371),tau=2*Math.PI
 const stones=stage.rockeries??=[]
 const group=[]
 stones.push(group)
 for(let i=0;i<337;i++){
  const u=21.269+7.396*rng()
  const a=.723+(u-21.269)*.385
  const v=front-.281-rng()*3.05-a*.65
  const [x,,z]=at(u,0,v),y=land(x,z)
  if(i<107){
   const size=i<29?.49+.688*rng():.113+.294*rng()
   group.push([x,y,z,size])
   if(size>.593)stage.world.mark(x,z,size*.49,'rock',size*.583)
  }else{
   const h=.143+.29*rng()
   const green=[.258+.123*rng(),.312+.104*rng(),.122+.141*rng()]
   for(let j=0;j<21;j++){
    const theta=rng()*tau,c=Math.cos(theta),s=Math.sin(theta)
    const d=.057+rng()*.151,run=d+.396*h*rng()
    const point=(r,w,t)=>[x+r*c-s*w,y+t,z+r*s+c*w]
    const k=h*(.573+.595*rng()),w=.018+rng()*.026
    const foot=point(d*.621,0,-.116)
    const a=point(d,w,k*.479),q=point(d,-w,k*.44)
    const tip=point(run,0,k)
    const leaf=encode(22,mult(green,.712+.472*rng()))
    b.tri(foot,a,q,leaf,[[.5,0],[0,.58],[1,.58]])
    b.tri(q,a,tip,leaf,[[1,.58],[0,.58],[.5,1]])
   }
  }
 }
}
