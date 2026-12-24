import * as T from 'three'
import {canvasTexture,tau} from '../model.js'
import {decalUV,PRINT,warm} from './kit.js'
import {crestMap} from '../coach/identity.js'

// Silk-screened controls share a single coverage atlas. The badges and
// control glyphs are drawn just once from paths, at a uniform texel density.
const labels={
 crest:[8,850,139,166],
 left:[5,5,488,184],right:[502,5,488,184],mode:[1004,5,248,248],horn:[1260,6,150,93],
 airbag:[1420,6,385,75],plus:[1815,5,99,99],minus:[1928,5,97,96],
 stalk:[5,202,487,144],cruise:[501,200,488,152],gt3:[5,361,537,143],
 head:[550,362,406,99],wiper:[1263,104,436,118],shift:[1710,127,241,207],
 toggle:[966,360,1075,163],pdk:[7,537,308,304],lock:[325,536,86,115],button:[440,535,268,114],
 temp:[729,542,1002,227],clock:[1745,537,262,263],drive:[373,718,296,90],
 stitch:[332,856,384,146],wheel:[753,811,869,158],pocket:[1685,865,321,116]
}
export function print(kit,id,at,w,h,c=warm,sub=1){
  const area=labels[id]
  decalUV(kit,PRINT,c,at,w,h||w*area[3]/area[2],area,sub)
}
function circular(c,str,r,a,step,size){
  for(let i=0;i<str.length;i++){
    const t=(i-(str.length-1)*.5)*step+a
    c.save();c.rotate(t);c.translate(0,-r)
    if(step<0)c.rotate(Math.PI)
    text(c,str[i],0,0,size,700);c.restore()
  }
}
function text(c,s,x,y,size,weight=500,w){
  c.font=weight+' '+size+'px Helvetica Neue, Arial'
  c.textAlign='center';c.textBaseline='middle'
  if(w)c.fillText(s,x,y,w);else c.fillText(s,x,y)
}
function circle(c,x,y,r,w=5,fill=false,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b)
  c.lineWidth=w
  if(fill)c.fill();else c.stroke()
}
function lines(c,d,w=6,fill=false){
  c.lineWidth=w
  const p=new Path2D(d)
  if(fill)c.fill(p)
  else c.stroke(p)
}
export function gt(c,w,h){
  c.save()
  c.translate(w*.085,h*.84);c.transform(w/138,0,-.39*h/38,-h/36,0,0)
  c.fill(new Path2D('M44 25H21C12 25 0 17 0 8C0 2 6 0 11 0H31Q39 0 41 9L42 14H22L20 9H34Q33 5 26 5H14Q7 5 9 10Q13 20 24 20H43Z M45 25H84L82 20H67L64 0H56L59 20H43Z M84 25H115Q124 25 122 18Q122 13 116 13Q123 12 121 7Q120 0 113 0H78L80 5H110Q118 7 110 10H90L91 14H112Q119 17 113 20H83Z'))
  c.restore()
}
export function legendMap(){
 const map=canvasTexture(2048,1024,(c,w,h)=>{
   c.fillStyle='#000';c.fillRect(0,0,w,h)
   c.strokeStyle=c.fillStyle='#fff'
   c.lineJoin=c.lineCap='round'
   for(const [id,[x,y,W,H]] of Object.entries(labels)){
     c.save()
     c.beginPath();c.rect(x,y,W,H);c.clip();c.translate(x,y)
     if(id==='crest'){
       const enamel=crestMap()
       c.clearRect(0,0,W,H)
       c.drawImage(enamel.image,0,0,W,H)
       enamel.dispose()
     }else if(id==='left'){
       lines(c,'M47 102H61V79Q61 66 77 66V92Q79 110 63 110M87 73Q101 88 87 101M100 62Q122 88 100 113M113 53Q144 87 113 121',6)
       for(let j=0;j<5;j++)circle(c,157,60+j*15,j>2?3.5:5,3,true)
       lines(c,'M416 21L437 45L416 69L395 45Z M401 122V151L429 136Z M440 117V156',6)
     }else if(id==='right'){
       lines(c,'M40 23Q28 40 56 65Q83 86 94 68L81 55L71 62Q52 53 53 39L57 34L46 21Z',3,true)
       lines(c,'M46 133H85Q105 133 94 151L89 155 M59 119L44 133L59 147',6)
       circle(c,406,92,25,6)
       lines(c,'M406 84V106M405 77H406',6)
       for(let j=0;j<3;j++)circle(c,353,64+j*27,j===1?6:3.5,2,true)
     }else if(id==='mode'){
       c.translate(124,124)
       circular(c,'DRIVE',87,0,.225,27)
       circular(c,'MODE',87,Math.PI,-.255,27)
       for(const a of [0,Math.PI])for(let i=-1;i<=1;i++)circle(c,0,0,87,4,false,a+i*.34-.108,a+i*.34+.108)
     }else if(id==='horn'){
       lines(c,'M21 75V19Q51 38 116 29V51Q88 46 58 51L58 65Q69 78 92 66L95 54',10)
     }else if(id==='airbag'){
       text(c,'A I R B A G',191,39,59,'600',359)
     }else if(id==='plus'||id==='minus'){
       lines(c,'M14 48H85',12)
       if(id==='plus')lines(c,'M50 13V84',12)
     }else if(id==='cruise'){
       text(c,'RESUME',267,42,27,650);text(c,'CANCEL',267,103,27,650)
       lines(c,'M254 23L267 10L280 23ZM254 122L267 135L280 122Z M23 41V74L42 58Z M81 32L58 79 M95 90C77 30 157 27 157 82 M126 71L151 92',4)
       circle(c,125,70,6,2,true)
     }else if(id==='wiper'){
       lines(c,'M25 35Q82 10 144 36L118 98H52Z M84 98L131 49 M207 32H301 M207 58H308 M207 84H314 M349 34L384 58L350 89',5)
     }else if(id==='head'||id==='stalk'){
       lines(c,'M75 26Q147 7 147 51Q147 91 75 78Z M26 31L65 24 M26 44L65 37 M26 58L65 51 M26 72L65 65 M226 40Q245 19 259 36V68Q241 83 225 65 M268 36V70 Q284 80 294 66 M210 37L198 29M210 54L190 54 M210 69L197 77 M304 37L322 29M304 54H328M304 68L321 78',5)
     }else if(id==='gt3'||id==='pocket'){
       gt(c,W,H)
     }else if(id==='toggle'){
       for(let i=0;i<5;i++){
         c.save();c.translate(106+215*i,78)
         if(i===2)lines(c,'M-41 24L0 -39L40 24Z M-21 13L0 -19L21 13Z',5)
         if(i===3||i===4){
            text(c,i===3?'ESC':'ESC + TC',0,-14,31,680)
            text(c,'OFF',0,17,26,550)
         }
         if(i===0)lines(c,'M-29 17L-8 -15L7 9L14 -15L25 10L36 -11 M-31 -28L31 27',7)
         if(i===1)lines(c,'M-10 15L12 -14 M-21 9L3 -21L23 -9L-3 21Z M-19 18L-29 32M15 -17L26 -34',5)
         c.restore()
       }
     }else if(id==='pdk'){
       c.translate(154,154);circle(c,0,0,147,4)
       text(c,'R',0,-80,40,600);text(c,'N',0,-18,36,550);text(c,'D',0,78,40,600)
       text(c,'M',-60,48,30,550);text(c,'+',-63,84,26);text(c,'−',-63,-32,26)
       lines(c,'M0 -55V-45 M0 12V59M0 33H-62V-11',4)
     }else if(id==='temp'){
       text(c,'FRONT     REAR',122,55,26,600)
       text(c,'22.0°                22.0°',491,83,43,500)
       text(c,'AUTO    A/C',884,56,30,570)
       text(c,'SYNC',928,192,25,560)
       text(c,'OFF',221,192,25,560)
     }else if(id==='lock'){
       text(c,'P',43,56,54,680);circle(c,43,55,32,5)
     }else if(id==='button'){
       text(c,'AUTO',130,55,49,620)
     }else if(id==='wheel'){
       c.setTransform(1,0,0,1,x,y)
       for(let i=0;i<7;i++)text(c,'PORSCHE'[i],62+i*124,83,109,770,109)
     }
     c.restore()
   }
 })
 map.colorSpace=T.NoColorSpace;map.anisotropy=8
 return map
}

