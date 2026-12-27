import * as T from 'three'
import {tau,sides,canvasTexture} from '../model.js'
import {clamp,smooth,SUMMIT,postedLimit} from '../route.js'
import {group,mm} from './kit.js'
import {tachCentre,tachPitch,pcmCentre,pcmRot,clockCentre,clockTilt} from './dash.js'
import {gt} from './legends.js'
import {pointer} from './needles.js'
import {cover} from './glass.js'
import {indications} from '../physics/instruments.js'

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
const sweep=x=>Math.PI*(.85+1.30*clamp(x,0,1))
function hand(c,x,y,l,a,w,color=gold){
  c.save();c.translate(x,y);c.rotate(a);c.fillStyle=color
  c.beginPath();c.moveTo(-l*.182,-w*.58)
  c.lineTo(l,-w*.29);c.lineTo(l,w*.29);c.lineTo(-l*.182,w*.58);c.closePath()
  c.shadowColor='#030305';c.shadowBlur=5;c.shadowOffsetY=3.1;c.fill()
  c.restore()
}
const faceColor='#0b0c10'
function brushed(c,x,y,tones){
 const g=c.createConicGradient(.2,x,y)
 tones.forEach((v,i)=>g.addColorStop(i/(tones.length-1),v))
 return g
}
function boss(c,x,y,r){
 const glint=brushed(c,x,y,['#47494f','#858b8a','#f7f6e8','#5a5e5e','#b1b8c1','#525656','#2d3038','#ddd','#47494f'])
 arc(c,x,y,r+1.7,0,'#1c1d21');arc(c,x,y,r,0,glint);arc(c,x,y,r-1,1,'#b3b4bb')
}
function revBase(c,w,h){
 const x=w*.5,y=h*.5
 fill(c,0,0,w,h,faceColor)
 // Concentric machining on the annulus and a recessed black centre.
 const rim=brushed(c,x,y,['#484c51','#929591','#7b8386','#474a4e','#999fa2','#424850','#484c51'])
 arc(c,x,y,245,0,shine(c,x,y,245,[[0,'#18191d'],[.60,'#0c0d0f'],[.73,'#16171c'],[1,'#07080a']]))
 arc(c,x,y,234,12,rim)
 arc(c,x,y,176,49,brushed(c,x,y,['#383a3c','#4f5050','#343738','#515254','#464749','#383a3c']))
 for(let i=152;i<=201;i+=3.8)arc(c,x,y,i,1.37,'#181a1b99')
 arc(c,x,y,148,5,'#030406')
 arc(c,x,y,144,1.9,rim)
 arc(c,x,y,203,2,'#17181b')
 arc(c,x,y,213,14,'#660c13',sweep(.901),sweep(1))
 arc(c,x,y,223,6,'#cb1822',sweep(.901),sweep(1))
 for(let i=0;i<=100;i++){
   const major=i%10===0,a=sweep(i/100)
   if(!major&&i>90)continue
   if(major)tick(c,x,y,228,a,11,29,'#090a0d')
   tick(c,x,y,226,a,major?7.3:i%5===0?3.5:2.43,major?25:i%5===0?17:11,i>=90?red:major?white:gold)
   if(major){
     const u=x+175*Math.cos(a),v=y+175*Math.sin(a)
     c.font='650 33px Helvetica Neue, Arial'
     c.textAlign='center';c.textBaseline='middle'
     c.strokeStyle='#15171a';c.lineWidth=3.1;c.strokeText(i/10,u,v)
     txt(c,i/10,u,v,33,white,650)
   }
 }
 c.save();c.translate(x-53,y-65)
 c.fillStyle='#b8bab9';gt(c,106,23);c.restore()
 fill(c,x-41,y+222,82,20,'#15171a',3)
 txt(c,'1/min × 1000',x,y+232,11.3,silver,500)
 // A masked LCD occupying the lower sector of the centre instrument.
 c.save();c.beginPath();c.arc(x,y,141.5,0,tau);c.clip()
 fill(c,x-148,y+47,296,106,'#030406',6)
 fill(c,x-148,y+48,296,2,'#17191c')
 c.restore()
 for(let i=0;i<14;i++){
   const a=sweep(.404+i*.015)
   arc(c,x+132*Math.cos(a),y+132*Math.sin(a),4.5,0,'#111215')
 }
}
function revs(c,car,w,h){
 const x=w*.5,y=h*.5
 txt(c,Math.round(Math.abs(car.u)*3.6),x-8,y+80,56,white,610,98)
 txt(c,'km/h',x-7,y+116,20,white,620)
 const reverse=car.gear===0
 txt(c,reverse?'R':car.gear,x+76,y+76,41,car.rpm>8410||reverse?red:white,610)
 if(!reverse)txt(c,car.auto&&!car.paddle?'D':'M',x+76,y+103,15,gray)
 if(car.hand>.2){
  arc(c,x-96,y-43,16,2.4,red)
  for(let i=0;i<2;i++)arc(c,x-96,y-43,22,2.7,red,i*Math.PI-.72,i*Math.PI+.72)
  txt(c,'!',x-96,y-42,24,red,770)
 }
 for(let i=0;i<14;i++){
   if(car.rpm<5970+i*220)break
   const a=sweep(.404+i*.015)
   arc(c,x+132*Math.cos(a),y+132*Math.sin(a),5.3,0,i<5?'#48efd3':i<=9?gold:red)
 }
}
function fuelSymbol(c,x,y,size){
 c.save();c.translate(x,y);c.scale(size,size)
 c.fillStyle=white;c.strokeStyle=white;c.lineWidth=1.97
 c.fillRect(-10,-8,13,16);c.fillRect(-11,7,16,2)
 c.fillStyle=night;c.fillRect(-8,-6,9,6)
 c.beginPath();c.moveTo(2,0);c.bezierCurveTo(10,-2,2,8,8,7)
 c.bezierCurveTo(11,7,10,1,10,-3);c.lineTo(5,-9);c.stroke()
 c.restore()
}
function temperature(c,x,y){
 c.save();c.translate(x,y);c.strokeStyle=white;c.lineWidth=2.1
 c.beginPath();c.moveTo(0,-11);c.lineTo(0,0);c.moveTo(0,-8);c.lineTo(6,-8)
 c.moveTo(0,-4);c.lineTo(5,-4);c.stroke()
 arc(c,0,1.5,3,0,white)
 c.beginPath();c.moveTo(-11,7);c.bezierCurveTo(-3,2,3,12,11,7);c.stroke()
 c.restore()
}
const bars=[39,11,-17,-45]
function engineMark(c,j,x,y){
 if(j===0)return temperature(c,x,y)
 c.save();c.translate(x,y);c.strokeStyle=white;c.lineWidth=2.1
 if(j===3){
  c.strokeRect(-11,-5.7,22,12.5)
  for(const s of [-1,1]){
   fill(c,5.9*s-2.1,-8.7,4.2,2,white)
   fill(c,5.4*s-2.6,.18,5.2,1.4,white)
  }
  fill(c,4.6,-1.7,1.5,5.2,white)
 }else{
  c.beginPath()
  c.moveTo(-10,-5);c.lineTo(-6,4);c.lineTo(5,4);c.lineTo(11,-5)
  c.lineTo(4,-3);c.lineTo(-10,-5);c.moveTo(-2,-8);c.lineTo(-2,-4)
  c.moveTo(-6,-8);c.lineTo(2,-8);c.stroke()
  if(j===1){c.beginPath();c.moveTo(-9,8);c.lineTo(6,8);c.stroke()}
  else arc(c,12,1,1.7,0,white)
 }
 c.restore()
}
const gap=.358,drop=27
function meters(c,w,h){
 fill(c,0,0,w,h,'#07080c')
 const x=w/2,y=h*.5+4
 for(const s of sides)for(let i=0;i<2;i++){
   const X=x+(i?518:294)*s,Y=y+i*drop,R=i?92:130
   const low=i?0:Math.PI*.5+gap,high=i?tau:Math.PI*2.5-gap
   arc(c,X,Y,R,0,shine(c,X,Y,R,[[0,'#101116'],[.96,'#0c0d12'],[1,'#1c1d21']]))
   arc(c,X,Y,R,1.84,'#9b9ba0',low,high)
   if(i===0&&s===-1){
     for(let j=0;j<=70;j++){
       const a=sweep(j/70)
       tick(c,X,Y,125,a,j%10===0?3.9:1.55,j%10===0?10:4.85,j%10===0?white:gold)
       if(j%10===0)txt(c,j*5,X+99*Math.cos(a),Y+99*Math.sin(a),16,white,620)
     }
     c.save();c.translate(X+84,Y+81);c.rotate(-.78);txt(c,'km/h',0,0,12.5);c.restore()
   }else if(i===1&&s===-1){
     fill(c,X-68,Y,136,1.1,'#888a8c')
   }else if(i===0){
     txt(c,'Fahrzeug',X,Y-92,16.3)
     txt(c,'Nutzerdefiniert',X,Y-71,13,gray)
     for(let j=0;j<4;j++){
       const Y1=Y-bars[j]
       fill(c,X-58,Y1-4,69,8,'#393b41')
       fill(c,X-58,Y1-4,4,8,j===0?'#84c1e3':'#ab2630')
       fill(c,X+8,Y1-4,4,8,'#b52e39')
       engineMark(c,j,X-78,Y1)
     }
     arc(c,X,Y,R-3.1,3.8,gold,2.025,2.49)
     arc(c,X,Y,R-3.1,3.8,gold,.644,1.117)
   }else{
     for(const a of [3.65,.522])arc(c,X,Y,86,8,'#343541',a,a+2.096)
     for(const [a,b] of [[3.65,'60'],[5.746,'120'],[2.62,'0'],[.524,'4/4']])
       txt(c,b,X+65*Math.cos(a),Y+65*Math.sin(a),13)
     temperature(c,X,Y-59)
     fuelSymbol(c,X,Y+61,.78)
     fuelSymbol(c,X-47,Y,.934)
   }
 }
}
const starts={morning:9*60+17,mist:7*60+13,golden:19*60+38}
function timeLabel(seconds){
 const m=Math.floor(seconds/60)
 return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
function aux(c,car,w,h,seconds){
 const x=w/2,y=h*.5+4,kmh=Math.abs(car.u)*3.6
 const speed=x-294
 hand(c,speed,y,123,sweep(kmh/350),7.3,'#fec631')
 boss(c,speed,y,11.3)
 const distance=(metres,Y,trip)=>{
   txt(c,trip?(metres*.001).toFixed(1):Math.floor(metres*.001),speed+14,Y,16.7,white,trip?460:620,57,'right')
   txt(c,'km',speed+18,Y+1,13,white,560,26,'left')
 }
 distance(car.travel,y+98,true)
 distance(car.odometer,y+118,false)
 const limit=postedLimit(car.s,car.direction)
 if(limit){
   const u=speed+105,v=y-102
   arc(c,u,v,15.2,0,'#e64248');arc(c,u,v,11.75,0,white)
   txt(c,limit,u,v+1,14.4,'#14151a',740)
 }
 txt(c,timeLabel(seconds),x-518,y+drop-19,22,white,570)
 txt(c,(Math.round((15-(car.y-1192)*.0063)*2)*.5).toFixed(1)+' °C',x-518,y+drop+20,19)
 const values=indications(car),X=x+294
 for(let j=0;j<4;j++){
    const Y=y-bars[j],n=values[j]
    const fraction=clamp((n-[56,50,0,10][j])/[66,99,5.9,6][j],0,1)
    fill(c,X-53,Y-4,60*fraction,8,'#d7d9de')
    txt(c,j<2?Math.round(n)+' °C':n.toFixed(1)+(j===2?' bar':' V'),X+69,Y,16,white,560,66)
 }
 const warning=car.assist===0?'ESC OFF':car.abs>.17?'ABS':car.esc>.12?'PSM':car.tc>.12?'TC':''
 if(warning)txt(c,warning,X,y+83,15,gold,640)
 txt(c,car.assist===0?'TRACK':car.assist===1?'SPORT':'NORMAL',X,y+123,16,white,640)
 // Two independent arcs sit above and below the range estimate.
 const u=x+518,v=y+drop
 arc(c,u,v,86,8,'#dadbe1',3.65,3.65+2.096*clamp((car.coolant-60)/60,0,1))
 arc(c,u,v,86,8,'#dadbe1',2.618-2.096*clamp(car.range/590,0,1),2.618)
 for(let i=0;i<=12;i++){
   tick(c,u,v,90,3.65+2.096*i/12,1.7,8,i===12?red:i%6?gold:white)
   tick(c,u,v,90,.522+2.096*i/12,1.7,8,i===12?red:i%6?gold:white)
 }
 txt(c,Math.round(car.range)+' km',u+13,v,18.3,white,595)
}
function chrono(c,seconds,w,h){
 const x=w*.5,y=h*.5
 fill(c,0,0,w,h,'#090a0d')
 arc(c,x,y,124,3,'#5f616b')
 arc(c,x,y,89,37,brushed(c,x,y,['#23242b','#4a4b51','#33353b','#25272d','#23242b']))
 arc(c,x,y,70,2,'#121316')
 for(let j=0;j<60;j++){
   const major=j%5===0,a=(j/60-.25)*tau
   tick(c,x,y,121,a,major?3.2:1.55,major?13:7,major?white:gold)
   if(major)txt(c,j||60,x+89*Math.cos(a),y+89*Math.sin(a),16,white,590)
 }
 // Sport Chrono has one central seconds hand and a digital time display.
 txt(c,timeLabel(seconds),x,y+41,23,white,500)
}
function display(parent,tex,geo,at,stage){
 const material=new T.ShaderMaterial({
  uniforms:{art:{value:tex},shade:stage.u.shade,arm:{value:new T.Vector3()}},
  vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
    varying vec2 coord;
    uniform sampler2D art;
    uniform float shade;
    uniform vec3 arm;
    void main(){
       vec3 col=texture2D(art,coord).rgb;
       if(arm.z>0.){
         vec2 p=2.*(coord-.5)+vec2(.014,.028);
         float t=clamp(dot(p,arm.xy),-.138,arm.z);
         float r=length(p-t*arm.xy);
         float dark=min(1.,1.-smoothstep(.057,.096,length(p))+.82*(1.-smoothstep(.013,.05,r)));
         col*=1.-dark*.56;
       }
       float gate=smoothstep(.15,.87,coord.y);
       gl_FragColor=vec4(col*(1.019-.074*shade)+vec3(.012,.017,.024)*gate*(1.-shade),-2.);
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
function terrainMap(c,car,road,atlas,w,h,seconds){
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
  txt(c,timeLabel(seconds),w-47,19,17)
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
export function instruments(root,stage,car){
 const cluster=group(root,'instrument panel',tachCentre,[tachPitch,0,0])
 const rotor=refresh(504,504,revBase),wings=refresh(1296,320,meters),nav=refresh(768,284),dial=refresh(256,256)
 const tach=display(cluster,rotor.front,new T.CircleGeometry(.04873,80),[0,0,10.05],stage),tachHand=pointer(tach,stage)
 cover(tach,stage,car,{lift:4.4,dome:.10})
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
 geometry.computeVertexNormals()
 cover(display(cluster,wings.front,geometry,[0,0,-2.16],stage),stage,car,{lift:1.2,touch:.35})
 const screen=group(root,'pcm',pcmCentre,pcmRot)
 cover(display(screen,nav.front,new T.PlaneGeometry(.2612,.083),[0,-1.7,.92],stage),stage,car,{lift:.7,dome:.012,touch:1})
 const clock=group(root,'stopwatch',clockCentre,[clockTilt,0,0])
 const small=display(clock,dial.front,new T.CircleGeometry(.02632,52),[0,0,.16],stage),clockHand=pointer(small,stage,true)
 cover(small,stage,car,{lift:2.7,dome:.16})
 let last=-2,map=-2,prior=-1,previous=-1,lastRev=-1,minute=-1,flags=-1
 let now=0
 const plot=(c,car,w,h)=>terrainMap(c,car,stage.road,stage.u.atlas?.value.image,w,h,now)
 const show=(c,car,w,h)=>aux(c,car,w,h,now)
 const clockFace=(c,car,w,h)=>chrono(c,now,w,h)
 return (car,view)=>{
   const jump=Math.abs(car.s-previous)>8
   const live=view===2
   now=((starts[stage.moods?.name]??starts.morning)*60+car.runtime)%86400
   // The two hands turn every frame, including when seeking in a replay.
   tachHand(sweep(car.rpm/10000))
   clockHand((now/60-.25)*tau)
   const status=(car.hand>.2?1:0)+(car.gear<<1)+(car.auto&&!car.paddle?16:0)+(car.rpm>8410?32:0)
   const bucket=clamp(Math.floor((car.rpm-5970)/220)+1,0,14)
   const rev=Math.round(Math.abs(car.u)*3.6)*16+bucket
   if((rev!==lastRev||flags!==status)&&(live||jump||Math.abs(car.time-last)>.17)){
     rotor.draw(revs,car)
     lastRev=rev;flags=status;last=car.time
   }
   const next=Math.floor(now/60),minuteChange=minute!==next
   if(minuteChange){dial.draw(clockFace,car);minute=next}
   if(Math.abs(car.time-prior)>=(live?.031:.21)||jump||minuteChange){
     wings.draw(show,car)
     prior=car.time
   }
   if(Math.abs(car.time-map)>(live?.099:.48)||jump||minuteChange){
     nav.draw(plot,car);map=car.time;previous=car.s
   }
 }
}
