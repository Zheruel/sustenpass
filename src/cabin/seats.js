import {Kit,tau,sides,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project,upward} from './kit.js'
import {print} from './legends.js'

const carbon=[.087,.097,.117], napa=[.162,.166,.178], seat=[.238,.243,.253], seatThread=[.128,.428,.898]
const raceBlue=[.045,.266,.672]
const baffle=cubic([
  // height, backrest station, width of centre pad and outside of bolsters,
  // depth of lumbar wings relative to back, cushion thickness
  [302,159,137,198,75,27],[376,199,139,210,113,35],[418,215,132,215,135,43],
  [493,223,119,215,139,54],[603,253,112,208,126,56],[687,285,109,212,103,54],
  [746,309,99,225,95,52],[782,327,75,223,89,51],[805,331,41,210,76,45],
  [823,341,35,177,49,40],[838,346,29,149,45,38],[854,349,23,126,43,33]
])
function shell(w,u,t){
 const [z,c,r,d,p]=baffle(u),f=Math.abs(w)
 const pts=[
   [c-3,z-p+4],[c+6,z-p-1],[c+23,z-p-6],
   [mix(c+19,r,.39),mix(z-p-1,z-d,.74)],[mix(c,r,.74),z-d],
   [r-10,z-d-1],[r+1,z-d+16],[r-3,z-d*.46],
   [r-23,z-4],[r-48,z+13],[r*.351,z+36],[.01,z+39]
 ]
 const curve=cubic(pts.map((p,i)=>[i,...p]))
 const [q,a]=curve(t)
 return [w*q,u,a]
}
function backrest(kit){
 for(const s of sides){
    const surf=(u,t)=>shell(s,mix(311,823,u),t)
    kit.patch(HIDE,napa,39,22,(u,v)=>surf(u,v*6.2))
    kit.patch(TWILL,carbon,39,17,(u,v)=>surf(u,6.2+v*4.8))
    stitch(kit,accent,times(48,u=>add(surf(u,5.31),[s*.2,0,-.8])),.72,4.23)
    stitch(kit,[.094,.268,.552],times(48,u=>add(surf(u,5.56),[s*.6,0,-.8])),.65,4.39)
    kit.tube(VINYL,deep,times(38,u=>surf(u,.23)),1.44,6)
    kit.tube(VINYL,matte,times(39,u=>surf(u,6.14)),2.58,7)
    kit.patch(HIDE,napa,21,3,(u,v)=>plus([37*s,814,337],surf(1,11*u),v))
 }
 for(const [a,b] of [[315,425],[428,544],[547,665],[668,810]]){
    const face=(u,v)=>{
       const y=mix(a,b,v),[z,w,r,d,p]=baffle(y)
       const x=2*u-1
       return [x*w,y,z-p-6*(1-x*x)-6.5*Math.sin(Math.PI*v)**.44+2.9*Math.abs(x)**14]
    }
    kit.patch(PERF,seat,19,15,face)
    for(const v of [0,1])kit.patch(SUEDE,matte,18,1,(u,t)=>add(face(u,v),[0,0,9],t))
    if(a>316)kit.tube(SUEDE,black,times(16,u=>add(face(u,0),[0,-1.4,1.9])),2.7,5)
 }
}
function shoulders(kit){
 const bridge=(u,v)=>{
   const x=(u-.5)*327
   const c=Math.abs(x)/164
   const y=764+49*v+12*c*c
   return [x,y,299-19*c*c+21*(1-v)+39*v**7]
 }
 kit.patch(HIDE,napa,32,14,bridge)
 kit.patch(TWILL,carbon,18,4,(u,v)=>add(bridge(u,.543),[0,47,38],v))
 kit.patch(VINYL,dark,26,3,(u,v)=>add(bridge(u,.12),[0,-49,55],v))
}
function harness(kit){
 const face=(x,y,d)=>[x,y,324+.376*(y-809)-.000767*x*x+d]
 const top=fillets([[-145,795,25],[-139,925,23],[-108,1066,32],[-65,1101,25],[65,1101,25],[108,1066,32],[139,925,23],[145,795,25],[84,784,14],[-84,784,14]],5)
 const holes=[fillets([[-27,916,9],[27,916,9],[13,843,8],[-13,843,8]],5)]
 for(const s of sides){
   for(const profile of [
     [[35,867,9],[49,911,15],[115,936,14],[115,885,9],[77,878,8]],
     [[35,855,13],[117,877,12],[118,824,14],[94,813,15],[49,823,14]]
   ])holes.push(fillets(profile.map(([x,y,r])=>[s*x,y,r]),5))
 }
 mould(kit,TWILL,[.124,.137,.164],top,face,17.4,holes,1.52)
 for(const q of holes){
   rim(kit,VINYL,black,face,q,3.8,-1.63,7)
   rim(kit,TWILL,matte,face,q,2.1,18,5)
 }
 // Full-width leather pad over the carbon seat shell. Blue embroidered
 // logo and doubled French seam follow the compound radius.
 const form=cubic([
    [0,116,936,351,26],[.085,135,947,352,41],[.26,126,992,368,48],
    [.65,102,1095,406,49],[.84,94,1121,424,42],[.94,78,1136,429,35],
    [1,32,1149,434,16]
 ])
 const cushion=(u,v,h=0)=>{
    const [w,y,z,f]=form(v)
    const a=rounded(u,3.4)
    return [a[0]*(w+h),y+23*Math.abs(a[0])**2*(1-v)**3-3*v**8*a[0]**2,
       z+a[1]*(f+h)+26*v**4-9*a[0]**2]
 }
 kit.patch(HIDE,napa,48,28,cushion)
 for(const v of [0,1])kit.patch(HIDE,napa,48,4,(u,t)=>plus(cushion(u,v),cushion(.5-u,v),t))
 for(const s of sides){
    const corner=s>0?.921:.579
    stitch(kit,seatThread,times(34,u=>cushion(corner,u,1)),.67)
    stitch(kit,piping,times(34,u=>cushion(corner-.009*s,u,.89)),.61)
 }
 const embroider=(x,y)=>[-x,1036+y,332+y*.448-.000431*x*x]
 print(kit,'gt3',embroider,79,20,[.143,.453,.83],13)
 // The rear shell rolls into the integral head restraint.
 kit.patch(TWILL,carbon,26,23,(u,v)=>{
    const t=.14+.852*v
    return cushion(.023+.46*u,t,2.27)
 })
}
const piping=[.072,.244,.48]
function cushion(kit){
 const shape=cubic([
   [-238,372,136,188,23],[-221,388,147,209,46],[-161,389,153,227,71],
   [-58,356,155,228,88],[22,336,147,221,94],[103,324,148,212,87],[184,326,154,199,47],[252,315,148,173,27]
 ])
 for(const s of sides){
    const profile=linePatch([
     [-238,[136,370,-238],[173,395,-238],[188,381,-238],[186,347,-238],[151,313,-238],[37,302,-238],[0,302,-238]],
     [-196,[148,367,-196],[195,456,-196],[218,433,-196],[219,348,-196],[194,295,-196],[97,274,-196],[0,271,-196]],
     [-57,[154,349,-57],[203,456,-57],[225,436,-57],[221,339,-57],[200,278,-57],[94,253,-57],[0,249,-57]],
     [44,[146,318,44],[192,419,44],[217,408,44],[218,331,44],[197,281,44],[91,242,44],[0,239,44]],
     [161,[145,317,161],[191,387,161],[207,378,161],[209,326,161],[190,288,161],[91,244,161],[0,243,161]],
     [251,[149,305,251],[165,361,251],[172,349,251],[171,325,251],[168,286,251],[68,269,251],[0,266,251]]
    ])
    const surf=(u,v)=>mirror(profile(mix(-238,251,u),v),s)
    kit.patch(HIDE,hide,27,13,(u,v)=>surf(u,2.21*v))
    kit.patch(TWILL,carbon,27,14,(u,v)=>surf(u,2.21+3.79*v))
    stitch(kit,seatThread,times(32,u=>add(surf(u,1.64),[s*.27,.79,0])),.72)
    stitch(kit,piping,times(32,u=>add(surf(u,1.81),[s*.42,.63,0])),.61)
    kit.solid(VINYL,dark,[s*146,251,-9],[34,46,472],[0,0,0],7,2)
    kit.tube(MX,trim,[[-13+s*146,244,-253],[-13+s*146,244,214]],8,6)
 }
 for(const [a,b]of [[-239,-138],[-135,8],[11,168]]){
   const f=(u,v)=>{
      const x=u*2-1,z=mix(a,b,v),[y,w]=shape(z)
      return [x*w,y+6.46*Math.sin(v*Math.PI)+1.62*x*x,z]
   }
   kit.patch(PERF,seat,13,16,f)
   for(const v of [0,1])kit.patch(SUEDE,anthracite,12,2,(u,w)=>add(f(u,v),[0,-60,0],w))
 }
 kit.solid(TWILL,carbon,[0,313,-217],[382,59,61],[.233,0,0],28,3)
}
const dark=[.082,.086,.093],trim=[.23,.237,.248]
function buckle(kit,s){
 const base=[-s*203,389,78]
 kit.solid(VINYL,black,base,[28,84,59],[.474,0,s*.14],11,3)
 kit.solid(BUTTON,[.837,.067,.041],add(base,[-s*4,32,15]),[23,18,41],[.474,0,s*.14],6.1,2)
 kit.solid(VINYL,deep,add(base,[s*6,39,20]),[4,9,28],[.474,0,s*.14],1.7,2)
}
export function belt(kit,path,side,width=48){
  const at=(u,v)=>add(path(u),side(u),(v-.5)*width)
  kit.patch(FABRIC,raceBlue,44,5,at)
  for(const q of [0,1])kit.tube(FABRIC,[.114,.389,.828],times(44,u=>at(u,q)),1.26,5)
}
export function seats(kit){
 for(const s of sides){
   const centre=[s*361,0,s>0?28:0],start=kit.p.length
   backrest(kit);shoulders(kit);harness(kit);cushion(kit);buckle(kit,s)
   transform(kit,start,(x,y,z)=>add([x,y,z],centre))
   const support=(x,y,z)=>[x*s,y,z]
   kit.solid(VINYL,black,support(584,1001,543),[58,88,41],[-.072,0,.138*s],19,3)
   kit.tube(MX,steel,[support(557,1008,515),support(603,1008,515)],4.45,7)
   if(s>0){
     const path=u=>bezier([581,1011,512],[642,867,415],[648,579,291],[601,279,67],u)
     belt(kit,path,u=>[.6,.24,-.8])
     const pos=path(.41)
     kit.solid(MX,steel,pos,[33,12,59],[.112,-.568,.21],5,2)
     kit.solid(VINYL,matte,add(pos,[4,13,0]),[37,38,53],[.112,-.568,.21],8,3)
   }
 }
}
function brace(kit,a,b,d){
 kit.tube(MX,[.124,.13,.159],[a,b],d,15)
 for(const t of [.032,.965]){
    kit.shell(VINYL,black,plus(a,b,t),plus(a,b,t+.009),d+1.3,d+1.3,15,false)
 }
}
export function clubsport(kit){
 // Main hoop and triangulated rear struts on the Clubsport package.
 const path=edgePath([[-566,296,634],[-585,745,627],[-532,966,640],[-462,1082,661],
   [-398,1115,666],[-183,1137,671],[0,1141,671],[183,1137,671],[398,1115,666],
   [462,1082,661],[532,966,640],[585,745,627],[566,296,634]],74)
 kit.tube(MX,[.139,.152,.181],path,21.4,16)
 for(const s of sides){
   brace(kit,[s*456,1084,665],[-s*514,398,626],18.8)
   brace(kit,[s*455,1085,669],[s*448,637,1186],19.5)
   brace(kit,[s*481,1053,694],[-s*418,713,1059],17.3)
   const gusset=[[456,1037,683],[405,1081,684],[230,1091,684],[365,989,685],[448,939,686]]
   const holes=[fillets([[398,1041,16],[280,1077,12],[354,1008,14]])]
   mould(kit,MX,black,fillets(gusset.map(([x,y])=>[x,y,12])),(x,y,z)=>[x*s,y,677+z],5,holes,1.33)
   kit.solid(VINYL,black,[s*550,333,616],[110,80,89],[0,.089*s,.24*s],13,2)
 }
 brace(kit,[-460,767,1041],[460,767,1041],17.3)
 kit.solid(PILE,black,[0,672,1094],[1162,253,464],[.076,0,0],36,3)
}

