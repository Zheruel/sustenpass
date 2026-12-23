import {readFileSync} from 'node:fs'
import {uncrate} from '../src/coach/packed.js'
import * as T from 'three'
for(const file of process.argv.slice(2)){
 const buf=readFileSync(file),g=uncrate(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length))('body')
 const pos=g.attributes.position
 const mk=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 const keep=[],v=new T.Vector3(),out=new T.Vector3(),dir=new T.Vector3(1,0,0)
 for(let i=0;i<g.index.count;i+=3){
  const k=g.index.getX(i)
  if(g.attributes.kind.getX(k)!==1)continue
  if(pos.getX(k)>-.74||Math.abs(pos.getZ(k))>.8)continue
  keep.push(k,g.index.getX(i+1),g.index.getX(i+2))
 }
 g.setIndex(keep)
 console.log(file)
 for(const y of [.336,.397,.448,.5,.55]){
   const angles=[]
   for(let z=-.575;z<=.225;z+=.005){
    const hit=new T.Raycaster(v.set(-1.51,y,z),dir).intersectObject(mk)[0]
    if(!hit)throw Error('Hole at '+z)
    out.copy(dir).reflect(hit.normal.normalize())
    angles.push(Math.asin(out.y)*180/Math.PI)
   }
   const q=angles.map((x,i)=>Math.abs(x-.5*(angles[i-4]+angles[i+4]))).slice(4,-4)
   console.log(y,'m, reflected elevation span', (Math.max(...angles)-Math.min(...angles)).toFixed(2),'degrees, rms local deviation over 40 mm',Math.sqrt(q.reduce((s,x)=>s+x*x,0)/q.length).toFixed(4))
 }
}

