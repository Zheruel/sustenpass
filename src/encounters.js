import * as T from 'three'
import {Shape,stockMaterial,finish,wheel,glass,chrome,signal,white,red,yellow,orange,trim,rubber,coal,alloy,ivory,rim} from './stock.js'

export const SIZE={bus:{long:5.3,wide:1.28},rider:{long:.85,wide:.3},cow:{long:1.3,wide:.42},plough:{long:4.6,wide:1.5}}
const pi=Math.PI,sides=[-1,1]
function windshield(s,z,y,w,h,angle){
 s.soft(coal,w+.094,h+.09,.052,.025,0,y,z,angle)
 s.soft(glass,w,h,.051,.023,0,y,z-.013,angle)
 const point=(x,d)=>[x,y+d,z-.062+d*Math.sin(angle)]
 for(const i of sides){
  s.link(trim,point(i*.116,-h*.49),point(i*.655,-h*.402),.017)
  s.link(coal,point(i*.337,-h*.412),point(i*.978,-h*.353),.012)
 }
}
function front(s,w,y,z){
 s.box(coal,1.27,.28,.036,0,y,z)
 for(let j=0;j<5;j++)s.box(alloy,1.202,.013,.032,0,y-.103+j*.051,z-.022)
 s.box(ivory,.42,.113,.044,0,y-.083,z-.028)
 for(const i of sides){
  s.soft(trim,.396,.207,.062,.03,w*i,y,z+.046)
  for(const d of [-.076,.076]){
   s.tube(chrome,.086,.041,w*i+d,y,z+.013,pi/2)
   s.tube(white,.061,.056,w*i+d,y,z+.013,pi/2)
  }
  s.box([.921,.398,.036],.067,.056,.055,w*i+i*.172,y+.041,z+.024)
 }
}
function axle(parts,side,x,z,r,w){
 const shape=new Shape()
 wheel(shape,side,x,z,r,w)
 const geometry=shape.geometry()
 geometry.translate(-side*x,-r,-z)
 parts.push({geometry,x:x*side,y:r,z})
}
function bus(){
 const s=new Shape(),wheels=[]
 s.soft(yellow,2.38,2.868,10.297,.194,0,1.746,.013)
 s.soft(trim,2.388,1.452,10.284,.126,0,2.236,.008)
 s.soft(yellow,2.351,.235,10.119,.092,0,3.073,0)
 s.box(trim,1.98,.17,9.86,0,.332,0)
 s.soft(alloy,1.91,.198,3.31,.084,0,3.253,.781)
 for(const z of [-3.34,3.69])s.soft(ivory,1.053,.111,.929,.042,0,3.22,z)
 for(let j=0;j<19;j++)s.box(trim,1.63,.022,.021,0,3.351,-.462+j*.097)
 windshield(s,-5.151,2.147,2.182,1.367,.062)
 s.soft(coal,1.879,.277,.054,.023,0,2.973,-5.13)
 s.soft(yellow,2.362,.347,.159,.061,0,.48,-5.094)
 front(s,.916,.645,-5.199)
 s.soft(glass,2.087,1.014,.06,.025,0,2.286,5.153)
 s.box(trim,1.92,.337,.056,0,1.061,5.168)
 s.box(ivory,.48,.12,.021,0,.602,5.192)
 for(let j=0;j<8;j++)s.box(alloy,1.88,.014,.026,0,.926+j*.04,5.204)
 for(const i of sides){
  const panel=(c,y,z,h,l,x=1.2)=>s.box(c,.023,h,l,x*i,y,z)
  panel([.695,.042,.024],1.348,0,.073,10.019)
  panel(blackRubber,.414,0,.065,10.029)
  panel(rim,2.958,0,.034,9.981)
  for(let j=0;j<7;j++){
   const z=-4.191+1.395*j
   panel(glass,2.233,z,1.252,1.347)
   panel(coal,2.717,z,.032,1.349,1.217)
   panel(trim,2.684,z+.452,.38,.026,1.216)
   panel(trim,.842,z-.673,.821,.014)
   panel(chrome,1.186,z,.04,.131)
   panel([.89,.489,.059],.486,z,.059,.111,1.215)
  }
  for(const z of [-3.084,2.868]){
   s.put(new T.TorusGeometry(.528,.046,8,32,pi),trim,i*1.192,.491,z,0,pi/2,0)
   axle(wheels,i,1.123,z,.489,.232)
   s.box(coal,.176,.269,.044,i*1.124,.303,z+.505)
  }
  s.soft(trim,.246,.621,.071,.032,i*1.021,1.19,5.135)
  for(let j=0;j<3;j++)s.tube(j===1?ivory:red,.074,.057,i*1.024,1.012+j*.183,5.171,pi/2)
  s.line(trim,[[i*1.081,2.912,-4.911],[i*1.204,2.937,-5.165],[i*1.201,2.471,-5.216]],.033)
  s.soft(trim,.131,.461,.113,.043,i*1.20,2.33,-5.228)
  s.box(glass,.116,.391,.019,i*1.2,2.33,-5.161)
  s.box(white,.081,.047,.046,i*.98,3.015,-5.126)
 }
 for(const z of [-4.265,1.403]){
  s.box(coal,.043,2.543,1.207,1.209,1.609,z)
  for(const sign of sides){
   s.box(glass,.016,2.179,.521,1.237,1.672,z+.286*sign)
   s.box(rim,.018,.062,.526,1.243,.491,z+.286*sign)
   s.box(yellow,.019,.045,.528,1.244,1.343,z+.286*sign)
  }
 }
 for(let j=0;j<10;j++)s.box(trim,.038,.024,1.314,-1.207,.673+j*.047,4.253)
 return {body:s.geometry(),wheels}
}
const blackRubber=[.072,.069,.069]
function plough(){
 const s=new Shape(),wheels=[]
 s.box(coal,1.44,.442,6.88,0,.838,.849)
 s.soft(orange,2.311,2.143,1.984,.148,0,1.934,-1.922)
 windshield(s,-2.962,2.363,2.057,.922,.109)
 s.soft(alloy,2.311,.313,.316,.065,0,.738,-2.858)
 front(s,.896,1.183,-3.015)
 for(let j=0;j<7;j++)s.box(trim,1.34,.039,.043,0,1.409+j*.064,-2.924)
 s.soft(orange,2.258,1.01,4.78,.114,0,1.978,1.736)
 s.box(trim,2.362,.173,4.98,0,1.351,1.756)
 s.soft([.476,.511,.5],2.326,.203,4.808,.088,0,2.513,1.744)
 s.box(alloy,2.123,.133,4.81,0,2.624,1.745)
 s.box(trim,2.201,.113,.193,0,.734,4.237)
 s.tube(alloy,.389,.137,0,.754,4.163)
 s.box(orange,.342,1.026,.359,0,1.442,4.182)
 for(const i of sides){
  const side=(c,x,y,z,h,d)=>s.box(c,.045,h,d,i*x,y,z)
  side(trim,1.157,2.372,-1.967,.995,1.665)
  side(glass,1.181,2.378,-2.038,.873,1.391)
  side(trim,1.198,2.373,-2.431,.877,.052)
  side(coal,1.166,1.765,-1.524,.083,.237)
  for(let j=0;j<5;j++)side(alloy,1.149,1.907,.016+j*.902,.965,.078)
  for(let j=0;j<3;j++)s.box(rim,.305,.066,.509,1.034*i,.491+j*.22,-2.621)
  for(const z of [-1.767,1.269,2.726]){
   axle(wheels,i,1.05,z,.513,.341)
   s.box(trim,.428,.12,1.201,i*1.024,1.141,z)
   s.box(rubber,.325,.875,.044,i*1.034,.674,z+.576)
  }
  s.box(red,.252,.112,.053,i*.859,.793,4.321)
  s.link(trim,[i*1.06,2.917,-2.667],[i*1.316,2.806,-2.884],.031)
  s.soft(trim,.186,.474,.106,.039,i*1.316,2.589,-2.887)
  s.tube(coal,.127,.065,i*.842,3.032,-1.93)
  s.tube(signal,.091,.143,i*.842,3.128,-1.93,0,0,0,.079)
  s.ball(signal,.08,.024,.08,i*.842,3.198,-1.93)
  s.link(orange,[i*.44,.651,-2.859],[i*.736,.516,-3.879+.218*i],.102)
  s.link(chrome,[i*.412,1.067,-3.057],[i*.574,.618,-3.773+.22*i],.065)
  s.link(trim,[i*.78,1.023,-3.026],[i*.948,1.528,-3.374],.031)
  s.box(white,.234,.148,.154,i*.948,1.528,-3.374)
 }
 // Rolled mouldboard, wear strip, lift ribs and snow poles.
 const point=(x,h)=>[x,h,-4.171+x*.207+.772*(.248-(h-.646)**2)]
 for(let j=0;j<14;j++){
  const y=.112+j*.081,a=point(0,y),b=point(0,y+.081)
  const g=new T.BoxGeometry(2.94,.104,.079)
  g.rotateX(Math.atan2(b[2]-a[2],.081))
  const p=g.attributes.position
  for(let t=0;t<p.count;t++)p.setZ(t,p.getZ(t)+p.getX(t)*.207)
  g.computeVertexNormals()
  s.put(g,j<2?rubber:j===13?alloy:orange,0,y+.038,(a[2]+b[2])*.5)
 }
 for(let j=0;j<13;j++){
  const x=(j-6)*.228
  s.ball(chrome,.022,.022,.022,x,.194,point(x,.194)[2]-.067)
  if(j%2===0)s.line(alloy,[.202,.582,.899,1.203].map(y=>{const p=point(x,y);p[2]+=.073;return p}),.038)
 }
 for(const i of sides){
  const [x,y,z]=point(i*1.39,1.19)
  s.tube(red,.021,.786,x,1.569,z)
  s.tube(white,.022,.195,x,1.67,z)
 }
 return {body:s.geometry(),wheels}
}


// A light road frame, dropped bars, bottle and a helmeted climber. Both leg
// meshes are in hip-local coordinates to keep the gameplay animation contract.
export function bicycle(s){
 const frame=finish(5,[.714,.123,.065])
 for(const z of [-.5,.5]){
  s.ring(rubber,.332,.016,0,.348,z,0,pi/2,0,54)
  s.ring(trim,.308,.011,0,.348,z,0,pi/2,0,54)
  s.ring(alloy,.319,.002,0,.348,z)
  s.tube(alloy,.026,.105,0,.348,z,0,0,pi/2)
  for(let i=0;i<24;i++){
   const a=pi*i/12
   s.link(alloy,[i%2?.029:-.029,.348,z],[0,.348+.306*Math.sin(a),z+.306*Math.cos(a)],.0016,.0016,4)
  }
  s.ring(rim,.074,.006,-.03,.348,z)
 }
 for(const i of sides){
  s.link(frame,[.047*i,.35,-.502],[.014*i,.731,-.366],.011,.019)
  s.link(frame,[.056*i,.35,.502],[.017*i,.789,.149],.009,.013)
  s.link(trim,[.055*i,.35,.504],[.031*i,.296,.003],.015)
  s.line(coal,[[0,.95,-.462],[i*.168,.95,-.462],[i*.202,.969,-.535],[i*.202,.888,-.556],[i*.202,.822,-.511],[i*.202,.819,-.412]],.015)
  s.link(trim,[i*.201,.975,-.563],[i*.203,.862,-.582],.008)
 }
 s.link(frame,[0,.297,.008],[0,.744,-.366],.027,.023)
 s.link(frame,[0,.297,.008],[0,.837,.163],.024,.018)
 s.link(frame,[0,.816,.155],[0,.856,-.337],.016,.021)
 s.link(frame,[0,.73,-.37],[0,.921,-.32],.024)
 s.link(trim,[0,.919,-.319],[0,.95,-.462],.02)
 s.link(trim,[0,.811,.157],[0,.969,.211],.013)
 s.ball(coal,.075,.028,.141,0,.97,.178)
 s.link(ivory,[0,.441,-.041],[0,.593,-.176],.041)
 s.link(coal,[0,.593,-.176],[0,.621,-.195],.026)
 s.ring(alloy,.105,.009,.057,.296,.008)
 s.ring(coal,.064,.005,.051,.348,.5)
 s.link(coal,[.058,.399,.004],[.058,.409,.5],.004)
 s.link(coal,[.058,.194,.004],[.058,.286,.5],.004)
 s.tube(alloy,.023,.171,0,.296,.008,0,0,pi/2)
}
function rider(){
 const s=new Shape(),skin=[.699,.485,.348],jersey=[.093,.326,.383],shorts=[.061,.078,.115],band=[.887,.544,.129]
 bicycle(s)
 s.ball(shorts,.147,.122,.178,0,1.055,.178,.58)
 s.ball(jersey,.159,.319,.123,0,1.253,-.02,-.829)
 s.ball(jersey,.182,.129,.135,0,1.392,-.174,-.661)
 s.link(skin,[0,1.394,-.186],[0,1.525,-.271],.064,.052)
 s.ball(skin,.084,.114,.098,0,1.556,-.302,-.23)
 s.ball([.254,.168,.113],.086,.081,.099,0,1.599,-.288,-.14)
 s.ball(skin,.017,.024,.024,0,1.542,-.396)
 s.ball(skin,.062,.059,.067,0,1.506,-.329)
 s.ball([.497,.296,.206],.046,.017,.024,0,1.47,-.361)
 s.link([.382,.176,.126],[-.021,1.501,-.391],[.021,1.501,-.391],.003)
 s.link(trim,[-.014,1.572,-.398],[.014,1.572,-.398],.003)
 s.ball(trim,.096,.078,.133,0,1.639,-.29,-.19)
 for(let j=-3;j<=3;j++)s.ball(ivory,.011,.043-.001*j*j,.119-.003*j*j,j*.026,1.689-.0032*j*j,-.29,-.18)
 s.ball(jersey,.136,.14,.123,0,1.117,.115,-.662)
 s.link(trim,[0,1.343,-.299],[0,1.175,-.124],.004)
 for(const i of sides){
  const shoulder=[i*.155,1.387,-.176],elbow=[i*.223,1.158,-.325],hand=[i*.202,.976,-.517]
  s.ball(jersey,.064,.067,.067,...shoulder)
  s.link(jersey,shoulder,[i*.192,1.255,-.264],.063,.052)
  s.link(band,[i*.192,1.255,-.264],[i*.198,1.23,-.279],.053,.052)
  s.link(skin,[i*.198,1.23,-.279],elbow,.046,.039)
  s.ball(skin,.04,.043,.041,...elbow)
  s.link(skin,elbow,hand,.043,.024)
  s.ball(shorts,.033,.039,.061,...hand,-.39)
  s.ball(skin,.016,.027,.019,i*.082,1.548,-.276)
  s.ball(glass,.038,.019,.016,i*.044,1.571,-.384,0,-i*.292)
  s.link(coal,[i*.073,1.632,-.249],[i*.052,1.47,-.318],.006)
  s.link(coal,[i*.054,1.575,-.394],[i*.079,1.561,-.272],.006)
 }
 const leg=new Shape(),shin=new Shape(),foot=new Shape(),crank=new Shape()
 leg.link(shorts,[0,0,0],[0,-.243,0],.083,.062)
 leg.link(band,[0,-.243,0],[0,-.265,0],.063,.061)
 leg.link(skin,[0,-.26,0],[0,-.422,0],.061,.046)
 leg.ball(skin,.048,.057,.051,0,-.422,0)
 shin.link(skin,[0,0,0],[0,-.151,0],.043,.051)
 shin.ball(skin,.051,.062,.051,0,-.151,0)
 shin.link(skin,[0,-.15,0],[0,-.423,0],.051,.025)
 shin.link(ivory,[0,-.303,0],[0,-.425,0],.037,.031)
 foot.ball(white,.047,.045,.119,0,.048,.044,-.087)
 foot.box(trim,.094,.021,.194,0,.013,.043)
 foot.box(rubber,.093,.017,.074,0,-.005,0)
 crank.link(alloy,[0,0,0],[0,-.17,0],.014,.011)
 crank.tube(trim,.011,.061,0,-.17,0,0,0,pi/2)
 return {body:s.geometry(),leg:leg.geometry(),shin:shin.geometry(),foot:foot.geometry(),crank:crank.geometry()}
}
export function cow(){
 const s=new Shape(),tan=finish(6,[.578,.397,.264]),brown=finish(6,[.344,.213,.137]),cream=finish(6,[.791,.737,.628]),pink=finish(6,[.713,.485,.434])
 const hide=finish(7,[.48,.3,.2])
 s.loft(hide,[[-.832,1.116,.114,.134],[-.641,1.038,.248,.292],[-.482,1.006,.311,.385],[-.151,.979,.369,.406],[.197,.965,.391,.417],[.492,1.002,.363,.381],[.69,1.035,.316,.329],[.831,1.032,.18,.229],[.863,1.06,.071,.122]],40)
 s.ball(hide,.223,.261,.387,0,1.16,-.647,.617)
 s.ball(pink,.146,.124,.194,0,.642,.421)
 for(const side of sides){
  s.ball(tan,.142,.279,.224,side*.206,.955,.543,.251)
  s.ball(hide,.118,.24,.161,side*.224,.922,-.442)
  for(const z of [.348,.478])s.tube(pink,.017,.074,side*.066,.522,z,0,0,0,.024)
 }
 s.line(tan,[[0,1.286,.691],[.034,1.09,.848],[.092,.761,.875],[.121,.526,.868]],.027)
 s.ball(brown,.042,.132,.044,.126,.45,.865,.106)
 s.ring([.209,.097,.052],.235,.035,0,1.178,-.705,.622,0,0)
 s.tube([.63,.442,.139],.083,.133,0,.868,-.798,0,0,0,.046)
 s.ball(coal,.022,.023,.026,0,.79,-.798)
 const head=new Shape()
 head.loft(cream,[[-.428,-.139,.086,.073],[-.361,-.122,.115,.084],[-.239,-.048,.119,.129],[-.121,.008,.153,.168],[.001,.025,.165,.173],[.105,.019,.082,.107]])
 head.ball([.42,.302,.276],.119,.075,.071,0,-.134,-.421)
 for(const side of sides){
   head.ball(cream,.032,.049,.068,.129*side,.036,-.119)
   head.ball(brown,.013,.017,.034,.151*side,.035,-.158,.17,side*-.34)
   head.ball([.095,.06,.042],.011,.011,.024,.157*side,.034,-.159,.14,side*-.29)
   head.ball(coal,.005,.004,.014,.165*side,.034,-.159)
   head.ball([.653,.624,.574],.002,.002,.003,.168*side,.039,-.164)
   head.line(tan,[[.145*side,.028,-.19],[.165*side,.048,-.166],[.164*side,.047,-.146],[.153*side,.036,-.122]],.006)
   head.ball(coal,.016,.012,.013,side*.061,-.12,-.474)
   head.ball(tan,.108,.043,.054,side*.213,.105,.003,0,side*.234,side*.218)
   head.ball(pink,.077,.022,.024,side*.22,.099,-.033,0,.11,side*.219)
   head.box(yellow,.057,.071,.011,side*.243,.046,-.032)
   head.link(cream,[side*.109,.136,-.014],[side*.189,.212,.021],.039,.021)
   head.link(brown,[side*.189,.212,.021],[side*.202,.274,-.018],.022,.003)
 }
 head.link(brown,[-.072,-.172,-.467],[.072,-.172,-.467],.006)
 const limbs=[]
 for(const z of [-.45,.556]){
   const l=new Shape(),rear=z>0,knee=rear?.129:-.049
   l.link(tan,[0,0,0],[0,-.315,knee],rear?.123:.094,.064)
   l.ball(tan,.065,.093,.067,0,-.31,knee)
   l.link(cream,[0,-.313,knee],[0,-.684,.015],.058,.041)
   l.ball(cream,.046,.052,.054,0,-.666,.018)
   l.link(brown,[0,-.675,.019],[0,-.76,-.008],.04,.051)
   for(const i of sides)l.soft(coal,.054,.084,.137,.021,i*.028,-.778,-.028)
   limbs.push(l.geometry())
 }
 return {body:s.geometry(),head:head.geometry(),limbs}
}
const MAKE={bus,rider,cow,plough}
export class Models{
 constructor(stage){
   this.stage=stage;this.sets={};this.cache={}
   this.material=stockMaterial(stage)
 }
 get(kind,i=0){
   const id=kind+i
   if(this.sets[id])return this.sets[id]
   const parts=this.cache[kind]??=MAKE[kind](),root=new T.Group()
   const mesh=(g,x=0,y=0,z=0)=>{
     const m=new T.Mesh(g,this.material)
     m.position.set(x,y,z);m.layers.enable(1);root.add(m);return m
   }
   mesh(parts.body)
   const legs=parts.leg?sides.map(i=>mesh(parts.leg,i*.09,1,.15)):null
   const wheels=parts.wheels?.map(({geometry,x,y,z})=>mesh(geometry,x,y,z))
   const head=parts.head?mesh(parts.head,0,1.346,-.805):null
   const limbs=parts.limbs?.flatMap((g,k)=>sides.map(i=>mesh(g,.2*i,.82,k?.556:-.45)))
   const pedals=legs?.map((leg,i)=>{
     leg.matrixAutoUpdate=false
     return {leg,shin:mesh(parts.shin),shoe:mesh(parts.foot),crank:mesh(parts.crank,.066*sides[i],.296,.008)}
   })
   this.stage.scene.add(root);root.visible=false
   const set=this.sets[id]={root,legs,parts,kind,head,limbs,wheels,pedals}
   if(pedals){this.place(set,0,0,0,-pi/2,0,0);root.visible=false}
   return set
 }
 place(set,x,y,z,yaw,grade,bank,roll=0){
   if(set.pedals){
     // Preserve the hip animation input. Recover the return half of its
     // sinusoid from the direction of travel, or accept explicit crank phase.
     const value=set.legs[0].rotation.x
     if(Math.abs(value-(set.last??0))>.00001)set.returning=value<set.last
     set.last=value
     const a=Math.asin(T.MathUtils.clamp(value/.22,-1,1))
     const phase=set.crankPhase??(set.returning?pi-a:a)
     set.pedals.forEach(({leg,shin,shoe,crank},j)=>{
       const t=phase+j*pi
       crank.rotation.x=t
       shoe.position.set(sides[j]*.09,.296-.17*Math.cos(t),.008-.17*Math.sin(t))
       const y=1-shoe.position.y-.078,z=.15-shoe.position.z-.088
       const angle=Math.atan2(z,y)+Math.acos(Math.min(1,Math.hypot(y,z)/.844))
       leg.matrix.makeRotationX(angle).setPosition(leg.position)
       shin.position.set(leg.position.x,1-.422*Math.cos(angle),.15-.422*Math.sin(angle))
       shin.rotation.x=2*Math.atan2(z,y)-angle
     })
   }
   const r=set.root
   r.position.set(x,y,z);r.rotation.set(grade,-Math.PI/2-yaw,bank+roll,'YXZ')
   r.updateMatrixWorld(true);r.visible=true
 }
 hide(){for(const k in this.sets)this.sets[k].root.visible=false}
}

