import * as T from 'three'
import {Shape,stockMaterial,parked,wheel,finish,rubber,trim,rim,alloy,chrome,ivory,yellow,red,coal} from './stock.js'
import {bicycle} from './encounters.js'
import {rand,vec,shader,Batch,obox,add,mult} from './graphics.js'
const wood=[.366,.216,.119],end=[.611,.427,.261],leaf=[.231,.372,.138],stone=[.375,.378,.385]
const sides=[-1,1],pi=Math.PI
function furniture(kind,seed){
 const s=new Shape(),r=rand(seed*7)
 if(kind==='bike')bicycle(s)
 if(kind==='bench'){
  for(const i of sides){
    for(const z of sides)s.link(trim,[i*.225,-.139,z*.739],[i*.168,.461,z*.739],.029)
    s.link(trim,[-.216,.412,i*.739],[.235,.414,i*.739],.026)
    s.link(trim,[-.216,.416,i*.739],[-.293,.913,i*.739],.027)
  }
  for(let j=0;j<4;j++)s.box(end,.113,.053,1.87,j*.126-.184,.474,0)
  for(let j=0;j<2;j++)s.box(end,.044,.136,1.87,-.221-.025*j,.679+j*.159,0,0,.146)
 }
 if(kind==='terrace'){
  const cloth=[.701,.152,.093]
  s.tube(trim,.054,.78,0,.37,0)
  s.tube(wood,.583,.071,0,.779,0)
  s.tube(end,.027,2.52,0,1.26,0)
  s.tube(cloth,1.268,.416,0,2.338,0,0,0,0,.063,10)
  s.tube(cloth,1.269,.106,0,2.085,0,0,0,0,1.269,10)
  s.tube(ivory,1.27,.022,0,2.046,0,0,0,0,1.27,10)
  s.ball(end,.056,.075,.056,0,2.57,0)
  for(const i of sides){
    for(const j of sides){
     s.link(trim,[j*.194,-.155,i*.598],[j*.194,.443,i*.97],.018)
     s.link(trim,[j*.194,-.155,i*.978],[j*.194,.443,i*.593],.018)
     s.link(trim,[j*.194,.426,i*.963],[j*.194,.948,i*1.065],.018)
    }
    for(let k=0;k<4;k++)s.box(end,.449,.039,.084,0,.452,i*(.632+k*.098))
    for(let k=0;k<2;k++)s.box(end,.449,.099,.042,0,.758+k*.116,i*(1.021+.025*k))
  }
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
export function yards(stage,data){
 const material=stockMaterial(stage),camper=stockMaterial(stage,stage.u.camper.value),lots=new Batch()
 let count=0
 for(const [kind,s,l,x,y,z,yaw,grade,bank,v] of data.yards[1]){
  const car=kind==='car'
  const [name,paint]=car?PARK[count++%PARK.length]:[],g=car?parked(data.parked,name,paint):[furniture(kind,s)]
  for(const [far,shape] of g.entries()){
  const m=new T.Mesh(shape,name==='t3'?camper:material)
  const flip=l>0&&['bench','laundry','logs'].includes(kind)?Math.PI:0
  m.position.set(x,y+(car&&s<1000||kind==='trailer'?.044:car?-.011:0),z)
  m.rotation.set(Math.atan(grade),-Math.PI/2-yaw+flip,Math.atan(bank)+(kind==='bike'?.137:0),'YXZ')
  m.layers.enable(1);m.renderOrder=1;stage.scene.add(m)
  if(car)stage.chunk(m,m.position.clone(),0,far?460:105,far?105:0);else stage.chunk(m,m.position.clone(),5,190)
  if(!car)for(const k of stage.world.around(x,z,.1))if(k.kind===kind&&!k.mesh){k.mesh=m;k.s=s}
  }
  if(car&&s<1000||kind==='fountain'||kind==='trailer'){
    const plaza=kind==='fountain'
    const along=[Math.cos(yaw),grade,Math.sin(yaw)],side=[-along[2],bank,along[0]]
    const d=plaza?10.6:5.15,w=plaza?5.36:3.71
    const n=Math.floor(d/.447),k=Math.floor(w/.331)
    for(let j=0;j<n;j++)for(let i=0;i<k;i++){
      const a=add(add([x,y-.094,z],along,d*((j+.5)/n-.5)),side,w*((i+.5)/k-.5))
      obox(lots,a,mult(side,w/k*.496),[0,.134,0],mult(along,d/n*.498),mult(stone,.98+.02*Math.sin(i*74+j*9.212)))
    }
  }
 }
 const paving=lots.mesh(stage.solids[0],stage.scene,false)
 stage.chunk(paving,paving.geometry.boundingSphere.center,175,370)
 for(const [p,s,d,k,vs,w,r,sections] of data.buildings){
  if(s===11019)label(stage,sections[21],p[1],4.63,9.25,.211,'HOTEL STEINGLETSCHER','#352e28','#e7e2d5')
  if(s===10986)label(stage,sections[0],p[1],3.39,5.47,.201,'ALP  STEINGLETSCHER')
  if(s===16033)label(stage,sections[3],p[1],2.181,6.214,.226,'SUSTENPASS   ·   2224 m')
  if(s===500&&d>15)label(stage,sections[4],p[1],3.62,4.676,.19,'GASTHOF  GADMEN')
 }
}

