import {BLACK,RUBBER,ALLOY,curve,ink,black,silver,sides,tau} from '../model.js'
import {clamp,smooth,mix} from '../route.js'
import {cubic,steel} from './curves.js'
import {socket} from './ceramic.js'

const COAT=19,PRINT=23,yellow=[1,.704,.034]
// Chords of the six- and four-piston castings in the plane of the disc.
// Longitudinal ordinate, inner and outer edges, face height. Millimetres.
const frontShape=cubic([
 [0,133,224,73],[24,138,223,72],[49,134,218,74],[66,137,209,71],
 [77,136,202,68],[85,133,195,66],[91,133,197,66],[103,141,202,65],
 [115,142,198,62],[130,143,190,57],[146,143,176,53],[159,144,162,50],
 [165,148,153,49]
])
const rearShape=cubic([
 [0,140,209,71],[28,136,206,74],[53,140,198,69],[62,142,195,67],
 [71,138,200,65],[79,138,204,67],[89,147,202,66],[101,149,198,61],
 [119,154,190,56],[135,159,181,52],[142,166,171,50]
])

function namePad(body,point,front,read){
 const half=front?82:65,width=front?18.2:15.5,centre=front?168.2:166
 const x=front?78.7:82.5
 // A radiused, flat land. The type stays exactly planar and just above
 // the enamel, clear of the piston bulges at both ends.
 const rings=[[0,-9],[0,-1.7],[.39,-.74],[1.13,-.17],[2,0]]
 const outline=(u,d)=>{
   const a=tau*u,b=Math.cos(a),q=(half-width)*Math.sign(b)+(width-d)*b
   return [q,centre-5*(q/half)**2+(width-d)*Math.sin(a)]
 }
 body.patch(COAT,yellow,42,rings.length-1,(u,v)=>{
   const [d,h]=rings[Math.round(v*(rings.length-1))]
   return point(...outline(u,d),x+h)
 })
 body.patch(COAT,yellow,21,2,(u,v)=>{
   const [q,y]=outline(u*.5,2)
   return point(q,mix(outline(1-u*.5,2)[1],y,v),x)
 })
 body.patch(PRINT,ink,1,1,(u,v)=>point(read*(u-.5)*(front?102:74),centre-1+(v-.5)*(front?8.15:6.25),x+.32),
    (u,v)=>[u,.5+.5*v])
}

// The upper lug carries a rubber-capped bleeder on each side. At the
// lower lug two unions are linked by the black crossover pipe.
function fittings(body,point,front,end){
 const reach=front?118:98,y=front?166.4:173,tip=front?162:142
 const edges=[front?56:59.5,-20]
 for(const x of edges){
   const stem=q=>point(end*(reach+q),y,x)
   body.shell(COAT,yellow,stem(-24),stem(0),13,9.3,18,false)
   body.shell(COAT,yellow,stem(0),stem(.8),9.3,8.64,18)
   body.shell(ALLOY,silver,stem(.55),stem(5.5),6.4,6.12,6)
   body.shell(ALLOY,steel,stem(5.3),stem(6.6),5.41,4.7,12)
   if(end>0){
     body.shell(RUBBER,black,stem(6.4),stem(8.1),5.9,5.9,16)
     body.shell(BLACK,ink,stem(8),stem(14),5.33,4.94,16)
     body.shell(RUBBER,black,stem(13.6),stem(14.5),5.24,5.24,16)
     body.shell(RUBBER,black,stem(14.5),stem(15.7),4.97,4.2,16)
   }
 }
 if(end>0)return
 const path=x=>[[-reach-6.1,y,x],[-reach-13,y-.9,x],[-tip+13,front?155:170,x],[-tip+4,front?151:168,x*.94]]
 const p=path(edges[0]),q=path(edges[1])
 body.tube(BLACK,[.095,.098,.105],curve([...p,[-tip,front?150:168,42],[-tip,front?150:168,-9],...q.reverse()].map(a=>point(...a)),36),2.44,9)
 body.shell(RUBBER,ink,point(-tip,front?150:168,18),point(-tip,front?150:168,24),4.2,4.2,12)
}

export function caliper(body,s,front){
 const along=front?1:-1,m=front?-.353:-.426,ca=Math.cos(m),sa=Math.sin(m)
 const radius=front?205:195,disc=front?40:43,pin=front?88:77,seat=front?146:151
 const half=front?165:142,shape=front?frontShape:rearShape
 const point=(q,y,x)=>[s*x,sa*y+ca*q,along*(ca*y-sa*q)]
 const centers=front?[-51,0,51]:[-30,30]
 const block=q=>shape(Math.abs(q))
 function face(q,y){
   const a=Math.abs(q),[lo,hi,x]=block(q)
   let distance=Infinity
   for(const c of centers)distance=Math.min(distance,Math.abs(q-c))
   const bulge=1-smooth(5,front?24:29,distance),outside=smooth(176,hi,y)
   const shoulder=1-smooth(lo,lo+18,y)
   let h=x+2.6*bulge-8*shoulder*(1-.37*bulge)-outside*(15-8*bulge)
   // Crown of the piston bores and the central pad seat.
   h+=1.2*bulge*smooth(146,153,y)*smooth(190,179,y)
   const pocket=smooth(pin+12,pin+25,a)*smooth(lo+3,lo+13,y)*smooth(hi-5,hi-18,y)
   h-=22*pocket
   h=Math.max(h,69-27*smooth(12,25,Math.hypot(a-pin,y-seat)))
   const edge=Math.min(y-lo,hi-y,half-a)
   return Math.max(disc+3.1,h-8*(1-clamp(edge/5.6,0,1))**2)
 }
 const coord=(u,v)=>{
   const q=half*(u*2-1),[lo,hi]=block(q)
   return [q,mix(lo,hi,v)]
 }
 // A half on each side of the rotor. Keep the braking path open right
 // through the casting. The two halves meet only above the rotor edge.
 const U=104,V=28
 body.patch(COAT,yellow,U,V,(u,v)=>{
   const [q,y]=coord(u,v)
   return point(q,y,face(q,y))
 })
 body.patch(COAT,yellow,52,6,(u,v)=>{
   const [q,y]=coord(u,v)
   return point(q,y,-26-10*Math.sin(v*Math.PI))
 })
 for(const v of [0,1])for(const out of [true,false]){
   body.patch(COAT,yellow,U,2,(u,w)=>{
     const [q,y]=coord(u,v)
     return point(q,y,out?mix(face(q,y),disc+2,w):mix(-26,front?0:7,w))
   })
 }
 for(const u of [0,1])body.patch(COAT,yellow,2,V,(w,v)=>{
   const [q,y]=coord(u,v)
   return point(q,y,mix(face(q,y),-26,w))
 })
 // Rounded piston shoulders show around the raised name land.
 for(const q of centers){
   body.patch(COAT,yellow,32,8,(u,v)=>{
     const a=tau*u,t=q+(front?22.5:24)*Math.cos(a)*v,y=(front?163:165)+26.4*Math.sin(a)*v
     const h=(front?76.9:80.3)-7.4*v**8
     return point(t,y,Math.max(h,face(t,y)-.38))
   })
 }
 for(const e of sides){
    const q=e*pin
    body.shell(COAT,yellow,point(q,seat,51),point(q,seat,69),14.9,13.1,24)
    body.shell(COAT,yellow,point(q,seat,69),point(q,seat,70.45),13.1,11.4,24)
    body.shell(BLACK,ink,point(q,seat,70.1),point(q,seat,70.72),10.1,9.6,24)
    socket(body,(x,y,z)=>point(q+y,seat+z,x),71.45,8.94,true)
    fittings(body,point,front,e)
 }
 namePad(body,point,front,s*along)
 // Open windows over the pad. A pair of narrow bridges separates the
 // three front windows. The rear has a single, wider central bridge.
 const bridge=(from,to,n)=>{
   const at=(u,v,h)=>{
     const q=mix(from,to,u),[lo,hi]=block(q)
     const inner=Math.max(Math.sqrt(Math.max(0,(radius+2.8)**2-q*q)),lo+1)
     const outer=hi-2.7*(1-clamp(Math.min(u,1-u)*7,0,1))**2
     return point(q,mix(inner,outer,h),mix(-26,face(q,outer)-.85,v))
   }
   for(const d of [0,1]){
     body.patch(COAT,yellow,n,6,(u,v)=>at(u,v,d))
     body.patch(COAT,yellow,6,3,(u,v)=>at(d,u,v))
   }
   // The edge of the pad opening rolls over into the outside casting.
   if(Math.abs(to)>pin)return
   body.patch(COAT,yellow,10,12,(u,v)=>{
     const q=mix(from,to,.04+.92*u),hi=block(q)[1]
     const y=mix(front?183:179,hi-2.4,v)
     const lip=smooth(0,.15,u)*smooth(1,.85,u)*smooth(0,.22,v)*smooth(1,.79,v)
     return point(q,y,face(q,y)-.54+lip*(front?4.6:3.3))
   })
 }
 for(const e of sides)bridge(e*(front?94:79),e*(half-1),18)
 if(front){for(const e of sides)bridge(e*21,e*42,8)}
 else bridge(-16,16,12)
 // Two metal pad backing plates, retainers and folded spring tabs.
 for(const x of [disc+1.6,front?1.5:8.5]){
    body.patch(45,[.22,.202,.187],28,2,(u,v)=>{
      const a=(u-.5)*(front?.96:.92),r=radius-2+6*v
      return point(r*Math.sin(a),r*Math.cos(a),x+v*1.1)
    })
 }
 for(const t of centers){
   const h=Math.sqrt(radius*radius-t*t)+5
   body.patch(ALLOY,steel,8,2,(u,v)=>point(t+(v-.5)*8,h+4.4*Math.sin(u*Math.PI),-10+59*u))
   body.shell(ALLOY,silver,point(t,h+7,17),point(t,h+10,17),3.7,3.3,10)
 }
}
