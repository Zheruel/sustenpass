// Cut a rectangular opening through a triangulated survey wall. Work in
// the measured plane, retaining each triangle's depth and winding. The
// window jambs cover the centimetres of variation between adjacent faces.
export function aperture(section,center,base,width,height){
 const [x,z,a]=section,c=Math.cos(a),s=Math.sin(a)
 const along=([u,,v])=>(u-x)*c+(v-z)*s-center
 const above=p=>p[1]-base
 const depth=([u,,v])=>(v-z)*c-(u-x)*s
 const half=width*.5
 return {depth,along,above,half,height}
}

// Split into the outside strip and the piece still to clip.
function split(poly,dist){
 const inside=[],outside=[]
 let a=poly[poly.length-1],da=dist(a)
 for(const b of poly){
  const db=dist(b)
  if(da*db<0){
   const t=da/(da-db)
   const hit=a.map((u,j)=>u+(b[j]-u)*t)
   inside.push(hit);outside.push(hit)
  }
  if(db>=0)inside.push(b)
  if(db<=0)outside.push(b)
  a=b;da=db
 }
 return [inside,outside]
}

export function pierce(triangle,openings){
 let pieces=[triangle]
 for(const {depth,along,above,half,height} of openings){
  if(triangle.some(p=>Math.abs(depth(p))>.088))continue
  if(triangle.every(p=>along(p)<-half)||triangle.every(p=>along(p)>half)||
     triangle.every(p=>above(p)<0)||triangle.every(p=>above(p)>height))continue
  const planes=[p=>half+along(p),p=>half-along(p),above,p=>height-above(p)]
  const next=[]
  for(let poly of pieces){
   if(planes.some(plane=>poly.every(p=>plane(p)<=0))){next.push(poly);continue}
   for(const plane of planes){
    const [inside,outside]=split(poly,plane)
    if(outside.length>=3)next.push(outside)
    if(inside.length<3)break
    poly=inside
   }
  }
  pieces=next
 }
 const result=[]
 for(const piece of pieces)for(let k=2;k<piece.length;k++)result.push([piece[0],piece[k-1],piece[k]])
 return result
}
