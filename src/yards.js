import * as T from 'three'
import {Shape,stockMaterial,parked,wheel,finish,rubber,trim,rim,alloy,chrome,ivory,yellow,red,coal} from './stock.js'
import {cafe} from './cafe.js'
import {fitCabin} from './parkInteriors.js'
import {park,underbody,contactShade} from './parking.js'
import {bicycle} from './encounters.js'
import {rand,vec,shader,Batch,add,mult} from './graphics.js'
const wood=[.366,.216,.119],end=[.611,.427,.261],leaf=[.231,.372,.138]
const sides=[-1,1],pi=Math.PI
// A stationary bicycle has cranks, brake hoses, a derailleur and a stand.
// The moving rider already supplies the cranks through the foot animation.
function parkedBike(s,seed){
 const colour=seed<1000?[.635,.135,.066]:[.121,.324,.409]
 bicycle(s,colour)
 for(const i of sides){
   const a=[.074*i,.296,.008],b=[.087*i,.296+i*.086,.008-i*.147]
   s.link(trim,a,b,.018,.012)
   s.link(alloy,b,[i*.146,b[1],b[2]],.006)
   s.soft(coal,.057,.024,.073,.008,i*.126,b[1],b[2],.18)
   s.tube(trim,.021,.013,.046*i,.35,-.502,0,0,pi/2)
   s.line(trim,[[i*.185,.938,-.529],[i*.136,.846,-.531],[i*.093,.799,-.448],[i*.032,.821,-.381]],.0033)
   s.link(coal,[i*.04,.944,.233],[i*.029,.937,.124],.004)
   for(const z of [-.5,.5]){
     s.link(trim,[0,.665,z],[0,.636,z],.005)
     s.ring(alloy,.323,.002,.013*i,.348,z)
     s.ring(trim,.3,.005,.006*i,.348,z)
   }
 }
 // Rotor spider and pads on the non-drive side.
 for(const z of [-.5,.5]){
   for(let j=0;j<6;j++){
     const a=j*pi/3
     s.link(alloy,[-.031,.348,z],[-.031,.348+Math.sin(a)*.071,z+Math.cos(a)*.071],.004)
   }
   s.soft(trim,.027,.039,.037,.007,-.044,.384,z-Math.sign(z)*.062)
 }
 for(let j=0;j<5;j++){
   const a=j*pi*.4
   s.link(trim,[.057,.296,.008],[.057,.296+.102*Math.cos(a),.008+.102*Math.sin(a)],.014,.007)
 }
 for(let j=0;j<7;j++)s.ring(alloy,.062-.006*j,.003,.026+.004*j,.348,.5)
 s.link(trim,[.061,.346,.504],[.065,.262,.527],.012,.013)
 s.link(trim,[.065,.262,.527],[.065,.208,.498],.009)
 for(const [y,z] of [[.262,.527],[.208,.498]])s.ring(trim,.022,.005,.065,y,z)
 s.link(alloy,[.058,.193,.008],[.065,.186,.498],.003)
 s.link(alloy,[.065,.203,.522],[.06,.33,.559],.003)
 s.link(alloy,[0,.617,-.192],[0,.627,-.201],.029)
 s.link(trim,[0,.648,-.276],[0,.696,-.322],.024)
 s.link(trim,[0,.813,.161],[0,.83,.163],.024)
 s.soft(red,.026,.032,.016,.005,0,.892,.212)
 // The stand folds out to the left of the chain stay. Its foot sits
 // on the ground with the frame rolled towards it.
 s.link(trim,[-.043,.31,.277],[-.229,.048,.383],.011,.007)
 s.link(alloy,[-.052,.312,.24],[-.056,.316,.291],.016)
 s.soft(rubber,.032,.019,.053,.006,-.229,.043,.383,.18)
}
function furniture(kind,seed){
 const s=new Shape(),r=rand(seed*7)
 if(kind==='bike')parkedBike(s,seed)
 if(kind==='bench'){
  for(const i of sides){
    for(const z of sides)s.link(trim,[i*.225,-.139,z*.739],[i*.168,.461,z*.739],.029)
    s.link(trim,[-.216,.412,i*.739],[.235,.414,i*.739],.026)
    s.link(trim,[-.216,.416,i*.739],[-.293,.913,i*.739],.027)
  }
  const slat=()=>finish(10,mult(end,.81+.14*r()))
  const pin=[.247,.254,.264]
  for(let j=0;j<4;j++){
    const x=j*.126-.184
    s.soft(slat(),.113,.053,1.87,.006,x,.474,0)
    for(const i of sides)s.tube(pin,.009,.005,x,.501,i*.739)
  }
  for(let j=0;j<2;j++){
    const x=-.221-.025*j,y=.679+j*.159
    s.soft(slat(),.044,.136,1.87,.006,x,y,0,0,0,.146)
    for(const i of sides)s.tube(pin,.011,.008,x+.022,y,i*.739,0,0,pi/2)
  }
  s.link(trim,[-.14,.381,-.758],[-.14,.381,.758],.023)
 }
 if(kind==='terrace'){
  const group=new Batch()
  cafe(group,group,{at:(x,y,z)=>[x,y,z]},0,()=>{},seed)
  return group.geom()
 }
 if(kind==='logs'){
  for(let row=0;row<8;row++){
   for(let j=0;j<16-row*.45;j++){
    const rad=.063+r()*.028,y=.073+row*.144,z=(j-7.5+row*.23)*.173
    s.tube(mult(wood,.51+.51*r()),rad,.858,0,y,z,0,0,pi/2)
    for(const i of sides)s.tube(mult(end,.79+r()*.44),rad*.885,.013,.432*i,y,z,0,0,pi/2)
   }
  }
  for(const i of sides)s.box(wood,.095,1.58,.075,.22,.546,i*1.443)
  s.box([.214,.236,.253],1.227,.092,3.126,0,1.266,0,0,.071)
 }
 if(kind==='mail'||kind==='bin'){
  if(kind==='bin'){
   s.box([.077,.183,.137],.587,1.019,.761,0,.477,0)
   s.soft(trim,.651,.121,.808,.038,0,1.031,0)
   for(const i of sides)s.tube(rubber,.106,.088,.206,.098,i*.335,0,0,pi/2)
  }else{
   s.tube(alloy,.049,1.36,0,.462,0)
   s.soft(yellow,.392,.495,.536,.045,0,1.174,0)
   s.box(trim,.415,.041,.37,0,1.273,0)
   s.box(rim,.416,.063,.177,0,1.127,0)
  }
 }
 if(kind==='trailer'){
  const c=[.156,.289,.222]
  s.box(trim,1.56,.189,3.019,0,.755,0)
  for(const i of sides){
    wheel(s,i,.744,.316,.392,.201)
    s.link(trim,[i*.706,.683,-1.216],[0,.349,-2.649],.056)
    for(let j=0;j<4;j++){
     s.box(c,.088,.141,3.123,i*.802,.934+j*.152,0)
     s.box(c,1.541,.141,.069,0,.934+j*.152,i*1.511)
    }
    for(let j=0;j<4;j++)s.box(rim,.039,.693,.053,i*.861,1.142,j-.15-1.339)
    s.box(red,.174,.09,.04,.649*i,.746,1.552)
  }
  s.link(trim,[0,.423,-2.266],[0,-.076,-2.266],.038)
 }
 if(kind==='garden'){
  for(let j=-1;j<2;j++){
    const z=j*1.33
    s.box([.201,.146,.094],2.65,.195,1.122,0,.013,z)
    for(const i of sides){
      s.box(wood,2.7,.264,.063,0,.024,z+i*.552)
      s.box(wood,.061,.264,1.18,i*1.337,.024,z)
    }
    for(let i=0;i<8;i++)for(let k=-1;k<=1;k++){
      const m=(i-3.5)*.323,h=.121+.082*r()
      for(let f=-1;f<=1;f++)s.ball(mult(leaf,.746+.53*r()),.082,h*.733,.093,m+f*.069,.198,z+k*.367,0,0,-f*.711)
    }
  }
 }
 if(kind==='laundry'){
  for(const i of sides)s.tube(wood,.045,2.626,0,1.034,i*2.844)
  const y=z=>2.09+.027*z*z
  s.line(alloy,[-2.84,-1,0,1,2.84].map(z=>[0,y(z),z]),.009)
  for(let i=0;i<6;i++){
   const z=-2.12+.834*i,h=.745+r()*.531
   const c=[ivory,[.442,.579,.67],[.803,.473,.386]][i%3]
   for(let j=0;j<12;j++){
    const p=z-.347+j*.061
    s.box(mult(c,.914+.083*Math.cos(j*2.781)),.059,h,.071,Math.sin(j*1.314)*.024,y(p)-h/2,p,0,0,.064)
   }
   for(const sign of sides)s.box(end,.032,.109,.024,0,y(z+.271*sign),z+.271*sign)
  }
 }
 if(kind==='fountain'){
  const stone=finish(9,[.477,.462,.428])
  const water=finish(8,[.184,.338,.357])
  s.soft(stone,1.28,.431,2.764,.057,0,.206,0)
  for(const i of sides){
    s.soft(stone,.135,.333,2.771,.031,.59*i,.551,0)
    s.soft(stone,1.174,.338,.14,.026,0,.552,1.32*i)
  }
  s.box(water,1.066,.062,2.572,0,.584,0)
  s.soft(stone,.476,1.924,.467,.04,0,.839,1.565)
  s.box(stone,.562,.098,.58,0,1.793,1.565)
  s.ball(stone,.147,.175,.147,0,1.968,1.565)
  s.line([.405,.304,.122],[[0,1.313,1.44],[0,1.311,.874],[0,1.241,.824]],.044)
  s.line(water,[[0,1.225,.82],[0,1.138,.781],[0,.887,.748],[0,.612,.726]],.017)
  for(let j=0;j<4;j++)s.ring(water,.084+j*.077,.006,0,.618,.726,pi/2,0)
 }
 return s.geometry()
}
function label(stage,sec,base,y,width,offset,title,colour='#eee3c5',bg='#3c3027'){
 const [x,z,a,w]=sec,canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=112
 const ctx=canvas.getContext('2d')
 ctx.fillStyle=bg;ctx.fillRect(0,0,1024,112)
 ctx.fillStyle=colour;ctx.font='bold 73px Georgia, serif';ctx.textAlign='center'
 ctx.fillText(title,512,81,970)
 const map=new T.CanvasTexture(canvas);map.flipY=false;map.anisotropy=4
 const mat=shader({...stage.u,sign:{value:map}},`
   uniform sampler2D sign;
   void main(){
    vec3 n=normalize(vN);
    vec3 col=texture2D(sign,vUV).rgb;
    gl_FragColor=vec4(fogged(lit(col,n,shadeAt(vP,n),1.)+col*.15,vP,length(cameraPosition-vP)),1.);
   }`)
 const b=new Batch(),normal=[-Math.sin(a),0,Math.cos(a)]
 const point=(u,h)=>[x+(w*.5+u)*Math.cos(a)+normal[0]*offset,base+y+h,z+(w*.5+u)*Math.sin(a)+normal[2]*offset]
 const d=width*.5,h=width*.0547
 b.quad(point(-d,h),point(d,h),point(d,-h),point(-d,-h),ivory,1,1,0,0,normal)
 const m=b.mesh(mat,stage.scene,false)
 stage.chunk(m,m.geometry.boundingSphere.center,width,410)
}
// Who has come up the pass today, in the order of the places.
const PARK=[['golf','white'],['passat','grey'],['astra','red'],['t3'],['defender','green'],['aclass','silver'],['passat','blue'],['golf','black'],['p930','brown'],['t3'],['defender','sand'],['aclass','grey'],['passat','white'],['golf','blue'],['astra','silver'],['passat','brown'],['golf','silver'],['aclass','black'],['p930','silver'],['passat','black'],['defender','white'],['golf','grey'],['astra','blue']]
export function yards(stage,data,buildings){
 const material=stockMaterial(stage),lots=new Batch()
 const contact=new Batch()
 let count=0
 const land=(x,z)=>stage.world.land(x,z)
 for(const [kind,s,l,x,y,z,yaw,grade,bank] of data.yards[1]){
  const car=kind==='car',plaza=kind==='fountain'
  const [name,paint]=car?PARK[count++%PARK.length]:[],g=car?parked(data.parked,name,paint):[furniture(kind,s)]
  const pad=car&&s<1000||plaza||kind==='trailer'
  const along=[Math.cos(yaw),grade,Math.sin(yaw)],side=[-along[2],bank,along[0]]
  const paved=(X,Z)=>y+.04+(X-x)*(grade*along[0]+bank*side[0])+(Z-z)*(grade*along[2]+bank*side[2])
  const surface=pad?paved:land
  const fit=car?park(g[0],surface,x,y,z,yaw,grade,bank):null
  const bay=car?{id:count-1,x,y:fit.y,z}:null
  const paintwork=car?stockMaterial(stage,name==='t3'?stage.u.camper.value:null,bay):material
  for(const [far,shape] of g.entries()){
    const m=new T.Mesh(car?fit.adapt(shape):shape,kind==='terrace'?buildings:paintwork)
    m.position.set(x,y,z)
    if(car){
      if(!far)fitCabin(m,name,material,stockMaterial(stage,null,bay,true))
      m.position.y=fit.y
      m.rotation.copy(fit.rot)
      stage.chunk(m,m.position.clone(),0,far?460:105,far?105:0)
    }else{
      const flip=l>0&&['bench','laundry','logs'].includes(kind)?Math.PI:0
      if(pad)m.position.y+=.04
      const dir=flip?-1:1
      m.rotation.set(Math.atan(grade)*dir,-Math.PI/2-yaw+flip,Math.atan(bank)*dir,'YXZ')
      if(kind==='bike'||kind==='bench'||kind==='terrace'){
        const h=t=>land(x+t*along[0],z+t*along[2])
        const r=kind==='bike'?.5:.74
        const rise=(h(r)-h(-r))/(2*r)
        m.position.y=(h(r)+h(-r))*.5-.004
        m.rotation.x=Math.atan(rise)*dir
        if(kind==='bike'){
          const cross=t=>land(x+t*side[0],z+t*side[2])
          m.rotation.z=.16+Math.atan((cross(.24)-cross(-.24))/.48)
        }else m.rotation.z=0
      }
      stage.chunk(m,m.position.clone(),5,190)
      for(const k of stage.world.around(x,z,.1))if(k.kind===kind&&!k.mesh){k.mesh=m;k.s=s}
    }
    m.layers.enable(1);m.renderOrder=1;stage.scene.add(m)
  }
  if(car)underbody(contact,fit,surface,x,z,yaw)
  if(pad){
    const d=plaza?10.6:5.15,w=plaza?5.36:3.71
    const corner=(a,b,h=0)=>add(add([x,y+.04+h,z],along,a*d/2),side,b*w/2)
    const a=corner(-1,-1),b=corner(1,-1),c=corner(1,1),e=corner(-1,1)
    lots.quad(a,b,c,e,[.924,.937,.94],d,w,0,9)
    // Border slabs cover the approach to a bay even on a steep driveway.
    for(const [p,q,len] of [[a,b,d],[b,c,w],[c,e,d],[e,a,w]]){
      lots.quad(p,q,add(q,[0,-.52,0]),add(p,[0,-.52,0]),[.813,.827,.85],len,-.52,s,-.046)
    }
  }
 }
 contact.mesh(shader(stage.u,contactShade,undefined,{side:T.FrontSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),stage.scene,false)
 const paving=lots.mesh(stage.solids[11],stage.scene,false)
 stage.meadow.exclude(paving.geometry)
 stage.chunk(paving,paving.geometry.boundingSphere.center,175,370)
 for(const [p,s,d,k,vs,w,r,sections] of data.buildings){
  if(s===16033)label(stage,sections[3],p[1],2.181,6.214,.226,'SUSTENPASS   ·   2224 m')
  if(s===500&&d>15)label(stage,sections[4],p[1],3.62,4.676,.19,'GASTHOF  GADMEN')
 }
}

