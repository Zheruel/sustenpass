import {BLACK,RUBBER,ALLOY,ink,black,sides,curve,tau} from '../model.js'
import {steel,trim,fillets,mould,times} from './curves.js'

const casting=[.407,.405,.393],brushed=[.572,.567,.54],dark=[.142,.139,.132]

// Metalwork seen through the openings in the wheel. The knuckle goes with
// the steered upright, while the top mounts and coils stay under the wings.
export function upright(body,s,front){
 const at=(x,y,z)=>[s*x,y,z]
 const lug=(x,y,z,r)=>{
    body.shell(45,casting,at(x-30,y,z),at(x,y,z),r+3,r,12)
    body.shell(ALLOY,steel,at(x,y,z),at(x+2,y,z),r*.68,r*.66,12)
    body.shell(ALLOY,brushed,at(x+2,y,z),at(x+6,y,z),r*.43,r*.41,6)
 }
 // Folded splash guards and the small cable clipped to the inner face.
 const f=front?-1:1,r=front?207:197
 const polar=(t,h,x)=>at(x,h*Math.cos(t),f*h*Math.sin(t))
 for(const [a,b] of (front?[[.04,1.52],[2,2.95]]:[[.26,1.13],[2.12,3.55]])){
   body.patch(45,dark,28,4,(u,v)=>{
     const [d,x]=[[108,-29],[r-13,-20],[r,-11],[r+2,-10],[r+2,-5]][Math.round(v*4)]
     return polar(a+(b-a)*u,d,x)
   })
 }
 const wire=[[-69,14,41],[-37,102,131],[-45,167,122],[-59,196,86],[-90,192,50],[-133,156,26]]
 body.tube(RUBBER,black,curve(wire.map(([x,y,z])=>at(x,y,z*f)),22),3.7,7)
 for(const i of [2,3]){
    const [x,y,z]=wire[i]
    body.shell(BLACK,ink,at(x-4,y,z*f),at(x+6,y,z*f),7.4,6.6,8)
 }
 if(front){
   // Upper arm pickup and the bottom joint carrier.
   for(const e of sides){
     const u=e>0?214:196
     body.shell(45,casting,at(-53,96*e,-31),at(-72,u*e,-41),35,21,12)
     body.shell(BLACK,black,at(-78,(u-8)*e,-41),at(-85,(u+17)*e,-41),25,21,14)
     body.shell(45,casting,at(-86,(u+8)*e,-41),at(-158,u*e,-79),18,13,9)
     lug(-58,u*e,-41,18)
   }
 }else{
   // Rear carrier and the two ears on the trailing edge of the disc.
   const wall=fillets([[-164,74,14],[-153,127,11],[-112,164,18],[-56,202,9],[64,211,12],
      [103,193,12],[162,106,14],[64,9,24],[-60,43,9]],3)
   const cut=fillets([[-55,109,14],[-55,153,16],[57,169,12],[77,130,13],[25,98,9]],3)
   mould(body,45,casting,wall,(y,z,d)=>at(-81+d,y,z),29,[cut])
   for(const edge of [wall,cut])body.tube(45,brushed,[...edge,edge[0]].map(([y,z])=>at(-52,y,z)),3.1,7,true)
   for(const [y,z] of [[145,110],[85,199],[-99,168],[-155,109]]){
     body.shell(45,casting,at(-89,y,z),at(-181,y-12,z*.7),19,15,12)
     lug(-43,y,z,17)
   }
   body.shell(45,trim,at(-46,36,195),at(-44,36,195),12,11,8)
   body.shell(ALLOY,brushed,at(-44,36,195),at(-41,36,195),6,6,6)
   // The toe link is visible through the bottom of the wheel.
   body.shell(45,casting,at(-70,-148,93),at(-163,-159,127),17,14,12)
 }
}

export function springs(body){
 for(const s of sides)for(const front of [true,false]){
   const z=front?-1296:1161
   const frame=(u,a=0,b=0)=>[s*((front?591:563)-u*35+a),(front?471:502)+158*u,z+(front?19:56)+9*u+b]
   body.shell(45,dark,frame(-.15),frame(1),26,23,16)
   for(const v of [0,1]){
     body.shell(45,casting,frame(v-.03),frame(v+.02),53,51,18)
     body.shell(RUBBER,ink,frame(v+.02),frame(v+.066),52,47,18)
   }
   const coil=times(84,t=>{
      const a=t*tau*4.85
      return frame(t,43*Math.cos(a),43*Math.sin(a))
   })
   body.tube(45,[.522,.029,.032],coil,7,8)
 }
}
