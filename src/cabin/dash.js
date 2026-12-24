import {Kit,tau,sides,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project} from './kit.js'
import {print} from './legends.js'
import {stalks} from './rim.js'

export const tachCentre=[-341,821,-568],tachPitch=-.157
export const pcmCentre=[26,775,-557],pcmRot=[-.15,-.037,0]
export const clockCentre=[-1.6,878,-767],clockTilt=-.191
const topLeather=[.173,.178,.189]
const highlight=[.316,.337,.369], trim=[.282,.298,.314]
const padProfile=cubic([
  [-702,821,-587],[-668,826,-566],[-586,832,-549],[-566,835,-544],
  [-546,849,-533],[-504,868,-516],[-452,884,-502],[-393,896,-487],[-339,900,-484],
  [-284,897,-487],[-223,887,-496],[-172,873,-508],[-119,855,-525],[-87,844,-532],
  [-45,841,-534],[54,840,-537],[196,839,-538],[390,838,-541],[519,836,-548],
  [607,832,-557],[704,820,-590]
])
// Lift the stitched eyebrow over the instruments. The return underneath
// must clear the line from the driver's eyes to the 4–6k portion of the dial.
function padCurve(x){
 const [y,z]=padProfile(x),rise=15.8*smooth(220,95,Math.abs(x+341))
 return [y+rise,z-.38*rise]
}
const screenEdge=x=>-957+268*(x/700)**2
// A single sewn upper crash pad. The brow is a controlled loft into the
// windscreen defroster and backs onto a deep shadow return, not a flat cap.
function top(x,q){
 const [edgeY,edgeZ]=padCurve(x),x2=(x/701)**2
 const rearY=866-27*x2
 const y=mix(edgeY,rearY,q*q*(2.43-1.43*q))+4.5*Math.sin(Math.PI*q)-13.5*Math.exp(-((x/69)**2)-((q-.51)/.22)**2)
 return [x,y,mix(edgeZ-5,screenEdge(x),q)]
}
function skin(kit){
 const X=u=>mix(-701,701,u)
 kit.patch(HIDE,topLeather,116,14,(u,v)=>top(X(u),v))
 const inner=(x,u)=>{
   const p=padCurve(x)
   const profile=[
     [0,-5],[0,-2.61],[-1.2,.23],[-4.53,2.1],[-9.1,2.47],[-14.3,.46],
     [-17,-4.47],[-21,-15.82],[-24,-47],[-24,-86]
   ]
   const [y,z]=profile[Math.round((profile.length-1)*u)]
   return [x,p[0]+y,p[1]+z]
 }
 kit.patch(HIDE,topLeather,116,9,(u,v)=>inner(X(u),v))
 kit.patch(VINYL,deep,96,5,(u,v)=>add(inner(X(u),.667+v*.333),[0,-1.7,-.43]))
 kit.patch(HIDE,black,96,2,(u,v)=>add(top(X(u),1),[0,-35,7],v))
 const hem=(dz)=>times(145,u=>{
    const x=X(u),p=top(x,dz/(padCurve(x)[1]-screenEdge(x)))
    return add(p,[0,.64,0])
 })
 kit.tube(VINYL,black,hem(18),.855,4)
 stitch(kit,[.063,.328,.6],hem(14.5),.64,4.87)
 stitch(kit,[.12,.418,.721],hem(21.86),.56,4.87)
 kit.tube(VINYL,deep,times(85,u=>add(top(X(u),.941),[0,-1.22,0])),4.32,7)
 for(let i=0;i<48;i++){
   const x=-641+27.1*i
   const pt=q=>add(top(x,q),[0,-.17,0])
   kit.tube(VINYL,matte,[pt(.913),pt(.968)],1.9,5)
 }
 for(const s of sides){
    // Top grilles, speaker and demister slots parallel to the defroster.
    const grill=(a,b,h)=>add(top(s*mix(51+b*11,146-b*11,a),.484+.337*b),[0,h,0])
    kit.patch(VINYL,black,6,9,(u,v)=>grill(u,v,.59))
    for(let i=0;i<13;i++){
      const t=(i+.42)/13
      kit.tube(VINYL,trim,times(7,u=>grill(u,t,1.3)),1.54,5)
    }
    const f=(u,v)=>add(top(s*(577+u*(74-9*v)+13*v),.16+v*.42),[0,.62,0])
    kit.patch(PERF,black,11,7,f)
    for(let i=0;i<8;i++)kit.tube(VINYL,anthracite,times(8,u=>add(f(u,(i+.29)/8),[0,.78,0])),1.86,5)
 }
 const passenger=t=>times(40,u=>add(top(204+u*317,t),[0,.36,0]))
 kit.tube(HIDE,matte,passenger(.69),.71,4)
 for(const x of [205,521])kit.tube(HIDE,matte,times(20,u=>add(top(x,.21+.48*u),[0,.32,0])),.71,4)
}
function lower(kit){
 // Horizontal brushed reveal, hooded glovebox and upholstered knee rest.
 const cross=[[524,42],[531,91],[535,109],[548,120],[563,124],[604,116],[641,100],[684,107],[704,101],[716,76],[715,28]]
 const lip=(x,y)=>-638+23*(1-(x/655)**2)-35*(x/655)**6
 const knee=(u,v)=>{
   const [y,z]=cross[Math.round(v*(cross.length-1))],x=-676+1352*u
   return [x,y,lip(x,y)+z]
 }
 kit.patch((VINYL),[.124,.126,.137],58,cross.length-1,knee)
 kit.solid(VINYL,deep,[0,510,-714],[1359,364,182],[-.081,0,0],21,2)
 kit.solid(PILE,black,[0,339,-773],[1427,366,125],[-.28,0,0],32,2)
 const railProfile=[[713,-619],[730,-610],[733.2,-597],[732.42,-555],[729.1,-516],[727.57,-508],
     [724.14,-506.4],[718.8,-508],[717.4,-510.4],[715.1,-527],[713,-551],[713,-615]]
 const rail=(u,v,d=0)=>{
    const x=mix(-661,661,u)
    const [y,z]=railProfile[Math.round(v*(railProfile.length-1))]
    const side=smooth(578,638,Math.abs(x))
    return [x,y+side*2.35,z+d-48*(Math.abs(x)/677)**3]
 }
 kit.patch(SATIN,[.431,.439,.456],54,railProfile.length-1,rail)
 kit.tube(SATIN,light,times(71,u=>rail(u,5/11,.4)),.84,5)
 kit.tube(VINYL,black,times(71,u=>rail(u,8/11,-1.64)),2.51,5)
 kit.patch(VINYL,anthracite,33,5,(u,v)=>[168+u*458,731+v*93,-581-v*9-34*u**4])
 // Glove-box leather wrap and shallow release recess.
 const glove=(u,v)=>{
   const x=127+u*484
   return [x,mix(543,711,v),lip(x,0)+118-37*(1.-v)**2+11*Math.sin(v*Math.PI)]
 }
 kit.patch(HIDE,hide,21,13,glove)
 kit.tube(VINYL,deep,times(21,u=>glove(u,.974)),1.6,5)
 kit.tube(VINYL,deep,times(19,u=>glove(.003,u)),1.79,5)
 const palm=glove(.49,.69)
 kit.solid(VINYL,deep,add(palm,[0,0,2]),[147,21,7],[-.128,.074,0],3.2,2)
 kit.solid(BUTTON,black,add(palm,[3,0,6]),[96,13,5],[-.128,.074,0],2.42,2)
 kit.shell(MX,steel,add(palm,[-53,0,4]),add(palm,[-53,0,8]),5,5,12)
 kit.solid(VINYL,matte,add(palm,[-53,0,8]),[5.4,1.31,1])
}
function cluster(kit){
 const p=project(tachCentre,[tachPitch,0,0])
 // Recessed back panel and two curved TFT surrounds either side of the
 // proud centre tach. The edge follows the underside of the stitched visor.
 const edge=x=>{
   const dx=Math.abs(x)
   return [mix(3,62,smooth(221,61,dx)),mix(-54,-62,smooth(141,69,dx))]
 }
 const at=(x,y,d)=>p(x,y,d+26*(x/225)**2)
 kit.patch(VINYL,deep,66,8,(u,v)=>{
   const x=(u-.5)*451
   const [a,b]=edge(x)
   return at(x,mix(b-23,a+1,v),-18)
 })
 for(const s of sides){
    const support=(u,v)=>{
      const x=s*(16+u*209),[a,b]=edge(x)
      return at(x,mix(b-3,a,v),-5)
    }
    kit.patch(PIANO,[.016,.017,.024],23,8,support)
    kit.tube(PIANO,matte,times(24,u=>support(u,0)),1.3,6)
    const under=linePatch([
     [0,[s*38,-58,-9],[s*87,-58,-4],[s*102,-56,-3],[s*189,-57,8],[s*227,-45,17]],
     [1,[s*38,-73,-6],[s*74,-74,-2],[s*117,-72,8],[s*173,-79,19],[s*222,-77,23]],
     [2,[s*69,-79,53],[s*89,-80,47],[s*111,-95,42],[s*168,-94,37],[s*218,-92,34]],
     [3,[s*70,-96,63],[s*76,-96,69],[s*127,-96,71],[s*169,-96,49],[s*218,-96,37]]
    ])
    kit.patch(VINYL,anthracite,19,10,(u,v)=>p(...under(v*3,u*4)))
 }
 revolve(kit,VINYL,deep,[[.061,-8],[53,-8],[55,2],[55,13],[54.8,16],[53,16.3],[50,15.6],[48,11],[48,7]],p,84)
 revolve(kit,SATIN,[.265,.279,.298],[[53.8,15.55],[54.2,16.4],[53.6,16.8],[51.8,16.7],[51.5,15.2]],p,87)
 revolve(kit,VINYL,black,[[51.6,16.4],[50.3,15.9],[49,12],[48,9],[45,7]],p,84)
 const visor=(u,v)=>{
    const x=-562+u*439,h=padCurve(x)
    return [x,h[0]-19.71-v*(11+7*Math.cos(u*Math.PI*2)),h[1]-10-v*107]
 }
 kit.patch(VINYL,deep,51,3,visor)
 // PCM behind the single continuous strip of smoked cover glass.
 const q=project(pcmCentre,pcmRot)
 const surround=fillets([[-162,-54,7],[155,-54,6],[155,41,14],[150,54,10],[-148,54,11],[-162,45,11]],5)
 mould(kit,PIANO,[.019,.02,.025],surround,(x,y,z)=>q(x,y,z-3),-59,[],.97)
 kit.solid(VINYL,deep,[-111,782,-601],[27,119,63],[-.162,0,0],7,2)
 rim(kit,PIANO,black,(x,y,z)=>q(x,y,z),rectangle(269,99,3),1.2,-.77,7)
}
function airVents(kit){
 for(const s of sides){
    const v=(x,y,z)=>[s*(602+x),777+y-2*s,-577+z-x*.235-y*.088]
    const profile=fillets([[-69,-47,8],[46,-47,12],[67,-18,14],[70,48,8],[-18,48,15],[-54,26,7]],4)
    const pocket=fillets([[-57,-35,7],[39,-35,6],[53,-14,7],[55,32,5],[-12,32,4],[-44,21,4]],4)
    mould(kit,VINYL,anthracite,profile,v,-49,[pocket],1.28)
    mould(kit,VINYL,deep,pocket,(x,y,z)=>v(x,y,z-23),-13)
    for(let j=0;j<5;j++){
      const y=-25+j*12
      const x0=-53+j*4.9,x1=42+Math.min(11,j*5)
      const blade=(u,w)=>v(mix(x0,x1,u),y+w*2.3,-17+w*12)
      kit.patch(BUTTON,black,6,1,blade)
      kit.tube(VINYL,matte,times(5,u=>blade(u,1)),2.1,4)
    }
    kit.solid(MX,gunmetal,v(2,0,.03),[33,9,13],[0,s*.236,0],3.4,2)
    kit.tube(SATIN,steel,[v(-11,1,6),v(16,1,6)],1.19,5)
    rim(kit,SATIN,trim,v,pocket,1.23,.26,7)
    kit.patch(VINYL,matte,5,6,(u,w)=>v(mix(-67,-36,u),mix(34,54,w),-3-37*w))
 }
 const at=project([0,643,-488],[-.162,0,0])
 const outer=fillets([[-112,23,7],[112,23,7],[104,-22,8],[-104,-22,8]],5)
 const inner=fillets([[-95,14,4],[95,14,4],[88,-12,6],[-88,-12,6]],5)
 mould(kit,PIANO,black,outer,at,-79,[inner],1.61)
 rim(kit,SATIN,[.446,.46,.484],at,inner,2.12,.28,7)
 mould(kit,VINYL,deep,inner,(x,y,z)=>at(x,y,-15+z),-24)
 for(const s of sides){
   for(const y of [-6.4,4.7])kit.solid(BUTTON,matte,at(s*45,y,-6.8),[87,2.8,14],[-.229,0,0],1.1,1)
   kit.solid(BUTTON,anthracite,at(s*51,.4,1),[28,6,13],[-.16,0,0],2.9,2)
   kit.tube(SATIN,steel,[at(40*s,1.5,7.24),at(62*s,1.5,7.24)],.953,6)
   kit.tube(KNURLED,matte,[at(s*101,-14,2),at(s*109,16,2)],4.54,8)
   for(let j=0;j<3;j++)kit.tube(BRIGHT,[.629,.644,.661],[at(s*(102+2.7*j),-9+10*j,6.6),at(s*(103+2.7*j),-6+10*j,6.6)],.84,4)
 }
 kit.solid(BUTTON,matte,at(0,0,-1.7),[3,30,9],[-.162,0,0])
}
function switches(kit){
 const at=project([0,693,-487],[-.14,0,0])
 const outer=fillets([[-93,20,5],[92,20,5],[86,-16,8],[-85,-16,8]])
 const inner=fillets([[-80,13,4],[80,13,4],[76,-11,6],[-75,-11,6]])
 mould(kit,VINYL,black,outer,at,-55,[inner],1.14)
 mould(kit,PIANO,deep,inner,(x,y,z)=>at(x,y,z-15),-24)
 rim(kit,SATIN,trim,at,outer,1.34,.3)
 const width=30.25
 for(let i=-2;i<=2;i++){
   const x=i*width
   kit.solid(BUTTON,[.176,.181,.191],at(x,3,-.17),[23.6,12.6,21],[-.45,0,0],2.3,2)
   kit.solid(KNURLED,steel,at(x,-.14,9.21),[22,4.6,5],[-.387,0,0],1.55,2)
   kit.tube(SATIN,silver,[at(x-9,-.6,11.42),at(x+9,-.6,11.42)],.49,4)
   if(i===0)kit.tube(BRIGHT,[.836,.094,.084],[at(-4.6,4.36,11.6),at(4.6,4.36,11.6)],.77,5)
 }
 print(kit,'toggle',(x,y)=>at(x,7.2+y*.865,11.82-y*.498),150.3,22.77,warm)
}
function chrono(kit){
 const c=project(clockCentre,[clockTilt,0,0])
 // Recessed stopwatch under a leather hood with a radiused return.
 const hood=(u,v,d=0)=>{
    const a=u*Math.PI,r=44+4*Math.sin(Math.PI*v)+d
    return c(r*Math.cos(a),r*Math.sin(a)-3-16*v*v,9-82*v-17*Math.cos(a)**2)
 }
 kit.patch(HIDE,topLeather,44,12,hood)
 kit.patch(VINYL,deep,44,10,(u,v)=>hood(u,v,-6))
 kit.patch(HIDE,anthracite,44,5,(u,v)=>add(hood(u,0,-6*v),[0,0,1.9*Math.sin(v*Math.PI)]))
 for(const s of sides){
   const base=(u,v)=>add(hood(s>0?0:1,u),[12*s*v*v,-38*v,7*v])
   kit.patch(HIDE,topLeather,12,8,base)
   kit.patch(VINYL,deep,8,8,(u,v)=>plus(base(0,v),c(0,-3-35*v,-12),u))
 }
 revolve(kit,VINYL,black,[[.01,-32],[31,-29],[35,-24],[35,-3],[33,2],[31,2],[28,-2],[.02,-4]],c,53)
 revolve(kit,SATIN,gunmetal,[[30,-2],[33,2],[32.2,3.8],[31.2,4.32],[29,3.84],[28,2.93],[27,-1]],c,54)
 revolve(kit,PIANO,deep,[[.1,-1.7],[26,-1],[27,2],[28,2],[28,-4]],c,50)
}
export function dashboard(kit){
 skin(kit)
 lower(kit)
 cluster(kit)
 airVents(kit)
 switches(kit)
 chrono(kit)
 stalks(kit)
}

