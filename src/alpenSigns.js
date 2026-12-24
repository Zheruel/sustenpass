import {Batch,rand} from './graphics.js'
import {beam,encode} from './joinery.js'
import {wallSigns} from './wallSigns.js'

const iron=encode(18,[.116,.109,.094]),dish=[.753,.731,.661],steel=encode(18,[.441,.454,.462])
const ash=[.47,.337,.219],blackboard=[.131,.125,.122]

function receiver(b,f,at){
 // Offset feed dish clamped to the last post of the balcony. The face
 // curves away from the circular rim. Tilt both the reflector and its arm.
 const aim=(u,v,t)=>at(2.07+.881*u+.473*t,2.489+.954*v+.304*t,-2.062+.472*u+.268*v-.841*t)
 const point=(i,r)=>{
  const a=i*Math.PI/16
  return aim(Math.cos(a)*r,Math.sin(a)*r,r*r*.491)
 }
 for(let i=0;i<32;i++){
  b.tri(aim(0,0,0),point(i,.121),point(i+1,.121),dish)
  for(const [a,d] of [[.121,.261],[.261,.375]])
   b.quad(point(i,a),point(i+1,a),point(i+1,d),point(i,d),dish)
  beam(f,point(i,.375),point(i+1,.375),.019,.021,steel)
 }
 beam(b,at(2.067,1.147,-1.942),at(2.067,2.47,-1.947),.055,.058,steel)
 beam(b,at(2.067,2.47,-1.947),aim(0,0,.006),.135,.121,iron)
 beam(f,aim(0,-.331,0),aim(0,-.233,.441),.026,.028,steel)
 beam(f,aim(0,-.24,.453),aim(0,-.173,.377),.061,.063,iron)
 beam(f,aim(0,-.169,.391),aim(0,-.132,.352),.069,.069,dish)
}

function luck(b,f,point){
 const p=t=>{
  const a=(t-.5)*4.973
  return point(6.867+.311*Math.sin(a),1.713-.337*Math.cos(a),.108)
 }
 for(let i=0;i<18;i++){
  const a=p(i/18),c=p((i+1)/18)
  beam(b,a,c,.104,.129,iron)
  if(i%3===1){
   const stud=point(6.867+.311*Math.sin(((i+.5)/18-.5)*4.973),1.713-.337*Math.cos(((i+.5)/18-.5)*4.973),.205)
   beam(f,a,stud,.022,.021,steel)
  }
 }
}

export function innSigns(stage,b,f,at,side,trim){
 receiver(b,f,at)
 luck(b,f,side(4).point)
 const x=6.294
 // The folding sign stands across the slope. Place each shoe at its
 // own pavement height, with the two sets of legs meeting at the hinge.
 const floor=(x,z)=>{
  const [u,h,v]=at(x,0,z)
  return stage.world.land(u,v)-h-.018
 }
 const face=(u,y,v=0)=>at(x+u,y,-1.072+.189*y+v)
 for(const s of [-1,1]){
  const m=x+s*.376
  beam(f,at(m,floor(m,-1.27),-1.27),face(s*.376,.387),.058,.061,ash)
  beam(f,at(m,floor(m,-.651),-.651),face(s*.376,.31,.043),.058,.06,ash)
  beam(f,face(s*.376,-.604),at(m,-.604,-.727),.021,.022,iron)
  trim(steel,m,.311,-1.046,.029,.03,.021)
 }
 for(const h of [-.792,.345])beam(f,face(-.373,h),face(.373,h),.06,.062,ash)
 f.quad(face(-.362,.338),face(.362,.338),face(.362,-.791),face(-.362,-.791),blackboard)
 for(const x of [2.763,4.418,5.854,6.723]){
  for(const y of [1.207,1.453])trim(steel,x,y,-.269,.018,.018,.015)
 }
 if(!stage.scene)return
 const c=document.createElement('canvas'),art=new Batch()
 c.width=1536;c.height=896
 const pen=c.getContext('2d')
 const paint=(rect,pt)=>{
  const [x,y,w,h]=rect
  art.quad(pt(0,0),pt(1,0),pt(1,1),pt(0,1),dish,w/c.width,h/c.height,x/c.width,y/c.height)
 }
 const label=(title,x,y,w,font,fill)=>{
  pen.save()
  pen.font=font;pen.textAlign='center'
  pen.fillStyle=fill
  pen.translate(x,y)
  pen.scale(w/pen.measureText(title).width,1)
  pen.fillText(title,0,0)
  pen.restore()
 }
 // Pale script on the deep, continuous name board over the entrance.
 const name='Restaurant Alpenrose',script='bold italic 119px Georgia, serif'
 label(name,773,122,1439,script,'#140f0b')
 label(name,768,117,1439,script,'#efebd8')
 paint([0,0,1536,153],(u,v)=>at(2.653+4.167*u,1.51-.364*v,-.276))
 const east=side(8).point
 const end=(m,y,w,h)=>(u,v)=>east(m+(u-.5)*w,y+(.5-v)*h,.036)
 label('RESTAURANT',573,327,1078,'bold 153px Arial, sans-serif','#342f2d')
 label('ALPENROSE',573,506,1084,'bold 153px Arial, sans-serif','#352f2d')
 paint([0,183,1146,172],end(5.17,6.643,5.338,.689))
 paint([0,371,1146,168],end(5.155,4.138,5.652,.718))
 for(const [title,y,w] of [['TOILETS',324,238],['Zimmer',557,245],['Chambres',634,273],['Rooms',711,212]])
  label(title,1344,y,w,'51px Arial, sans-serif','#534840')
 label('❧',1344,456,122,'102px Georgia, serif','#534840')
 paint([1165,185,354,696],end(1.151,3.291,1.161,2.536))
 const chalk='#eee7d6',sun='#efdb98',faceFont='italic 49px Georgia, serif'
 label('Herzlich',129,642,176,faceFont,chalk)
 label('willkommen',129,699,204,faceFont,chalk)
 label('ALPENROSE',129,784,179,'bold 32px Georgia, serif',sun)
 label('Gadmen',129,832,109,'italic 34px Georgia, serif',chalk)
 pen.fillStyle=sun;pen.fillRect(61,735,137,2)
 const rng=rand(21771)
 for(let i=0;i<2583;i++){
  pen.fillStyle='rgba(57,51,43,.27)'
  pen.fillRect(12+rng()*232,569+rng()*307,.4+rng(),1.7)
 }
 paint([2,553,257,339],(u,v)=>face((u-.5)*.696,.306-1.052*v,-.007))
 const box=side(5).point
 pen.fillStyle='#efe7cd';pen.fillRect(341,576,356,238)
 label('POST',520,652,287,'bold italic 73px Arial, sans-serif','#241b10')
 for(let j=0;j<5;j++)pen.fillRect(361,668+25*j,214+69*rng(),4)
 for(let j=0;j<3;j++)pen.fillRect(602,673+31*j,63,7)
 paint([339,574,363,243],(u,v)=>box(.645+.235*u,.579-.173*v,.532))
 wallSigns(stage,art,c)
}
