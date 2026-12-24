import {ALLOY,sides,tau} from '../model.js'
import {clamp,smooth,mix} from '../route.js'

const satin=[.158,.165,.188]
const crown=130
// The same cut sections drive the forging and its moving silhouette.
// Radius, opening and outer half-width are all in mm in the wheel plane.
export function spokeProfile(r){
 const root=[
  [44,0,29],[50,0,29.3],[54,0,28.2],[56,0,26.8],[58,0,25.4],
  [59.3,0,24.5],[60.1,0,24],[60.9,0,23.5],[62,0,22.9],[63.2,0,22.3],
  [65,0,21.6],[69,0,20.55],[76,0,19.65],[87,0,19.1],[99,0,18.55],
  [107,0,18.6],[110,0,18.73],[111.4,0,18.81],[112.2,0,18.87],
  [113,0,18.97],[114,0,19.12],[118,0,19.56],[122,0,20.16],[126,0,21.03],
  [128,0,21.67],[129.3,0,22.17],[crown,0,22.45],[130.24,4.2,22.55],[131.2,6.55,22.88],
  [132.65,8.35,23.42],[134.7,10.05,24.21],[139.7,12.67,26.06]
 ]
 for(const u of [.079,.17,.29,.45,.62,.75,.86,.92,.95,.97,.986,1]){
    const radius=mix(139.7,r+.36,u)
    const centre=mix(19.37,.309017*r,u)+.9*Math.sin(Math.PI*u)
    const width=6.7+.55*Math.sin(u*Math.PI)+1.55*u**6+4.4*u**31
    root.push([radius,centre-width,centre+width])
 }
 return root
}
export function spokeDepth(radius,r,w,cap){
 const f=clamp((radius-44)/(r-44),0,1)
 return mix(cap-19,w-7.6,f*(1.85-.85*f))+7*Math.sin(Math.PI*f)
}

export function forging(body,s,w,r,cap){
 const rings=spokeProfile(r),end=rings.length-1,split=rings.findIndex(a=>a[0]===crown)
 const rows=rings.map(([radius,inside,outside],j)=>{
   const height=spokeDepth(radius,r,w,cap)
   const gap=outside-inside,blend=smooth(116,crown,radius)
   const land=10.65-.035*(radius-60)
   const seat=[0,land-4,land-2.9,land-1.6,land-.78,land,land+.84,land+1.6,
               land+2.52,mix(land+2.52,outside-2.7,.5),outside-2.7]
   const leg=[0,.63,1.52,2.77,gap*.36,gap*.47,gap*.55,gap*.63,gap*.71,gap-.218*gap,gap-2.7]
   const top=seat.map((z,i)=>mix(z,leg[i]+inside,blend)).concat([outside-1.53,outside-.63,outside])
   const depth=z=>{
     // Four radiused internal corners and a generous roll at the bottom
     // of the milled pocket. Leave a flat web before the two arms part.
     const a=Math.abs(radius-86.5)-22.6,b=z-land+3.45
     const pocket=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b))-3.45
     const recess=5.1*smooth(.42,-1.47,pocket)+.72*smooth(-.76,-3.15,pocket)
     const distance=Math.min(outside-z,Math.hypot(Math.max(0,crown-radius),Math.max(0,z-inside)))
     const bevel=1.84*Math.pow(clamp(1-distance/2.63,0,1),2.65)
     return height-recess-bevel-.43*((z-inside)/gap-.47)**2
   }
   const back=height-mix(37.4,26.2,smooth(103,149,radius))
   return {radius,inside,outside,top,depth,back}
 })
 for(let i=0;i<5;i++)for(const d of sides){
    const t=i*tau/5,co=Math.cos(t),si=Math.sin(t)
    const at=(row,z,x)=>{
       const y=Math.sqrt(row.radius**2-z*z)
       return [s*x,y*co-d*z*si,y*si+d*z*co]
    }
    const n=rows[0].top.length-1
    body.patch(ALLOY,satin,end,n,(u,v)=>{
       const row=rows[Math.round(u*end)],z=row.top[Math.round(n*v)]
       return at(row,z,row.depth(z))
    })
    for(const dir of sides){
       const start=dir===1?0:split
       body.patch(ALLOY,satin,end-start,5,(u,v)=>{
         const row=rows[start+Math.round(u*(end-start))]
         const z=dir>0?row.outside:row.inside,h=row.depth(z)
         const [inset,x]=[[0,h],[.57,h-1.87],[.93,h-6.1],[1.68,row.back+4.4],[.76,row.back+1.5],[-1.4,row.back]][Math.round(v*5)]
         return at(row,Math.max(0,z+dir*inset),x)
       })
    }
    body.patch(ALLOY,satin,end,2,(u,v)=>{
       const j=Math.round(u*end),row=rows[j]
       return at(row,mix(j<split?0:row.inside+1.4,row.outside-1.4,v),row.back)
    })
 }
}
