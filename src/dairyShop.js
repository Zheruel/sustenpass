import {plantBox} from './windowFlowers.js'
import {add,face,mult,rand} from './graphics.js'
import {beam,encode} from './joinery.js'

const pine=[.487,.341,.233],wood=[.291,.196,.134],hide=[.109,.078,.049],dark=[.069,.058,.039]
const tin=encode(18,[.573,.582,.579]),iron=encode(18,[.202,.207,.218])
const brass=encode(18,[.696,.48,.203]),steel=encode(18,[.434,.452,.451])
const red=[.869,.093,.074],yellow=[.967,.717,.098],green=[.21,.38,.081]

// Revolve the profile in the workshop's frame. Flatten the forged bells
// across their shoulders, leave the turned aluminium cans circular.
function lathe(batch,at,profile,colour,n=14){
 const bands=profile.map(([r,y])=>Array.from({length:n},(_,i)=>{
  const a=2*Math.PI*i/n
  return at(Math.cos(a)*r,y,Math.sin(a)*r)
 }))
 // Differentiate the ellipse at a spoke. Adjacent spans of the profile
 // get independent normals, keeping the lip crisp and the body round.
 for(let k=1;k<profile.length;k++){
  const first=batch.p.length/3,lower=bands[k-1],upper=bands[k]
  const axis=profile[k][0]?upper:lower
  for(let i=0;i<n;i++){
   const tangent=add(axis[(i+1)%n],axis[(i+n-1)%n],-1)
   const normal=face(lower[i],add(lower[i],tangent),upper[i])
   batch.vertex(lower[i],normal,i/n,profile[k-1][1],colour)
   batch.vertex(upper[i],normal,i/n,profile[k][1],colour)
   const a=first+i*2,c=first+(i+1)%n*2
   if(profile[k-1][0])batch.indices.push(a,c,c+1)
   if(profile[k][0])batch.indices.push(a,c+1,a+1)
  }
 }
}

function bells(b,f,at,block,trim,rng){
 const cast=[[.035,.311],[.113,.296],[.125,.269],[.138,.158],[.171,.071],[.205,.027],[.207,0],[.181,0]]
 const forged=[[.062,.318],[.153,.313],[.209,.259],[.216,.201],[.174,.048],[.172,0],[.148,.007]]
 function bell(x,bronze){
  const k=.705+.401*rng(),v=-1.173
  const gap=.238+.133*rng(),y=3.535-gap-(bronze ? .311 : .318)*k
  const width=bronze ? .821 : .685,tilt=(rng()-.5)*.212
  const point=(u,h,d)=>at(x+k*(u+(h-.317)*tilt),y+k*(h-u*tilt),v+k*d*width)
  const colour=mult(bronze?[.621,.438,.236]:[.394,.32,.256],.72+.38*rng())
  const shell=encode(29,colour)
  // Wide leather strap, two edge bindings, keeper and brass buckle.
  block(hide,x,3.55-gap*.5,v-.089,.149*k,gap+.247,.041)
  block(hide,x,3.687,v,.157*k,.039,.249)
  block(hide,x,3.55-gap*.5,v+.077,.148*k,gap+.216,.04)
  for(const s of [-1,1]){
   trim(wood,x+s*.064*k,3.539-gap*.5,v-.111,.009,gap+.209,.006)
   trim(brass,x+s*.052*k,3.536-gap*.5,v-.122,.012,.092,.012)
   trim(brass,x,3.536-gap*.5+s*.044,v-.122,.109*k,.014,.012)
   trim(iron,x+s*k*.045,y+.343*k,v,.024,k*.122,.043)
  }
  for(let k=0;k<4;k++){
   const h=3.538+k*.039
   trim(k===2?brass:wood,x,h,v-.116,.026,.014,.013)
  }
  trim(brass,x,3.384,v-.121,.038,.033,.011)
  trim(iron,x,y+.398*k,v,.114*k,.023,.047)
  const section=bronze?cast:forged
  lathe(b,point,section,shell,19)
  lathe(f,point,[[section.at(-1)[0],.003],[.094,.139],[0,.148]],dark,19)
  lathe(f,point,[[.012,.186],[.012,.029],[.03,.004],[.026,-.036],[0,-.055]],iron,7)
  if(bronze){
   for(const [r,h] of [[.135,.226],[.151,.131],[.2,.044]])
    lathe(f,point,[[r,h-.006],[r+.002,h+.002],[r-.006,h+.008]],brass,19)
  }else lathe(f,point,[[.173,.014],[.177,.021],[.17,.029]],steel,19)
 }
 for(let i=0;i<13;i++)bell(3.488+i*.564,true)
 for(let i=0;i<14;i++)bell(11.929+i*.513,false)
}

function milk(b,f,at,block,trim,deck){
 const tinplate=encode(30,[.691,.704,.711])
 const v=-.446
 function can(x,y,z,scale,flip=false){
  const point=(u,h,d)=>at(x+u*scale,y+(flip ? .536-h : h)*scale,z+scale*d)
  lathe(b,point,[[0,.012],[.153,.012],[.163,.003],[.179,.003],[.183,.044],[.173,.079],[.165,.386],[.16,.403],[.124,.446],[.119,.456],[.119,.492],[.146,.52]],tinplate,20)
  lathe(f,point,[[.148,.517],[.151,.529],[.147,.537],[.116,.538],[.113,.493]],steel,20)
  lathe(f,point,[[.115,.493],[0,.481]],dark,20)
  lathe(f,point,[[.18,.003],[.185,.007],[.184,.032],[.18,.038]],steel,20)
  for(const [h,r] of [[.096,.174],[.369,.167],[.475,.122]]){
   lathe(f,point,[[r-.005,h-.009],[r+.003,h-.003],[r+.003,h+.002],[r-.005,h+.007]],tinplate,20)
  }
  for(const s of [-1,1]){
   const p=(u,h)=>point(u*s,h,0)
   beam(f,p(.146,.411),p(.221,.402),.019,.022,iron)
   beam(f,p(.221,.402),p(.204,.327),.018,.02,tin)
   beam(f,p(.204,.327),p(.155,.312),.019,.018,steel)
  }
 }
 for(const x of [18.246,19.929]){
  block(pine,x,deck+1.031,v,.097,2.1,.145)
  for(const h of [.235,1.323]){
   trim(wood,x,deck+h-.06,v,.116,.061,.491)
   for(const s of [-1,1])beam(f,at(x,deck+h-.064,v+s*.229),at(x,deck+h-.184,v+s*.055),.047,.048,wood)
  }
 }
 for(const h of [.235,1.323]){
  block(wood,19.082,deck+h,v,1.697,.057,.56)
  for(let i=0;i<4;i++)can(18.499+i*.39,deck+h+.03,v,.817+i%2*.043,true)
 }
 for(let j=0;j<5;j++){
  const x=18.455+j*.318
  trim(iron,x,deck+1.264,v-.159,.014,.086,.02)
  const lid=(u,h,d)=>at(x+u,deck+1.113+d,v-.168+h)
  lathe(f,lid,[[0,.04],[.139,.04],[.139,.005],[.119,.002],[.067,-.018],[.032,-.034],[0,-.032]],tinplate,24)
  lathe(f,lid,[[.134,.024],[.144,.012],[.144,0],[.133,-.006]],steel,24)
  trim(iron,x,deck+1.113,v-.226,.021,.071,.056)
  trim(dark,x,deck+1.113,v-.253,.036,.087,.021)
 }
 block(pine,16.381,deck+.855,-.783,2.729,.052,.728)
 block(encode(28,green),16.381,deck+.778,-.799,2.758,.217,.719)
 for(const x of [15.164,17.598])for(const v of [-.472,-1.084])
  block(iron,x,deck+.413,v,.042,.823,.039)
 can(15.466,deck+.884,-.829,.94)
 can(15.936,deck+.884,-.797,.819)
 can(17.321,deck+.884,-.823,.781)
 can(14.364,deck,-.935,1.062)
 can(14.751,deck,-1.299,.847)
 for(let j=0;j<4;j++)trim(wood,16.621,deck+.91+j*.069,-.857,.635,.066,.427)
}

function windowBoxes(b,f,at,block,trim,deck,rng){
 for(const x of [5.211,8.514,10.031,15.419,16.984]){
  const y=deck+.865
  block(wood,x,y,-.374,1.096,.18,.312)
  block(pine,x,y+.067,-.367,1.124,.068,.343)
  for(const s of [-1,1]){
   trim(iron,x+s*.374,y-.102,-.249,.048,.045,.54)
   trim(iron,x+s*.374,y,-.539,.038,.241,.027)
  }
  block([.126,.091,.053],x,y+.099,-.374,1.077,.009,.294)
  const paint=rng()<.78?red:[red,red,yellow]
  plantBox(b,at(x-.516,y+.103,-.374),at(x+.516,y+.103,-.374),.302,paint,{mounted:true})
 }
 for(const u of [16.559,18.881]){
  for(const k of [-1,1])block(pine,u,deck+.456,-2.974+.733*k,1.826,.066,.288)
  for(const side of [-1,1]){
   const x=u+.587*side
   for(const k of [-1,1]){
    beam(b,at(x,deck,-2.974+.491*k),at(x,deck+.759,-2.974-.237*k),.044,.037,iron)
    beam(b,at(x,deck,-2.974+.619*k),at(x,deck+.417,-2.974+.798*k),.045,.042,iron)
   }
  }
  block(encode(18,[.785,.692,.336]),u,deck+.793,-2.974,1.876,.068,.681)
 }
}

export function shopFittings(b,f,frame,block,trim,deck){
 const {at}=frame,rng=rand(5495)
 bells(b,f,at,block,trim,rng)
 milk(b,f,at,block,trim,deck)
 windowBoxes(b,f,at,block,trim,deck,rng)
}
