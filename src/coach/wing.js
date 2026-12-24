import {PAINT,BLACK,RUBBER,METAL,CARBON,ALLOY,blue,ink,black,sides} from '../model.js'
import {mix} from '../route.js'
import {cubic,steel,deep,fillets,mould} from './curves.js'

const alloy=[.159,.169,.185],matte=[.199,.204,.221]
// Inverted aerofoil, with spanwise sweep. Go around the entire section
// through the tight leading edge so there is no crease in the highlight.
const rib=cubic([
 [0,1,1.9],[1,.98,2.4],[2,.846,.8],[3,.65,1.1],[4,.45,2.3],[5,.25,5.1],
 [6,.115,7.9],[7,.045,7.1],[8,.009,3.8],[9,0,0],[10,.008,-5.7],
 [11,.044,-11.2],[12,.11,-17.5],[13,.26,-21.5],[14,.45,-21.8],[15,.7,-18.5],
 [16,.9,-10.8],[17,.987,-6],[18,1,-3],[19,1,1.9]
])
export function blade(x,v){
 const f=x/700,a=f*f
 const [t,y]=rib(v)
 const lead=1830-116*a,trail=2112-107*a
 const z=mix(lead,trail,t)
 const base=1080+30*t-28*a-7*Math.sin(Math.PI*t)
 const w=700-17*t+6*a*(1-t)+4*a
 return [f*w,base+1.34*y,z]
}
function plate(body,s){
 const outline=fillets([
   [1611,998,12],[1689,1084,32],[1725,1110,39],[1764,1112,21],
   [2009,1107,13],[1999,1064,11],[1983,1032,14],[1844,975,34],
   [1798,975,24],[1653,983,22]
 ],6)
 const at=(z,y,d)=>[s*(714-(z-1631)*.067-(y-990)*.027+d),y,z]
 mould(body,CARBON,[.126,.133,.146],outline,at,6,[],1.45)
 // Flush countersunk fixings either side of the aerofoil spar.
 for(const [z,y] of [[1754,1057],[1887,1061],[1958,1072]]){
   body.shell(BLACK,ink,at(z,y,5),at(z,y,6.6),7.4,6.9,14)
   body.shell(METAL,steel,at(z,y,6.6),at(z,y,7.4),5.6,4.7,14)
   body.shell(BLACK,deep,at(z,y,7.4),at(z,y,7.7),2.3,2.3,6)
 }
}
function mount(body,s){
 const outer=fillets([
   [1514,966,4],[1662,1134,33],[1691,1153,19],[1725,1158,12],
   [1936,1155,21],[1960,1144,12],[1994,1082,6],
   [1962,1077,5],[1942,1110,11],[1859,1111,15],[1844,1080,6],
   [1816,1076,5],[1823,1111,8],[1787,1111,8],[1731,995,23],
   [1723,910,3],[1712,892,4],[1637,914,4],[1556,944,8]
 ])
 const hole=fillets([[1584,963,9],[1696,1096,18],[1718,1110,14],[1757,1110,9],[1628,953,8]],5)
 const x=472
 const at=(z,y,d)=>[s*(x+d),y,z]
 mould(body,45,[.213,.216,.224],outer,at,14,[hole],2.2)
 // Twin milled adjustment slots and socket bolts on the outer face.
 for(const z of [1839,1963]){
   const y=z===1839?1126:1116
   const socket=fillets([[-10,-4,4],[7,-4,4],[10,4,4],[-7,4,4]],4)
   mould(body,BLACK,deep,socket,(u,v,d)=>at(z+u,y+v,d+14),1)
   body.shell(ALLOY,steel,at(z,y,15),at(z,y,17),5.5,5,12)
   body.shell(BLACK,ink,at(z,y,17),at(z,y,17.4),2.65,2.65,6)
 }
 // Gasket into the upper edge of the rear lid.
 const shape=fillets([[1518,958,4],[1521,967,5],[1725,910,3],[1726,897,4]],3)
 mould(body,RUBBER,ink,shape,(z,y,d)=>[s*(466+d),y,z],25)
 // Mounting feet, aluminium brackets and socket-head screws through
 // both webs. The lower surface of the main plane is uninterrupted.
 const plateY=z=>1081+.076*(z-1870)
 for(const z of [1836,1971]){
   const y=plateY(z)
   body.solid(BLACK,ink,[s*477,y,z],[53,9,65],[-.077,0,0],4,2)
   body.solid(ALLOY,black,[s*478,y+4.4,z],[40,6,54],[-.077,0,0],2.7,2)
   const lug=fillets([[z-24,y+4,3],[z-14,y+32,9],[z+4,y+38,12],[z+21,y+6,3]],4)
   mould(body,ALLOY,alloy,lug,(pz,py,d)=>[s*(465+d),py,pz],8,[],.97)
   mould(body,ALLOY,alloy,lug,(pz,py,d)=>[s*(483+d),py,pz],8,[],.97)
   const ax=d=>[s*d,y+21,z-2]
   body.shell(METAL,steel,ax(461),ax(495),7,7,12)
   body.shell(BLACK,ink,ax(460),ax(496),3.7,3.7,6)
 }
}
export function wing(body){
 body.patch(PAINT,blue,60,54,(u,v)=>blade((2*u-1)*700,v*19))
 for(const s of sides){
    plate(body,s);mount(body,s)
 }
}
