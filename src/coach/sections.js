import {add,mult} from '../graphics.js'
import {normalize,cross} from '../model.js'
import {linePatch,cubic,mirror} from './curves.js'
import {mix,smooth,clamp} from '../route.js'

export const frontAxle=-1296,rearAxle=1161
export const spatTop=462
export const frontJoint=-2165,rearJoint=1580
export const cowl=-690

// Cross-sections in body coordinates, from the bonnet shut line round the
// crown, through the shoulder and down the side to the sill. The transverse
// lines wrap the nose ahead of the front axle. At the end of the plate the
// terminal row is also the boundary of the front / rear moulding.
const blocks=[
 // z at inner edge, upper surface [half-beam, height, optional z], lower half-beams at set heights.
 [-2165,[[382,530],[488,531,-2119],[609,533,-2050],[711,536,-1982],[795,541,-1907],[854,548,-1828],[889,555,-1730]],
   [895,897,895,890,887,882]],
 [-1980,[[430,600],[523,614,-1943],[618,621,-1896],[715,620,-1852],[801,609,-1796],[866,598,-1730],[901,591,-1665]],
   [906,910,907,904,900,896]],
 [-1740,[[497,676],[582,713,-1719],[667,745,-1696],[747,747,-1668],[820,717,-1634],[880,681,-1602],[912,656,-1575]],
   [916,918,916,912,906,903]],
 [-1545,[[548,738],[624,796,-1539],[701,820,-1531],[773,814,-1523],[836,787,-1514],[888,744,-1504],[918,688,-1495]],
   [922,924,922,921,916,912]],
 [-1296,[[598,794],[665,838],[730,849],[796,839],[855,810],[902,764],[922,710]],
   [925,925,923,919,915,911]],
 [-1085,[[640,833],[694,858],[754,854],[811,838],[859,810],[896,764],[910,702]],
   [917,916,914,914,913,909]],
 [-946,[[672,851],[713,860],[759,850],[809,833],[852,803],[885,761],[901,698]],
   [910,908,904,900,900,897]],
 [-805,[[697,857],[733,855],[772,844],[812,824],[845,793],[868,751],[880,685]],
   [883,875,868,866,877,880]],
 [-690,[[717,854],[744,849],[777,838],[811,818],[839,788],[855,743],[862,673]],
   [864,854,844,841,864,873]],
 [-430,[[733,854],[762,846],[788,830],[813,805],[834,772],[845,727],[849,665]],
   [852,842,832,827,848,866]],
 [-80,[[724,862],[753,852],[783,833],[809,808],[829,773],[842,726],[846,666]],
   [849,839,823,817,841,860]],
 [200,[[715,872],[748,859],[780,839],[806,812],[829,775],[843,729],[850,668]],
   [853,841,827,821,845,862]],
 [440,[[702,884],[738,867],[774,846],[806,821],[836,785],[858,739],[865,673]],
   [869,858,845,840,857,870]],
 [655,[[680,897],[720,878],[765,857],[811,832],[852,797],[880,752],[893,688]],
   [897,891,882,875,879,886]],
 [850,[[649,909],[702,889],[762,869],[818,841],[864,807],[899,764],[916,701]],
   [920,917,912,907,900,900]],
 [1040,[[622,923],[685,899],[753,874],[820,846],[874,814],[909,777],[922,729]],
   [925,924,920,916,910,908]],
 [1161,[[601,930],[675,898],[750,870],[820,844],[875,812],[910,774],[923,735]],
   [926,924,923,917,911,907]],
 [1350,[[550,933],[642,891],[729,860],[806,833],[866,802],[907,760],[918,712]],
   [923,922,918,912,908,904]],
 [1495,[[499,948],[593,894],[684,850],[778,816],[843,777],[887,731],[907,686]],
   [918,914,911,908,903,896]],
 [1580,[[470,949],[566,894],[661,841],[752,801],[819,756],[869,716],[898,666]],
   [911,913,909,904,899,891]]
]
const ys=[538,430,327,246,190,149]
const rows=blocks.map(([q,points,lower])=>{
 const upper=points.map(([x,y,z=q])=>[x,y,z])
 const z=upper[6][2]
 return [q,...upper,...lower.map((x,j)=>[x,ys[j]+(j===0?Math.min(0,(upper[6][1]-640)*.5):0)+
  (j>2?Math.max(0,6*smooth(-700,650,q)-3+9*smooth(1100,1580,q)):0),z])]
})
const path=linePatch(rows,true)
// Float a continuous lower door surface between the sill and belt. The
// independently measured stations previously created oscillating slopes.
const shoulder=cubic([[-960,907],[-805,882],[-690,865],[-430,851],[-85,848],[200,853],[440,869],[655,894],[810,912]])
const draw=cubic([[153,12],[192,.8],[237,-13],[305,-14],[413,-8],[523,-1],[586,1],[671,-4]])
export const arch=(z)=>z>0?[rearAxle,347,380,386]:[frontAxle,331,362,380]
// Soft rolled return on the two wheelhouse flanges. The flattening of the
// last few millimetres stops the side reflection from rolling into the tyre.
export function wheelDistance(z,y){
 const [a,b,h,r]=arch(z)
 return Math.hypot((z-a)/r,Math.max(0,y-b)/h)*r-r
}
export function flank(q,t){
 const p=path(q,t)
 if(t>5)p[2]=mix(p[2],path(q,6)[2],smooth(5,6,t))
 if(q>=frontAxle)p[2]=q
 const d=wheelDistance(p[2],p[1])
 if(q>-936&&q<803&&t>6){
   const blend=smooth(-936,-659,q)*smooth(803,535,q)*smooth(6,7.36,t)*smooth(12,11.02,t)
   p[0]=mix(p[0],shoulder(q)[0]+draw(p[1])[0],blend)
 }
 p[0]+=smooth(2,5.3,t)*smooth(-8,4,d)*(3.1*smooth(34,12,d)+.84*smooth(7,3,d))
 if(p[0]>924)p[0]=924+2*Math.tanh((p[0]-924)*.5)
 return p
}
// Construct a tangent field along the last cross section of the rear
// fender. The adjoining panels have independent parameterisation. Project
// their boundary slopes onto this plane to keep a reflected horizon intact.
export function joinQuarter(fn,at){
 const knots=new Map()
 return (u,v)=>{
   const p=fn(u,v)
   if(u<=.24)return p
   let data=knots.get(v)
   if(!data){
     const t=at(v),end=flank(rearJoint,t)
     const along=add(end,flank(rearJoint-1.6,t),-1)
     const across=add(flank(rearJoint,t+.003),flank(rearJoint,t-.003),-1)
     const n=normalize(cross(across,along))
     const q=fn(1,v)
     const diff=mult(add(q,fn(.999,v),-1),1000)
     const m=n[0]*diff[0]+n[1]*diff[1]+n[2]*diff[2]
     data=[add(end,q,-1),mult(n,m)]
     knots.set(v,data)
   }
   const k=smooth(.24,1,u)
   const f=smooth(0,.098,v)*smooth(1,.914,v)
   return add(add(p,data[0],k),data[1],(1-u)*k*f)
 }
}
export function flankZ(z){
 if(z>=frontAxle)return z
 let lo=frontJoint,hi=frontAxle
 for(let i=0;i<19;i++){const m=(lo+hi)*.5;if(path(m,6)[2]<z)lo=m;else hi=m}
 return (lo+hi)*.5
}
export function section(q,y){
 let a=0,b=12
 for(let i=0;i<17;i++){
   const k=(a+b)*.5
   if(path(q,k)[1]>y)a=k
   else b=k
 }
 return (a+b)*.5
}
export function point(z,y,s=1,off=0){
 const q=flankZ(z),t=section(q,y),p=flank(q,t)
 p[0]+=off
 return mirror(p,s)
}
export const sill=(q)=>flank(q,12)
export const belt=(q)=>flank(q,0)
export function archY(z){
 const [a,b,h,r]=arch(z)
 const q=(z-a)/r
 return Math.abs(q)>1.0001?0:b+h*Math.sqrt(Math.max(0,1-q*q))
}
