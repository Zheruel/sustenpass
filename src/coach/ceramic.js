import {ShapeUtils,Vector2} from 'three'
import {tau,ROTOR,ALLOY,BLACK,ink,white} from '../model.js'
import {steel,deep,trim,times} from './curves.js'

const ceramic=[.527,.516,.494],carbon=[.267,.27,.273],carrier=[.281,.284,.293]
const divisions=12,repeat=10,step=tau/repeat,degree=Math.PI/180
const edge=-11.2*degree // cut between the last front bore and first rear bore
// One pitch of the left-hand friction rings, in mm and degrees around the
// nearest fixing. Different hole sweeps on the 410 and 390 mm castings.
const frontPattern=[[145,4.4],[150.6,19.7],[156.2,-5.7],[161.8,3.8],[167.4,13.4],
                    [173,23.2],[178.6,-3.5],[184.2,5.6],[189.8,14.8]]
const rearPattern=[[145.5,2.4],[151,16],[156.5,-9.6],[162,-.8],[167.5,8.8],[173,18.3],[178.5,-8.2]]
const pattern=front=>front?frontPattern:rearPattern
export const capIndices=front=>pattern(front).length*divisions*repeat*3

// Keep the drilled plate in the solid part of the wheel. The first triangles
// close the holes only during a rolling exposure. They share the perimeter
// vertices, so there is no coplanar overlay, even in a macro shot.
function track(body,s,front,r,face,bell){
 const arc=12
 const point=(r,a)=>new Vector2(r*Math.cos(a),r*Math.sin(a))
 const contour=[...times(arc,u=>point(r-1.24,edge+step*u)),
                ...times(arc,u=>point(bell-1.3,edge+step*(1-u)))]
 const centres=pattern(front).map(([h,a])=>point(h,a*degree))
 const holes=centres.map(c=>Array.from({length:divisions},(_,i)=>point(2.84,i*tau/divisions).add(c)))
 const tris=ShapeUtils.triangulateShape(contour,holes)
 const points=contour.concat(...holes)
 const caps=[],walls=[]
 for(let i=0;i<repeat;i++){
   const angle=i*step,co=Math.cos(angle),si=Math.sin(angle)
   const pos=(x,y,h)=>[s*h,x*co-y*si,-s*(x*si+y*co)]
   const offset=body.p.length/3
   for(const p of points)body.vertex(pos(p.x,p.y,face),[s,0,0],ceramic,ROTOR,0,0)
   for(const [a,b,c] of tris)body.index.push(offset+a,offset+c,offset+b)
   for(const [j,h] of centres.entries()){
     const start=offset+contour.length+j*divisions
     const centre=body.vertex(pos(h.x,h.y,face),[s,0,0],ceramic,ROTOR,1,1)
     for(let k=0;k<divisions;k++)caps.push(centre,start+(k+1)%divisions,start+k)
     walls.push(()=>body.patch(ROTOR,(u,v)=>v===0?ceramic:v<1?carbon:deep,divisions,2,(u,v)=>{
       const a=u*tau,d=v===0?2.84:2.47
       return pos(h.x+d*Math.cos(a),h.y+d*Math.sin(a),face-(v===0?0:v===.5?.47:front?12:10.4))
     },()=>[0,0]))
   }
 }
 body.index.unshift(...caps)
 // Bore walls are needed only while individual holes can be resolved.
 return ()=>{for(const wall of walls)wall()}
}

// Fasteners, counterbores and the small internal lobes in the head.
export function socket(body,at,x,r,spline=false){
 const lathe=(kind,col,profile,n=18)=>body.patch(kind,col,n,profile.length-1,(u,v)=>{
   const a=u*tau,[h,w,tooth=0]=profile[Math.round(v*(profile.length-1))]
   const d=r*(w+tooth*Math.cos((spline?12:6)*a))
   return at(x+h,d*Math.cos(a),d*Math.sin(a))
 })
 const steps=spline?48:24
 lathe(ALLOY,steel,[[-.65,1],[.33,.99],[.68,.89],[.72,.77]])
 lathe(ALLOY,[.8,.788,.754],[[.71,.78],[.72,.63,.064],[.5,.55,.073]],steps)
 lathe(BLACK,ink,[[.5,.55,.073],[0,.54,.076]],steps)
 lathe(ALLOY,spline?[.65,.646,.61]:[.402,.407,.409],[[0,.54,.076],[0,.36],[0,0]],steps)
}

export function brakeRotor(body,s,front){
 const r=front?205:195,face=front?40:43,bell=front?130:132,bolts=front?119:121
 const thickness=front?36:32,plate=front?12:10.4
 const run=(kind,col,profile,n=80)=>body.patch(kind,col,n,profile.length-1,(u,v)=>{
   const [x,h]=profile[Math.round(v*(profile.length-1))]
   const a=edge+u*tau
   return [s*x,h*Math.cos(a),-s*h*Math.sin(a)]
 },()=>[0,0])
 const walls=track(body,s,front,r,face,bell)
 // The back plate shows through the mouth of each bore. The slot at the
 // perimeter is open between the angled cooling fins.
 run(ROTOR,ceramic,[[face,r-1.24],[face-1.18,r],[face-plate,r]],120)
 run(ROTOR,[.34,.335,.329],[[face-thickness+plate,r],[face-thickness,r]])
 run(ROTOR,carbon,[[face-thickness,r],[face-thickness,bell-10]],60)
 run(BLACK,deep,[[face-thickness+plate,r],[face-thickness+plate,bell-5],[face,bell-5]],80)
 for(let j=0;j<40;j++){
   // Stagger the vanes between the drillings. Their sweep follows the
   // handed bore pattern, so each drilling opens into an air channel.
   const a=tau*j/40+degree*(front?1.5:6.7)
   const at=(u,v,d)=>{
      const h=r-.55-(r-bell-1.6)*v,q=a-degree*3.1*v+.0096*d
      return [s*(face-plate-(thickness-2*plate)*u),Math.cos(q)*h,-s*Math.sin(q)*h]
   }
   for(const d of [-1,1])body.patch(ROTOR,carbon,1,3,(u,v)=>at(u,v,d),()=>[0,0])
   body.patch(ROTOR,carbon,1,1,(u,v)=>at(u,0,2*v-1),()=>[0,0])
 }
 run(45,carrier,[[face-.2,bell+.18],[face+2.6,bell-.6],[face+3.1,bell-2.8],
    [face+3.1,bolts-17],[face+4,bolts-22],[face+12,bolts-29],[face+14,58]])
 run(ALLOY,[.346,.35,.37],[[face+3.06,bell-3.1],[face+3.42,bell-2],[face+3,bell-1.3]])
 run(ALLOY,trim,[[face+12,bolts-29],[face+13,bolts-30],[face+13,bolts-32]])
 const cut=body.index.length
 walls()
 for(let i=0;i<repeat;i++){
   const t=i*step,ct=Math.cos(t),st=Math.sin(t)
   const at=(x,y=0,z=0)=>[s*(face+3.1+x),(bolts+y)*ct-z*st,(bolts+y)*st+z*ct]
   // A shallow annular spring seat with a steel countersunk fixing.
   const seat=(k,col,profile)=>body.patch(k,col,20,profile.length-1,(u,v)=>{
     const [d,h]=profile[Math.round(v*(profile.length-1))]
     return at(h,d*Math.cos(u*tau),d*Math.sin(u*tau))
   })
   seat(45,ink,[[11.1,-.4],[11,.85],[9.1,1]])
   seat(ALLOY,[.915,.88,.848],[[10.45,.68],[10.23,1.53],[9.64,1.98],[5.7,2.22],[4.3,1.55]])
   socket(body,at,2.21,4.88)
 }
 const mark=(angle,rad,w,h,index)=>{
   body.patch(23,white,8,2,(u,v)=>{
     const q=angle-s*(u-.5)*w/rad,d=rad+h*(v-.5)
     return [s*(face+3.43),Math.cos(q)*d,Math.sin(q)*d]
   },(u,v)=>[.25*(index%4+u),.25*(Math.floor(index/4)+v)])
 }
 for(let i=0;i<5;i++){
   const a=(i*2+1)*step
   mark(a-s*.174,bolts-2,14.5,6.7,[s===-1?4:5,7,6,0,front?2:3][i])
   mark(a+s*.17,bolts-2,12,5.7,[7,6,0,7,6][i])
 }
 if(!front)mark(3*step,bolts-14.4,58,5.5,1)
 return cut
}
