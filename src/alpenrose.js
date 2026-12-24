import {rand,mult,obox} from './graphics.js'
import {beam,encode,roofs} from './joinery.js'
import {elevation,plan} from './elevation.js'
import {plantBox} from './windowFlowers.js'
import {innTerrace} from './alpenPatio.js'
import {innSigns} from './alpenSigns.js'

const ivory=encode(31,[.847,.834,.763]),snow=[.868,.846,.801]
const nut=[.333,.192,.117],cedar=[.419,.28,.184],brown=[.18,.117,.086]
const steel=encode(18,[.439,.462,.452]),black=encode(18,[.087,.082,.074])
const trim=[.269,.166,.11]

// A bank of individually framed casements. The central mullions stop
// below the transom in the picture windows of the restaurant.
function casement(e,m,y,w,h,rng,cols=2,rows=3,transom=false){
 const center=y+h*.5,top=y+h
 e.stamp(m,center,w+.162,h+.17,.219,.558)
 e.stamp(m,y-.066,w+.131,.146,.119,.413)
 e.box(brown,m,center,.026,w+.168,h+.161,.076)
 e.panel(m,y,.092,w,h,encode(4,[.025+rng()*.114,.061+rng()*.168,transom?.995:.06]))
 for(const sign of [-1,1]){
  e.box(trim,m+sign*(w+.067)*.5,center,.066,.079,h+.145,.148)
  e.box(trim,m,center+sign*(h+.074)*.5,.073,w+.069,.078,.152)
  e.box(ivory,m+sign*(w-.038)*.5,center,.117,.039,h,.058)
  e.box(ivory,m,center+sign*(h-.039)*.5,.119,w,.041,.067)
 }
 const glass=transom?h*.296:h
 for(let k=1;k<cols;k++)e.trim(ivory,m+w*(k/cols-.5),top-glass/2,.132,.029,glass,.068)
 if(transom)e.box(ivory,m,top-glass,.134,w,.072,.077)
 else for(let j=1;j<rows;j++)e.trim(ivory,m,y+h*j/rows,.113,w,.021,.036)
 e.trim(steel,m,y-.047,.163,w+.209,.024,.153)
}

function pelargoniums(b,e,x,y,w,rng){
 const c=mult(nut,.83+rng()*.29)
 e.box(c,x,y,.316,w,.147,.297)
 e.box(cedar,x,y+.071,.316,w+.025,.034,.318)
 e.box(brown,x,y+.088,.316,w-.042,.016,.276)
 for(const dir of [-1,1]){
  e.trim(black,x+dir*w*.344,y-.095,.244,.042,.049,.454)
  e.trim(black,x+dir*w*.344,y,.475,.041,.233,.021)
 }
 plantBox(b,e.point(x-w*.456,y+.092,.316),e.point(x+w*.456,y+.092,.316),.268,
   [[.825,.091,.102],[.946,.259,.346],[.925,.787,.728]],{mounted:true})
}

function chalet(b,side,at,block,detail,rng){
 const left=side(9),front=side(11)
 // Joined gable, with the left room set forward by 79 cm.
 for(const e of [left,front]){
  for(const x of [.121,e.w-.123])e.post(x,1.078,e.head(x)-.073,.17,.271,trim)
  for(const y of [1.046,1.244,3.471]){
   e.box(brown,e.w*.5,y,.071,e.w+.067,.141,.129)
   e.trim(cedar,e.w*.5,y-.063,.149,e.w+.082,.034,.042)
  }
  for(const x of e===left?[1.837,2.778,3.719,4.66]:[3.607,4.659,5.719]){
   for(const y of [1.733,3.809]){
    const h=Math.min(1.197,Math.min(e.head(x+.413),e.head(x-.413))-y-.427)
    if(h<.72)continue
    casement(e,x,y,.811,h,rng)
    if(y>3.7||e===front)pelargoniums(b,e,x,y-.171,.675,rng)
   }
  }
 }
 for(const x of [1.32,3.483])casement(left,x,-.617,1.505,1.227,rng,4,3)
 for(const x of [.421,2.948])casement(front,x,5.794,.681,.977,rng,2,3)
 front.post(2.612,1.074,7.994,.169,.236,brown)
 front.post(6.822,1.002,4.97,.201,.267,brown)
 // Private entrance below the name board, between the long sidelights.
 front.door(4.723,-.871,.98,1.91,true,nut)
 for(const x of [3.488,5.951])casement(front,x,-.331,.649,1.239,rng,2,3)
 casement(front,1.529,-.238,1.078,1.157,rng,2,3)
 front.box(brown,4.735,1.327,.17,4.276,.398,.183)
 for(const y of [1.128,1.525])front.trim(cedar,4.735,y,.221,4.362,.037,.117)
 front.box(black,5.49,.175,.136,.092,.211,.098)
 for(const s of [-1,1]){
  front.trim(steel,5.487,.173+.049*s,.186,.04,.031,.011)
 }
 front.box(cedar,4.719,-.924,.437,1.241,.046,.289)
 const postbox=side(5)
 postbox.box(encode(31,[.927,.649,.114]),.771,.573,.27,.603,.561,.511)
 postbox.trim(black,.771,.653,.533,.384,.042,.014)
 postbox.trim(steel,.771,.687,.544,.444,.018,.034)
 postbox.trim(steel,.771,.322,.538,.587,.021,.036)
 postbox.trim(black,.991,.571,.531,.023,.023,.021)
 // Balcony over the protruding ground-floor bay. A short return closes
 // each end. Space the boards to read as rails even from the far lane.
 const deck=.893
 block(brown,-1.55,deck,-1.124,7.674,.179,1.796)
 function screen(x,z,u,v){
  const n=Math.ceil(Math.hypot(u-x,v-z)/.139)
  const p=(t,y)=>at(x+(u-x)*t,deck+y,z+(v-z)*t)
  for(const [h,w] of [[.096,.146],[.936,.107]])beam(b,p(0,h),p(1,h),w,w,trim)
  for(let i=0;i<n;i++){
   const k=(i+.5)/n
   beam(b,p(k,.114),p(k,.933),.104,.094,mult(nut,.746+.412*rng()))
   detail(black,x+(u-x)*k,deck+.852,z+(v-z)*k-.055,.015,.013,.012)
  }
 }
 screen(-5.348,-1.959,2.237,-1.959)
 screen(2.237,-1.959,2.237,-.019)
 screen(-5.348,-1.959,-5.348,-.756)
 block(trim,.921,deck,-.185,2.742,.155,.405)
 block(nut,1.205,-.128,-.085,2.399,.158,.178)
 for(let i=0;i<10;i++){
  const u=-5.16+i*.787
  block(brown,u,.711,-1.114,.114,.187,1.964)
 }
 for(const u of [.292,2.214]){
  block(trim,u,.711,-1.114,.114,.187,1.964)
  beam(b,at(u,-.142,-.122),at(u,.647,-1.395),.097,.094,cedar)
 }
 // Timber seating below the low wing and beside the door.
 for(const [x,y,z] of [[-2.973,-1.472,-1.228],[1.45,-1.047,-.587]]){
  for(const h of [.698,.831])block(cedar,x,y+h,z+.163,1.86,.107,.041)
  for(const v of [-.138,.014,.148])block(nut,x,y+.471,z+v,1.869,.049,.126)
  for(const s of [-1,1]){
   const u=x+.694*s
   block(black,u,y+.402,z,.054,.084,.411)
   block(black,u,y+.326,z+.192,.044,1.176,.059)
   block(black,u,y+.114,z-.145,.045,.597,.058)
  }
 }
 // Follow the gutter back into the corner before dropping through
 // the porch roof. The pipe ends at the drain by the first tread.
 postbox.spout(1.814,-.914,3.317,2.217)
}

function rooms(side,rng){
 const cafe=side(4)
 for(const x of [1.32,3.951,6.574,9.186]){
  casement(cafe,x,4.865,1.212,1.169,rng,2,1)
  cafe.trim(brown,x,4.772,.136,1.381,.063,.286)
 }
 cafe.door(1.623,1.204,1.265,2.491,true,nut)
 for(const x of [5.104,8.581])casement(cafe,x,2.214,2.261,1.538,rng,3,1,true)
 cafe.box(trim,cafe.w*.5,4.217,.062,cafe.w,.084,.162)
 for(let x=.086;x<cafe.w;x+=.246){
  const tone=mult(cedar,.796+rng()*.337)
  cafe.box(tone,x,5.49,.044,.032,2.543,.083)
 }
 const end=side(8)
 end.door(5.661,1.163,1.073,2.361,true,nut)
 end.sash(3.393,2.111,1.075,1.344,2,2,true,nut)
 for(const m of [2.763,5.668,8.154])end.sash(m,4.798,1.054,1.242,2,2,false,nut)
 for(const m of [.152,end.w-.167])end.spout(m,.468,6.431,.412)
 const rear=side(3)
 for(let j=0;j<5;j++){
  const m=1.451+j*2.664
  rear.sash(m,4.762,1.105,1.261,2,2)
  rear.sash(m,2.024,1.351,1.236,2,2)
 }
 for(const x of [.231,13.791])rear.spout(x,1.04,6.486,.718)
 const low=side(7)
 for(const m of [5.85,8.243,10.899,13.464]){
  for(const s of [.063,2.371])low.sash(m,s,1.027,1.176,2,3,false,nut)
 }
 low.door(1.562,-.816,1.216,1.982,false)
 const west=side(6)
 west.sash(1.446,-.466,1.104,1.196,2,3)
 west.sash(1.446,1.877,.847,1.185,2,3)
 side(0).door(1.475,-.583,1.349,1.749)
 side(1).sash(1.554,.697,1.141,.791)
 side(2).sash(1.395,.647,.771,.762)
}

export function alpenrose(stage,b,f,p,sections,shade,verts,roof,patio){
 const rng=rand(110104)
 const frame=plan(p[1],sections[11])
 const {at,local,across,inward}=frame
 const side=i=>elevation(b,f,p,sections[i],shade,rng)
 const solid=batch=>(c,x,y,z,w,h,d)=>obox(batch,at(x,y,z),mult(across,w/2),[0,h/2,0],mult(inward,d/2),c)
 const block=solid(b),detail=solid(f)
 chalet(b,side,at,block,detail,rng)
 rooms(side,rng)
 innTerrace(stage,b,f,frame,block,detail,patio)
 innSigns(stage,b,f,at,side,detail)
 const metal=[.391,.395,.403]
 roofs(b,p,verts,roof,metal)
 for(const [x,y,z] of [[5.354,6.623,1.866],[18.807,8.13,11.948]]){
  block(snow,x,y,z,.537,2.286,.561)
  block(steel,x,y+1.141,z,.663,.135,.676)
  block(black,x,y+1.267,z,.306,.122,.341)
 }
 const wood=encode(1,[.347,.21,.139]),wing=encode(32,[.512,.343,.218]),render=encode(2,snow)
 return {
  roof:encode(11,metal),offset:1.174,
  wall(a,b,c){
   const u=local(a),v=local(b),w=local(c)
   if(Math.min(u[0],v[0],w[0])>19.87)return render
   return (u[0]+v[0]+w[0])/3>9.37?wing:wood
  }
 }
}
