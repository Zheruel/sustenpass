// Follow chainage through hairpins. An average transfer time is in seconds.
// Include the exact endpoint, even for short sections and reverse driving.
export function routeWindow(road,s,direction,speed,transfer=0){
 const dir=direction*(speed<0?-1:1)
 const metres=Math.min(3000,Math.max(1250,Math.abs(speed)*(24+2*Math.min(15,transfer))))
 const end=Math.max(0,Math.min(road.end,s+dir*metres))
 const steps=Math.ceil(Math.abs(end-s)/96),points=[]
 for(let i=0;i<=steps;i++){
  const d=i===steps?end:s+dir*i*96
  const {x,z}=road.at(d)
  points.push({x,z,distance:Math.abs(d-s)})
 }
 return points
}

// Only predict the next row/column of the two finest atlas layers.
// Never evict a resident tile for a prediction.
export function nextTiles(points,speed){
 const {x,z}=points[0],distance=Math.min(480,Math.max(150,Math.abs(speed)*6))
 const cx=Math.round(x/256),cz=Math.round(z/256)
 for(const p of points){
  if(p.distance>distance)break
  const u=Math.round(p.x/256),v=Math.round(p.z/256)
  if(cx===u&&cz===v)continue
  const list=[]
  for(let i=u-2;i<u+2;i++)for(let j=v-2;j<v+2;j++){
   if(i>=cx-2&&i<cx+2&&j>=cz-2&&j<cz+2)continue
   list.push({key:(i+64)*256+j+64,d:(i+.5-p.x/256)**2+(j+.5-p.z/256)**2})
  }
  return list.sort((a,b)=>a.d-b.d).slice(0,2).flatMap(({key})=>[key,key+1048576])
 }
 return []
}
