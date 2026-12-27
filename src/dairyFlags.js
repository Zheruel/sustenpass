import {plantBox} from './windowFlowers.js'
import * as T from 'three'
import {Batch,rand,shader} from './graphics.js'
import {beam,encode} from './joinery.js'

const brass=[.619,.48,.263],silver=encode(18,[.521,.544,.556]),timber=[.39,.264,.17]
const gold=encode(27,[.846,.617,.158])
const flagWidth=.744,height=4.318,top=5.455
const boardX=11.742,front=h=>-.817+.253*h/1.417

export function dairyBanners(stage,b,f,frame,block,trim,deck){
 const rng=rand(88122),{at,across}=frame
 const poles=[11.146,15.423,19.925]
 for(const x of poles){
  block(silver,x,deck+top*.5,-4.016,.047,top+.139,.047)
  trim(silver,x+flagWidth*.5,deck+top+.028,-4.016,flagWidth+.084,.023,.023)
  block(brass,x,deck+top+.079,-4.016,.067,.067,.068)
  for(const h of [.031,.173,.322,.571,1.241,2.411,4.817])
   trim(silver,x,deck+h,-4.016,.069,.083,.069)
 }
 for(const x of [12.664,14.466,16.827,18.761]){
  const y=deck+.342,z=-3.968
  block(gold,x,y,z,1.779,.534,.474)
  block([.16,.128,.088],x,y+.268,z,1.728,.018,.414)
  for(const s of [-1,1])block([.747,.548,.123],x,y+.276,z+s*.222,1.77,.035,.038)
  for(const s of [-1,1]){
   block(timber,x+s*.667,deck+.039,z,.114,.091,.488)
   trim(silver,x+s*.816,y+.162,z-.241,.024,.024,.012)
  }
  const ivory=[.926,.884,.802],red=[.91,.132,.089]
  plantBox(b,at(x-.844,y+.276,z),at(x+.844,y+.276,z),.415,rng()<.57?[ivory,red,red]:[ivory,ivory,red])
 }
 for(const [x,w] of [[6.312,1.193],[14.354,.692]]){
  const y=x<9?deck+1.294:deck+1.159
  block(timber,x,y,-.204,w+.118,1.072,.083)
  block([.053,.052,.045],x,y,-.254,w,.974,.023)
 }
 for(const s of [-1,1]){
  const x=boardX+s*.371
  beam(f,at(x,deck,-.817),at(x,deck+1.417,-.564),.067,.083,timber)
  beam(f,at(x,deck,-.263),at(x,deck+1.286,-.585),.063,.079,timber)
 }
 for(const h of [.235,1.336]){
  trim(timber,boardX,deck+h,front(h),.746,.074,.062)
  for(const s of [-1,1])trim(brass,boardX+.369*s,deck+h,front(h)-.044,.018,.018,.012)
 }
 const board=(u,h)=>at(boardX+u,deck+h,front(h)-.018)
 const slate=[.116,.114,.095]
 f.quad(board(-.35,.245),board(.35,.245),board(.35,1.323),board(-.35,1.323),slate)
 for(const s of [-1,1])beam(f,at(boardX+s*.371,deck+.578,front(.578)),at(boardX+s*.371,deck+.578,-.407),.026,.018,brass)
 if(stage.scene)paintings(stage,at,across,poles,deck)
}

function artwork(){
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=1536
 const c=canvas.getContext('2d')
 const fill=(colour,x,y,w,h)=>{c.fillStyle=colour;c.fillRect(x,y,w,h)}
 const yellow='#f1c341',red='#bc2826',umber='#472e1d'
 function shape(colour,path){
  c.fillStyle=colour
  c.beginPath()
  c.moveTo(...path[0])
  for(let i=1;i<path.length;i++)c.lineTo(...path[i])
  c.closePath()
  c.fill()
 }
 function line(text,x,y,size,colour,face='Georgia'){
  c.font='bold '+size+'px '+face+', serif';c.fillStyle=colour
  c.textAlign='center';c.fillText(text,x,y)
 }
 const rng=rand(2659)
 for(let i=0;i<3;i++){
  c.save()
  c.translate(i*256,0)
  c.beginPath();c.rect(0,0,256,1536);c.clip()
  fill(yellow,0,0,256,1536)
  // A repeated cheese-eye print, a narrow sewn hem and darker sleeves.
  for(let j=0;j<20;j++){
   const x=j%2?231-rng()*21:rng()*39,y=292+j*65
   const r=24+rng()*31
   c.fillStyle='#a95d26';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
   c.fillStyle=yellow;c.beginPath();c.arc(x+8,y+6,r,0,Math.PI*2);c.fill()
  }
  fill('#cf902d',0,0,8,1536);fill('#df9e31',247,0,8,1536)
  fill('#fcd567',13,0,2,1536);fill('#c3862d',0,1519,256,2)
  c.save();c.translate(103,881);c.rotate(Math.PI*.5)
  line('ALPKÄSEREI',0,0,78,umber)
  line('S T E I N G L E T S C H E R',0,-56,32,umber,'Arial')
  c.restore()
  if(i===2){
   fill('#d5252d',0,0,256,256)
   fill('#fffdfa',34,100,188,56);fill('#fffdfa',100,34,56,188)
  }else if(i===1){
   fill(red,0,0,256,256)
   shape(yellow,[[0,0],[115,0],[256,141],[256,256],[141,256],[0,115]])
   // Bear passant of Bern.
   shape('#211e1a',[[21,56],[39,51],[49,37],[59,42],[68,35],[85,62],[122,62],[185,116],[207,149],[219,141],[217,167],[201,161],[191,187],[201,216],[188,234],[153,234],[158,221],[176,214],[155,179],[122,200],[89,198],[99,184],[113,185],[128,142],[92,110],[80,157],[54,158],[55,146],[61,136],[58,114],[39,120],[14,111],[15,95],[46,91],[59,78],[23,76]])
   fill(yellow,49,53,6,6)
  }else{
   fill('#eebc23',0,0,256,256)
   fill(red,0,137,256,39)
   for(const s of [-1,1]){
    c.save();c.translate(128,0);c.scale(s,1)
    shape('#272019',[[-1,78],[28,49],[32,23],[102,32],[86,43],[46,41],[107,58],[87,69],[46,55],[90,88],[66,85],[38,72],[62,102],[24,80],[16,88],[29,114],[49,118],[37,127],[11,115],[0,128]])
    c.restore()
   }
   fill('#302319',115,38,26,57);fill('#302319',98,27,42,19)
   for(let j=0;j<5;j++)fill('#674328',79+j*21,197,12,39)
  }
  c.restore()
 }
 // The little slate boards and painted sign share the remaining strip.
 fill('#292925',768,0,512,1536)
 line('ALP',1024,73,43,'#e0c995')
 line('STEINGLETSCHER',1024,136,42,'#e3ddca')
 fill('#a38f70',824,166,400,2)
 line('KÄSE  ·  MILCH',1024,242,42,'#d0cbac')
 line('Joghurt',1024,321,58,'#dad8cd')
 line('ab Hof',1024,382,32,'#d0cbac')
 line('ZIEGEN',1024,602,97,'#d4d0c1')
 line('KÄSE',1024,732,117,'#ede5ca')
 fill('#acaa94',814,783,420,4)
 line('ALPKÄSE',1024,893,82,'#e3ddc6')
 line('Mutschli',1024,986,65,'#d3d1c5')
 fill('#dd8e30',768,1030,512,506)
 fill('#392b23',778,1042,492,472)
 line('Chäs Hütte',1024,1363,80,'#f5efdf')
 // A hand-lettered pavement board at the entrance.
 const chalk='#eee7d2'
 fill('#2e302a',1280,0,256,413)
 c.save()
 c.translate(1408,0)
 c.rotate(-.048)
 line('Heute',-3,72,48,chalk)
 fill('#cebd8e',-87,93,164,2)
 line('frischer',-6,146,29,'#cac9ab')
 line('Alpkäse',-9,201,43,'#e6c983')
 line('ab Hof',-12,252,31,chalk)
 shape('#dbcc95',[[-81,303],[38,303],[26,286],[74,309],[23,331],[38,314],[-82,314]])
 c.restore()
 for(let i=0;i<5902;i++)fill('rgba(32,31,26,.17)',1280+rng()*256,rng()*376,1+rng()*1.7,.64)
 const map=new T.CanvasTexture(canvas)
 map.flipY=false;map.anisotropy=4
 return map
}

const bannerVertex=`
 attribute vec3 color;
 uniform float t,gusting,gale;
 varying vec2 vUV;
 varying vec3 vC,vP,vN;
 void main(){
  vP=position;vN=normal;vUV=uv;vC=color;
  if(color.x>0.){
   vec3 tangent=vec3(color.y,0.,color.z),away=vec3(-tangent.z,0.,tangent.x);
   float a=uv.x*6.-(color.x-1.),h=uv.y,b=t*2.15+h*13.8+color.x*1.63;
   float r=sin(b-.53*a)+.24*sin(2.83*b+3.46*a);
   float fold=(.177*r+.173*sin(h*7.51+t*1.16+1.23*a))*h*(.6+.55*gusting+.3*gale);
   vP+=away*(fold*a+.017*sin(17.33*a+t*3.13)*h);
   vP+=tangent*(-.106*h*a*r*r-.046*h*a);
   vP.y+=.179*pow(h,3.)*a*abs(r)-.047*h*a;
  }
  gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
 }`
const bannerFragment=`
 uniform sampler2D printMap;
 void main(){
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
  float d=distance(cameraPosition,vP);
  vec3 cloth=texture2D(printMap,vUV).rgb;
  float vis=shadeAt(vP,n);
  vec3 col=lit(cloth,n,vis,.913);
  if(vC.x>.5){
   float glow=vis*sat(-dot(n,sun));
   col+=cloth*sunTone()*.31*glow;
   col*=.902+.119*noise(vUV*vec2(512.,711.));
  }
  gl_FragColor=vec4(fogged(col,vP,d),1.);
 }`

function paintings(stage,at,across,poles,deck){
 const art=new Batch(),columns=8,rows=40
 for(const [i,x] of poles.entries()){
  const first=art.p.length/3,colour=[i+1,across[0],across[2]]
  for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
   const u=k/columns,v=j/rows
   const p=at(x+.026+flagWidth*u,deck+top-height*v,-4.016)
   art.vertex(p,[0,0,1],(i+.006+.988*u)/6,v,colour)
   if(j&&k)art.join(first+(j-1)*(columns+1)+k-1,columns+1)
  }
 }
 const blank=[0,0,0]
 for(const [row,u,y,v,w,h] of [[0,6.312,deck+1.294,-.271,1.159,.933],[1,14.354,deck+1.159,-.271,.661,.948],[2,13.589,deck+.347,-4.228,1.523,.425]]){
  const pt=(sx,sy)=>at(u+w*.5*sx,y+h*.5*sy,v)
  art.quad(pt(-1,1),pt(1,1),pt(1,-1),pt(-1,-1),blank,.329,row===1?.328:.267,.502,row===0?.01:row===1?.338:.704)
 }
 const board=(u,h)=>at(boardX+u,deck+h,front(h)-.024)
 art.quad(board(-.345,1.305),board(.345,1.305),board(.345,.261),board(-.345,.261),blank,.162,.249,.836,.002)
 const mat=shader({...stage.u,printMap:{value:artwork()}},bannerFragment,bannerVertex)
 const mesh=art.mesh(mat,stage.scene,false),sphere=mesh.geometry.boundingSphere
 stage.chunk(mesh,sphere.center,sphere.radius+.6,327)
}
