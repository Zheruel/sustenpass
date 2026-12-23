import {Kit,tau,sides,plus,MIRROR} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project,upward} from './kit.js'
import {print} from './legends.js'
import {canopy,sidePane,roofStrip} from '../coach/roof.js'

const seamColour=[.095,.341,.647],piping=[.072,.262,.523]
const wrap=[.184,.184,.198],dark=[.093,.092,.102]
function door(kit,s){
 const p=(x,y,z)=>[x*s,y,z],m=a=>mirror(a,s)
 const low=(z,k)=>{
   const q=sidePane(z,0),x=q[0],y=q[1],a=10*Math.cos(z*.004)
   const profile=[
     [x+1,y-18],[x-8,y-5],[x-24,y-5.3],[x-33,y-7.9],[x-44,y-14.2],[x-45,y-22],
     [x-46,y-32],[x-43,y-41],[x-38,y-69],[694+a,738],[704+a,710],[698+a,657],
     [721+a,585],[722+a,398],[677+a,350],[659+a,297],[665+a,259],[704+a,226],[739+a,184],[793,176]
   ]
   const [w,h]=profile[k]
   return p(w,h,z)
 }
 const zz=u=>mix(-597,461,u)
 const strip=(a,b,k,c)=>kit.patch(k,c,43,b-a,(u,v)=>low(zz(u),Math.round(mix(a,b,v))))
 strip(0,2,VINYL,deep);strip(2,7,HIDE,wrap);strip(7,11,HIDE,anthracite)
 strip(11,14,SUEDE,[.161,.165,.173]);strip(14,19,VINYL,matte)
 const seam=(index,d=0,h=0)=>times(63,u=>add(low(zz(u),index),[-s*d,h,0]))
 stitch(kit,seamColour,seam(4,1.25,1.4),.725,4.12)
 stitch(kit,piping,seam(5,1.4,1.25),.57,4.12)
 kit.tube(VINYL,black,seam(1,1.91,2.4),5.41,7)
 kit.tube(VINYL,matte,seam(2,.32,1.43),2.01,5)
 // Cast inner handle, twin lock switches and indented hand pocket.
 const top=(x,y,d)=>p(672-d-.015*x,778+y+.033*x,x-128)
 const hand=fillets([[-287,34,8],[394,34,9],[410,3,8],[357,-20,11],[-222,-20,11],[-266,-7,11]],5)
 mould(kit,VINYL,black,hand,top,-36,[],1.86)
 const grab=fillets([[-180,26,7],[-145,26,4],[-98,-1,6],[-14,-3,6],[-27,-14,8],[-142,-13,4]])
 mould(kit,SATIN,[.447,.466,.482],grab,(x,y,z)=>top(x,y,z+9),-12,[],1.58)
 rim(kit,SATIN,gunmetal,top,grab,1.2,10.6)
 const trim=(x,y,z)=>top(122+x,-9+y,z)
 const slender=fillets([[-135,3,3],[236,5,4],[214,-6,3],[-131,-4,3]],4)
 mould(kit,SATIN,[.366,.378,.405],slender,trim,6.6,[],1.34)
 for(let i=0;i<2;i++){
   kit.solid(BUTTON,black,top(-204+i*9,13-i*22,5),[9,19,37],[.021,0,s*.14],3.7,2)
   kit.tube(BRIGHT,[.54,.56,.58],[top(-206+i*9,13-i*22,10),top(-201+i*9,13-i*22,10)],1.74,4)
 }
 kit.tube(VINYL,anthracite,[top(-181,27,6.8),top(-154,-11,6.8)],1.2,5)
 // Raised stitched arch and the diagonal door pull.
 const path=cubic([[-602,653,540],[-493,652,598],[-392,652,649],[-276,656,689],
   [-213,656,697],[-110,654,700],[39,653,701],[171,668,696],[311,683,685],[463,684,676]])
 const fold=(u,v)=>{
   const z=zz(u),[x,y]=path(z)
   const t=[[36,70],[25,25],[7,14],[1,8],[-2,1],[-1,-6],[5,-12],[31,-16]]
   const [dx,dy]=t[Math.round(v*7)]
   return p(x+dx,y+dy,z)
 }
 kit.patch(HIDE,hide,61,7,fold)
 for(const i of [3,4])stitch(kit,seamColour,times(69,u=>add(fold(u,i/7),[-s,.6,0])),.662,4.6)
 const insert=(x,y,d)=>p(681-d,y,x)
 const veneer=fillets([[-224,668,17],[85,672,46],[334,653,39],[379,617,35],[298,474,35],[64,418,34],[-113,493,9]],6)
 mould(kit,SUEDE,[.197,.197,.209],veneer,insert,-33,[],1.33)
 const arm=linePatch([
  [0,[671,483,-245],[639,494,-245],[613,477,-245],[616,449,-245],[635,435,-245],[684,432,-245]],
  [1,[675,506,-178],[630,509,-178],[599,489,-178],[602,455,-178],[630,443,-178],[685,445,-178]],
  [2,[673,510,-33],[629,510,-33],[607,501,-33],[606,466,-33],[641,446,-33],[698,448,-33]],
  [3,[674,515,182],[642,518,182],[621,508,182],[618,474,182],[648,452,182],[708,452,182]],
  [4,[698,506,361],[661,503,361],[639,492,361],[643,466,361],[675,450,361],[708,451,361]]
 ])
 kit.patch(SUEDE,anthracite,30,16,(u,v)=>m(arm(u*4,v*5)))
 for(const t of [2.4,2.69])stitch(kit,seamColour,times(48,u=>add(m(arm(4*u,t)),[-s*.81,0,0])))
 const handle=edgePath([[652,678,-268],[631,672,-262],[619,642,-242],[609,565,-194],[602,503,-155],[615,475,-148],[634,471,-136]],31)
 kit.tube(SUEDE,wrap,handle.map(m),v=>13.61+5.27*Math.abs(v-.56)*2,14)
 kit.tube(MX,trimGrey,handle.map(([x,y,z])=>p(x-5,y-4,z-11)),3.1,6)
 const speaker=(x,y,z)=>p(663-z,y,x)
 const woofer=fillets([[-512,418,31],[-529,531,11],[-318,631,29],[-248,489,9],[-302,441,18]],5)
 mould(kit,PERF,black,woofer,speaker,-57,[],1.34)
 rim(kit,VINYL,anthracite,speaker,woofer,2.1,1)
 kit.solid(SATIN,gunmetal,p(659,495,-476),[4,11,45],[0,0,0],1.6,2)
 const holder=fillets([[-522,469,18],[-284,469,18],[-130,431,21],[-72,357,18],[296,360,16],[334,311,15],[-380,318,33],[-517,364,31]])
 mould(kit,VINYL,anthracite,holder,(x,y,z)=>p(632-z,y,x),-47,[],3.1)
 kit.tube(VINYL,matte,edgePath([p(627,456,-507),p(627,463,-354),p(630,427,-134),p(635,358,-32),p(650,358,302)],32),5.3,6)
 const control=(x,y,z)=>[s*(626+x),509+z+y*.03,-27-y]
 mould(kit,PIANO,black,rectangle(38,138,9),control,-8,[],.97)
 for(let j=0;j<2;j++){
    const q=j*26-14
    kit.solid(BUTTON,matte,control(0,q,3),[28,5,19],[.128,0,0],2.42,2)
    kit.tube(MX,steel,[control(-7,q,6),control(7,q,6)],.84,5)
 }
 if(s<0)revolve(kit,KNURLED,matte,[[.13,-1],[12,-1],[12,7],[11,8],[.13,8]],(x,y,z)=>control(x,y-43,z),20)
 // Tweeter at the mirror foot.
 const sail=fillets([[-590,850,3],[-491,851,7],[-499,922,4],[-515,919,6]],3)
 mould(kit,PERF,matte,sail,(x,y,z)=>p(704-z-(y-850)*.29,y,x),13,[],2.45)
 const side=fillets([[-679,202,9],[-670,729,19],[-575,809,11],[-548,792,11],[-550,301,17],[-571,212,7]])
 mould(kit,VINYL,black,side,(x,y,z)=>p(643-z,y,x),-92,[],3.2)
}
const trimGrey=[.217,.224,.233]
function pillars(kit,s){
 const m=a=>mirror(a,s)
 const header=(q,t)=>{
    const a=canopy(1,q),b=roofStrip(q,1)
    const a0=add(a,[-29,-16,13]),a1=add(a,[-53,-35,31])
    const b0=add(b,[-43,-31,17]),b1=add(b,[-22,-13,1])
    const p=bezier(a0,a1,b0,b1,t)
    p[0]+=12*smooth(-512,-136,q)*(1.-t)
    return m(p)
 }
 for(const [a,b,n] of [[-661,-206,36],[-206,518,33],[518,1066,27],[1066,1436,17]]){
    const part=(u,v)=>header(mix(a,b,u),v)
    kit.patch(SUEDE,[.182,.187,.196],n,11,part)
    for(const t of [0,1]){
       kit.tube(VINYL,dark,times(n,u=>part(u,t)),t?5.67:6.14,8)
       kit.patch(SUEDE,matte,n,2,(u,v)=>plus(m(roofStrip(mix(a,b,u),t)),part(u,t),v))
    }
    kit.tube(SUEDE,matte,times(10,u=>part(0,u)),.81,5)
 }
 const cove=(u,v)=>{
   const q=header(-616-22*u,.97*v)
   return plus(q,m([620+62*v,805,-643]),.54*u)
 }
 kit.patch(SUEDE,matte,10,8,cove)
 const p=(q,t)=>m(add(sidePane(q,t),[-34,0,0]))
 for(const [u,c]of [[.03,dark],[.94,matte]]){
    const pt=t=>p(446+92*u+t*83,t)
    kit.tube(VINYL,c,times(12,pt),9,7)
 }
 kit.patch(VINYL,anthracite,11,13,(u,v)=>p(448+u*95+v*84,v))
 kit.patch(VINYL,matte,34,13,(u,v)=>{
    const q=mix(448,1407,u),pt=sidePane(Math.min(1131,q),0)
    return m([pt[0]-37-68*v,pt[1]-15-v*(571-231*u),q])
 })
 kit.patch(PILE,black,27,8,(u,v)=>m([v*594,740+157*u-74*v**4,811+u*626]))
}
function headliner(kit){
 const inside=(u,q)=>add(canopy(u,q),[0,-39.4,0])
 kit.patch(SUEDE,[.145,.147,.161],34,26,(u,v)=>inside(1.963*(u-.5),mix(-200,824,v)))
 kit.patch(SUEDE,black,34,8,(u,v)=>add(canopy((u-.5)*1.98,-200),[0,mix(-41,-6,v),-(1-v)*29]))
 kit.tube(SUEDE,dark,times(52,u=>add(inside(2*u-1,-200),[0,2,-6])),8.3,8)
 for(const s of sides){
    const theta=s*.051
    const visor=project([s*306,1188,-36],[.043,.019*s,-theta])
    const fn=(x,y,z)=>visor(x,z,-y)
    mould(kit,SUEDE,matte,rectangle(356,214,21,6),fn,17,[],4.5)
    rim(kit,SUEDE,black,fn,rectangle(350,207,16,6),1.061,-.19,5)
    const flap=(x,y,z)=>fn(x,y-11,z-.8)
    mould(kit,VINYL,matte,rectangle(205,105,6,3),flap,-4.5,[],1.6)
    kit.tube(VINYL,black,[flap(-56,-48,-4),flap(46,-48,-4)],2.3,5)
 }
 kit.solid(VINYL,black,[0,1186,-116],[243,53,191],[.079,0,0],22,3)
 for(const s of sides){
   kit.solid(BUTTON,trimGrey,[s*81,1161,-147],[49,8,56],[.19,0,0],3.5,2)
   kit.solid(PIANO,black,[s*39,1159,-103],[32,10,89],[.17,0,0],4,2)
 }
}
function rearview(kit){
 // The optical surface is slightly inset with a black rubber seal.
 const base=project([1.62,1110,-375],[-.096,-.194,-.022])
 const contour=(a,b)=>fillets([[-a,b,11],[a,b,11],[a-5,-b,13],[5-a,-b,13]],7)
 const bezel=contour(119,33.5),mirror=contour(113,28.5),back=contour(109,28)
 border(kit,VINYL,black,base,bezel,back,0,-28)
 border(kit,VINYL,dark,base,bezel,mirror,0,1.8)
 rim(kit,PIANO,matte,base,bezel,1.18,.2,6)
 rim(kit,PIANO,deep,base,mirror,.91,1.2,6)
 mould(kit,VINYL,black,back,(x,y,z)=>base(x,y,z-26),-7,[],1.3)
 mould(kit,MIRROR,silver,mirror,(x,y,z)=>base(x,y,z+.9),-1)
 kit.solid(VINYL,black,[0,1138,-391],[58,36,26],[.481,0,0],9,3)
 kit.shell(VINYL,matte,[0,1138,-403],base(0,0,-26),10.5,8,26)
 kit.ellipsoid(VINYL,matte,base(0,0,-31),[11,11,11],18,12)
 kit.solid(VINYL,black,base(0,-32.4,-5),[29,4,10],[-.117,-.177,-.022],1.7,2)
}
export function lining(kit){
 for(const s of sides){door(kit,s);pillars(kit,s)}
 headliner(kit)
 rearview(kit)
}

