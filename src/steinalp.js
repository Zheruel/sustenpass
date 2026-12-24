import {elevation,plan} from './elevation.js'
import {mult,obox,rand} from './graphics.js'
import {encode,roofs} from './joinery.js'

const timber=[.253,.175,.133],old=[.327,.233,.169],dark=[.137,.098,.077]
const white=[.783,.764,.711],cap=[.175,.181,.183],zinc=[.467,.478,.472]
const slate=[.348,.354,.363],wall=encode(23,[.854,.806,.727])

function pier(e,m,w=.791,y=-.71){
 const height=2.527-y
 e.box(wall,m,y+height*.5,.087,w,height,.183)
 e.box(encode(16,[.494,.464,.42]),m,2.526,.112,w+.034,.061,.231)
 e.stamp(m,y+height*.5,w,height,.184,.302)
}
function belt(e,y,col=timber){
 const m=e.w*.5
 e.box(col,m,y,.068,e.w+.17,.197,.167)
 e.trim(mult(col,1.263),m,y+.09,.137,e.w+.177,.021,.061)
 e.stamp(m,y-.093,e.w,.09,.16,.532)
}

function street(e){
 // A small group of service windows, the entry under the deep timber
 // lintel, then two long banks of glazing between the rendered piers.
 for(const m of [2.068,4.551,5.947])e.sash(m,1.121,m<3?.769:.497,.704,1,2)
 e.door(8.7,.148,1.649,2.024,true,timber)
 e.box(dark,8.7,2.273,.182,2.312,.226,.389)
 for(let j=0;j<2;j++)e.box(encode(16,[.441,.425,.394]),8.7,.045-.153*j,.583+.298*j,2.139+.09*j,.157,.327)
 for(const m of [6.902,10.655,14.678,18.442])pier(e,m,m===18.442?.711:.958)
 for(const m of [12.645,16.612])e.sash(m,.572,2.246,1.487,3,5)
 // Enamel notice board on the left of the door.
 e.box(old,.616,1.491,.136,.977,1.297,.113)
 e.box(white,.616,1.49,.198,.867,1.173,.029)
 e.trim(zinc,.616,2.172,.208,1.13,.052,.247)
 for(let i=0;i<13;i++)e.trim(i<2?timber:cap,.589,1.964-i*.077,.216,.732-(i%3)*.035,i<2?.031:.013,.009)
 belt(e,2.425)
 for(const u of [.067,3.319,6.977,10.874,14.73,18.7])e.post(u,2.48,e.head(u)-.148,.213,.254)
 // The high eastern end has two habitable storeys over the stone base.
 for(const m of [1.961,5.177])e.sash(m,3.167,.854,1.121,1,4,m>3,old)
 for(const m of [8.98,12.803,16.246])e.sash(m,3.15,1.621,1.138,2,4,true,old)
 for(const m of [2.199,5.114])e.sash(m,5.987,.853,1.231,1,4,true,old)
 e.sash(8.673,5.987,1.663,1.231,2,4,true,old)
 e.sash(11.701,5.922,.467,.707,1,2)
 e.box(timber,7.621,5.209,.05,15.224,.117,.123)
 e.trim(cap,11.291,6.718,.137,.184,.196,.231)
 e.trim(encode(13,white),11.291,6.693,.276,.138,.141,.129)
 e.spout(18.509,-.342,3.53,.909)
}

function garden(e){
 // Back entrance and the three double-height plaster returns on the
 // uphill side. The gable ridge at this end is at u=12.1 m.
 for(const m of [.46,3.57,7.42,11.276,15.132,18.358])pier(e,m,.846)
 for(const m of [2.011,9.383,13.227])e.sash(m,.64,1.983,1.438,3,5)
 e.door(5.47,.025,1.923,2.081,true,old)
 e.door(16.838,.231,1.149,1.992,false,old)
 belt(e,2.414)
 for(const m of [.112,3.493,7.437,11.237,15.099,18.66])e.post(m,2.484,e.head(m)-.179)
 for(const m of [2.507,5.651,9.337,13.175,16.981]){
  const pair=m<11
  e.sash(m,3.113,pair?1.532:.874,1.044,pair?2:1,4,m>3,old)
 }
 for(const m of [6.896,9.57,13.207,16.828]){
  const small=m<7,pair=!small&&m<15
  e.sash(m,5.881,small?.39:pair?1.626:.877,small?.736:1.188,pair?2:1,4,!small,old)
 }
 e.box(timber,11.213,5.238,.066,15.17,.142,.159)
 e.spout(.242,-.275,3.511,.649)
}

function annex(side){
 const near=side(7)
 near.door(3.233,.554,1.062,2.035,true,old)
 for(const m of [.09,5.897])near.post(m,.411,near.head(m)-.17,.183,.263)
 near.post(1.082,.418,4.947,.113,.11,timber)
 for(const m of [1.659,4.575])near.sash(m,3.478,.969,.932,1,2,true,old)
 for(const y of [2.846,3.223])near.box(old,2.971,y,.45,5.731,.119,.162)
 for(const m of [.408,2.463,4.089,5.563]){
  near.box(timber,m,3.03,.313,.144,.544,.518)
  near.trim(cap,m,3.223,.565,.066,.059,.089)
 }
 const kitchen=side(6)
 for(const m of [1.137,2.768,4.244])kitchen.sash(m,1.684,.783,.719,1,2)
 kitchen.sash(4.026,3.441,.675,.686,1,2)
 kitchen.box(old,kitchen.w*.5,2.86,.079,kitchen.w+.16,.173,.169)
 kitchen.post(.134,.491)
 const end=side(5)
 for(const m of [1.372,3.097,4.777])end.sash(m,1.698,.897,.773,1,2)
 end.door(7.397,.879,1.506,2.039,false,old)
 end.spout(.311,.695,3.121,.427)
 end.spout(9.591,.506,3.08,.462)
 const flank=side(4)
 flank.sash(1.271,1.511,.812,1.114)
 flank.door(3.672,.835,1.321,1.985,true)
 flank.sash(1.313,3.603,.612,.732,1,2)
 const high=side(3)
 for(const m of [.863,3.344]){
  high.sash(m,1.319,1.042,1.096)
  high.sash(m,3.523,.931,1.156,1,4,true)
 }
 high.post(2.102,.584)
 const utility=side(2)
 utility.sash(1.421,1.46,1.093,1.217)
 utility.sash(1.421,3.632,.903,1.096)
}

function lowWall(e){
 // Under the long, low eave the old wall has three cross windows
 // above, with bigger casements and a pair of solid piers below.
 belt(e,2.432)
 for(const m of [.37,4.85,7.203,11.664])pier(e,m,.764)
 for(const m of [2.615,9.466])e.sash(m,.485,2.246,1.556,3,5)
 for(const m of [1.512,5.94,10.408])e.sash(m,2.762,1.042,.659,2,2)
 for(const m of [.079,4.74,7.31,11.98])e.post(m,2.443,e.head(m)-.113)
 for(let y=-.153;y<2.561;y+=.25)e.trim(cap,6.081,y,.131,.483,.033,.076)
 for(const dx of [-.227,.227])e.box(zinc,6.081+dx,1.41,.148,.053,3.201,.049)
}

function stacks(b,f,frame){
 const {at,across,inward}=frame
 const block=(batch,u,v,y,w,h,d,col)=>obox(batch,at(u,y,v),mult(across,w/2),[0,h/2,0],mult(inward,d/2),col)
 for(const v of [3.219,6.628]){
  const u=-.368,y=8.435
  block(b,u,v,y-.845,.526,1.673,.623,cap)
  block(b,u,v,7.246,.728,.136,.819,zinc)
  block(b,u,v,y-.084,.582,.139,.671,cap)
  block(b,u,v,y,.638,.068,.715,zinc)
  block(f,u,v,y+.112,.329,.21,.312,[.094,.093,.092])
  block(f,u,v,y+.24,.559,.062,.509,cap)
  for(const s of [-1,1])block(f,u+.201*s,v,y+.119,.027,.207,.026,zinc)
 }
}

function boulder(stage,frame){
 // The large glacial erratic in front of the north door stands alone.
 // Loose pieces collect on the downslope side near the parking area.
 const group=[],rng=rand(18927)
 const stone=(u,v,size)=>{
  const [x,,z]=frame.at(u,0,v),y=stage.world.land(x,z)
  group.push([x,y,z,size])
  if(size>.52)stage.world.mark(x,z,size*.51,'rock',size*.61)
 }
 stone(8.66,-5.616,5.127)
 stone(10.667,-5.988,1.544)
 stone(7.181,-5.339,1.153)
 for(let i=0;i<101;i++){
  const a=rng()*Math.PI*2,r=1.669+rng()*1.685
  stone(8.98+r*Math.cos(a),-5.731+.659*r*Math.sin(a),.143+rng()*.395)
 }
 ;(stage.rockeries??=[]).push(group)
}

export function steinalp(stage,b,f,p,sections,shade,verts,roof){
 const rng=rand(11003),frame=plan(p[1],sections[0])
 const side=i=>elevation(b,f,p,sections[i],shade,rng)
 street(side(0))
 garden(side(1))
 annex(side)
 lowWall(side(8))
 roofs(b,p,verts,roof,slate)
 stacks(b,f,frame)
 boulder(stage,frame)
 // Follow the measured boundary of the side wing. The lower courses of
 // the shed are granite, while the link has timber down to its base.
 return {
  roof:encode(11,slate),
  wall(a,b,c){
   const u=(frame.local(a)[0]+frame.local(b)[0]+frame.local(c)[0])/3
   if(u< -5.83)return encode(8,old)
   if(u< -.061)return encode(26,[.312,.209,.154])
   return encode(1,[.347,.253,.194])
  },offset:-.097
 }
}
