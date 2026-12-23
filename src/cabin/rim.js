import * as T from 'three'
import {Kit,tau,sides,plus,canvasTexture,sticker,decal} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {crestMap} from '../coach/identity.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project} from './kit.js'
import {print} from './legends.js'

export const hub=[-343,785,-295],columnAngle=-.173
const trim=[.234,.241,.248],satin=[.435,.441,.453]
const mul=(a,x)=>mult(a,x)
const circle=(x,y)=>(a,b,z)=>[x+a,y+b,z]
// 360 mm outside diameter. The upper and lower bows are thinner than the
// sculpted 9 and 3 grips, which in turn are shallower at the spoke join.
export function grip(theta,alpha,dr=0){
  const u=Math.sin(theta),v=Math.cos(theta),p=Math.abs(theta%tau),c=Math.cos(alpha),s=Math.sin(alpha)
  const thumb=Math.exp(-((v-.393)**2)/.0135)
  const bulge=3.58*Math.exp(-((v-.194)**2)/.23)
  const q=1.-Math.abs(v),rad=164.6-1.42*q-1.73*bulge-.22*thumb
  const tess=t=>Math.sign(t)*Math.pow(Math.abs(t),.92)
  const lip=Math.max(0,-c)**2
  const thickness=15.46+bulge*1.159+1.031*q+6.66*thumb*lip+dr
  const r=rad+thickness*tess(c)
  let z=(18.13+bulge*.99+1.92*q+dr)*tess(s)+1.55*u*u+2.42*lip*thumb
  z+=2.*Math.cos(theta*45.)*smooth(.52,.9,v)*Math.max(0.,-s)**3.6
  return [r*u,r*v,z]
}
function ring(kit){
 const face=[.233,.235,.243]
 kit.patch(SUEDE,face,188,30,(u,v)=>grip(tau*u,tau*v))
 const stitchLine=(t,a,dr)=>grip(t,a,dr)
 for(const s of sides){
    for(const [a,b]of [[.019,1.19],[1.68,2.966]]){
       const seam=(off,h=.27)=>times(78,u=>stitchLine(s*mix(a,b,u),Math.PI+off,h))
       kit.tube(SUEDE,black,seam(0,.35),.97,5)
       stitch(kit,[.107,.229,.428],seam(.116,.47),.475,3.8)
       stitch(kit,[.185,.345,.57],seam(-.124,.38),.49,3.8)
       for(let j=0;j<39;j++){
         const q=(j+.06)/39,theta=s*mix(a,b,q)
         const start=stitchLine(theta,Math.PI+.127,.82),end=stitchLine(theta+.012*s,Math.PI-.118,.82)
         kit.tube(THREAD,[.138,.254,.43],[start,end],.324,3)
       }
    }
    for(const a of [.014,.802,2.155]){
       const t=a===.014?u=>a:u=>a+.043*Math.cos(u*tau)
       kit.tube(SUEDE,matte,times(36,u=>grip(s*t(u),u*tau,.23)),.702,5,true)
       kit.tube(SUEDE,[.286,.283,.292],times(36,u=>grip(s*(t(u)+.0065),u*tau,.23)),.509,5,true)
    }
 }
 kit.patch(SUEDE,[.17,.169,.176],6,28,(u,v)=>grip((u-.5)*.0262,tau*v,.75))
}
function frame(kit,s){
 const p=(x,y,z)=>[x*s,y,z]
 // A load-bearing lower dish and a bright folded lip. The front surround
 // is a recessed aperture with a compound slope, echoing the wheel centre.
 const outline=[[37,47,10],[69,43,9],[134,36,9],[151,16,6],[154,-9,10],[117,-15,2],[49,-25,7],[37,-11,6]]
 const lip=[[49,34,6],[121,30,9],[129,27,6],[140,4,8],[138,-7,7],[51,-16,3]]
 const throat=[[50,30,5],[121,26,6],[126,23,4],[134,4,5],[132,-3,4],[51,-11,3]]
 const depth=x=>-.098*(x-49)
 const face=(x,y,z)=>p(x,y,z+22+depth(x))
 const bezel=fillets(lip,4),inside=fillets(throat,4)
 const cover=(x,y,z)=>p(x,y,z+7+depth(x))
 emboss(kit,VINYL,black,outline,cover,-32,1.7)
 // The bright upper lip is a folded stamping tapering into the boss.
 const top=linePatch([
   [0,[32,51,-11],[37,45,9],[42,37,23],[42,34,24],[42,30,20]],
   [1,[72,43,-14],[74,39,7],[75,35,19],[75,33,19.5],[75,29,17]],
   [2,[111,36,-13],[111,34,4],[110,32,15],[110,30,15.2],[110,27,13]],
   [3,[129,33,-11],[128,32,2],[125,29,14],[125,27,14.4],[125,26,12]],
   [4,[138,23,-12],[136,22,4],[132,20,13],[132,18,14],[132,16,11]]
 ])
 kit.patch(SATIN,satin,19,10,(u,v)=>mirror(top(4*u,4*v),s))
 emboss(kit,PIANO,deep,[[37,35,3],[131,32,8],[147,18,8],[148,-9,6],[45,-21,5]],(x,y,z)=>face(x,y,-4+z),-14,.75)
 border(kit,MX,matte,face,bezel,inside,0,-.7)
 rim(kit,SATIN,gunmetal,face,bezel,.72,-.05,6)
 rim(kit,PIANO,deep,face,inside,1.081,-.24,6)
 // Raised bifurcated switch-packs. Paddles and rollers remain independent.
 const local=(x,y,z)=>face(x,y,z-1.9)
 const smoothSteel=[.298,.313,.337]
 emboss(kit,BUTTON,matte,[[49,27,2],[84,25,2],[84,-6,2],[50,-8,2]],local,-9,.76)
 const cap=[[81,23.5,2],[121,22.3,4],[127,6,3],[126,.7,3],[80,-4,2]]
 emboss(kit,BUTTON,trim,cap,local,-7,.83)
 const cuts=[[[80,10],[94,10]],[[104,15],[104,23]],[[104,-2],[104,6]],[[74,-6],[74,25]]]
 for(const path of cuts)kit.tube(PIANO,deep,path.map(([x,y])=>local(x,y,.76)),.54,4)
 const slider=pos=>local(103+pos,10.6,1.1)
 kit.solid(VINYL,deep,slider(0),[19.3,14.2,5.7],[0,s*.088,0],2.65,2)
 const a=slider(-7.3),b=slider(7.3)
 a[2]+=2.8;b[2]+=2.8
 kit.shell(KNURLED,[.264,.273,.282],a,b,5.7,5.7,22)
 for(let j=0;j<9;j++){
    const v=j/8
    kit.shell(MX,black,plus(a,b,v),plus(a,b,v+.029),5.81,5.81,15,false)
 }
 print(kit,s>0?'right':'left',(x,y,z)=>local(101+s*x,10+y,1.37),43,18.21,warm)
}
function hubCap(kit){
  const at=(x,y,z)=>[x,y,z]
  revolve(kit,VINYL,black,[[.3,-77],[42,-71],[51,-63],[59,-52],[62,-25],[61,-9],[59,18],[62,29],[.3,28]],at,66)
  revolve(kit,SATIN,satin,[[56,32],[61,22],[64,14],[64,-14],[62,-16]],at,70)
  revolve(kit,VINYL,deep,[[60,23],[63,22],[64,19],[64,13],[63,13]],at,70)
  revolve(kit,HIDE,[.168,.171,.189],[[42,47],[49,47.5],[53,46.6],[57,44.1],[60,40],[61.5,34],[62,28],[62,23],[57,19]],at,80)
  revolve(kit,PIANO,deep,[[42,46.9],[44.5,49],[45,48.4],[45.5,47.8],[45.5,44]],at,75)
  revolve(kit,SATIN,gunmetal,[[40,48],[41.8,49.34],[43.9,49.37],[44.5,48.82],[45,47]],at,85)
  revolve(kit,HIDE,[.157,.159,.178],[[.02,52.3],[15,52.21],[24,51.83],[32,51.12],[38,50.43],[40,49.75],[40.6,48.34],[40,46.7],[35,43]],at,84)
  const plate=fillets([[-15.72,22,2],[0,23,1],[15.71,22,2],[14,2,7],[11,-8,6],[0,-17,1],[-11,-8,6],[-14,2,4]],4)
  mould(kit,SATIN,[.53,.39,.2],plate,(x,y,z)=>[x,y,52.4+z],-2,[],.49)
  print(kit,'airbag',rearward([0,-27,52.15]),22,4.52,black)
  print(kit,'airbag',rearward([0,-26.57,52.04]),22,4.52,[.263,.268,.275])
  for(const s of sides){
    const q=(x,y,z)=>[s*(28+x),y+z,52.42-.101*x]
    print(kit,'horn',q,9.3,5.21,black)
  }
}
function lower(kit){
  const lathe=linePatch([
   [0,[0,-46,6],[20,-46,8],[35,-46,10],[40,-46,2],[34,-46,-22],[0,-49,-27]],
   [1,[0,-75,-17],[19,-75,-17],[32,-75,2],[33,-75,-2],[28,-75,-28],[0,-75,-31]],
   [2,[0,-119,-23],[16,-119,-23],[23,-119,4],[24,-119,-3],[21,-119,-27],[0,-119,-29]],
   [3,[0,-155,14],[14,-155,17],[17,-154,17],[19,-154,8],[15,-149,-17],[0,-149,-20]]
  ])
  for(const s of sides){
     const at=(u,v)=>mirror(lathe(3*v,u*5),s)
     kit.patch(VINYL,black,17,20,at)
     kit.patch(SATIN,satin,7,23,(u,v)=>add(at(.368+.078*u,.985*v),[0,0,.92]))
     kit.tube(SATIN,satin,times(28,u=>add(at(.424,.96*u),[0,0,.5])),1.04,6)
  }
  kit.shell(VINYL,black,[59,-41,-13],[92,-52,-13],12,16,26)
  const at=(x,y,z)=>[87+x,-54+y,z]
  revolve(kit,KNURLED,matte,[[8,-23],[13,-19],[14.5,-11],[15,9],[15,14],[14,16],[12,16],[.01,16]],at,43)
  revolve(kit,SATIN,satin,[[13.2,16],[14.3,16],[14.7,15.4],[14.7,14]],at,42)
  revolve(kit,BUTTON,black,[[.2,18.7],[5.3,18.3],[6.5,17.4],[6.5,15],[.1,14.4]],at,39)
  print(kit,'mode',rearward([87,-54,16.56]),28,28,silver)
}
function paddle(s){
 const kit=new Kit()
 const at=(x,y,z)=>[s*x,y,-41.8+z-.132*y+.054*(x-108)]
 emboss(kit,SATIN,satin,[[68,3,7],[89,13,5],[102,56,6],[118,55.6,5],[117,30,3],[106,11,4],
   [119,-7,4],[106,-15,4],[95,-6,4],[81,-7,5]],at,-5.7,1.07,5)
 print(kit,s===1?'plus':'minus',(x,y)=>at(109.8+x,47+y,1.39),10,10,deep)
 kit.shell(VINYL,matte,at(46,8,-17),at(91,11,-7),20,7.3,14)
 return kit
}
export function stalks(kit){
 const p=project(hub,[columnAngle,0,0])
 const at=(x,y,z)=>p(x,y,z-123)
 const m=kit.p.length
 kit.shell(VINYL,black,[0,-13,-131],[0,0,72],49,46,38)
 kit.solid(VINYL,matte,[0,-44,-63],[163,119,189],[0,0,0],32,3)
 for(const s of sides){
   kit.shell(VINYL,matte,[s*44,-13,0],[s*101,-2,-10],16,11,14)
   kit.solid(BUTTON,black,[s*119,2,-14],[68,23,32],[.052,0,.09*s],8,3)
   kit.tube(SATIN,satin,edgePath([[s*90,10,-4],[s*141,13,-4],[s*151,13,-11]],9),1.2,5)
   print(kit,s>0?'wiper':'head',rearward([s*125,2.8,2.61]),39,9.4,silver)
 }
 kit.shell(VINYL,matte,[-34,-38,3],[-85,-47,6],11,9,13)
 kit.solid(MX,gunmetal,[-106,-48,5],[79,24,29],[.006,.03,0],6.1,2)
 kit.solid(PIANO,deep,[-107,-49,20],[71,19,3],[0,0,0],1.3,2)
 print(kit,'cruise',rearward([-111,-48,22]),52,16,silver)
 transform(kit,m,at)
}
export function steering(root,material){
 const pivot=group(root,'column',hub,[columnAngle,0,0])
 const wheel=group(pivot,'steering')
 if(typeof document!=='undefined'){
   const foil=sticker(crestMap())
   foil.color.setRGB(.659,.65,.622)
   decal(wheel,foil,.0324,.0393,[0,.0029,.05347],[0,0,0])
 }
 attach(()=>{
   const kit=new Kit()
   ring(kit)
   for(const s of sides)frame(kit,s)
   lower(kit);hubCap(kit)
   return kit
 },wheel,material,'wheel')
 const paddles=sides.map(s=>attach(()=>paddle(s),wheel,material,s>0?'up':'down'))
 let gear=-1,side=0,pull=0,last=0
 return {wheel,pivot,turn(car){
   const ratio=mix(14.2,11.2,smooth(.025,.43,Math.abs(car.steer)))
   const vibration=(car.rough||0)*(.005*Math.sin(car.travel*2.7)+.0036*Math.sin(car.travel*4.29))||0
   const angle=-car.steer*ratio+vibration
   wheel.rotation.z=angle
   if(gear!==car.gear){
     if(gear>=0){side=gear>car.gear?0:1;pull=1}
     gear=car.gear
   }
   pull=Math.max(0,pull-Math.abs(car.time-last)*5.35);last=car.time
   for(let j=0;j<2;j++)paddles[j].position.z=side===j?.009*Math.sin(pull*Math.PI):0
   return {angle,shift:(side?1:-1)*Math.sin(pull*Math.PI)}
 }}
}

