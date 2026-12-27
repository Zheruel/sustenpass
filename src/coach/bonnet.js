import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,shut,trim,seam,rounded,edgePath,ribbon} from './curves.js'
import {frontJoint,frontAxle,cowl,belt} from './sections.js'

const crown=cubic([[-2190,524],[-2142,563],[-2070,598],[-1930,648],[-1760,703],
 [-1510,780],[-1296,835],[-1150,869],[-1082,885]])
const ca=-2131,cb=-2085,ua=.27,ub=.908
export function bonnet(u,q){
 const f=(q-frontJoint)/(cowl-frontJoint)
 const [b,h]=belt(q)
 const rib=110+59*(1-(1-f)**1.39)
 const t=Math.abs(u),a=t+t*(1-t)*(rib/b/ua-1)/(1-ua)
 const z=q-(25+367*f**2.48)*(1-a*a)-34*smooth(.7,1,f)*smooth(.67,1,a)
 const x=b*a,c=crown(mix(q-25,z,smooth(.0,.11,f)))[0]
 const ridge=smooth(ca-10,cb,q)
 const d=x-rib
 // Centre channel with twin creases, milled into the warm side of each
 // radiator exit. Each crease dies into the shut line ahead of the duct.
 const edge=6.9*smooth(-9,2,d)*smooth(47,-5,d)
 const valley=-15.3*smooth(0,-11,d)*smooth(.26,.83,f)
 const outer=6.9*smooth(.28,.155,Math.abs(a-.842))*smooth(.24,.69,f)
 const y=mix(c,h,a*a)-14.8*Math.sin(a*Math.PI)**2*smooth(.02,.35,f)*smooth(1,.76,f)+
   (edge+valley-outer*smooth(.999,.846,a))*ridge*smooth(ca+16,cb+90,q)
 return [Math.sign(u)*x,y-6.4*smooth(.74,1,f)*smooth(.69,.999,a),z]
}
export const hoodLip=(u)=>bonnet(u,frontJoint)
export const hoodBack=(u)=>bonnet(u,cowl)

function vent(body,s){
 const v0=(u,v)=>bonnet(s*mix(ua,ub,u),mix(ca,cb,v))
 const hole=(u,v,d=0)=>{
   const p=v0(u,v)
   return add(p,[0,-.965,.267],d)
 }
 // A lightly radiused rubber surround, leading into a pressed return and
 // a separate screen. Keep the four corners square on the outer row so
 // all boundary samples line up with the bonnet section. It starts well
 // under the bonnet, or a low camera looks past the edge to the ground.
 const contour=(u,v,r)=>{
   let a=(u-.5)*250,b=(v-.5)*75
   const x=clamp(a,-125+r,125-r),y=clamp(b,-37.5+r,37.5-r)
   const [dx,dy]=normalize([a-x,b-y,0])
   a=x+r*dx;b=y+r*dy
   return [.5+a/250,.5+b/75]
 }
 const outer=times(20,u=>[u,0]).concat(times(8,u=>[1,u]).slice(1),times(20,u=>[1-u,1]).slice(1),times(8,u=>[0,1-u]).slice(1))
 const at=(u,off,r,h)=>{
   const [x,y]=outer[Math.round(u*56)],p=contour(x,y,r)
   return hole(.5+(p[0]-.5)*(1-off/125),.5+(p[1]-.5)*(1-off/37.5),h)
 }
 for(const [a,b,k,c] of [
  [[-6,.01,.55],[.75,11,.12],PAINT,blue],[[.75,11,.12],[2.5,13,1.3],PAINT,blue],
  [[2.5,13,1.3],[2.65,13,8],PAINT,blue],[[2.6,13,3.8],[5.3,14,2.1],BLACK,ink],
  [[5.3,14,2.1],[8,15,3.6],BLACK,black],[[8,15,3.6],[10,17,10],ALLOY,trim],
  [[10,17,10],[.2,15,16],BLACK,ink]
 ]){
   body.patch(k,c,56,1,(u,v)=>at(u,...(v?b:a)))
 }
 body.patch(GRILL,[.109,.117,.127],22,6,(u,v)=>hole(u,v,8.5),(u,v)=>[u*23,v*6])
 body.patch(BLACK,deep,12,4,(u,v)=>hole(u,v,42))
}
export function frontDeck(body){
 for(const s of sides){
   for(const [q0,q1,v]of [[frontJoint,ca,3],[ca,cb,8],[cb,frontAxle,35],[frontAxle,cowl,31]]){
     for(const [a,b,n] of [[0,ua-.02,7],[ua-.02,ua,3],[ua,ua+.03,3],[ua+.03,ub,17],[ub,1,6]]){
       if(q0===ca&&a>=ua&&b<=ub)continue
       body.patch(PAINT,blue,n,v,(u,t)=>bonnet(s*mix(a,b,u),mix(q0,q1,t)))
     }
   }
   vent(body,s)
   const joint=times(82,u=>add(bonnet(s,mix(frontJoint,cowl,u)),[0,.39,0]))
   body.tube(RUBBER,shut,joint,1.52,8)
   body.patch(PAINT,blue,82,3,(u,v)=>{
     const q=mix(frontJoint,cowl,u)
     return add(plus(bonnet(s,q),mirror(belt(q),s),v),[s*v*.71,-1.45*Math.sin(Math.PI*v),0])
   })
   body.patch(BLACK,deep,82,1,(u,v)=>add(joint[Math.round(u*82)],[0,-9,0],v))
   body.tube(BLACK,shut,times(44,u=>add(hoodLip(u*s),[0,.59,-.44])),1.54,6)
   body.tube(RUBBER,deep,times(42,u=>add(hoodBack(u*s),[0,-4,0])),5.25,8)
 }
}
