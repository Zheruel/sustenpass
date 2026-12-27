import * as T from 'three'
import {sweep} from './rotation.js'
import {forging} from './forging.js'
import {brakeRotor,capIndices} from './ceramic.js'
import {caliper} from './caliper.js'
import {upright} from './upright.js'
import {part} from './packed.js'
import {Kit,BLACK,RUBBER,METAL,ALLOY,TREAD,ink,black,tau,canvasTexture} from '../model.js'
import {add} from '../graphics.js'
import {mix,smooth} from '../route.js'
import {steel,deep,mount} from './curves.js'
import {word,gt3} from './identity.js'

const SIDEWALL=21,CENTRE=22
const satin=[.158,.165,.188],graphite=[.293,.299,.324]
const sideRubber=[.099,.103,.119],sticky=[.122,.126,.138]
const blackSteel=[.224,.225,.233]
function radial(body,s,k,c,profile,steps=64,uv){
 body.patch(k,c,steps,profile.length-1,(u,v)=>{
   const [x,r]=profile[Math.round(v*(profile.length-1))]
   return [s*x,r*Math.cos(u*tau),r*Math.sin(u*tau)]
 },uv)
}
function tyre(body,s,front,w,R,r){
 // Thin bead seats, rim protector, embossed panels and rounded shoulder.
 const wall=[
  [w-8,r+3],[w-4,r+12],[w-1.6,r+16.8],[w+.15,r+19.2],[w+.35,r+21.5],
  [w-.17,r+26],[w-.03,r+37],[w+.65,R-38],[w+.23,R-31],[w-1.28,R-22],
  [w-3.72,R-16],[w-7.9,R-10.1],[w-13,R-5.3],[w-19.4,R-2.2],[w-24,R-1.3]
 ]
 const side=wall.slice(0,11),shoulder=wall.slice(10)
 radial(body,s,SIDEWALL,sideRubber,side,112,(u,v)=>{
   const radius=side[Math.round(v*(side.length-1))][1]
   return [-s*u,(radius-r-11)/(R-r-10)]
 })
 radial(body,s,TREAD,sticky,side.map(([x,y])=>[-x,y]),56,(u,v)=>[u,0])
 // Cup 2 has a wide outside land. Keep drainage grooves in the mesh so
 // their side walls and depth stay visible when the wheel is on lock.
 const W=w-24,cut=[]
 for(const [t,h0] of [[.238,6.6],[.424,6.9],[.612,5.32]]){
   const x=mix(-w,w,t),h=front?h0:h0*1.14
   cut.push([x-h-1,0],[x-h,-.53],[x-h+1.6,-5.7],[x+h-1.6,-5.7],[x+h,-.5],[x+h+1,0])
 }
 const section=[...shoulder.map(([x,y])=>[-x,y]),...cut.map(([x,h])=>[x,R-1.31*(x/W)**2+h]),...shoulder.reverse()]
 radial(body,s,TREAD,sticky,section,112,(u,v)=>[s<0?u:1-u,.5+.5*section[Math.round(v*(section.length-1))][0]/w])
}
function barrel(body,s,w,r){
 const d=w-4
 const run=(k,c,p,n=64)=>radial(body,s,k,c,p,n)
 run(45,[.078,.08,.086],[[-d+1,r-2],[-d,r-7],[-d+5,r-12],[-d+15,r-14],[d-22,r-14]])
 run(ALLOY,satin,[[d-22,r-14],[d-9,r-10],[d-4,r-7],[d,r]])
 run(ALLOY,blackSteel,[[d,r],[d+1.76,r+2.7],[d+2.1,r+5.9],[d+.66,r+10.92],[d-.63,r+12.1],[d-6,r+13.8]])
 // Where the shader draws the coloured line: more steps for a true circle.
 run(ALLOY,blackSteel,[[d+2.06,r+4.0],[d+2.45,r+4.6],[d+2.55,r+6],[d+1.92,r+7.3],[d+1.34,r+8.1]],100)
 run(METAL,graphite,[[d+1.6,r+1],[d+1.3,r+.04]],72)
 const stem=[s*(d-31),r-15,0],cap=[s*(d-15),r-29,0]
 body.shell(RUBBER,black,stem,cap,6.6,4.1,14)
 body.shell(METAL,steel,cap,add(cap,[s*4,-3,0]),4.5,4.5,12)
 body.shell(BLACK,black,add(cap,[s*4,-3,0]),add(cap,[s*10,-8,0]),5.1,4.6,12)
}
function centre(body,s,cap){
 const run=(k,c,profile,n=72)=>radial(body,s,k,c,profile.map(([x,r])=>[x+cap,r]),n)
 run(ALLOY,satin,[[-52,62],[-34,62],[-23,60],[-16,58],[-13,56],[-12.4,53]])
 run(ALLOY,graphite,[[-12.4,53.35],[-11.6,52.6],[-11.2,51.74],[-11.5,50.4]])
 run(BLACK,deep,[[-11.9,51.4],[-10,50],[-10,30]])
 // Fifteen drive teeth with bevelled flanks, leaving an annulus between
 // the nut and the counterbore for the two curved legends.
 const tooth=[0,.17,.245,.31,.69,.755,.83],rise=[0,0,.62,1,1,.62,0]
 const n=15*tooth.length
 body.patch(ALLOY,[.11,.117,.13],n,6,(u,v)=>{
   const i=Math.round(n*u),j=i%tooth.length
   const q=tau*(Math.floor(i/tooth.length)+tooth[j])/15
   const a=rise[j]*5.5
   const [r,x]=[[34,-10],[34+a,-8.6],[34+a,-.82],[33.5+.93*a,.19],[32+.66*a,1.22],[27.5,1.75],[26.5,.87]][Math.round(v*6)]
   return [s*(cap+x),Math.cos(q)*r,Math.sin(q)*r]
 })
 for(const [a,b,x]of [[33.7,50.9,-9.41],[.01,26.6,1.19]]){
    body.patch(CENTRE,blackSteel,72,1,(u,v)=>{
      const r=mix(a,b,v),q=u*tau
      return [s*(cap+x),r*Math.cos(q),r*Math.sin(q)]
    },(u,v)=>{
      const k=mix(a,b,v)/103,q=u*tau
      return [.5-s*k*Math.sin(q),.5+k*Math.cos(q)]
    })
 }
 run(ALLOY,graphite,[[1.04,26.34],[1.68,26.85],[1.1,27.56]])
}
// Vehicle, suspension and tape are ordered LF, RF, LR, RR. The scene
// is constructed one side at a time, so creation order is different.
export function wheelIndex(front,side){return (front?0:2)+(side>0?1:0)}

export function wheel(parent,mat,front,s){
 const w=front?127.5:157.5,R=front?343.25:361.2,r=front?264:281
 const track=front?800.5:776.5,h=front?329:347
 const cap=front?92.5:105.5
 const group=new T.Group()
 parent.add(group)
 group.position.set(s*track*.001,h*.001,front?-1.296:1.161)
 const build=kit=>{const out=new Kit();mount(out,kit);return out.geom()}
 const spinning=part(group,front?'front rim':'rear rim',mat,()=>{
   const a=new Kit()
   tyre(a,s,front,w,R,r)
   barrel(a,s,w,r)
   centre(a,s,cap)
   const count=brakeRotor(a,s,front)
   forging(a,s,w,r,cap)
   const geometry=build(a)
   geometry.userData.continuous=count
   return geometry
 })
 const caps=capIndices(front),whole=[caps,spinning.geometry.userData.continuous]
 spinning.geometry.setDrawRange(caps,Infinity)
 const state={value:new T.Vector2(0,+front)},contact={value:new T.Vector2(1,0)},shear={value:0}
 // Share the program and lighting, but keep the motion of the printed
 // sidewall, hub and disc local to this wheel, even when its mate locks.
 if(mat.uniforms)spinning.material=new T.ShaderMaterial({
   vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,side:mat.side,defines:mat.defines,
   uniforms:{...mat.uniforms,wheelState:state,tyreContact:contact,tyreShear:shear}
 })
 const exposure=mat.uniforms?sweep(spinning,spinning.material,s,w,r,cap):null
 const turn0=front?.047:-.034,slot=wheelIndex(front,s)
 part(group,front?'front brake':'rear brake',mat,()=>{
    const b=new Kit()
    caliper(b,s,front)
    upright(b,s,front)
    return build(b)
 })
 group.rotation.order='YZX'
 group.rotation.z=s*(front?.022:.027)
 return (c)=>{
   group.rotation.y=front?-Math.atan2(2.457*Math.tan(c.steer),2.457-s*.74*Math.tan(c.steer)):-c.steerRear
   const motion=c.axleMotion?.[slot]??c.spinAngle*.351/(front?.336:.351)
   spinning.rotation.x=turn0-motion
   if(exposure){
     const [caps,continuous]=spinning.geometry.userData.ends||whole
     const velocity=Math.abs(c.axleSpeeds[slot]),rate=velocity/(front?.336:.351)
     state.value.x=velocity
     // Normal and lateral force in static wheel loads. Replay actors
     // without a live contact solver still carry suspension travel.
     const wheel=c.wheels?.[slot],rest=front?2923:4481
     const load=wheel?wheel.fz/rest:1+(c.susp?.[slot]||0)*13
     shear.value=Math.max(-1.35,Math.min(1.35,(wheel?.fx||0)/rest))
     contact.value.set(Math.max(0,Math.min(2,load)),Math.max(-1.6,Math.min(1.6,(wheel?.fy||0)/rest)))
     spinning.geometry.setDrawRange(velocity>1.8?0:caps,velocity>1.8?continuous:Infinity)
     exposure(rate,velocity)
   }
 }
}

// Original type masks on moulded surfaces. No photographic wheel or badge
// textures. The tyre map is in circumferential, radial coordinates.
function sidewall(front){
 const t=canvasTexture(4096,192,(c,w,h)=>{
   c.fillStyle='#777';c.fillRect(0,0,w,h)
   c.fillStyle='#505050';c.fillRect(0,70,w,72)
   for(const y of [6,12,22,25,33,41,49,56,60,67,144,148,167,175]){
     c.fillStyle='#979797';c.fillRect(0,y,w,1.14)
     c.fillStyle='#656565';c.fillRect(0,y+1,w,1.2)
   }
   for(let i=0;i<298;i++){
      c.fillStyle='#838383';c.fillRect(i*w/298+6,21,1.5,35)
   }
   // Text widths along the circumference in the unwrapped mould.
   const label=(title,x,y,width,font,col='#d7d7d7')=>{
     c.save();c.font=font+' Arial';c.fillStyle=col
     c.translate(x,y);c.scale(width/c.measureText(title).width,1)
     c.fillText(title,0,0);c.restore()
   }
   const size=front?'255/35 ZR 20':'315/30 ZR 21',rating=front?'(97Y)':'(105Y)'
   for(let i=0;i<2;i++){
      c.save();c.translate(i*w/2,0)
      label('MICHELIN',32,127,392,'900 italic 56px')
      label('PILOT SPORT',456,117,251,'700 italic 32px')
      label('CUP 2',728,119,124,'900 italic 36px')
      c.fillStyle='#8c8c8c';c.fillRect(891,70,448,72)
      for(let j=0;j<14;j++)for(let k=0;k<2;k++){
        if((j+k)%2!==0)continue
        c.fillStyle='#383838';c.fillRect(891+j*32,70+k*36,32,36)
      }
      label(size,1394,115,223,'700 italic 32px')
      label(rating,1632,115,80,'bold 24px','#b7b7b7')
      label('EXTRA LOAD',1742,98,118,'bold 17px','#b4b4b4')
      label('RADIAL TUBELESS',1742,120,128,'bold 13px','#b8b8b8')
      label('OUTSIDE',1916,112,92,'bold 19px','#c8c8c8')
      label('MICHELIN    TOTAL PERFORMANCE',83,55,257,'600 14px','#aaa')
      label('TREAD   ·   RADIAL   STEEL  +  POLYAMIDE',420,56,328,'600 13px','#aaa')
      label('MADE IN FRANCE',972,57,179,'600 16px','#a5a5a5')
      label('PILOT SPORT CUP 2',1419,57,208,'600 16px','#aaa')
      c.restore()
   }
 })
 t.wrapS=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.anisotropy=8
 return t
}
function lockMap(){
 const map=canvasTexture(768,768,(c,w,h)=>{
   c.fillStyle='black';c.fillRect(0,0,w,h)
   c.translate(w*.5,h*.5);c.scale(w/512,h/512)
   c.fillStyle='#dadfe4';c.strokeStyle='#e3e7ec';c.textAlign='center'
   const arc=(str,angle,length,size)=>{
     c.font='600 '+size+'px Arial'
     const width=c.measureText(str).width
     let offset=-width*.5
     for(const ch of str){
       const d=c.measureText(ch).width
       c.save();c.rotate(angle+length*(offset+d*.5)/width)
       c.fillText(ch,0,-216);c.restore();offset+=d
     }
   }
   arc('CENTERLOCK',0,.66,16)
   arc('‹ ‹ ‹   LÖSEN / REMOVE',1.293,1.53,18)
   arc('ANZIEHEN / TIGHTEN   › › ›',-1.42,1.8,18)
   arc('STOP',Math.PI,.19,11)
   for(let i=-6;i<=6;i++){
     c.save();c.rotate(Math.PI+i*.105)
     if(Math.abs(i)>1)c.fillRect(-.85,-226,1.7,i%3===0?10:5)
     c.restore()
   }
   c.fillRect(-3,-214,6,9);c.fillRect(-3,206,6,9)
   c.scale(1.48,-1.47)
   for(const g of gt3){c.beginPath();g.forEach(([x,y],i)=>{const X=x-61+.43*(y-12.5),Y=y-12.5;i?c.lineTo(X,Y):c.moveTo(X,Y)});c.closePath();c.fill()}
 })
 map.anisotropy=8
 return map
}
function brakeMap(){
 const t=canvasTexture(1024,256,(c,w,h)=>{
   c.fillStyle='#000';c.fillRect(0,0,w,h)
   c.save()
   c.translate(3,h/2-3);c.scale((w-6)/381,-(h/2-6)/20)
   c.fillStyle='#fff';c.strokeStyle='#000';c.lineWidth=1.27
   word.forEach(([outline,holes=[]],i)=>{
     c.beginPath()
     for(const ring of [outline,...holes]){
       ring.forEach(([x,y],j)=>j?c.lineTo(x+i*56,y):c.moveTo(x+i*56,y))
       c.closePath()
     }
     c.fill('evenodd');c.stroke()
   })
   c.restore()
   c.fillStyle='#fff';c.textAlign='center'
   c.font='600 52px Arial'
   for(const [i,name] of ['PCCB','PORSCHE','410×36','390×32'].entries())c.fillText(name,(i+.5)*w/4,242,230)
   c.font='500 65px Arial'
   c.fillText('➝ L',128,183,187);c.fillText('R ➝',384,183,187)
   c.font='600 24px Arial'
   for(const [i,lines] of [['made in','Germany'],['PORSCHE','PCCB']].entries()){
     for(const [j,label] of lines.entries())c.fillText(label,640+i*256,154+j*27)
   }
 })
 t.colorSpace=T.NoColorSpace;t.anisotropy=8
 return t
}
export function wheelUniforms(){
 return {
   wheelState:{value:new T.Vector2()},tyreContact:{value:new T.Vector2(1,0)},tyreShear:{value:0},frontSidewall:{value:sidewall(true)},rearSidewall:{value:sidewall(false)},
   hubMap:{value:lockMap()},brakePrint:{value:brakeMap()},roadUp:{value:new T.Vector3(0,1,0)}
 }
}
