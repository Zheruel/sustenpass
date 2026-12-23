import {Kit,tau,sides,plus} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project,upward} from './kit.js'
import {print} from './legends.js'

const plane=project([0,524,-252],[-1.308,0,0])
const surface=(x,q,d)=>plane(x,q,d)
const coverColour=[.236,.238,.246]
const ring=(u,w,h,n=5)=>{const [x,y]=rounded(u,n);return [w*x,h*y]}
function tunnel(kit){
 // Tapered centre tunnel. The piano-black upper plate is cut for the
 // shifter, the storage well, the cup recess and the two climate knobs.
 const shell=linePatch([
  [0,[0,601,-566],[104,600,-566],[133,566,-566],[148,500,-566],[156,401,-566],[132,242,-566],[107,162,-566]],
  [1,[0,530,-331],[100,529,-331],[111,514,-331],[122,465,-331],[145,395,-331],[143,215,-331],[115,162,-331]],
  [2,[0,453,-121],[95,454,-121],[101,446,-121],[114,422,-121],[138,397,-121],[126,214,-121],[100,157,-121]],
  [3,[0,429,50],[95,423,50],[102,421,50],[120,414,50],[137,398,50],[126,211,50],[108,157,50]],
  [4,[0,422,301],[83,425,301],[111,420,301],[127,409,301],[129,385,301],[120,214,301],[105,167,301]],
  [5,[0,408,635],[87,407,635],[111,402,635],[123,394,635],[122,369,635],[126,214,635],[107,166,635]]
 ])
 for(const s of sides){
    kit.patch(VINYL,anthracite,25,11,(u,v)=>mirror(shell(u*5,v*6),s))
    const lower=(x,y,d)=>surface(s*x,y,d)
    kit.patch(PERF,matte,16,5,(u,v)=>{
       const q=mix(-231,278,u)
       const a=lower(99,q,-18)
       return plus(a,[s*132,389,a[2]-27*(1-v)],v)
    })
    kit.solid(SUEDE,anthracite,[s*134,451,-382],[44,102,329],[.247,0,0],21,4)
    for(const dy of [0,5.6])stitch(kit,accent,times(20,u=>[s*156.1,503-71*u+dy,-515+268*u]),.61,4.76)
 }
 const outer=fillets([[-113,290,13],[113,290,13],[95,-231,23],[66,-251,18],[-66,-251,18],[-95,-231,23]],6)
 const plate=fillets([[-105,285,13],[105,285,13],[89,-223,23],[64,-242,18],[-64,-242,18],[-89,-223,23]],6)
 const cup=times(35,u=>[51*Math.cos(tau*u),-157+53*Math.sin(tau*u)]).slice(1)
 const pocket=fillets([[-48,-17,6],[48,-17,6],[34,-89,17],[-34,-89,17]],5)
 mould(kit,MX,gunmetal,outer,(x,y,z)=>surface(x,y,z-4),-25,[cup,pocket],2.96)
 mould(kit,PIANO,[.033,.035,.041],plate,surface,-6,[cup,pocket],1.26)
 rim(kit,SATIN,gunmetal,surface,plate,1.43,.93)
 const bottom=pocket.map(([x,y])=>[.837*x,y*.7-9])
 border(kit,SATIN,gunmetal,surface,pocket,bottom,-1,-25)
 mould(kit,MX,trim,bottom,(x,y,z)=>surface(x,y,z-25),-12)
 rim(kit,SATIN,steel,surface,pocket,2.1,1.3,6)
 const mark=(x,y,z)=>surface(x,-28+y*.37,-8+z+.93*y)
 mould(kit,BUTTON,matte,rectangle(53,16,5),mark,-3,[],.97)
 print(kit,'pocket',(x,y)=>mark(x,y,1.62),28,9,[.968,.775,.318])
 for(const q of [-96,-21,139,220]){
   for(const s of sides)kit.tube(VINYL,black,[surface(51*s,q,1),surface(s*(98+q*.029),q,1)],.782,4)
 }
 kit.solid(SUEDE,coverColour,[0,433,267],[215,80,396],[.045,0,0],36,4)
 for(const s of sides){
   for(const delta of [0,5])stitch(kit,thread,times(21,u=>[s*(89-delta),472+delta*.22-13*u,97+338*u]),.72,4.6)
   if(s>0)kit.tube(VINYL,black,[[-105,412,97],[104,412,97]],1.31,5)
 }
}
const trim=[.223,.232,.254]
function shelf(kit){
 // The cup holder is open. Three spring jaws sit below its rolled lip.
 const at=(x,y,d)=>[x,511+d,-101-y]
 const profile=[[.1,-58],[41,-58],[45,-53],[45,3],[46,7],[49,8],[51,6],[51,1],[49,-2],[49,-13],[45,-17],[45,-46]]
 revolve(kit,VINYL,black,profile,at,52)
 revolve(kit,SATIN,gunmetal,[[47,4],[46,8],[47,11],[50,12],[52,10],[52,7],[51,3]],at,56)
 for(let j=0;j<3;j++){
    const a=2.0944*j+.4
    kit.solid(VINYL,matte,at(41*Math.sin(a),41*Math.cos(a),-12),[12,33,8],[0,-a,0],3.7,2)
 }
 const switchF=(x,y,z)=>surface(x,-223+y,z)
 mould(kit,BUTTON,black,rectangle(45,23,5),switchF,3,[],1.05)
 print(kit,'lock',(x,y)=>switchF(x,y,3.55),11.8,14.7,silver)
}
function lever(kit){
 const boot=(x,y,z)=>surface(x,y+64,z)
 const outer=rectangle(139,162,10,5),inner=rectangle(128,151,9,5)
 const hole=fillets([[-41,-54,23],[41,-54,23],[40,56,22],[-40,56,22]],5)
 mould(kit,VINYL,black,outer,boot,4.71,[hole],1.5)
 border(kit,SATIN,gunmetal,boot,outer,inner,5,9)
 rim(kit,SATIN,steel,boot,outer,1.41,5,6)
 mould(kit,SUEDE,coverColour,inner,(x,y,z)=>boot(x,y,z+10),-6,[hole],2.74)
 rim(kit,SUEDE,matte,boot,hole,2.21,9,6)
 for(const s of sides){
   for(const x of [49,54])stitch(kit,thread,times(19,u=>boot(x*s,147*(u-.5),10.57)),.697,4.42)
 }
 // Each radial seam forms a fold tucked into the frame below the cuff.
 const collar=[0,604,-363]
 const drape=(u,v)=>{
    const a=tau*u
    const [x,y]=ring(u,43,59,3.5)
    const p0=boot(x*1.235,y*1.158,6.6),p1=boot(x*.992,y*1.016,-16)
    const r=19.76+1.79*Math.sin(a*4+.09)
    const shoulder=add(collar,[r*Math.cos(a),0,-r*Math.sin(a)])
    const f=4*Math.sin(a*5+v*.49)+2*Math.cos(a*8-.43)-4*Math.sin(a*4-.55)
    const bend=[x*.59+.6*f,562,-333-y*.59+f]
    const pt=bezier(p0,p1,bend,shoulder,v)
    const groove=Math.sin(v*Math.PI)*(.67+v)
    pt[0]+=Math.cos(a)*f*groove
    pt[2]-=Math.sin(a)*f*groove
    pt[1]+=f*groove*.36
    return pt
 }
 kit.patch(SUEDE,[.211,.216,.233],73,21,drape)
 for(const u of [.25,.75])kit.tube(SUEDE,matte,times(22,v=>drape(u,v)),.67,4)
 const shaft=(x,y,d)=>[x,604+d,-363-y-d*.328]
 revolve(kit,SATIN,gunmetal,[[.1,-1.7],[19.1,-1.7],[20.33,1.7],[19.1,4],[18.7,21],[22.3,33],[25.4,39],[25.1,44],[.1,44]],shaft,40)
 revolve(kit,VINYL,deep,[[20.3,-1],[20.9,1.6],[20.7,4.6],[19.5,4.8]],shaft,40)
 kit.solid(BUTTON,black,[-16.1,621,-367],[9.1,24,12],[.196,0,.045],4.3,3)
 const knob=(x,y,d)=>[x,660+d,-376-y-d*.179]
 revolve(kit,SUEDE,[.276,.276,.286],[[11,-22],[23,-21],[26,-20],[28,-15],[29.5,-8],[30,.5],[28.7,9],[26,15],[22,19],[15,20],[.1,20]],knob,48)
 revolve(kit,SATIN,steel,[[22,17.4],[24,18.42],[24,20.1],[21,21.7],[19,22.7],[18.7,22.7]],knob,42)
 revolve(kit,PIANO,black,[[.01,25.9],[8,25.5],[14,24.7],[18,23.2],[19,22],[19,20],[.1,18]],knob,42)
 print(kit,'pdk',(x,y)=>knob(x,y,26.35-.0143*(x*x+y*y)),29,29,[.972,.823,.413],10)
}
function climate(kit){
 print(kit,'temp',(x,y)=>surface(x,y+193,1.81),192,53,[.859,.871,.909])
 for(const s of sides){
   const f=(x,y,d)=>surface(x+75*s,y+168,d)
   revolve(kit,KNURLED,trim,[[.1,2],[13,2],[14,4],[14,11],[13.2,12],[.1,12]],f,36)
   revolve(kit,SATIN,light,[[12,11],[13,12.4],[12.5,13.2],[11.3,13.2]],f,36)
   revolve(kit,PIANO,black,[[.1,13.6],[10,13.6],[11.3,12]],f,36)
   kit.tube(BRIGHT,warm,[f(0,7,13.99),f(0,11,13.99)],.69,4)
   kit.tube(VINYL,black,[surface(s*49,143,1),surface(s*49,195,1)],1.32,4)
 }
 const forKnurl=project([0,593,-423],[.279,0,0])
 for(let i=-1;i<=1;i++){
   kit.solid(BUTTON,black,forKnurl(i*29,-7,11),[24,21,21],[.29,0,0],3.3,2)
   kit.solid(KNURLED,steel,forKnurl(i*29,3.8,12),[22,6,9],[.29,0,0],2.7,2)
 }
}
function footwell(kit){
 for(const [x,w,h]of [[-477,69,157],[-378,105,66],[-235,57,147]]){
   const f=project([x,h===66?372:311,-637],[-.34,0,0])
   const trim=rectangle(w,h,9,4)
   mould(kit,SATIN,steel,trim,f,-12,[],1.29)
   mould(kit,VINYL,black,rectangle(w-12,h-10,6,3),(x,y,z)=>f(x,y,z+1.29),-5)
   for(let j=0;j<5;j++)kit.tube(VINYL,anthracite,[f((j-2)*(w-19)/5,9-h/2,1.69),f((j-2)*(w-19)/5,h*.5-9,1.69)],2.9,5)
   kit.shell(MX,black,f(0,11,-11),f(0,101,-86),14,11,10)
 }
 for(const s of sides){
   kit.solid(PILE,black,[s*396,192,-152],[553,76,1031],[.005,0,0],23,2)
   const pad=(x,y,z)=>[x+s*392,237+z,-232-y]
   mould(kit,PILE,[.137,.142,.156],rectangle(455,648,47,5),pad,-10,[],2.45)
 }
 kit.solid(PILE,deep,[0,192,66],[1327,71,1667],[0,0,0],17,1)
}
export function centreConsole(kit){
 tunnel(kit)
 shelf(kit)
 climate(kit)
 lever(kit)
 footwell(kit)
}

