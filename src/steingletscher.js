import {wallSigns} from './wallSigns.js'
import {Batch,mult,obox,rand} from './graphics.js'
import {restaurantTerrace,deck} from './terrace.js'
import {restaurant,windows,glazing} from './dining.js'
import {plan,elevation} from './elevation.js'
import {beam,encode} from './joinery.js'

// At Steingletscher the gable sits behind a separate, single-storey
// dining wing. Keep the surveyed planes and work in their own coordinates.
// Section 21 is the gable, x runs across it and z uphill into the building.
const ivory=[.856,.852,.803],putty=[.641,.627,.596],zinc=[.408,.426,.44]
const bronze=[.36,.259,.188],dark=[.131,.111,.094],slate=[.198,.209,.216]
const black=[.076,.071,.061],silver=[.586,.6,.594]

export function hotelFrame(base,sections){
 return plan(base,sections[21])
}

function guestRooms(e,centres){
 const {w,box}=e
 // The upper row was replastered with the rest of the accommodation.
 // The three rows share the same reveals and timber casements.
 for(const m of centres)for(const y of [2.614,5.234,7.931])
  e.window(m,y,.947,1.373,'room',2,[.654,.622,.553])
 for(const m of [.15,w-.15])box(putty,m,6.097,.047,.294,7.523,.111)
}

function endWall(b,f,e,rear){
 const {w,box,point}=e
 const centre=w*.5,edge=9.802
 const ridge=point(centre,11.603,.093)
 for(const m of rear?[1.51,4.23,6.99,9.52]:[3.527,centre,7.574]){
  if(rear)e.window(m,3.54,.95,1.365,'room')
  for(const y of [5.228,7.913])e.window(m,y,.884,1.28,'room',2,[.634,.613,.551])
 }
 for(const m of [.258,w-.258])box(putty,m,rear?6.304:6.558,.057,.501,rear?7.275:6.811,.13)
 for(const m of [-.311,w+.311]){
  beam(b,point(m,edge,.077),ridge,.176,.162,slate)
  beam(f,point(m,edge+.064,.181),point(centre,11.667,.181),.057,.05,silver)
 }
 // Circular attic light, with a masonry return, a zinc rim and crossbars.
 const y=10.556
 const at=(i,r,z)=>point(centre+r*Math.sin(i*Math.PI/14),y+r*Math.cos(i*Math.PI/14),z)
 for(let i=0;i<28;i++){
  const wedge=(r,z,u,d,c)=>b.quad(at(i,r,z),at(i+1,r,z),at(i+1,u,d),at(i,u,d),c)
  wedge(.372,.016,.372,.099,putty)
  wedge(.372,.102,.301,.143,putty)
  wedge(.302,.143,.278,.093,slate)
  wedge(.278,.093,.239,.066,zinc)
  const uv=j=>[.5+.499*Math.sin(j*Math.PI/14),.5+.499*Math.cos(j*Math.PI/14)]
  b.tri(point(centre,y,.048),at(i,.267,.048),at(i+1,.267,.048),encode(4,[.064,.139,.07]),[[.5,.5],uv(i),uv(i+1)])
 }
 box(silver,centre,y,.094,.035,.532,.035)
 box(silver,centre,y,.094,.527,.036,.035)
}

function solarRoof(b,f,at){
 // Parallel bands on the terrace side of the main ridge, seated on
 // the sloping roof. Leave a service lane at the ridge and around flues.
 const roof=(x,z,h=.073)=>at(x,11.576-(x-5.497)*.281+h,z)
 const panel=encode(24,[.093,.129,.171])
 for(let row=0;row<5;row++){
  const x=6.144+row*1.042
  for(let col=0;col<19;col++){
   const z=.162+col*1.795
   if(row===0&&(col===1||col===12))continue
   b.quad(roof(x,z),roof(x+1.031,z),roof(x+1.031,z+1.782),roof(x,z+1.782),panel)
  }
  beam(f,roof(x,.153,.081),roof(x,34.239,.081),.021,.022,zinc)
 }
 for(const z of [.124,34.257])
  beam(b,roof(6.11,z,.067),roof(11.329,z,.067),.043,.081,zinc)
}

function accommodation(b,f,p,sections,shade,at){
 const random=rand(11019)
 const side=index=>elevation(b,f,p,sections[index],shade,random)
 const gable=side(21),rear=side(18)
 endWall(b,f,gable,false)
 endWall(b,f,rear,true)
 solarRoof(b,f,at)
 gable.pipe(gable.w-.106,2.833,9.917)
 rear.pipe(rear.w-.106,2.09,9.917)
 const first=side(14),wing=side(8),last=side(10)
 guestRooms(first,[.811,2.894,5.013])
 guestRooms(wing,[1.674,3.758,6.327,8.485,11.679,15.057])
 guestRooms(last,[1.337,4.126,6.737,9.162])
 for(const z of [1.04,5.56,9.82])last.window(z,1.11,1.04,1.397,'room')
 for(const e of [first,wing,last]){
  e.pipe(.047,e===last?1.048:2.36,9.91)
  const {w}=e
  e.box(zinc,.5*w,9.851,.194,w+.05,.185,.341)
  e.box(dark,.5*w,9.706,.243,w,.12,.199)
 }
 const back=side(7)
 guestRooms(back,[1.68,5.26,8.93,12.65,16.477,20.36,23.755,27.28,30.612,33.014])
 for(const m of [.15,12.66,23.72,34.])back.pipe(m,m<2?3.5:2.083,9.918)
 back.box(slate,17.119,9.851,.183,34.27,.152,.33)
 // Horizontal retaining gutter on the uphill extension.
 for(const j of [0,1,2,3,4,5,6]){
  const e=side(j)
  const count=Math.floor(e.w/2.362)
  if(j===3||j===5||j===0)
   for(let i=0;i<count;i++)e.window(e.w*(i+.5)/count,.81,1.27,.827,'utility',2,putty)
  if(j===6){
   e.window(1.34,-.783,1.572,2.351,'door',2,slate)
   e.window(2.943,.597,.713,.952,'utility',1,putty)
   e.box(putty,1.34,-.914,.419,2.17,.251,.868)
   e.box(zinc,1.34,1.763,.468,2.229,.089,1.026)
   for(const a of [.351,2.32])beam(f,e.point(a,1.191,.043),e.point(a,1.724,.747),.045,.049,slate)
   e.box(encode(13,ivory),2.394,.706,.146,.182,.266,.185)
   e.trim(slate,2.394,.859,.15,.23,.041,.262)
   e.pipe(3.54,-1.013,1.974)
  }
  if(j===1)e.window(.911,.279,1.048,1.163,'utility',2,putty)
  if(j===3||j===5)e.pipe(.138,-.17,1.976)
  if(j===4)e.window(1.346,.243,1.512,1.417,'utility',3,zinc)
  e.box(zinc,e.w*.5,1.982,.133,e.w+.081,.128,.269)
 }
 // Flue, the aerial and a service cap above the upper roof.
 const end=[5.62,13.07,21.95]
 beam(b,at(end[0],11.32,end[2]),at(...end),.447,.495,slate)
 beam(b,at(5.16,13.08,21.95),at(6.08,13.08,21.95),.721,.093,zinc)
 for(const v of [3.36,23.2]){
  beam(b,at(6.37,11.027,v),at(6.37,12.043,v),.205,.193,zinc)
  beam(b,at(6.22,12.052,v),at(6.52,12.052,v),.315,.079,slate)
 }
}

export function diningRoom(b,f,p,sections,shade,at,room){
 const random=rand(10987)
 const side=index=>elevation(b,f,p,sections[index],shade,random,index===15||index===9||index===17?room:null)
 const front=side(15),dining=side(9),other=side(17)
 for(const m of [1.874,5.34,8.8])front.window(m,-1.301,1.723,2.826,'dining',3)
 front.pipe(.062,-2.678,2.72)
 front.pipe(front.w-.058,-2.678,2.72)
 front.box(putty,front.w*.5,-1.993,.042,front.w,.144,.087)
 front.box(encode(23,[.613,.594,.533]),front.w*.5,-2.44,.037,front.w,.793,.089)
 front.box(encode(23,[.397,.376,.341]),front.w*.5,-2.783,.057,front.w,.405,.11)
 for(const m of [2.057,5.644,9.273]){
  dining.window(m,-.151,1.768,2.126,'dining',3)
  other.window(m,-.115,1.58,2.076,'dining',3)
 }
 dining.box(putty,5.673,-.503,.026,11.347,.067,.068)
 // The overhanging, shallow roof exposes joist ends on all three sides.
 for(const z of [-12.485,2.185])
  beam(b,at(-.719,2.66,z),at(12.207,2.66,z),.181,.175,slate)
 for(const x of [-.709,12.19]){
  beam(b,at(x,2.662,-12.493),at(x,2.662,2.18),.177,.172,slate)
  for(let i=0;i<20;i++){
   const z=-12.16+i*.738
   beam(f,at(x,2.581,z),at(x+(x<0?1.19:-1.19),2.755,z),.116,.132,bronze)
  }
 }
 for(let i=0;i<18;i++){
  const x=-.397+i*.722
  beam(f,at(x,2.593,-12.417),at(x,2.77,-11.336),.109,.147,bronze)
 }
 const lobby=side(14)
 // The entrance is the glazed bay between dining rooms.
 for(const [j,m] of [1.019,2.916,4.911].entries())
  lobby.window(m,j===1?deck+.008:-.363,1.787,j===1?1.724-deck:2.101,j===1?'door':'dining',j===1?2:3,bronze)
 lobby.box(dark,lobby.w*.5,1.916,.51,lobby.w+.087,.118,1.051)
 lobby.box(zinc,lobby.w*.5,2.018,.53,lobby.w+.179,.101,1.184)
 lobby.box(slate,lobby.w*.5,1.825,1.079,lobby.w+.168,.172,.143)
 for(const m of [.351,5.537])lobby.box(bronze,m,.579,.923,.142,2.623,.132)
 // Continuous glazing of the low projection along the long facade.
 for(const [j,count] of [[11,4],[12,2],[20,1]]){
  const e=side(j)
  const cell=(e.w-.438)/count
  for(let i=0;i<count;i++){
   const m=.219+cell*(i+.5)
   const sill=j===12?.843:j===11&&i>1?.283:-.083
   e.window(m,sill,cell-.272,1.655-sill,'utility',j===20?5:3)
   e.trim(ivory,m,1.355,.138,cell-.322,.061,.063)
  }
  e.box(slate,e.w*.5,2.014,.215,e.w+.076,.148,.52)
  e.box(zinc,e.w*.5,2.077,.395,e.w+.096,.073,.315)
  e.pipe(.136,j===12?-.18:-.853,2.03)
 }
}

// The two painted inscriptions sit on the plaster, below the eaves on
// the dining wing and between the upper rows of casements on the hotel.
function nameOnWall(stage,p,sections){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=256
 const c=canvas.getContext('2d')
 c.fillStyle='#322e2b';c.textAlign='center'
 const b=new Batch()
 function letters(row,sec,word,m,y,w,h){
  const [x,z,a]=sec,cs=Math.cos(a),sn=Math.sin(a)
  const point=(u,y)=>[x+cs*u-.057*sn,p[1]+y,z+sn*u+.057*cs]
  c.font='101px Georgia, serif'
  const advance=1996/word.length
  for(let j=0;j<word.length;j++)
   c.fillText(word[j],26+(j+.5)*advance,107+row*128,advance*.942)
  const u=m-w/2,v=m+w/2
  b.quad(point(u,y+h),point(v,y+h),point(v,y),point(u,y),ivory,1,.5,0,row*.5)
 }
 letters(0,sections[15],'STEINGLETSCHER',5.351,1.818,7.938,.618)
 letters(1,sections[8],'HOTEL STEINGLETSCHER',7.464,6.961,10.74,.623)
 wallSigns(stage,b,canvas)
}

export function steingletscher(stage,detail,fine,p,sections,shade,patio){
 const frame=hotelFrame(p[1],sections)
 const [x,y,z]=frame.at(0,deck,0),[c,,s]=frame.across
 patio.room.set(c,0,s,-x*c-z*s,0,1,0,-y,s,0,-c,-x*s+z*c,0,0,0,1)
 const room=windows()
 accommodation(detail,fine,p,sections,shade,frame.at)
 diningRoom(detail,fine,p,sections,shade,frame.at,room)
 restaurant(detail,fine,frame,deck)
 glazing(stage,room)
 nameOnWall(stage,p,sections)
 restaurantTerrace(stage,detail,fine,frame,patio.dab)
 return room.cuts
}
