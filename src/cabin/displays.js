import * as T from 'three'
import {Kit,tau,sides,canvasTexture} from '../model.js'
import {clamp,smooth,mix,SUMMIT} from '../route.js'
import {group,mm} from './kit.js'
import {tachCentre,tachPitch,pcmCentre,pcmRot,clockCentre,clockTilt} from './dash.js'
import {gt} from './legends.js'

const white='#f5f4ed',gray='#afb2b4',silver='#c5c6c3',gold='#ecce62',red='#f12231',night='#07080b'
const fill=(c,x,y,w,h,col,r=0)=>{
  c.fillStyle=col
  if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}else c.fillRect(x,y,w,h)
}
function arc(c,x,y,r,w,col,start=0,end=tau) {
  c.beginPath();c.arc(x,y,r,start,end)
  if(w===0){c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=w;c.stroke()}
}
function txt(c,s,x,y,px,col=white,weight=530,w=1000,align='center'){
  c.font=weight+' '+px+'px Helvetica Neue, Arial'
  c.textAlign=align;c.textBaseline='middle'
  c.fillStyle=col;c.fillText(s,x,y,w)
}
function shine(c,x,y,r,colors){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  for(const [t,col] of colors)g.addColorStop(t,col)
  return g
}
function tick(c,x,y,r,a,width,len,col){
  c.save();c.translate(x,y);c.rotate(a)
  fill(c,r-len,-width*.5,len,width,col)
  c.restore()
}
const sweep=x=>Math.PI*(.803+x*1.381)
function hand(c,x,y,l,a,w,color=gold){
  c.save();c.translate(x,y);c.rotate(a);c.fillStyle=color
  c.beginPath();c.moveTo(-l*.182,-w*.58)
  c.lineTo(l,-w*.29);c.lineTo(l,w*.29);c.lineTo(-l*.182,w*.58);c.closePath()
  c.shadowColor='#030305';c.shadowBlur=5;c.shadowOffsetY=3.1;c.fill()
  c.restore()
}
const faceColor='#0b0c10'
function revBase(c,w,h){
 const x=w*.5,y=h*.5
 fill(c,0,0,w,h,faceColor)
 arc(c,x,y,249,0,shine(c,x,y,249,[[0,'#1c1e23'],[.56,'#08090c'],[.63,'#181a1d'],[1,'#0a0a0e']]))
 arc(c,x,y,175,38,'#292a30')
 arc(c,x,y,168,2,'#303136')
 arc(c,x,y,193,2,'#5f5e63')
 arc(c,x,y,155.5,2,'#535459')
 arc(c,x,y,151,1.3,'#828683')
 arc(c,x,y,241,4,'#2b2c31')
 arc(c,x,y,226,11,'#181a1d')
 arc(c,x,y,212,7,'#ad151f',sweep(.901),sweep(1))
 arc(c,x,y,201,23,'#68131a',sweep(.901),sweep(1))
 for(let i=0;i<=100;i++){
   const major=i%10===0,a=sweep(i/100)
   tick(c,x,y,229,a,major?7.3:i%5===0?4.6:2.43,major?31:i%5===0?16:9,i>=90?red:major?white:gold)
   if(major)txt(c,i/10,x+173*Math.cos(a),y+173*Math.sin(a),32,white,650)
 }
 c.save();c.translate(x-54,y-70)
 c.fillStyle='#b8bab9';gt(c,108,26);c.restore()
 txt(c,'1/min × 1000',x,y+218,11.3,silver,500)
 for(let i=0;i<14;i++){
   const a=sweep(.404+i*.015)
   arc(c,x+139*Math.cos(a),y+139*Math.sin(a),5.2,0,'#181818')
 }
}
function revs(c,car,w,h){
 const x=w*.5,y=h*.5
 hand(c,x,y,222,sweep(car.rpm/10000),9.2)
 const glint=c.createConicGradient(.2,x,y)
 for(const [idx,col] of ['#47494f','#858b8a','#f7f6e8','#5a5e5e','#b1b8c1','#525656','#2d3038','#ddd','#47494f'].entries())glint.addColorStop(idx/8,col)
 arc(c,x,y,21,0,'#32343a');arc(c,x,y,19,0,glint);arc(c,x,y,18,1,'#b3b4bb')
 txt(c,Math.round(Math.abs(car.u)*3.6),x-5,y+76,53,white,570)
 txt(c,'km/h',x-4,y+111,19.5,white,620)
 txt(c,car.gear||'R',x+70,y+75,46,car.rpm>8410?red:white,610)
 txt(c,car.auto?'D':'M',x+70,y+108,15,gray)
 for(let i=0;i<14;i++){
   if(car.rpm<5970+i*220)break
   const a=sweep(.404+i*.015)
   arc(c,x+139*Math.cos(a),y+139*Math.sin(a),5.3,0,i<5?'#48efd3':i<=9?gold:red)
 }
}
function meters(c,w,h){
 fill(c,0,0,w,h,'#07080c')
 const x=w/2,y=h*.5+4
 for(const s of sides)for(let i=0;i<2;i++){
   const X=x+(i?507:294)*s,Y=y+i*5,R=i?99:130
   arc(c,X,Y,R,0,shine(c,X,Y,R,[[0,'#101116'],[.96,'#0c0d12'],[1,'#1c1d21']]))
   arc(c,X,Y,R,1.8,'#848792')
   if(i===0&&s===-1){
     for(let j=0;j<=70;j++){
       const a=sweep(j/70)
       tick(c,X,Y,125,a,j%10===0?3.9:1.55,j%10===0?10:4.85,j%10===0?white:gold)
       if(j%10===0)txt(c,j*5,X+96*Math.cos(a),Y+96*Math.sin(a),16,white,620)
     }
     c.save();c.translate(X+94,Y+56);c.rotate(-.97);txt(c,'km/h',0,0,12.5);c.restore()
   }else if(i===1&&s===-1){
      fill(c,X-74,Y-2,148,1,'#888a8c')
   }else if(i===0){
      txt(c,'Fahrzeug',X,Y-88,17.4)
      txt(c,'Nutzerdefiniert',X,Y-65,13.3,gray)
      for(let j=0;j<3;j++){
        const Y1=Y-36+29*j
        fill(c,X-59,Y1-4,85,8,'#43444b')
        fill(c,X-59,Y1-4,8,8,'#719dbb')
        fill(c,X+22,Y1-4,4,8,'#a92032')
        c.lineWidth=2.5;c.strokeStyle='#e7e6ea'
        c.save();c.translate(X-79,Y1);c.beginPath()
        c.moveTo(-9,-5);c.lineTo(-5,5);c.lineTo(7,5);c.lineTo(10,-6)
        c.lineTo(4,-4);c.lineTo(-8,-4);c.stroke()
        c.beginPath();c.moveTo(0,-11);c.lineTo(0,-3);c.stroke();c.restore()
      }
      arc(c,X,Y,R-4,3.8,gold,2.1,2.49)
      arc(c,X,Y,R-4,3.8,gold,.644,1.06)
   }else{
      arc(c,X,Y,92,9,'#33353c',3.65,5.77)
      arc(c,X,Y,92,9,'#dcdde4',3.65,4.677)
      arc(c,X,Y,92,9,'#373740',.522,2.618)
      arc(c,X,Y,92,9,'#cdced4',.97,2.61)
      for(const [a,b] of [[3.65,'60'],[5.77,'120'],[2.62,'0'],[.524,'4/4']]){
        txt(c,b,X+71*Math.cos(a),Y+71*Math.sin(a),14)
      }
      txt(c,'°C',X,Y-67,14,gray);txt(c,'⛽︎',X,Y+57,19,white)
      txt(c,'485 km',X,Y,18,white,610)
   }
 }
}
const timeLabel=car=>{
 const m=16*60+42+Math.floor(car.time/60)
 return Math.floor(m/60)%24+':'+String(m%60).padStart(2,'0')
}
function aux(c,car,w,h){
 const x=w/2,y=h*.5+4,kmh=Math.abs(car.u)*3.6
 hand(c,x-294,y,123,sweep(kmh/350),5.7)
 // Repeat engine speed in the left TFT. The wheel spokes sweep across
 // the centre dial at a quarter and half turn even with wrists clear.
 txt(c,Math.round(car.rpm/10)*10,x-294,y+49,37,car.rpm>8410?red:white,650)
 for(const dir of [-1,1]){
   const X=x+dir*294
   arc(c,X,y,133,6,'#32343c',3.24,6.18)
   arc(c,X,y,133,6,car.rpm>8400?red:car.rpm>7250?gold:'#71b7ee',3.24,3.24+2.94*clamp(car.rpm/9000,0,1))
 }
 txt(c,'1/min',x-294,y+81,16,gray)
 txt(c,timeLabel(car),x-507,y-18,24,white,570)
 txt(c,(Math.round((15-(car.y-1192)*.0063)*2)*.5).toFixed(1)+' °C',x-507,y+25,20)
 const values=[82+car.rpm*.00075,89+car.rpm*.00079,clamp(1.1+car.rpm*.00066,1.5,5.2)]
 for(let j=0;j<3;j++){
    const Y=y-36+29*j,X=x+294,n=values[j]
    fill(c,X-51,Y-4,70*n/(j===2?5.9:138),8,'#d3d5d9')
    txt(c,j<2?Math.round(n)+' °C':n.toFixed(1)+' bar',X+67,Y,16,white)
 }
 // Nine 1000-rpm segments in the opposite TFT stay in the line of
 // sight when the left spoke passes over the numeric display.
 for(let i=0;i<9;i++){
   const X=x+294+(i-4)*16
   fill(c,X-6,y+48,12,13,'#343842',1)
   fill(c,X-6,y+48,12,13*clamp(car.rpm*.001-i,0,1),i===8?red:i>=6?gold:'#91cee6',1)
 }
 txt(c,car.assist===0?'ESC OFF':car.sport>0?'SPORT':'NORMAL',x+294,y+95,16,car.assist===0?gold:white,640)
 if(car.tc>.05||car.esc>.04||car.abs>.07)txt(c,car.abs>.07?'ABS':'TC',x+294,y+75,16,gold,640)
}
function chrono(c,car,w,h){
 const x=w*.5,y=h*.5
 fill(c,0,0,w,h,'#090a0d')
 arc(c,x,y,124,3,'#5f616b')
 for(let j=0;j<60;j++){
   const a=j*tau/60
   tick(c,x,y,118,a,j%5===0?4:2,j%5===0?18:8,j%5===0?white:'#838896')
   if(j%15===0)txt(c,((j+15)%60||60),x+85*Math.cos(a),y+85*Math.sin(a),15,gray)
 }
 hand(c,x,y,79,(.168+.42/12+car.time/43200)*tau-1.57,9.1,white)
 hand(c,x,y,105,(.7+car.time/3600)*tau-1.57,6.6,white)
 hand(c,x,y,107,(car.time/60)*tau-1.57,3.62,'#ebc35c')
 arc(c,x,y,9,0,'#f1f0eb')
 fill(c,x-39,y+40,78,32,'#25272a',5)
 txt(c,timeLabel(car),x,y+57,25,white,570)
}
function display(parent,tex,geo,at,stage){
 const material=new T.ShaderMaterial({
  uniforms:{art:{value:tex},shade:stage.u.shade},
  vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
    varying vec2 coord;
    uniform sampler2D art;
    uniform float shade;
    void main(){
       vec3 col=texture2D(art,coord).rgb;
       float gate=smoothstep(.15,.87,coord.y);
       gl_FragColor=vec4(col*(1.019-.074*shade)+vec3(.012,.017,.024)*gate*(1.-shade),1.);
    }`
 })
 tex.colorSpace=T.NoColorSpace;tex.anisotropy=4
 const mesh=new T.Mesh(geo,material)
 mesh.position.fromArray(mm(at))
 parent.add(mesh)
 return mesh
}
function refresh(width,height,base){
 const art=canvasTexture(width,height,base||(()=>{}))
 const front=base?canvasTexture(width,height,()=>{}):art
 const ctx=front.image.getContext('2d')
 return {front,draw(fn,car){
    if(base)ctx.drawImage(art.image,0,0)
    fn(ctx,car,width,height);front.needsUpdate=true
 }}
}
function terrainMap(c,car,road,atlas,w,h){
  const z=1.1-.27*smooth(22,52,Math.abs(car.u))
  const ox=w*.579,oy=h*.635
  const head=-Math.PI*.5-car.yaw
  fill(c,0,0,w,h,'#17222a')
  c.save();c.translate(ox,oy);c.rotate(head)
  c.scale(z,z);c.translate(-car.x,-car.z)
  if(atlas)c.drawImage(atlas,-4680,-2384,10240,4096)
  const route=()=>{
    c.beginPath()
    for(let i=Math.max(0,Math.floor(car.s)-2600);i<=Math.min(road.end,car.s+2600);i+=4)c.lineTo(road.val(i,0),road.val(i,2))
    c.lineJoin='round'
  }
  route()
  for(const [width,col] of [[12,'#0b1115'],[9,'#c7e4f2'],[6.1,'#52b3ed']]){
    c.strokeStyle=col;c.lineWidth=width/z;c.stroke()
  }
  c.restore()
  const labels=[[414,'Gadmen'],[1136,'Obermad'],[3708,'Sägeli'],[7473,'Feldmoos'],[11028,'Steingletscher'],[15983,'Sustenpass']]
  for(const [s,name] of labels){
    const dx=road.val(s,0)-car.x,dz=road.val(s,2)-car.z
    let x=ox+z*(dx*Math.cos(head)-dz*Math.sin(head)),y=oy+z*(dx*Math.sin(head)+dz*Math.cos(head))
    if(x<99||x>w-51||y<62||y>h-46)continue
    y+=y<oy?-26:31
    c.save();c.shadowColor='#0a1116';c.shadowBlur=4
    txt(c,name,x,y,19,'#e3eff4',570);c.restore()
  }
  c.save();c.translate(ox,oy)
  arc(c,0,0,22,0,'rgba(40,123,180,.55)')
  c.fillStyle='#f9f9ee';c.strokeStyle='#0d2b40';c.lineWidth=2
  c.beginPath();c.moveTo(0,-19);c.lineTo(13,13);c.lineTo(0,7);c.lineTo(-13,13);c.closePath();c.fill();c.stroke()
  c.restore()
  fill(c,0,0,w,36,'#090b0e');fill(c,0,0,45,h,'#0c1015')
  txt(c,'Sustenstrasse',154,19,17.4,white,610)
  txt(c,Math.round(car.y)+' m',w-137,19,16,gray)
  txt(c,timeLabel(car),w-47,19,17)
  fill(c,62,h-56,226,44,'rgba(5,9,12,.9)',5)
  txt(c,car.direction>0?'Sustenpass':'Gadmen',132,h-34,18,white,580)
  txt(c,(Math.max(0,car.direction>0?SUMMIT-car.s:car.s)/1000).toFixed(1)+' km',235,h-34,17,gray)
  fill(c,.5,34,44,55,'#1e2d38')
  for(let i=0;i<5;i++){
    const y=45+i*52
    arc(c,23,y,7.3,1.63,i===0?'#64cbfa':silver)
    txt(c,['NAV','MEDIA','PHONE','CAR','HOME'][i],22,y+19,8.7,i===0?'#6acff9':silver,660)
  }
  arc(c,w-34,72,19,0,'#0e1921')
  c.save();c.translate(w-34,72);c.rotate(head);txt(c,'N',0,-2,18.3,white,650);c.restore()
}
export function instruments(root,stage){
 const cluster=group(root,'instrument panel',tachCentre,[tachPitch,0,0])
 const rotor=refresh(504,504,revBase),wings=refresh(1296,320,meters),nav=refresh(768,284),dial=refresh(256,256)
 display(cluster,rotor.front,new T.CircleGeometry(.04873,80),[0,0,10.05],stage)
 const geometry=new T.PlaneGeometry(.432,.106667,48,1)
 const p=geometry.getAttribute('position')
 for(let i=0;i<p.count;i++){
   const x=p.getX(i)
   const top=.054-.053*smooth(.107,.225,Math.abs(x))
   p.setZ(i,.026*(x/.225)**2)
   if(p.getY(i)>0){
      p.setY(i,top)
      geometry.attributes.uv.setY(i,.5+top/.106667)
   }
 }
 display(cluster,wings.front,geometry,[0,0,-2.16],stage)
 const screen=group(root,'pcm',pcmCentre,pcmRot)
 display(screen,nav.front,new T.PlaneGeometry(.2612,.0967),[0,0,.92],stage)
 const clock=group(root,'stopwatch',clockCentre,[clockTilt,0,0])
 display(clock,dial.front,new T.CircleGeometry(.02632,52),[0,0,.16],stage)
 let last=-2,map=-2,prior=-1,previous=-1
 const plot=(c,car,w,h)=>terrainMap(c,car,stage.road,stage.u.atlas?.value.image,w,h)
 return (car,view)=>{
   const jump=Math.abs(car.s-previous)>8
   const live=view===2
   if(Math.abs(car.time-last)>(live?1/57:.17)||jump){
     rotor.draw(revs,car)
     last=car.time
   }
   if(Math.abs(car.time-prior)>(live?.076:.21)||jump){
     wings.draw(aux,car)
     dial.draw(chrono,car)
     prior=car.time
   }
   if(Math.abs(car.time-map)>(live?.099:.48)||jump){
     nav.draw(plot,car);map=car.time;previous=car.s
   }
 }
}

