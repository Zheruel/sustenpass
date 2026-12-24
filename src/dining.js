import * as T from 'three'
import {Batch,obox,mult,shader,rand} from './graphics.js'
import {aperture} from './apertures.js'
import {bindViews,windowReflection} from './windowViews.js'
import {beam,encode} from './joinery.js'

const ivory=[.828,.784,.687],walnut=[.368,.219,.119],cherry=[.464,.288,.137]
const brass=[.621,.451,.264],black=[.086,.072,.062],linen=[.787,.721,.62]
const wine=[.467,.101,.117],slate=[.152,.174,.196]
const glow=[.992,.769,.476]
const inside=c=>encode(20,c)

export function windows(){
 const cuts=[],pane=new Batch()
 function open(section,m,base,w,h,point,sill){
  cuts.push(aperture(section,m,base+.024,w-.048,h-.048))
  const u=m-w*.5,d=m+w*.5
  pane.quad(point(u,sill,.112),point(d,sill,.112),point(d,sill+h,.112),point(u,sill+h,.112))
 }
 return {open,cuts,pane}
}

// Clear panes are separate from the solid window frames. The room can
// be seen from all three exterior walls and through the opposite window.
export function glazing(stage,windows){
 const material=shader(stage.u,`
   ${windowReflection}
   void main(){
    vec3 n=normalize(vN),eye=cameraPosition-vP;
    float d=length(eye);
    n*=dot(n,eye)>0.?1.:-1.;
    vec3 e=eye/d,dir=reflect(-e,n);
    float fres=pow(1.-sat(dot(n,e)),4.);
    float direct=daylight(vP).g;
    float edge=max(abs(vUV.x-.5),abs(vUV.y-.5));
    float border=smoothstep(.424,.493,edge);
    vec3 world=streetAt(dir,n,d,dot(n,vN)>0.?vC.gb:vec2(0.));
    world+=sunTone()*pow(max(0.,dot(dir,sun)),625.)*direct*5.;
    float dust=fb(vUV*vec2(36.,12.));
    float fade=smoothstep(129.,243.,d);
    vec3 rgb=world*vec3(.692,.76,.799)*(.741+.347*fres)*(1.-.56*border)+.022*dust;
    gl_FragColor=vec4(fogged(rgb,vP,d),mix(.316+.492*fres+.154*border,.973,fade));
   }`,undefined,{transparent:true,depthWrite:false,forceSinglePass:true})
 const m=windows.pane.mesh(material,stage.scene,false)
 if(!m)return
 bindViews(m,stage.frontages,true)
 const sphere=m.geometry.boundingSphere
 stage.chunk(m,sphere.center,sphere.radius,640)
}

export function restaurant(b,f,frame,deck){
 const rng=rand(11032),{at,across,inward}=frame
 const solid=batch=>(c,x,y,z,w,h,d)=>obox(batch,at(x,y,z),mult(across,w/2),[0,h/2,0],mult(inward,d/2),inside(c))
 const box=solid(b),trim=solid(f)
 const ceiling=2.451
 box(ivory,5.749,ceiling+.05,-5.684,10.569,.109,11.183)
 box(walnut,5.75,deck-.059,-5.443,10.536,.119,10.774)
 // The street looks up into tall, deep bays under the dining-room floor.
 // Face the lower part in timber, including the side returns and stool.
 box(walnut,5.764,deck-.845,-10.841,10.562,1.682,.15)
 box(cherry,5.766,-1.318,-11.087,10.512,.071,.483)
 box(cherry,5.751,deck+.11,-10.819,10.494,.221,.194)
 for(const x of [1.01,2.733,4.479,6.113,7.877,9.455,10.514])
  trim(brass,x,deck-.282,-10.927,.022,.772,.023)
 box(ivory,5.751,.946,-.133,10.535,3.027,.196)
 box(walnut,5.751,.006,-.272,10.535,1.153,.133)
 box(cherry,5.751,.625,-.282,10.535,.081,.217)
 for(const x of [.493,10.944]){
  box(walnut,x,deck+.186,-5.641,.091,.384,11.24)
  box(cherry,x,deck+.393,-5.641,.113,.048,11.24)
  box(cherry,x,2.273,-5.641,.139,.349,11.24)
 }
 box(cherry,5.731,2.272,-11.241,10.556,.362,.151)
 for(let i=0;i<27;i++)trim(mult(cherry,.79+.21*rng()),.659+i*.389,deck-.335,-10.939,.369,.791,.043)
 box(black,5.769,.568,-.369,1.43,2.312,.077)
 box(walnut,5.769,.553,-.42,1.303,2.256,.042)
 for(const dx of [-.618,0,.618])box(cherry,5.769+dx,.578,-.459,.056,2.273,.037)
 // Ceiling beams, posts, wall panels and the sideboard.
 for(const x of [1.088,3.399,5.767,8.086,10.451]){
  box(cherry,x,ceiling-.064,-5.689,.147,.156,11.197)
 }
 for(const z of [-3.948,-7.528]){
  box(cherry,5.74,2.275,z,10.58,.212,.158)
  for(const x of [3.398,8.086])box(walnut,x,.832,z,.218,2.878,.209)
 }
 for(const x of [2.695,8.93]){
  box(walnut,x,-.093,-.655,2.699,.984,.673)
  box(ivory,x,.419,-.655,2.828,.062,.769)
  box(cherry,x,1.405,-.251,1.315,.909,.087)
  box(slate,x,1.407,-.304,1.182,.756,.041)
  for(let i=0;i<7;i++){
   const h=.154+rng()*.236
   trim(rng()<.5?slate:wine,x-.948+i*.124,.449+h*.5,-.773,.081,h,.074)
  }
 }

 // Warm pendant lights hung above individual cloth-covered tables.
 function lamp(x,z,y){
  beam(b,at(x,y,z),at(x,ceiling,z),.021,.021,black)
  const n=14
  const p=(j,r,y)=>at(x+r*Math.cos(j*2*Math.PI/n),y,z+r*Math.sin(j*2*Math.PI/n))
  for(let i=0;i<n;i++){
   b.quad(p(i,.213,y),p(i+1,.213,y),p(i+1,.097,y+.253),p(i,.097,y+.253),encode(21,glow))
   b.tri(at(x,y,z),p(i,.215,y),p(i+1,.215,y),encode(21,glow))
   b.quad(p(i,.219,y-.014),p(i+1,.219,y-.014),p(i+1,.219,y+.018),p(i,.219,y+.018),inside(brass))
  }
  trim(brass,x,y+.276,z,.112,.069,.112)
 }
 for(const x of [2.151,5.762,9.349])for(const z of [-2.016,-5.673,-9.097]){
  const y=deck+.751
  lamp(x,z,1.48+rng()*.099)
  box(walnut,x,deck+.356,z,.144,.719,.161)
  box(linen,x,y,z,1.468,.058,.864)
  const runner=rng()>.3?wine:walnut
  box(runner,x,y+.032,z,.371,.008,.881)
  for(const sign of [-1,1]){
   box(linen,x+.71*sign,y-.074,z,.064,.186,.863)
   box(linen,x,y-.054,z+.429*sign,1.468,.161,.053)
   for(const a of [-1,1]){
    const u=x+a*.365,v=z+sign*(.549+rng()*.082)
    box(cherry,u,deck+.45,v,.436,.059,.412)
    box(walnut,u,deck+.739,v+.197*sign,.406,.285,.063)
    for(const k of [-1,1]){
     trim(walnut,u+.175*k,deck+.451,v+.175*sign,.052,.894,.052)
     trim(walnut,u+.175*k,deck+.224,v-.157*sign,.052,.448,.052)
    }
    trim(ivory,u,y+.063,z+.188*sign,.203,.047,.209)
   }
  }
  box(slate,x,y+.137,z,.104,.206,.109)
  trim(wine,x,y+.287,z,.212,.113,.163)
 }

 // Short gathered curtains sit behind the reveal. Their silhouette stays
 // in the room as the eye moves past the near window.
 function drape(x,z,ax,az,width,top,bottom){
  const pt=(u,y,v)=>at(x+u*ax-v*az,y,z+u*az+v*ax)
  beam(b,pt(-width*.636,top+.068,0),pt(width*.636,top+.068,0),.038,.036,inside(brass))
  for(const s of [-1,1]){
   const g=rng()*.204+.283,off=(width*.5+.086)*s
   const corner=(k,j)=>{
    const pull=j===1?.59:1
    const u=off-s*(k/16*g*pull+.026)
    const y=[top+.095,bottom+.649,bottom+.095+.022*Math.sin(1.94*k)][j]
    return pt(u,y,(k%2?-.028:.028)-.063*j/2)
   }
   for(let i=0;i<16;i++)for(let j=0;j<2;j++){
    const c=mult(linen,i%2?.867:.696)
    b.quad(corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1),inside(c))
   }
  }
 }
 for(const x of [2.289,5.75,9.214])drape(x,-11.151,1,0,1.723,1.65,-1.254)
 for(const z of [-9.336,-5.723,-2.116]){
  drape(.669,z,0,-1,1.58,2.031,-.108)
  drape(10.826,z,0,1,1.768,2.054,-.157)
 }
}
