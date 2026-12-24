import {BLACK,METAL,ALLOY,sides,tau,ink} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {times,steel,trim,fillets,mould,cubic} from './curves.js'
import {tail,across} from './tail.js'

const graphite=[.121,.126,.133]
const SATIN=45,PIPE=46,plastic=[.126,.131,.137],dark=[.07,.072,.077]
const hollow=[.021,.022,.025]
// The ramp is a single moulding with a U-shaped opening under the exhaust.
// Distance along the floor, height, station on the centre line, half width.
// The edge curves forward on the wings as well as rising in elevation.
const ramp=cubic([
 [0,122,1532,473],[.18,127,1718,548],[.34,139,1861,595],[.44,153,1941,613],
 [.54,174,2004,624],[.65,205,2063,625],[.78,247,2111,612],
 [.90,282,2139,593],[.965,299,2149,576],[.99,303.4,2151,560],[1,304,2151.4,547]
])
const aperture=q=>q<.54?0:101+38*Math.sqrt(1-(1-smooth(.54,.71,q)**.5)**2)
export function tray(x,q,d=0){
 const [y,z]=ramp(q),sweep=94*(Math.abs(x)/552)**2.57*smooth(.06,.89,q)
 return [x,y-d,z-sweep]
}
function floor(body){
 for(const s of sides){
   // Share the two rows at the base of the U, including the last point
   // of the curved cut. No overlap of coplanar faces at the centre.
   const corner=v=>.54+.46*v*v
   const outer=(u,q)=>tray(s*mix(q<.54?101:aperture(q),ramp(q)[2],u),q)
   body.patch(SATIN,plastic,9,13,(u,v)=>tray(s*101*u,.54*v))
   body.patch(SATIN,plastic,34,13,(u,v)=>outer(u,.54*v))
   body.patch(SATIN,plastic,34,28,(u,v)=>outer(u,corner(v)))
   const rim=(points,size=3.3)=>{
     // The actual rolled edge is visible from a low following camera.
     body.patch(SATIN,plastic,points.length-1,4,(u,v)=>{
       const p=points[Math.round(u*(points.length-1))]
       return add(p,[0,15*v,-10*v*v])
     })
     body.tube(SATIN,[.196,.202,.215],points,size,7)
   }
   rim(times(34,u=>outer(u,1)))
   rim(times(9,u=>tray(s*101*u,.54)).concat(times(28,v=>outer(0,corner(v))).slice(1)),3.1)
   rim(times(13,u=>outer(1,.54*u)).concat(times(28,v=>outer(1,corner(v))).slice(1)),3.1)
   // Real mounting rails have an outboard flange on the inner two
   // strakes, and an inboard one on the third. Keep the drain open.
   for(const x of [154,306,468])strake(body,s,x)
   const drain=(u,r,h)=>tray(s*(390+r*Math.cos(tau*u)),.744+.00183*r*Math.sin(tau*u),h)
   body.patch(BLACK,hollow,24,1,(u,v)=>drain(u,8.6*v,1.3))
   body.patch(SATIN,dark,24,1,(u,v)=>drain(u,8+1.6*v,1.4-.54*v))
   // Through the slot the bright top of the heat shield and the
   // corrugated resonator are just visible behind the fixing bosses.
   const shield=(u,v)=>{
     const x=mix(133,600,u),y=mix(281,349,v)
     return [s*x,y,tail(across(x,y),y,91+2.7*Math.cos(u*33*tau))[2]]
   }
   body.patch(METAL,[.19,.168,.135],132,2,shield)
   for(let i=0;i<53;i++)body.patch(METAL,[.428,.337,.216],1,1,(u,v)=>add(shield((i+.38*u)/53,v),[0,0,9+4*u]))
   body.tube(METAL,steel,times(32,u=>add(shield(u,.43),[0,0,17])),1.86,6)
   for(const j of [.05,.31,.73,.92]){
     const p=add(shield(j,.4),[0,0,26])
     body.shell(BLACK,trim,add(p,[0,-16,0]),add(p,[0,17,0]),9.6,9.6,10)
     body.shell(METAL,steel,p,add(p,[0,5,0]),10.1,10.1,12)
   }
 }
 // The tray closes the bottom of the car. Above it the underbody and
 // rear subframe back the small openings around the exhaust and wheels.
 body.patch(BLACK,hollow,44,5,(u,v)=>{
   const x=(2*u-1)*694,y=mix(351,157,v)
   return [x,y,tail(across(Math.abs(x),y),y,225+180*v*v)[2]]
 })
}
function strake(body,s,x){
 const direction=x===468?-1:1
 const base=(q,o=0,d=0)=>tray(s*(x+direction*o),q,d)
 // Rounded attachment flange, conforming to the curved underside.
 const at=(u,v,h=0)=>{
   const end=smooth(0,.1,u)*smooth(1,.91,u)
   return base(.095+.738*u,mix(-3,4+19*end,v),h)
 }
 body.patch(SATIN,graphite,30,4,(u,v)=>at(u,v,4.7))
 for(const v of [0,1])body.patch(SATIN,dark,30,2,(u,w)=>at(u,v,4.7*w))
 for(const u of [0,1])body.patch(SATIN,dark,2,4,(w,v)=>at(u,v,4.7*w))
 for(const u of [.22,.52,.78]){
   const bolt=(a,t,h)=>at(u+t*Math.sin(tau*a)*.012,.653+.218*t*Math.cos(tau*a),h)
   body.patch(BLACK,hollow,15,1,(a,v)=>bolt(a,v,5.4))
   body.patch(ALLOY,steel,12,1,(a,v)=>bolt(a,.33+.406*v,6.1))
   body.patch(BLACK,ink,6,1,(a,v)=>bolt(a,.34*v,6.21))
 }
 // A thin swept blade. Its root shares the ramp's control surface.
 const root=times(23,t=>{
   const [,y,z]=base(mix(.09,.904,t))
   return [z,y+1]
 })
 const z=root.at(-1)[0]
 const shape=fillets([...root.slice(0,-1),[z,root.at(-1)[1],6],[z-5,266,10],
    [z-42,150,13],[z-58,135,12],[z-106,121,13],[1863-(x-154)*.26,111,12],
    [root[0][0]+11,116,8],[root[0][0],121,4]],4)
 const vane=(z,y,d)=>[s*(x-3.1+d),y,z]
 mould(body,SATIN,graphite,shape,vane,6.2,[],1.16)
}
// Mouth of each pipe in millimetres: half distance, height, rear face, radii.
// Measured on the straight rear photograph, where the plate gives the scale.
export const PIPE_AT={x:62,y:257,z:2176,outer:53,inner:49.25}
function exhaust(body){
 // A polished tailpipe projects from a smaller feed tube. Both pass
 // through the same pressed heat shield, well behind the rolled lips.
 const {x:X,y:Y,z:Z,outer:R,inner:r}=PIPE_AT
 const at=(x,y,d)=>[x,y,1962+d]
 const cut=sides.map(s=>times(40,u=>[s*X+46*Math.cos(tau*u),Y-7+46*Math.sin(tau*u)]).slice(1))
 const shield=fillets([[-149,340,18],[149,340,18],[149,196,26],[118,180,22],[-118,180,22],[-149,196,26]],6)
 mould(body,BLACK,[.042,.035,.03],shield,at,4,cut,2)
 body.tube(BLACK,hollow,shield.concat([shield[0]]).map(([x,y])=>at(x,y,-5)),6,7,true)
 for(const x of [-125,0,125]){
    const c=at(x,192,5)
    body.shell(BLACK,ink,c,add(c,[0,0,3]),6,6,12)
    body.shell(ALLOY,steel,add(c,[0,0,3]),add(c,[0,0,5]),4,4,6)
 }
 for(const s of sides){
   const at=(u,r,z)=>{const w=u*tau;return [s*X+r*Math.cos(w),Y+r*Math.sin(w)-.035*(Z-z),z-.05*r*Math.sin(w)]}
   // uv.y tells the shader how far in we are: 0 at the lip, 1 in the dark.
   const run=(k,c,rows,m=72)=>body.patch(k,c,m,rows.length-1,(u,v)=>at(u,...rows[Math.round(v*(rows.length-1))]),(u,v)=>{const z=rows[Math.round(v*(rows.length-1))][1];return [u,clamp((Z-z)/200,0,1)]})
   // Outside, back to the bracket.
   run(PIPE,[.195,.172,.143],[[40,Z-222],[40,Z-154],[42,Z-123],[44,Z-92]])
   run(PIPE,[.29,.275,.266],[[44,Z-92],[R-3,Z-90],[R,Z-86],[R,Z-40],[R,Z-7]])
   // The end is rolled over: four millimetres of wall.
   run(PIPE,[.425,.444,.465],[[R,Z-7],[R+.4,Z-4],[R+.1,Z-1.7],[R-.7,Z-.4],[R-1.7,Z],[r+1.1,Z-.3],[r+.26,Z-2],[r,Z-5]])
   // Inside: sooty steel, then the smaller pipe that feeds it.
   run(47,[.17,.155,.145],[[r,Z-5],[r-.1,Z-30],[r-.3,Z-62],[r-1.1,Z-66],[37.5,Z-67]])
   run(PIPE,[.20,.185,.17],[[37.5,Z-67],[37,Z-64.5],[36,Z-64],[35,Z-65],[34.6,Z-68]])
   run(47,[.11,.10,.095],[[34.6,Z-68],[34.5,Z-100],[34.3,Z-130],[.05,Z-133]])
 }
}
export function diffuser(body){
 floor(body)
 exhaust(body)
}
