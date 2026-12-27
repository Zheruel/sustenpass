// Fire-resistant gloves and two-link upper limbs. Fingers curl round the
// actual rim. The wrist follows it while the elbow solves away from the torso.
import * as T from 'three'
import {Kit,tau,sides,plus,cross,normalize} from '../model.js'
import {add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {Spring} from '../spring.js'
import {times,cubic,fillets,mould,bezier,edgePath,linePatch,mirror,rounded} from '../coach/curves.js'
import {SUEDE,HIDE,VINYL,SATIN,PIANO,THREAD,PILE,KNURLED,BUTTON,PRINT,MX,PERF,TWILL,FABRIC,BRIGHT,
  anthracite,black,deep,hide,matte,fabric,gunmetal,steel,light,accent,thread,silver,warm,stitchGrey,
  group,attach,rectangle,loop,rim,border,revolve,emboss,stitch,shaft,rearward,transform,project,upward,mm} from './kit.js'
import {print} from './legends.js'
import {hub,columnAngle} from './rim.js'

const navy=[.115,.131,.15],wool=[.143,.156,.178],racing=[.082,.286,.578],braid=[.163,.473,.861]
const edge=[.329,.346,.363],palm=[.186,.193,.205],lightPad=[.715,.72,.707]
const seam=[.349,.352,.354],foam=[.151,.159,.178]
const wrist=[183,-33,85]
function finger(kit,s,path,r,thumb=false){
 const center=edgePath(path,17)
 const normal=[0,1,0]
 const m=a=>mirror(a,s)
 const index=kit.p.length
 // A thumb is broad at the ball, waisted at the joint, flat at the tip.
 const shape=t=>thumb?1.16-.42*smooth(0,.42,t)+.17*Math.exp(-(((t-.74)/.15)**2)):.94+.08*Math.sin(16*t)
 const radius=t=>r*shape(t)*Math.sqrt(Math.max(.0001,1-t**22))
 kit.tube(FABRIC,thumb?navy:wool,center,radius,13)
 const inner=(u,off=0,k=1)=>{
   const i=Math.min(center.length-1,Math.floor((center.length-1)*u+.5))
   const tangent=normalize(add(center[Math.min(i+1,center.length-1)],center[Math.max(i-1,0)],-1))
   const l=normalize(cross(tangent,normal)),v=normalize(cross(l,tangent))
   return add(add(center[i],l,radius(u)*Math.cos(off)*k),v,radius(u)*Math.sin(off)*k)
 }
 const shade=thumb?[.244,.253,.269]:palm
 // The fingers close round the back of the rim, the thumb round its front:
 // what grips lies on opposite sides.
 const flip=thumb?Math.PI:0
 kit.patch(SUEDE,shade,17,8,(u,v)=>inner(u,1.63+flip+2.9*v,1.044))
 for(const t of [1.32,4.52]){
    kit.tube(FABRIC,thumb?edge:foam,times(17,u=>inner(u,t+flip,1.02)),.75,4)
 }
 if(thumb){
    stitch(kit,edge,times(17,u=>inner(u,.93,1.013)),.66,3.8)
    kit.patch(FABRIC,racing,17,4,(u,v)=>inner(u,.29+.57*v,1.069))
    kit.tube(THREAD,lightPad,times(17,u=>inner(u,1.59,1.059)),.736,5)
 }
 for(const i of [6,11]){
   kit.tube(VINYL,deep,times(10,u=>inner(i/17,4.65+u*2.83,1.017)),.49,4)
 }
 if(s<0)transform(kit,index,(x,y,z)=>[-x,y,z])
}
// Width and rise change independently from the distal knuckles to the
// narrow wrist. A separate thumb gusset folds around the top of the spoke.
function glove(s){
 const kit=new Kit()
 const m=p=>mirror(p,s)
 const loft=cubic([
   [-7,188,7,10,35,.18],[3,186,6,16,43,.12],[14,182,6,21,48,.124],
   [26,176,3,27,51,.1],[37,174,-1,31,49,.083],
   [48,174,-7,31.5,46,.04],[57,174,-13,28,42,.014],
   [74,179,-24,29,33,.069],[87,184,-33,28,30,.12],[104,187,-46,21,24,.076]
 ])
 const at=(z,t,d=0)=>{
    const [x,y,a,b,k]=loft(z)
    const [u,v]=rounded(t,2.52)
    const cuff=smooth(47,81,z)
    const folds=1+Math.sin(z*.236+t*12)*.024+cuff*.045*Math.sin(z*.58+Math.sin(t*12)*1.6)
    return m([x+u*(a+d)*folds+v*k*15,y+v*(b+d)*folds,z])
 }
 const surface=(u,v)=>at(mix(-7,87,u),v)
 kit.patch(FABRIC,navy,33,26,surface)
 kit.patch(SUEDE,palm,25,11,(u,v)=>at(-6+u*70,.329+.312*v,1.17))
 kit.patch(FABRIC,[.155,.162,.183],23,13,(u,v)=>at(6+u*78,.702+.582*v,1.29))
 for(const q of [.196,.808]){
    const f=u=>.036*Math.sin(Math.PI*u)+q
    stitch(kit,seam,times(26,u=>at(4+u*74,f(u),1.69)),.65,3.54)
 }
 // Curved white piping and an inset blue chevron over a reinforced pad.
 const inlay=(u,v)=>{
   const t=mix(-.192,.312,u),z=18+15*Math.abs(t-.106)*3.1+v*(17.8-16*Math.abs(t-.086))
   return at(z,t,2.99+.46*Math.sin(u*Math.PI))
 }
 kit.patch(FABRIC,racing,28,4,inlay)
 for(const i of [0,1])kit.tube(FABRIC,i===0?navy:lightPad,times(28,u=>inlay(u,i)),i?.84:1.04,5)
 const guard=(u,v)=>{
    const z=42+u*23,t=mix(-.119,.135,v)
    return at(z,t,2.52+1.79*Math.sin(Math.PI*u)*Math.sin(Math.PI*v))
 }
 kit.patch(HIDE,navy,11,12,guard)
 // A single embroidered wordmark sits on the back of each glove.
 print(kit,'wheel',(x,y)=>at(55-y,.107-s*x*.00422,5.25),43,9.5,light,9)
 for(const [i,y,r,len] of [[0,42,11,1],[1,21,11.3,.99],[2,1.6,10.45,.916],[3,-17,9.7,.825]]){
   const x=156*Math.sqrt(Math.max(.72,1-(y/158)**2))
   const path=[
      [189,y-6,21],[188,y-1,10],[x+33,y,-3],[x+27,y,-16],
      [x+17,y+.31,-27],[x+3,y+.5,-32],[x-len*13,y-.36,-29],[x-len*22,y-1.2,-19]
   ]
   finger(kit,s,path,r)
   kit.ellipsoid(FABRIC,wool,m([188,y-3,13]),[14.9-i*.7,r+1.27,20],13,8)
 }
 // Knuckles under the fabric, and the seams between the fingers.
 for(const [t,z,k] of [[.205,14,1],[.115,9,.96],[.02,8,.9],[-.075,11,.82]]){
   const at0=at(z,t,.2);kit.ellipsoid(FABRIC,[.150,.163,.187],at0,[10.5*k,8.6*k,12.5*k],14,9)
 }
 for(const t of [.16,.068,-.028])kit.tube(FABRIC,foam,times(16,u=>at(-4+26*u,t,.9)),.8,4)
 const pad=(u,v)=>{
    const a=6.283*u,w=1.25+.65*Math.sin(v*Math.PI)
    // Closed at both ends, or a dark opening shows at the root of the thumb.
    const center=bezier([187,-4,24],[177,12,37],[164,24,41],[151,31,37],v),shut=Math.sqrt(Math.max(0,1-(2*v-1)**6))
    return m(add(center,[Math.cos(a)*9.6*w*shut,Math.sin(a)*8.2*w*shut,-Math.cos(a)*5.4*w*shut]))
 }
 kit.patch(FABRIC,navy,18,14,pad)
 finger(kit,s,[[171,6,47],[157,22,44.7],[145,36,36],[136,46,24],[129,54,10],[126,56,-2],[124,54,-7]],12.9,true)
 // Elastic knit bridges glove and sleeve, in rings that follow the forearm.
 kit.patch(FABRIC,navy,26,30,(u,v)=>{
   const a=u*tau,p=(v-.5)*Math.PI,ring=1+.030*Math.sin(v*78)*Math.cos(p)
   return m([wrist[0]+30.4*ring*Math.cos(a)*Math.cos(p),wrist[1]+33.8*ring*Math.sin(a)*Math.cos(p)-4*Math.sin(p),wrist[2]+34*Math.sin(p)])
 })
 kit.tube(FABRIC,matte,times(24,u=>at(70,u,1.83)),2.29,6)
 return kit
}
function sleeve(upper){
 const kit=new Kit()
 const shape=upper?cubic([[0,42],[.041,59],[.112,65],[.3,61],[.524,54],[.73,49],[.924,46],[1,41]])
                 :cubic([[0,45],[.085,48],[.195,51],[.39,48],[.59,43],[.751,37],[.85,34],[1,28]])
 const at=(u,v,d=0)=>{
   const a=tau*u
   const cuff=upper?smooth(.37,.97,v):smooth(.755,.96,v)
   const h=Math.sin(a*2+v*5.61)
   const chamfer=2.42*Math.sin(5*a+v*11)+1.4*Math.cos(8*a-v*8.34)
   const fold=(.35+.65*cuff)*(Math.sin(v*46+h*2.5)+.47*Math.cos(63*v-a*2.))*.076
   const r=(shape(v)[0]+d+chamfer)*(1+fold)
   const outer=Math.cos(a),up=Math.sin(a)
   return [r*outer,r*up,285*v]
 }
 kit.patch(FABRIC,[.128,.134,.15],48,34,(u,v)=>at(u,v))
 // Local x is the hinge of the elbow, the one line of the sleeve that a bend
 // does not stretch. The stripe runs along it and on over the joint.
 for(const q of [0,.5]){
   const stripe=(u,v,d)=>at(q+(u-.5)*4/48,v,d)
   kit.patch(FABRIC,[.097,.267,.52],4,34,(u,v)=>stripe(u,v,1.15))
   kit.tube(FABRIC,lightPad,times(34,v=>stripe(.9,v,2.2)),1.68,6)
   const e=q?-1:1,over=(w,l,d=0)=>[e*Math.sqrt((47.6+d)**2-w*w-l*l),e*w,upper?285-l:l]
   kit.patch(FABRIC,[.097,.267,.52],6,8,(u,v)=>over((u-.5)*23,(upper?1-v:v)*25))
   kit.tube(FABRIC,lightPad,times(9,v=>over(9.4,v*25,.9)),1.68,6)
 }
 for(const j of [0,1])kit.patch(FABRIC,navy,48,2,(u,v)=>plus([0,0,285*j],at(u,j),v))
 if(!upper){
   const f=(t,d=0)=>{
     const p=[[41,209],[42,213],[40,237],[38,261],[34,277],[33,282],[27,288]]
     const h=Math.min(p.length-2,Math.floor(t))
     const r=mix(p[h][0],p[h+1][0],t-h)+d,z=mix(p[h][1],p[h+1][1],t-h)
     return u=>[r*Math.cos(tau*u),r*Math.sin(tau*u),z]
   }
   kit.patch(FABRIC,navy,34,12,(u,v)=>f(v*6)(u))
   kit.patch(FABRIC,matte,34,1,(u,v)=>f(6,v*-26)(u))
   kit.patch(FABRIC,matte,34,1,(u,v)=>f(0,v*-18)(u))
   kit.patch(FABRIC,racing,34,3,(u,v)=>f(1.48+.38*v,.87)(u))
   kit.patch(FABRIC,lightPad,34,2,(u,v)=>f(1.948+.135*v,.86)(u))
   kit.tube(FABRIC,black,times(34,f(1.05,.47)),1.37,5)
   kit.tube(FABRIC,foam,times(34,f(5,.22)),1.28,5)
   for(const a of [2.67,2.83,3.8,4.03])kit.tube(FABRIC,foam,times(34,f(a,.15)),.97,4)
 }
 return kit
}
const side=new T.Vector3(),frame=new T.Matrix4()
function segment(mesh,a,b,hinge){
 const direction=b.clone().sub(a)
 const d=direction.length()
 mesh.position.copy(a)
 mesh.scale.set(1,1,d/.285)
 direction.normalize();side.crossVectors(direction,hinge).normalize()
 mesh.quaternion.setFromRotationMatrix(frame.makeBasis(hinge,side,direction))
}
const v=(x,y,z)=>new T.Vector3(x*.001,y*.001,z*.001)
// Arms weigh something. The elbow keeps still for a moment when the car jumps,
// swings out in a bend and comes back; on a long straight the hands sink a
// little on the rim. Metres and radians, clamped to what a tight grip allows.
function limbs(){
 const lift=new Spring(2.7,.38),sway=new Spring(2.1,.45),surge=new Spring(2.4,.5),rest=new Spring(.9,1)
 const still={up:0,out:0,fore:0,low:0,breath:0};let then=NaN,calm=0,pose=still
 return (angle,c)=>{
   const dt=c.time-then;then=c.time
   // Drawn time runs ahead of the physics and may step back a hair.
   if(dt<=0&&dt>-.05)return pose
   if(!(dt>0&&dt<.25)){for(const s of [lift,sway,surge,rest])s.set(0);lift.set(c.bob||0);calm=0;return pose=still}
   const quiet=Math.abs(angle)<.09&&Math.abs(c.ay)<1.4&&Math.abs(c.ax)<3&&Math.abs(c.u)<34&&(c.shift?.age??9)>.8
   calm=quiet?calm+dt:0
   return pose={up:clamp((lift.to(c.bob||0,dt)-(c.bob||0))*1.5,-.022,.022),
     out:clamp(-sway.to(clamp(c.ay,-14,14),dt)*.0021,-.024,.024),fore:clamp(-surge.to(clamp(c.ax,-13,10),dt)*.0017,-.018,.018),
     low:rest.to(calm>3?1:0,dt),breath:Math.sin(c.time*1.55)}
 }
}
export function arms(parent,material){
 const pivot=group(parent,'grip axis',hub,[columnAngle,0,0])
 const controls=sides.map(s=>{
   const arm=group(parent,s<0?'left sleeve':'right sleeve')
   const turn=group(pivot,s<0?'left grip':'right grip')
   const gloveMesh=attach(()=>glove(s),turn,material,'glove')
   const upper=attach(()=>sleeve(true),arm,material,'upper')
   const lower=attach(()=>sleeve(false),arm,material,'forearm')
   const elbow=attach(()=>{
     const bent=new Kit()
     bent.ellipsoid(FABRIC,navy,[0,0,0],[46.5,46,47],20,13)
     // Where the two stripes meet, a round patch closes the corner.
     for(const e of [-1,1])bent.patch(FABRIC,[.097,.267,.52],16,4,(u,v)=>{const q=11.5*v,w=q*Math.cos(tau*u)*e,l=q*Math.sin(tau*u);return [e*Math.sqrt(47.5*47.5-q*q),w,l]})
     return bent
   },arm,material,'elbow')
   const joint=v(s*wrist[0],wrist[1],wrist[2])
   return ({angle,shift},c,life)=>{
      // Slide the relaxed hand before its wrist crosses the dial. Regrip
      // on the next quadrant while the opposite palm is carrying the load.
      const magnitude=Math.abs(angle),lifting=angle*s>0
      const start=lifting?.92:1.75
      const reach=lifting?1.39:2.107
      const follow=Math.min(magnitude,start)+(reach-start)*Math.tanh(Math.max(0,magnitude-start)/(reach-start))
      const pull=smooth(lifting?2.13:1.98,lifting?3.43:2.97,magnitude)
      const push=smooth(lifting?3.34:2.96,lifting?4.65:4.27,magnitude)
      const unwind=smooth(4.94,6.27,magnitude)
      const q=follow-pull*(reach+.24)+push*(lifting?1.23:1.51)-unwind*(lifting?.819:1.07)
      const lift=Math.sin(Math.PI*pull)+Math.sin(Math.PI*push)
      const click=Math.max(0,s*shift)*(1-smooth(.62,1.3,magnitude))
      turn.rotation.z=Math.sign(angle)*q-s*life.low*.15*(1-smooth(.09,.3,magnitude))
      gloveMesh.position.x=s*(.008*lift-.007*click)
      gloveMesh.position.z=.017*lift-.011*click
      gloveMesh.position.y=.008*click
      const bend=smooth(.63,1.56,q)*(lifting?1:-.42)
      // Brace through the lower palm on the brakes. The loaded arm
      // tightens before the inside hand slides across the rim.
      const brace=smooth(1,11,-c.ax)*(1-lift)
      const tension=smooth(1,10,-s*c.ay)*(1-lift)
      gloveMesh.position.z-=.0028*brace
      gloveMesh.rotation.x=.718*bend-.048*click-.029*brace
      gloveMesh.rotation.y=s*(.12*lift-.055*click+.024*tension)
      gloveMesh.rotation.z=s*.064*lift
      gloveMesh.position.y-=.004*bend
      gloveMesh.rotation.x+=.010*life.breath*life.low-.05*life.low+life.up*1.1
      gloveMesh.rotation.y+=life.out*.9
      const end=joint.clone().applyQuaternion(gloveMesh.quaternion).add(gloveMesh.position).applyQuaternion(turn.quaternion).applyQuaternion(pivot.quaternion).add(pivot.position)
      const shoulder=v(-343+170*s-1.54*c.ay+900*life.out*.4,806+.83*c.ax+500*life.up+1.6*life.breath,197+1.65*c.ax-34*smooth(.91,1.81,q))
      const dir=end.clone().sub(shoulder)
      const length=dir.length()
      dir.normalize()
      const aim=v(s*(294+260*smooth(.54,1.13,q)+28*tension),-392+32*brace,-138)
      aim.addScaledVector(dir,-aim.dot(dir)).normalize()
      const upperL=.304,lowerL=.272
      const along=(length*length+upperL*upperL-lowerL*lowerL)/Math.max(.15,length*2)
      const h=Math.sqrt(Math.max(.0005,upperL*upperL-along*along))
      const jointPos=shoulder.clone().addScaledVector(dir,along).addScaledVector(aim,h)
      // Only the elbow is free: wrist and shoulder hold it.
      jointPos.x+=life.out;jointPos.y+=life.up-.012*life.low;jointPos.z+=life.fore
      jointPos.y=Math.min(.666,jointPos.y)
      elbow.position.copy(jointPos)
      const hinge=jointPos.clone().sub(shoulder).cross(end.clone().sub(jointPos)).normalize()
      segment(upper,shoulder,jointPos,hinge)
      segment(lower,jointPos,end,hinge);elbow.quaternion.copy(lower.quaternion)
   }
 })
 const life=limbs()
 return (wheel,c)=>{const l=life(wheel.angle,c);for(const turn of controls)turn(wheel,c,l)}
}

