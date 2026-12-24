import * as T from 'three'
import {Shape,finish} from '../stock.js'

// In metres. The shoulder is also the centre of rotation when grazing.
// Each element is kept separate until decimation so the face and the
// moving part of the neck cannot drag vertices out of the shoulder.
export const shoulder=[0,1.103,-.459],poll=[0,1.308,-1.092],bellAt=[0,.955,-.969]
export const legAt=[-.496,.61]
const piebald=finish(7,[.472,.304,.207]),tan=finish(6,[.39,.222,.135])
const ivory=finish(6,[.683,.648,.584]),crease=[.119,.064,.043]
const skin=[.588,.355,.294],horn=[.536,.432,.288],tip=[.211,.154,.088]
const dark=[.081,.058,.044],rawhide=[.177,.107,.079],alloy=[.412,.348,.237]
const sides=[-1,1],pi=Math.PI

// Horizontal sections for legs, hooves and the flared mouth of the bell.
function sections(s,col,levels,count=14){
 const pos=[],indices=[]
 for(const [y,z,w,d,x=0] of levels){
   const b=pos.length/3
   for(let j=0;j<count;j++){
     const a=j*2*pi/count
     pos.push(x+w*Math.cos(a),y,z+d*Math.sin(a))
     if(b){
      const k=b+j,l=b+(j+1)%count
      indices.push(k-count,k,l-count,l-count,k,l)
     }
   }
 }
 const e=pos.length/3-count
 for(let j=1;j<count-1;j++)indices.push(0,j,j+1,e,e+j+1,e+j)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(indices);g.computeVertexNormals()
 s.put(g,col)
}

function legs(rear){
 const s=new Shape()
 // The hock bends back and the fore knee projects forward. The muscle
 // tapers into tendon above the fetlock and separates into two claws.
 const haunch=rear?[
  [.418,.052,.054,.072],[.48,.078,.073,.098],[.553,.046,.09,.121],
  [.691,-.021,.116,.169],[.814,-.049,.132,.197],[.966,-.036,.143,.208],
  [1.124,.016,.119,.172],[1.231,.055,.084,.093]
 ]:[
  [.413,-.031,.057,.061],[.486,-.038,.064,.074],[.566,-.006,.073,.081],
  [.679,.014,.091,.114],[.827,.041,.117,.164],[.984,.023,.118,.145],
  [1.112,.017,.089,.111],[1.2,.014,.064,.072]
 ]
 const knee=rear?.055:-.034
 const lower=[[.084,-.014,.049,.051],[.121,.006,.047,.048],[.173,.024,.048,.057],
  [.226,.024,.037,.04],[.326,knee*.72,.038,.045],[.417,knee,.049,.062],[.455,knee,.055,.067]]
 sections(s,piebald,lower.concat(haunch).sort((a,b)=>a[0]-b[0]))
 for(const sign of sides){
  const u=.026*sign
  sections(s,dark,[[0,-.041,.025,.077,u],[.018,-.044,.027,.077,u],
   [.047,-.034,.028,.065,u],[.091,-.019,.024,.052,u],[.109,-.011,.02,.046,u]],9)
  s.link(tip,[u,.167,.057],[u,.138,.072],.013,.003)
 }
 const g=s.geometry()
 g.translate(0,-.82,0)
 return g
}

function sweptHorn(s,sign){
 const knots=[[.082,.121,.002],[.142,.14,.006],[.192,.165,-.005],[.218,.195,-.017],[.23,.222,-.042],[.228,.244,-.073]]
 const curve=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x*sign,y,z)))
 const g=new T.TubeGeometry(curve,19,1,12,false),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const t=(i/13|0)/19,r=.046*(1.-t**1.19)+.001
  const o=curve.getPointAt(t),v=new T.Vector3().fromBufferAttribute(p,i).sub(o).multiplyScalar(r).add(o)
  p.setXYZ(i,v.x,v.y,v.z)
 }
 g.computeVertexNormals()
 return s.put(g,(x,y,z)=>horn.map((c,i)=>c+(tip[i]-c)*Math.max(0,Math.min(1,(-z-.017)*23))))
}

function face(){
 const s=new Shape()
 // Long nasal bridge and the bony ridges above the orbits.
 s.loft(ivory,[[-.459,-.229,.045,.045],[-.42,-.22,.092,.081],
  [-.342,-.183,.104,.094],[-.293,-.154,.112,.12],[-.24,-.129,.128,.145],
  [-.202,-.092,.131,.163],[-.134,-.058,.151,.184],[-.091,-.021,.151,.179],
  [-.022,.009,.155,.175],[.044,.021,.146,.157],[.114,.012,.116,.122],[.143,0,.065,.074]],30)
 // The soft nose wraps over the mouth, with a folded rim at each nostril.
 s.loft(skin,[[-.499,-.228,.048,.029],[-.49,-.224,.081,.045],[-.467,-.218,.108,.059],
   [-.431,-.217,.113,.067],[-.396,-.207,.099,.053],[-.379,-.196,.081,.03]],23)
 s.ball([.474,.314,.258],.086,.034,.064,0,-.268,-.429,-.18)
 s.line(crease,[[-.087,-.253,-.436],[-.065,-.261,-.473],[0,-.267,-.49],[.065,-.261,-.473],[.087,-.253,-.436]],.0043)
 for(const i of sides){
   s.ball([.292,.176,.139],.026,.015,.016,.07*i,-.215,-.482,-.36,i*.6,i*-.28)
   s.ball([.087,.059,.057],.02,.011,.012,.071*i,-.215,-.489,-.36,i*.6,i*-.35)
   s.line([.66,.458,.391],[[.045*i,-.219,-.497],[.065*i,-.201,-.49],[.083*i,-.205,-.477],[.091*i,-.22,-.469]],.004)
   s.ball(tan,.023,.042,.063,.133*i,-.023,-.159,.11,-.33*i)
   s.ball([.217,.106,.066],.016,.023,.034,.154*i,-.028,-.166,.2,-.26*i)
   s.ball(finish(1,[.071,.041,.023]),.014,.014,.024,.163*i,-.026,-.175,.12,-.29*i)
   s.ball([.709,.713,.709],.002,.003,.004,.176*i,-.021,-.177)
   s.line(crease,[[.168*i,-.036,-.205],[.174*i,-.014,-.184],[.167*i,-.012,-.166],[.161*i,-.018,-.14]],.004)
   s.line(tan,[[.136*i,-.022,-.217],[.15*i,.016,-.181],[.15*i,.023,-.146],[.145*i,.017,-.119]],.013)
   // An upright ridge at the back of each ear, pink inside and folded at the lip.
   s.link(tan,[.12*i,.041,-.015],[.225*i,.062,.015],.036,.045)
   s.ball(tan,.104,.047,.044,.229*i,.063,.029,i*-.12,i*-.29,i*.157)
   s.ball([.46,.298,.205],.078,.031,.018,.236*i,.061,-.008,0,-.266*i,i*.164)
   s.line(crease,[[.178*i,.055,-.032],[.218*i,.049,-.027],[.279*i,.067,-.007]],.005)
   s.tube([.628,.452,.101],.008,.026,.23*i,.037,-.031,pi/2)
   s.box([.754,.536,.091],.049,.06,.008,.23*i,.009,-.038,-.18,.1*i,.11*i)
   s.box([.241,.185,.092],.028,.009,.009,.23*i,.006,-.043,-.18,.1*i,.11*i)
   sweptHorn(s,i)
 }
 return s.geometry()
}

export function cow(){
 const s=new Shape()
 // Chest, withers, arched ribs, tucked flank and hip. The narrower neck
 // and the broad shoulder form one surface even with the head down.
 s.loft(piebald,[[-1.094,1.276,.091,.091],[-1.041,1.253,.134,.138],
   [-.993,1.22,.146,.173],[-.928,1.177,.16,.193],[-.841,1.12,.19,.228],
   [-.768,1.074,.211,.263],[-.689,1.04,.242,.312],[-.616,1.033,.277,.354],
   [-.537,1.02,.303,.388,.974],[-.475,1.018,.315,.396,.923],[-.402,1.002,.319,.393,.96],
   [-.322,.993,.334,.394],[-.212,.974,.363,.412],[-.068,.959,.389,.423],
   [.056,.957,.402,.433],[.148,.964,.403,.429],[.254,.981,.386,.421],
   [.352,1.014,.361,.398],[.429,1.025,.357,.402,.95],[.483,1.047,.357,.399,.93],
   [.567,1.046,.347,.391,.924],[.67,1.048,.329,.375,.891],[.771,1.046,.284,.346,.907],
   [.84,1.056,.207,.277],[.872,1.084,.111,.193],[.88,1.098,.013,.05]],42,torso)
 // Small depressions along the flank and the outline of each shoulder.
 function torso(x,y,z){
   const bulge=(h,l,w,d)=>Math.exp(-(((y-h)/w)**2+((z-l)/d)**2))
   const change=.061*bulge(.971,-.46,.176,.107)-.044*bulge(1.12,.309,.145,.143)
    +.051*bulge(1.231,.491,.093,.104)+.032*bulge(.911,.588,.256,.186)
    -.028*bulge(.91,-.6,.19,.055)-.018*bulge(1.131,-.33,.23,.076)
    +.005*Math.sin(45*z+3.1*y)*bulge(1.134,-.129,.199,.276)
   return [x*(1.+change*2.7),y,z]
 }
 s.ball([.616,.459,.386],.158,.142,.206,0,.602,.496,-.13)
 for(const side of sides)for(const z of [.392,.545])s.tube(skin,.014,.068,side*.074,.475,z,0,0,0,.021)
 const tail=new Shape(),strap=new Shape(),bell=new Shape()
 tail.line(piebald,[[0,1.381,.744],[.016,1.296,.851],[.035,1.126,.905],[.059,.837,.893],[.107,.608,.879]],.026)
 for(let j=0;j<21;j++){
  const a=j*2.4,r=.021+.023*j/21,x=r*Math.sin(a),z=r*Math.cos(a)
  tail.line(j<6?tan:ivory,[[.093,.716,.875],[.112+x,.534,.884+z],[.123+1.46*x,.36+.071*Math.cos(a),.89+z*1.29],[.116+1.73*x,.241+.092*Math.sin(a*4),.853+z*1.27]],.011,4)
 }
 strap.tube(rawhide,.219,.098,0,1.158,-.915,-1.097,0,0,.204,32)
 for(const offset of [-1,1])strap.ring(dark,offset===1?.203:.218,.006,0,1.158+offset*.022,-.915-offset*.044,.476,0,0)
 for(const g of strap.list)g.scale(.883,1.013,1).translate(0,-.021,0)
 for(const side of sides){
   strap.box(alloy,.012,.048,.084,.19*side,1.139,-.891,.491)
   strap.box(rawhide,.013,.029,.063,.196*side,1.139,-.891,.491)
   strap.ball(alloy,.009,.009,.009,.202*side,1.131,-.887)
 }
 bell.ring(alloy,.028,.008,0,-.014,0,0,0)
 sections(bell,alloy,[[-.193,0,.087,.072],[-.175,0,.085,.07],[-.161,0,.074,.064],
  [-.097,0,.069,.054],[-.069,0,.061,.05],[-.047,0,.044,.035]],20)
 bell.tube(dark,.067,.012,0,-.196,0)
 bell.ball(dark,.021,.027,.021,0,-.223,0)
 return {body:s.geometry(),head:face(),limbs:[legs(false),legs(true)],tail:tail.geometry(),strap:strap.geometry(),bell:bell.geometry()}
}
