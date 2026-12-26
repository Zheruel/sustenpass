import {BufferAttribute} from 'three'

// The outer survey uses much longer edges than the navigable valley.
// Reconstruct the curvature between surveyed heights and normals with a
// cubic Hermite midpoint. Only split edges with two neighbours, so the
// perimeter still fits the next tile and all lower detail levels exactly.
export function refineRidge(g){
 const index=g.index.array,p=g.attributes.position.array,n=g.attributes.normal.array
 const first=p.length/3,edges=new Map(),add=[]
 function candidate(a,b){
  const i=a*3,j=b*3
  if(Math.min(p[i+1],p[j+1])<2150)return
  // Opposing normals pick out crests and deeply folded gullies.
  if(n[i]*n[j]+n[i+1]*n[j+1]+n[i+2]*n[j+2]>12600)return
  const dx=p[j]-p[i],dz=p[j+2]-p[i+2],span=dx*dx+dz*dz
  if(span<256)return
  const key=Math.min(a,b)*65536+Math.max(a,b)
  if(!edges.has(key)){edges.set(key,-1);return}
  const slope=k=>-(dx*n[k]+dz*n[k+2])/Math.max(46,n[k+1])
  const correction=(slope(i)-slope(j))*.125
  if(Math.abs(correction)<2.1)return
  const limit=Math.min(5,.082*Math.sqrt(span))
  edges.set(key,first+add.length)
  add.push([a,b,Math.max(-limit,Math.min(limit,correction))])
 }
 for(let k=0;k<index.length;k+=3){
  const a=index[k],b=index[k+1],c=index[k+2]
  candidate(a,b);candidate(b,c);candidate(c,a)
 }
 if(!add.length)return 0
 for(const [name,attr] of Object.entries(g.attributes)){
  const {itemSize:w,array,normalized}=attr,out=new array.constructor((first+add.length)*w)
  out.set(array)
  for(let i=0;i<add.length;i++){
   const [a,b,rise]=add[i],k=(first+i)*w
   for(let j=0;j<w;j++)out[k+j]=(array[a*w+j]+array[b*w+j])*.5
   if(name==='position')out[k+1]+=rise
   if(name==='normal'){
    const scale=127/Math.max(1,Math.hypot(out[k],out[k+1],out[k+2]))
    for(let j=0;j<3;j++)out[k+j]=Math.round(out[k+j]*scale)
   }
  }
  g.setAttribute(name,new BufferAttribute(out,w,normalized))
 }
 const mid=(a,b)=>edges.get(Math.min(a,b)*65536+Math.max(a,b))??-1
 const triangles=[]
 function split(a,b,c,x,y,z){
  // Rotate until the first split edge has an unsplit predecessor.
  if(x<0&&y<0&&z<0)triangles.push(a,b,c)
  else if(x>=0&&y>=0&&z>=0)triangles.push(a,x,z,x,b,y,z,y,c,x,y,z)
  else if(x<0||z>=0)split(b,c,a,y,z,x)
  else if(y>=0)triangles.push(a,x,c,x,b,y,x,y,c)
  else triangles.push(a,x,c,x,b,c)
 }
 for(let k=0;k<index.length;k+=3){
  const a=index[k],b=index[k+1],c=index[k+2]
  split(a,b,c,mid(a,b),mid(b,c),mid(c,a))
 }
 g.setIndex(triangles)
 return add.length
}
