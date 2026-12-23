import * as T from 'three'
import {PAINT,BLACK,RUBBER,METAL,GLASS,LED,GRILL,CARBON,MIRROR,FOG,LENS,ALLOY,
   blue,white,ink,black,silver,sides,tau,plus,normalize,cross,canvasTexture,decal} from '../model.js'
import {vehicleLight} from '../vehicle-light.js'
import {common,add,mult} from '../graphics.js'
import {mix,smooth,clamp} from '../route.js'
import {tail,across,outward} from './tail.js'
import {cubic,mirror,arc,times,steel,deep,trim,seam,rounded,edgePath,ribbon,bezier,fillets,mould} from './curves.js'

const chrome=[.53,.54,.56]
const outer=fillets([[0,0,4],[45,0,4],[45,20,4],[0,20,4]],3)
const inside=fillets([[5,4,1.8],[40,4,1.8],[40,16,1.8],[5,16,1.8]],3)
const counter=fillets([[5,12,1],[39,12,1],[39,16,1],[5,16,1]],2)
const p=fillets([[0,0],[5,0],[5,8],[40,8],[45,10,2],[45,17,2],[43,20,2],[0,20]],3)
const r=fillets([[0,0],[5,0],[5,8],[35,8],[40,0],[46,0],[40,8],[45,10,2],[45,17,2],[43,20,2],[0,20]],3)
const letterS=fillets([[0,0,1],[41,0,2],[45,2,2],[45,9,2],[42,12,2],[5,12,1],[5,16,1],[45,16],[45,20],[4,20,1],[0,18,2],
  [0,11,2],[3,8,2],[40,8,1],[40,4,1],[0,4]],2)
const letterC=fillets([[45,0],[0,0,4],[0,20,4],[45,20],[45,16],[5,16,1],[5,4,1],[45,4]],3)
const letterH=[[0,0],[5,0],[5,8],[40,8],[40,0],[45,0],[45,20],[40,20],[40,12],[5,12],[5,20],[0,20]]
const letterE=[[0,0],[45,0],[45,4],[5,4],[5,8],[44,8],[44,12],[5,12],[5,16],[45,16],[45,20],[0,20]]
export const word=[[p,[counter]],[outer,[inside]],[r,[counter]],[letterS],[letterC],[letterH],[letterE]]
export const gt3=[fillets([[44,25],[21,25,5],[9,22,6],[1,13,6],[0,6,3],[8,0,5],[30,0,7],[37,2,4],[41,9,3],[41,14],[22,14],[21,10],[34,10],[33,7,2],[29,5],[12,5,4],[7,8,3],[8,12,3],[15,18,4],[24,20,3],[42,20]],3),
   [[43,20],[59,20],[56,0],[64,0],[67,20],[82,20],[84,25],[45,25]],
   fillets([[84,25],[115,25,2],[122,22,4],[122,17,3],[116,13,3],[121,10,2],[120,4,3],[114,0,5],[78,0],[80,5],[110,5,2],[113,7],[112,10,1],[90,10],[91,14],[112,14,2],[116,17,2],[114,20],[83,20]],3)
 ]
// Cast lettering on the inside wall of the PDLS housing.
export function opticalMark(body,s){
 const frame=(u,v,h=0)=>[s*(625-13*h)-u,661+v+u*s*.18,-1766+s*u*1.41-.34*v-16*h]
 body.quad(BLACK,ink,frame(-21,-2),frame(21,-2),frame(21,5),frame(-21,5))
 word.forEach(([ring,holes],i)=>{
    const at=(x,y,d)=>frame(((i-3)*64-22.5+x)*.0875,y*.155,.031+.023*d)
    mould(body,FOG,[.814,.866,.927],ring,at,1,holes)
 })
}
function badges(body){
 word.forEach(([ring,h],i)=>{
    const origin=(i-3)*81.7-22.5
    const base=(x,y,d)=>{
       x+=origin
       const p=tail(across(Math.abs(x),736),736,15);return [x,726+y,p[2]+d]
    }
    mould(body,BLACK,deep,ring,base,17,h)
    mould(body,METAL,chrome,ring,(x,y,d)=>base(x,y,d+16.9),2.6,h)
 })
 const glyphs=gt3
 for(const pts of glyphs){
   const locate=(x,y,d)=>{
      const u=(x-61)*1.12+.43*(y-12.5),v=(y-12.5)*1.18
      const Y=681+.52*v,q=across(Math.abs(u),Y),n=outward(q,Y);return add([u,Y,tail(q,Y)[2]],[n[0]*Math.sign(u),n[1],n[2]],d)
   }
   mould(body,BLACK,ink,pts,locate,3.8,[],.51)
 }
}
export function identifiers(body){
 badges(body)
 body.solid(BLACK,ink,[0,487,2167],[518,123,20],[.059,0,0],7,3)
 body.solid(ALLOY,black,[0,487,2178],[506,116,7],[.059,0,0],3,2)
 body.solid(BLACK,deep,[0,566,2185],[43,15,37],[.15,0,0],7,2)
 body.shell(METAL,trim,[0,566,2201],[0,565,2207],5,7,18)
 body.solid(BLACK,ink,[0,383,-2328],[319,88,27],[0,0,0],7,3)
 body.solid(ALLOY,black,[0,383,-2342],[305,85,6],[0,0,0],2.7,2)
 for(const x of sides){
    body.shell(METAL,steel,[x*241.5,487,2176],[x*241.5,487,2187],4,4,9)
    body.shell(METAL,steel,[x*139,383,-2340],[x*139,383,-2349],3,3,9)
 }
}
function coat(ctx,bear){
 ctx.save()
 const edge=new Path2D('M-42 -52 H42 V4 Q42 38 0 56 Q-42 38 -42 4 Z')
 ctx.fillStyle='#ca1f27';ctx.fill(edge)
 ctx.lineWidth=2;ctx.strokeStyle='#191920';ctx.stroke(edge)
 ctx.clip(edge)
 if(bear){
    ctx.rotate(.706)
    ctx.fillStyle='#ebab09';ctx.fillRect(-94,-22,188,47)
    ctx.fillStyle='#141616'
    ctx.fill(new Path2D('M-38 -8L-26 -13L-24 -19L-17 -15L-7 -16Q17 -22 27 -12L36 -11L30 -6L31 7L42 11L32 16L23 14L18 6L14 17L4 23L-2 17L4 14L7 4L-8 5L-14 17L-26 13L-18 10L-17 1L-33 9L-43 5L-29 1L-24 -5L-33 -2Z'))
    ctx.fillStyle='#faf0b3';ctx.fillRect(-26,-12,3,2)
 }else{
    ctx.fillStyle='#fafaf7';ctx.fillRect(-28,-15,56,17);ctx.fillRect(-8.5,-35,17,57)
 }
 ctx.restore()
}
function numericPlate(rear,text='BE · 911 992',scale=1){
 return canvasTexture((rear?1250:900)*scale,(rear?275:240)*scale,(c,w,h)=>{
   c.scale(scale,scale);w/=scale;h/=scale
   c.fillStyle='#292a2b';c.fillRect(0,0,w,h)
   c.fillStyle='#e7e8e1';c.beginPath();c.roundRect(4,4,w-8,h-8,17);c.fill()
   c.lineWidth=2;c.strokeStyle='#a5a9a8';c.stroke()
   c.save()
   c.translate(w*.5,h*.523);c.textAlign='center';c.textBaseline='middle'
   c.font='600 '+Math.floor(h*.762)+'px Helvetica Neue, Arial'
   c.fillStyle='#191a1c';c.shadowColor='#73797c';c.shadowBlur=1;c.shadowOffsetY=3
   c.fillText(text,0,1,rear?864:781);c.restore()
   if(rear)for(const s of sides){
     c.save();c.translate(w*.5+s*531,h*.495);c.scale(1.48,1.48);coat(c,s>0);c.restore()
   }
 })
}
export function crestMap(){
 return canvasTexture(432,514,(c,w,h)=>{
   const edge=new Path2D('M9 35Q216 -14 423 35L399 276Q389 406 216 506Q41 409 33 276 Z')
   c.fillStyle='#c08331';c.fill(edge);c.clip(edge)
   const gild=c.createLinearGradient(10,12,337,400)
   gild.addColorStop(0,'#956533');gild.addColorStop(.24,'#fee4a1')
   gild.addColorStop(.69,'#dfad64');gild.addColorStop(1,'#ac6a25')
   c.fillStyle=gild;c.fillRect(0,0,w,h)
   c.strokeStyle='#392619';c.lineWidth=10;c.stroke(edge)
   c.fillStyle='#2e2016';c.textAlign='center';c.font='bold 64px Helvetica Neue, Arial'
   c.fillText('PORSCHE',216,97,354)
   c.lineWidth=5;c.beginPath();c.moveTo(16,111);c.lineTo(415,111);c.stroke()
   for(let i=0;i<8;i++){
     c.fillStyle=i%2?'#9c1717':'#181314'
     c.fillRect(i<4?216:15,115+i*42,202,36)
   }
   for(const [x,y] of [[48,143],[280,318]])for(let i=0;i<3;i++){
     c.save();c.translate(x+i*7,y+i*50)
     c.fillStyle='#211912';c.fill(new Path2D('M0 15L-3 -17L7 1L21 5L19 -15L32 5L47 4L52 -20L61 1L80 -3L86 -21L91 3L118 -11L106 7L88 12L50 17L12 13Z'))
     c.restore()
   }
   const inner=new Path2D('M149 151H283V281Q283 334 216 371Q149 334 149 281Z')
   c.fillStyle=gild;c.fill(inner);c.stroke(inner)
   c.font='bold 19px Arial';c.fillStyle='#221914';c.fillText('STUTTGART',216,181,123)
   c.fill(new Path2D('M172 222L184 206L180 192L196 201Q218 205 219 231L233 246Q244 266 243 277Q259 261 253 231L262 241L267 221Q277 274 242 291L249 319L243 342L234 340L237 318L223 296L210 313L209 336L196 328L198 302L208 290Q186 277 188 249L173 241L162 261L156 252L166 231L194 237L198 218L188 219L177 229Z'))
   c.strokeStyle='#f8da8e';c.lineWidth=4;c.stroke(edge)
 })
}
function foil(map,stage){
 return new T.ShaderMaterial({
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6,uniforms:{...stage.u,film:{value:map}},side:T.DoubleSide,transparent:false,
   vertexShader:`
    varying vec2 tex;
    varying vec3 world,norm;
    void main(){
      tex=uv;norm=mat3(modelMatrix)*normal;
      vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:common+`
    ${vehicleLight}
    varying vec2 tex;
    varying vec3 world,norm;
    uniform sampler2D film;
    void main(){
      vec4 c=texture2D(film,tex);
      if(c.a<.32)discard;
      vec3 n=normalize(norm);
      float direct=shadeAt(world,n)*(1.-shade);
      float sunPart=max(0.,dot(n,sun))*direct;
      vec3 base=pow(c.rgb,vec3(.45455));
      vec3 litInk=base*(skyLight(vec3(.812,.836,.865))-.34*shade+sunLight(vec3(.31))*sunPart);
      gl_FragColor=vec4(litInk*mix(.074,1.,roadFill(world)),1.);
    }`
 })
}
/** A number plate as a material, for the cars of others at half the size. */
export const plate=(stage,rear,text)=>foil(numericPlate(rear,text,.4),stage)
export function insignia(ext,stage){
 const skins=[foil(numericPlate(false),stage),foil(numericPlate(true),stage)]
 decal(ext,skins[0],.3,.08,[0,.383,-2.351],[0,Math.PI,0])
 decal(ext,skins[1],.5,.11,[0,.487,2.188],[.059,0,0])
 ext.userData.plate=text=>skins.forEach((m,i)=>{const old=m.uniforms.film.value;m.uniforms.film.value=numericPlate(!!i,text);old.dispose()})
 decal(ext,foil(crestMap(),stage),.061,.072,[0,.574,-2.132],[1.028,Math.PI,0])
 const cover=canvasTexture(246,74,(c,w,h)=>{
   c.fillStyle='#0f1115';c.lineWidth=4;c.strokeStyle='#0d1014'
   c.beginPath();c.roundRect(4,4,w-8,h-8,10);c.stroke()
   c.font='bold italic 59px Helvetica Neue, Arial';c.textAlign='center';c.fillText('4.0',w/2,58,162)
 })
 decal(ext,foil(cover,stage),.127,.038,[0,.936,1.749],[-1.286,0,0])
}
