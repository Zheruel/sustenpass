import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,fillets,mould,linePatch} from './curves.js'
import {rearJoint,flank} from './sections.js'
import {spline} from '../model.js'
import {tail,across} from './tail.js'

const carbon=[.078,.083,.101],graphite=[.149,.159,.178]
const SATIN=45,PIPE=46,plastic=[.112,.114,.12],dark=[.07,.072,.077]
const hollow=[.021,.022,.025]
function floor(body){
 // Curved tray underneath the bumper, with a returned leading edge.
 const under=(u,v)=>{
    const x=(2*u-1)*mix(541,560,v),z=mix(1529,1985,v)
    return [x,121+30*v*v*v,z]
 }
 body.patch(SATIN,dark,24,12,under)
 // The panel between the cheeks: upright at the top, leaning forward below.
 const half=y=>spline([[168,540],[176,566],[188,588],[206,598],[232,592],[254,578],[270,558],[281,526]],y)
 // It meets the edge of the cut-out for the pipes and lies flush with it.
 const HOLE=139,panel=(u,v,k)=>{
    const y=mix(281,168,v),x=k*mix(HOLE,half(y),u),q=across(Math.abs(x),y),d=mix(17,86,Math.pow(v,1.25))
    const p=tail(q,y,d);return [x,y+4*smooth(.86,1,v),p[2]]
 }
 for(const k of sides){
    body.patch(SATIN,plastic,36,14,(u,v)=>panel(u,v,k))
    body.patch(SATIN,plastic,36,3,(u,v)=>{const p=panel(u,0,k);return [p[0],p[1]+3*Math.sin(v*Math.PI/2),p[2]-60*v*v]})
    body.patch(SATIN,dark,12,2,(u,v)=>add(panel(1,u,k),[0,0,-90],v))
    body.patch(SATIN,dark,12,1,(u,v)=>add(panel(0,u,k),[0,0,-60],v))
    body.patch(SATIN,dark,36,3,(u,v)=>{const p=panel(u,1,k);return plus(p,[p[0],151,1985],v)})
 }
 body.patch(SATIN,dark,12,3,(u,v)=>{const x=(2*u-1)*HOLE;return [x,mix(182,151,v),mix(tail(0,182,70)[2],1985,v)]})
 // Everything above and behind it is black.
 body.patch(BLACK,hollow,60,6,(u,v)=>{const x=(2*u-1)*690,y=mix(352,130,v);return [x,y,tail(across(Math.abs(x),y),y,170)[2]]})
 body.patch(BLACK,hollow,40,2,(u,v)=>{const x=(2*u-1)*600;return [x,318-4*v,tail(across(Math.abs(x),318),318,24+100*v)[2]]})
 for(const s of sides)for(const x of [146,292,447]){
    const e=tail(across(x,200),200,12)[2]
    const outline=fillets([[1705,122,6],[1900,124,10],[e-88,137,24],[e-20,155,16],[e,176,16],[e-4,214,24],[e-26,262,20],
       [e-44,279,6],[e-62,281,4],[e-100,240,30],[e-190,186,40],[1780,150,12]],5)
    mould(body,SATIN,plastic,outline,(z,y,d)=>[s*(x-3.5+d+(e-z)*.012),y,z],7,[],1.5)
    // Foot of the fin, riveted to the panel on its outer side.
    const on=(x,y,d=0)=>{const v=clamp((281-y)/113,0,1),p=tail(across(x,y),y,mix(17,86,Math.pow(v,1.25))-d);return [s*x,y,p[2]]}
    if(x>150)body.patch(SATIN,plastic,3,3,(u,v)=>{const e=Math.min(u,1-u,v,1-v)>.01?3:0;return on(x+3+26*u,mix(252,205,v),e)})
    if(x===292)for(const [q,y] of [[352,216],[404,238]]){const c=on(q,y,.6);body.oval(BLACK,hollow,c,[4.6,0,0],[0,4.6,0],[0,-.3,1],0,1,()=>0,12,1);body.oval(PIPE,[.34,.33,.32],on(q,y,1),[2.6,0,0],[0,2.6,0],[0,-.3,1],0,1,()=>0,8,1)}
 }
}
// Mouth of each pipe in millimetres: half distance, height, rear face, radii.
// Measured on the straight rear photograph, where the plate gives the scale.
export const PIPE_AT={x:61,y:253,z:2157,outer:50,inner:45.5}
function exhaust(body){
 // The diffuser is cut out in one shape round both pipes. Its edge is
 // turned outwards a little; behind it a dark box with heat shield and
 // silencer, and an even gap all round the pipes.
 const {x:X,y:Y,z:Z}=PIPE_AT
 const shape=k=>fillets([[-140-k,300,26],[-126-k*.7,331+k,24],[126+k*.7,331+k,24],[140+k,300,26],[141+k,232,40],[112+k,190-k,34],[-112-k,190-k,34],[-141-k,232,40]],8)
 const front=y=>y>281?tail(0,y,13)[2]:mix(tail(0,281,13)[2],tail(0,190,66)[2],smooth(290,190,y))
 const sets=[[13,-14],[10,-5],[7,-1.5],[4,-.4],[1.2,-1.6],[0,-5]].map(([k,d])=>{const p=shape(k);return [...p,p[0]].map(([x,y])=>[x,y,front(y)+d])}),n=sets[0].length-1
 body.patch(SATIN,plastic,n,5,(u,v)=>sets[Math.round(v*5)][Math.round(u*n)])
 // The frame closes round the pipes: a plate a hand's breadth inside, with
 // nothing to be seen past it.
 const B=sets[5],wall=y=>front(y)-46
 body.patch(SATIN,hollow,n,3,(u,v)=>{const p=B[Math.round(u*n)];return [p[0],p[1],mix(p[2],wall(p[1]),v)]})
 // Its two halves meet between the pipes, each with a hole for its own.
 const edge=(s,a)=>{const dx=Math.cos(a),dy=Math.sin(a);let far=dx*s<0?X/Math.abs(dx):1e9
   for(let i=0;i<n;i++){const [x,y]=B[i],[X1,Y1]=B[i+1],ex=X1-x,ey=Y1-y,d=dx*ey-dy*ex;if(Math.abs(d)<1e-9)continue
     const px=x-s*X,py=y-Y,t=(px*ey-py*ex)/d,q=(px*dy-py*dx)/d;if(t>0&&q>=-1e-6&&q<=1+1e-6)far=Math.min(far,t)}
   return far}
 for(const s of sides)body.patch(SATIN,hollow,64,2,(u,v)=>{const a=u*tau,r=mix(edge(s,a),49,v),y=Y+r*Math.sin(a);return [s*X+r*Math.cos(a),y,wall(y)]})
 for(const s of sides){
   const at=(u,r,z)=>{const w=u*tau;return [s*X+r*Math.cos(w),Y+r*Math.sin(w)-.035*(Z-z),z-.05*r*Math.sin(w)]}
   // uv.y tells the shader how far in we are: 0 at the lip, 1 in the dark.
   const run=(k,c,rows,m=72)=>body.patch(k,c,m,rows.length-1,(u,v)=>at(u,...rows[Math.round(v*(rows.length-1))]),(u,v)=>{const z=rows[Math.round(v*(rows.length-1))][1];return [u,clamp((Z-z)/200,0,1)]})
   // Outside, back to the bracket.
   run(PIPE,[.085,.079,.073],[[50,Z-95],[50,Z-40],[50,Z-9]]);run(PIPE,[.26,.25,.235],[[50,Z-9],[50,Z-7]])
   // The end is rolled over: four and a half millimetres of wall.
   run(PIPE,[.60,.59,.575],[[50,Z-7],[50.4,Z-4],[50.1,Z-1.7],[49.1,Z-.4],[48,Z],[46.8,Z-.5],[45.9,Z-2],[45.5,Z-5]])
   // Inside: sooty steel, then the smaller pipe that feeds it.
   run(47,[.17,.155,.145],[[45.5,Z-5],[45.4,Z-30],[45.2,Z-62],[44.4,Z-66],[37.5,Z-67]])
   run(PIPE,[.20,.185,.17],[[37.5,Z-67],[37,Z-64.5],[36,Z-64],[35,Z-65],[34.6,Z-68]])
   run(47,[.11,.10,.095],[[34.6,Z-68],[34.5,Z-100],[34.3,Z-130],[.05,Z-133]])
 }
}
export function diffuser(body){
 floor(body)
 exhaust(body)
}
