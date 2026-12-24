import {plantBox} from './windowFlowers.js'
import {elevation,plan} from './elevation.js'
import {add,mult,obox,rand} from './graphics.js'
import {beam,encode,roofs} from './joinery.js'

const pine=[.438,.306,.202],oak=[.292,.201,.137],soot=[.089,.079,.066]
const dark=[.174,.135,.099],tin=encode(18,[.451,.473,.489])
const iron=encode(18,[.156,.17,.174]),slate=[.362,.378,.386]

function bay(b,e,m,bottom,width,ground){
 const top=2.383,h=top-bottom,mid=(top+bottom)*.5
 e.stamp(m,mid,width+.146,h+.188,.23,.471)
 e.box(soot,m,mid,.037,width+.164,h+.186,.088)
 e.box(oak,m,top+.077,.11,width+.331,.174,.241)
 e.trim(tin,m,top+.183,.14,width+.41,.038,.346)
 e.box(iron,m,bottom+.042,.083,width,.091,.178)
 // Cast a sloping threshold down to the actual tarmac. The first bay
 // spans a quarter metre of rise from left to right across its opening.
 const threshold=encode(16,[.438,.414,.376])
 const toe=x=>e.point(x,ground(x,-.71)-.012,.71)
 const lip=x=>e.point(x,bottom+.004,.23)
 const foot=x=>e.point(x,bottom-.441,.23)
 const u=m-width*.5-.073,v=m+width*.5+.073
 e.box(threshold,m,bottom-.229,.103,width+.146,.462,.254)
 for(let i=0;i<11;i++){
  const x=u+(v-u)*i/11,y=u+(v-u)*(i+1)/11
  b.quad(lip(x),lip(y),toe(y),toe(x),threshold)
 }
 for(const x of [u,v])b.tri(lip(x),toe(x),foot(x),threshold)
 // Two leaves, each with a separate run of boards, ventilated top light,
 // long wrought strap hinges and a drop bolt at the meeting stile.
 for(const side of [-1,1]){
  const w=width*.5-.022,x=m+side*width*.25
  const post=m+side*(width*.5+.054)
  e.box(oak,post,mid,.104,.125,h,.226)
  e.panel(x,bottom+.055,.109,w,h-.063,encode(7,mult(pine,side<0?.823:.871)))
  for(const s of [-1,1])e.box(oak,x+s*(w*.5-.052),mid,.124,.088,h-.031,.043)
  for(const y of [bottom+.195,top-.691,top-.107])
   e.box(oak,x,y,.127,w-.141,.136,.05)
  e.panel(x,top-.615,.128,w-.219,.443,encode(4,[.033,.08+.003*x,.94]))
  for(const s of [-1,1])e.trim(oak,x+w*s*.135,top-.397,.153,.045,.477,.051)
  for(const y of [bottom+.185,top-.68]){
   e.trim(iron,post-side*.326,y,.168,.574,.069,.024)
   e.trim(iron,post-side*.052,y,.195,.054,.143,.066)
   for(const u of [.178,.362,.561])e.trim(tin,post-side*u,y,.188,.02,.02,.013)
  }
  e.trim(iron,m+side*.094,bottom+.896,.178,.098,.179,.037)
 }
 e.trim(iron,m+.118,bottom+.258,.179,.029,.483,.031)
 e.trim(tin,m+.051,bottom+.933,.209,.154,.032,.029)
}

function skylights(b,f,frame){
 // The two eaves aren't quite parallel to the long wall. Recover the
 // plane from the survey ridge and slope, so the upstands meet the roof.
 const {at}=frame
 const on=(u,d,h=0)=>at(u,5.74-d*.591+h,2.862+.0167*(u+.09)+d)
 for(const x of [3.154,6.525,9.886,13.245,16.603,20.073]){
  const pad=x===16.603,w=pad?1.428:.912
  const a=on(x-w*.5,.933,.082),c=on(x+w*.5,.933,.082)
  const d=on(x-w*.5,2.161,.082),e=on(x+w*.5,2.161,.082)
  const glass=encode(24,[.183,.246,.303])
  if(!pad)b.quad(a,c,e,d,glass)
  for(const [p,q] of [[a,c],[c,e],[e,d],[d,a]]){
   beam(b,add(p,[0,-.061,0]),add(q,[0,-.061,0]),.116,.152,dark)
   beam(f,p,q,.068,.041,tin)
  }
  if(pad){
   const u=on(x-w*.5,2.183,.471),v=on(x+w*.5,2.183,.471)
   b.quad(a,c,v,u,encode(11,slate),w,1)
   b.tri(a,d,u,oak);b.tri(c,e,v,oak)
   b.quad(d,e,v,u,soot)
   beam(b,u,v,.089,.092,iron)
   for(let j=1;j<=4;j++)beam(f,add(d,[0,j*.083,0]),add(e,[0,j*.083,0]),.121,.037,oak)
  }
 }
}

function loft(b,f,e){
 e.sash(3.256,3.126,1.311,1.454,2,4,true,oak)
 for(const m of [.222,1.869,4.504,5.904])e.post(m,2.598,e.head(m)-.219,.136,.157)
 e.box(oak,3.159,2.752,.577,4.596,.216,1.242)
 for(let i=0;i<5;i++){
  const m=1.171+.983*i
  e.box(dark,m,2.567,.613,.148,.182,1.354)
  beam(b,e.point(m,1.963,.127),e.point(m,2.538,.924),.137,.149,oak)
 }
 for(const s of [-1,1]){
  const m=3.159+s*2.174
  e.box(dark,m,3.254,.684,.111,.899,.996)
  for(const y of [3.045,3.643])e.trim(pine,m,y,.691,.154,.071,1.235)
 }
 for(let i=0;i<33;i++){
  const m=1.022+i*.134
  e.box(mult(oak,.886+.06*(i%4)),m,3.174,1.157,.104,.882,.053)
  e.trim(iron,m,3.469,1.193,.017,.017,.013)
 }
 e.box(dark,3.162,3.653,1.155,4.558,.094,.164)
 e.trim(tin,3.162,3.711,1.148,4.635,.021,.185)
 e.stamp(3.212,2.671,4.617,.22,.883,.562)
}

function kiosk(stage,b,f,frame,ground){
 const {at,across,inward}=frame
 const centre=27.653,back=2.237,front=.313
 const base=ground(centre,front)+.15
 const wood=encode(7,[.663,.478,.279])
 const pt=(u,y,v)=>at(centre+u,base+y,v)
 const block=(batch,u,y,v,w,h,d,c)=>obox(batch,pt(u,y,v),mult(across,w*.5),[0,h*.5,0],mult(inward,d*.5),c)
 const mid=(front+back)*.5
 block(b,0,-.217,mid,2.287,.431,2.019,encode(16,[.465,.452,.409]))
 block(b,0,1.019,mid,2.213,2.068,back-front,wood)
 for(const z of [front-.006,back+.006]){
  b.tri(pt(-1.122,2.019,z),pt(1.122,2.019,z),pt(0,2.734,z),pine)
  for(const x of [-1.052,1.052])block(b,x,1.012,z,.105,2.044,.104,oak)
  block(b,0,2.052,z,2.327,.153,.111,oak)
 }
 block(b,0,.958,front-.066,.96,1.914,.091,encode(7,pine))
 block(b,0,1.391,front-.121,.569,.505,.039,soot)
 block(f,0,1.391,front-.149,.517,.457,.027,encode(18,[.192,.229,.241]))
 block(f,.373,.91,front-.142,.127,.046,.078,tin)
 block(b,0,-.145,.133,1.104,.299,.357,encode(16,slate))
 for(const s of [-1,1]){
  const a=pt(0,2.749,-.071),c=pt(0,2.749,2.504)
  const d=pt(1.357*s,1.934,-.071),e=pt(1.357*s,1.934,2.504)
  b.quad(a,c,e,d,encode(11,[.462,.256,.17]),2.612,1.611)
  for(const [i,j] of [[a,d],[c,e],[d,e]])beam(b,i,j,.089,.138,oak)
  for(const y of [.23,.96,1.791])block(f,1.105*s,y,mid,.073,.103,back-front,oak)
 }
 for(const x of [-.701,.701])for(const v of [.661,1.823]){
  const [u,,z]=pt(x,0,v)
  stage.world.mark(u,z,.641,'house',2.334)
 }
}

export function storehouse(stage,b,f,p,sections,shade,verts,roof){
 const rng=rand(10986),frame=plan(p[1],sections[0])
 const side=i=>elevation(b,f,p,sections[i],shade,rng)
 const ground=(u,v)=>{
  const [x,y,z]=frame.at(u,0,v)
  return stage.world.land(x,z)-y
 }
 const front=side(0),rear=side(1),west=side(2),east=side(3)
 // The gable, roof lights and river side are visible in photographs.
 // The street side is an inferred arrangement of service bays and a café.
 for(const e of [front,rear,west,east]){
  e.box(oak,e.w*.5,2.682,.063,e.w+.116,.197,.133)
  for(const m of [.069,e.w-.069])e.post(m,2.714,e.head(m)-.23,.117,.141)
 }
 bay(b,front,2.195,.246,3.251,ground)
 bay(b,front,6.23,-.044,3.284,ground)
 front.sash(9.051,1.09,.812,.973,1,3)
 front.door(10.941,-.132,1.132,2.297,true)
 front.sash(13.073,.933,1.127,1.118,2,3)
 front.sash(15.195,.933,1.127,1.118,2,3)
 front.door(17.569,-.249,1.317,2.327,true)
 for(const m of [19.909,22.882]){
  front.sash(m,.415,1.993,1.688,3,4)
  front.box(oak,m,.252,.301,2.179,.197,.263)
  front.box([.118,.069,.042],m,.351,.301,2.127,.008,.224)
  plantBox(b,front.point(m-1.047,.355,.301),front.point(m+1.047,.355,.301),.251,
    [[.803,.082,.107],[.946,.349,.089]],{mounted:true})
 }
 for(const e of [front,rear]){
  for(let m=2.9;m<24;m+=3.14)e.post(m,2.669,3.567,.134,.098)
  e.spout(.226,e===front?.274:-.232,3.407,e===front?1.077:1.101)
  e.spout(24.36,e===front?-.387:.503,3.427,.699)
 }
 for(const m of [1.785,5.61,9.202,12.928,16.762,20.497])rear.sash(m,1.245,.849,.941,1,2)
 west.door(2.897,-.221,1.097,2.161,false)
 loft(b,f,west)
 for(const m of [1.243,2.914,4.597])east.sash(m,1.339,.771,.878,1,2)
 east.sash(3.11,3.442,1.144,1.113,2,3,true,oak)
 roofs(b,p,verts,roof,slate)
 skylights(b,f,frame)
 kiosk(stage,b,f,frame,ground)
 return {roof:encode(3,slate),wall:()=>encode(1,[.324,.213,.16]),offset:-.344}
}
