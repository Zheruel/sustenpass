import * as T from 'three'
import {Kit,tau,sides,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,HELMET,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project,upward,mm} from './kit.js'
import {print} from './legends.js'
import {arms} from './gloves.js'
import {belt} from './seats.js'
import {Spring} from '../spring.js'

const ivory=[.832,.845,.826],navy=[.143,.152,.174],marine=[.065,.249,.514]
function helmet(kit){
 // Integral helmet with a swept visor, gasket and side retainers.
 const profile=cubic([
   [-138,89,136,68],[-131,106,155,79],[-115,117,166,101],
   [-87,121,160,119],[-56,121,151,134],[-12,122,144,141],[35,122,143,141],
   [67,117,132,134],[85,109,120,125],[102,97,103,112],[121,71,82,89],
   [134,43,51,59],[139,21,28,30],[141,0,1,1]
 ])
 const at=(a,h,d=0)=>{
    const [w,f,b]=profile(h),c=Math.cos(a),r=Math.sin(a)
    const wrap=c>0?smooth(31,-35,h)*smooth(-149,-117,h):0
    return [r*(w+d+wrap*11*c),h+31*smooth(-64,-136,h)*(1-c)*.5,
        -c*(c>0?f+d:b+d)]
 }
 kit.patch(HELMET,ivory,61,44,(u,v)=>at(u*tau,-138+279*v))
 kit.patch(VINYL,deep,47,3,(u,v)=>at(u*tau,-137+v*15,2.1))
 kit.patch(TWILL,matte,39,2,(u,v)=>plus([0,-104,0],at(u*tau,-136,1),v))
 for(const s of sides){
    const sweep=t=>-1.42+3.86*t
    const cap=(u,v,h=0)=>{
      const a=s*sweep(u),q=86*Math.sin(a+.46)-2.+49*Math.sin(a*1.77)
      const y=clamp(q+v*(13+11*Math.cos(a)), -115,128)
      return at(a,y,h)
    }
    const detail=(u,v,h=0)=>{
      const a=(.28+u*2.85)*s
      return at(a,111-149*Math.pow(u,.74)+33*Math.sin(u*Math.PI)+v*(18+22*u),h)
    }
    kit.patch(HELMET,marine,41,5,(u,v)=>detail(u,v,1.42))
    kit.tube(HELMET,navy,times(48,u=>detail(u,.12,2.5)),2.35,6)
    kit.tube(HELMET,accent,times(48,u=>detail(u,-.201,1.5)),2.21,6)
    const support=[s*123,-37,6]
    kit.shell(VINYL,black,add(support,[-6*s,0,0]),add(support,[5*s,0,0]),17,16,19)
    kit.shell(SATIN,gunmetal,add(support,[4*s,0,0]),add(support,[7*s,0,0]),9,8,17)
    kit.shell(PIANO,black,add(support,[6*s,0,0]),add(support,[7.8*s,0,0]),4,4,6)
    const pivot=at(s*1.39,9,8)
    kit.shell(SATIN,gunmetal,pivot,add(pivot,[6*s,0,0]),15,15,23)
    kit.shell(VINYL,black,add(pivot,[4*s,0,0]),add(pivot,[8*s,0,0]),12,11,26)
    kit.shell(SATIN,steel,add(pivot,[8*s,0,0]),add(pivot,[10*s,0,0]),7,6,6)
 }
 const visor=(u,v,d=0)=>{
    const a=1.54*(2*u-1),t=smooth(1.16,1.62,Math.abs(a))
    const y=mix(-44+18*t,55-17*t,v)+3.5*Math.cos(a)
    return at(a,y,5.63+5.5*Math.cos(a)**2+Math.sin(v*Math.PI)*2.1+d)
 }
 kit.patch(PIANO,[.016,.031,.047],42,13,(u,v)=>visor(u,v))
 kit.patch(HELMET,black,42,3,(u,v)=>visor(u,.89+.114*v,1.37))
 for(const t of [0,1])kit.tube(VINYL,matte,times(48,u=>visor(u,t)),3.53,7)
 for(const u of [0,1])kit.tube(VINYL,black,times(12,v=>visor(u,v)),5.3,7)
 for(let i=0;i<5;i++){
    kit.tube(VINYL,black,times(16,u=>at((u-.5)*.49,-91-i*5.3,2)),1.78,5)
 }
 print(kit,'wheel',(x,y)=>at(-x/117,72+y,1.13),123,14.4,black,19)
}
function torso(kit){
 const f=cubic([
   [361,127,82,92],[414,157,94,97],[488,146,101,103],[589,141,98,128],[674,162,112,142],
   [771,184,124,165],[811,194,116,178],[845,172,111,189],[868,127,92,191],[883,76,77,187],[917,64,68,185]
 ])
 const at=(u,v,d=0)=>{
   const a=tau*u,y=361+556*v,[w,depth,z]=f(y)
   const [x,t]=rounded(u,2.35)
   const h=2.1*Math.sin(y*.121+3.71*Math.sin(a*3))+1.68*Math.cos(y*.11+7*a)
   return [-343+(w+d+h)*x,y,z+(depth+d+h)*t]
 }
 kit.patch(FABRIC,navy,40,49,(u,v)=>at(u,v))
 kit.patch(FABRIC,anthracite,40,5,(u,v)=>at(u,.898+v*.11,6.2))
 for(const s of sides){
   const q=s>0?.94:.56
   kit.patch(FABRIC,accent,8,35,(u,v)=>at(q+(u-.5)*.085,v*.74+.15,3.8))
   stitch(kit,light,times(45,u=>at(q+s*.046,.15+.74*u,5.24)),1.37,5.32)
   kit.ellipsoid(FABRIC,navy,[-343+180*s,802,180],[61,60,74],21,16)
   kit.ellipsoid(FABRIC,[.115,.126,.147],[-343+78*s,431,-107],[85,79,249],20,16)
   kit.ellipsoid(FABRIC,navy,[-343+85*s,441,-315],[71,70,97],18,12)
   const shin=s<0?[-487,268,-503]:[-246,269,-529]
   kit.tube(FABRIC,navy,edgePath([shin,[-343+93*s,377,-397],[-343+85*s,443,-323]],14),t=>45+14*Math.sin(Math.PI*t),15)
   kit.solid(VINYL,black,add(shin,[0,12,-57]),[93,94,163],[.38,0,s*.061],39,3)
 }
 kit.tube(VINYL,deep,times(44,u=>at(.75,u,2.6)),4.6,6)
 belt(kit,u=>{
    const f=cubic([[0,-581,1011,512],[.14,-518,929,246],[.22,-485,859,102],
      [.43,-402,737,30],[.66,-299,603,8],[.87,-209,488,-5],[1,-161,416,83]])
    return f(u)
 },u=>[.816,.56,-.119],47.2)
 belt(kit,u=>bezier([-557,434,74],[-485,499,-93],[-271,465,-92],[-163,416,79],u),u=>[0,.998,.06],45)
}
export function driver(parent,mat){
 const root=group(parent,'driver')
 const make=fn=>()=>{const kit=new Kit();fn(kit);return kit}
 const person=attach(make(torso),root,mat,'suit')
 const lid=attach(make(helmet),root,mat,'helmet')
 const grip=arms(root,mat)
 // Chest and head follow the car late: the chest is strapped in, the helmet
 // sits on a neck and overshoots.
 const chest={x:new Spring(3.2,.7),z:new Spring(3.4,.7)},neck={x:new Spring(2.1,.48),z:new Spring(2.4,.5),y:new Spring(3.1,.35),turn:new Spring(1.5,.9)}
 let then=NaN
 return (angle,c,view)=>{
   const gone=c.time-then,fresh=!(gone>-.05&&gone<.25),dt=Math.max(0,gone);then=c.time
   const side=clamp(c.ay,-14,14),push=clamp(c.ax,-14,10),bob=c.bob||0,look=clamp(-c.r*.36-(c.steer||0)*.35,-.6,.6)
   if(fresh){chest.x.set(side);chest.z.set(push);neck.x.set(side);neck.z.set(push);neck.y.set(bob);neck.turn.set(look)}
   const step=fresh?0:dt,cx=chest.x.to(side,step),cz=chest.z.to(push,step),hx=neck.x.to(side,step),hz=neck.z.to(push,step)
   const nod=clamp(neck.y.to(bob,step)-bob,-.02,.02),gaze=neck.turn.to(look,step)
   root.visible=view!==1
   person.visible=lid.visible=view===0
   person.position.set(-.00062*cx,.00053*cz+nod*.35,.00150*cz)
   person.rotation.z=.0013*cx
   // A driver leans the head into the bend, against what pulls it out.
   lid.position.set(-.343-.0036*hx,1.033-.003*(c.rough||0)+nod,.208+.0026*hz)
   lid.rotation.set(-.068+hz*.0062+nod*2.2,gaze,hx*.0085-gaze*.10,'YXZ')
   grip(angle,c)
 }
}

