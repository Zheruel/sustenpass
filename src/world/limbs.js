import * as T from 'three'

// Follow each large spray's centreline from tools/trees.py (cards).
// Geometry is shared by every tree of this species, including in shadows.
export function pineLimbs(g){
 const {position,uv,normal}=g.attributes,wood=[],ids=[]
 const sprays=new Uint16Array(position.count)
 const at=i=>new T.Vector3().fromBufferAttribute(position,i).multiplyScalar(2)
 for(let i=0;i<position.count&&normal.getW(i)<.375;){
  // The top grid has three columns and three or four longitudinal
  // samples. The side grid starts over at the first texture coordinate.
  const large=uv.getX(i+9)>uv.getX(i+6)
  const root=i+1
  const seed=(i*40503+7919)&65535
  sprays.fill(seed,i,i+(large?18:15))
  i+=large?18:15
  if(!large)continue
  const p=at(root),q=at(root+3),tip=at(root+6)
  if(p.y>.69)continue
  const t=tip.clone().sub(p).normalize(),side=new T.Vector3(-t.z,0,t.x).normalize()
  const first=position.count+wood.length
  for(const [ring,centre] of [p,q,tip].entries()){
   const radius=[.021,.013,.003][ring]
   for(let j=0;j<4;j++){
    const a=j*Math.PI/2,n=side.clone().multiplyScalar(Math.cos(a))
    n.y=Math.sin(a)
    const v=centre.clone().addScaledVector(n,radius)
    v.y=centre.y+n.y*radius*.17
    wood.push({seed,position:v.multiplyScalar(.5).toArray(),normal:[...n.toArray(),.5],
      along:[...t.toArray(),.45],uv:[j*.006,ring*.05],light:[.47,0,.26,0]})
    if(ring){
     const x=first+(ring-1)*4+j,y=first+(ring-1)*4+(j+1)%4
     ids.push(x,x+4,y,y,x+4,y+4)
    }
   }
  }
 }
 const limb=new Uint16Array(position.count+wood.length)
 limb.set(sprays)
 wood.forEach((v,i)=>limb[position.count+i]=v.seed)
 g.setAttribute('limb',new T.BufferAttribute(limb,1,true))
 if(!wood.length)return
 for(const [name,old] of Object.entries(g.attributes)){
  if(name==='limb')continue
  const w=old.itemSize,a=new T.BufferAttribute(new old.array.constructor((old.count+wood.length)*w),w,true)
  for(let i=0;i<old.count;i++)for(let j=0;j<w;j++)a.setComponent(i,j,old.getComponent(i,j))
  wood.forEach((v,i)=>v[name].forEach((value,j)=>a.setComponent(old.count+i,j,value)))
  g.setAttribute(name,a)
 }
 g.setIndex([...g.index.array,...ids])
}
