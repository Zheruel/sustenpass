import * as T from 'three'
import {Kit,festive,wood,metal,ZINC} from './kit.js'

// Where a rail or a wall is missing since the last visit, the road crew has
// put up trestles with a red and white board, as everywhere in the Alps.
const RED=[.62,.035,.03],WHITE=[.80,.79,.76],LONG=1.9
function trestle(at){
 const k=new Kit(at)
 for(let i=0;i<8;i++)k.box((i&1?WHITE:RED),.035,.18,LONG/8,0,.90,(i-3.5)*LONG/8)
 for(const z of [-.72,.72])for(const x of [-1,1])k.link(wood([.52,.40,.26]),[x*.27,0,z],[x*.02,.96,z],.021,.021,5)
 for(const z of [-.72,.72])k.plank([.52,.40,.26],.40,.05,.03,0,.34,z)
 k.box([.75,.47,.05],.07,.10,.10,0,1.05,LONG/2-.15);k.tube(metal(ZINC),.012,.10,0,1.0,LONG/2-.15,0,0,0)
 return k.geometry()
}
let shape=null
export function closure(stage,side,from,to){
 const {road,world}=stage,{material,at}=festive(stage),meshes=[],marks=[],p={},n=Math.max(1,Math.round((to-from)/(LONG+.35)))
 shape||=trestle(at)
 for(let i=0;i<n;i++){
  const s=from+(to-from)*(i+.5)/n,q=road.at(s,p),l=side*(q.width+.42),x=q.x-q.sn*l,z=q.z+q.c*l,h=world.height(x,z),y=h>-1e3&&Math.abs(h-q.y)<.6?h:q.y+q.bank*l
  const m=new T.Mesh(shape,material);m.position.set(x,y,z);m.rotation.y=Math.atan2(-q.c,-q.sn)+(Math.sin(s*7.7)*.06);m.layers.enable(1);m.updateMatrixWorld(true);stage.scene.add(m);meshes.push(m)
  marks.push(Object.assign(world.mark(x,z,.3,'post',1),{mesh:m,s,y,loose:true}))
 }
 return {remove(){for(const m of meshes)stage.scene.remove(m);for(const m of marks){m.gone=true;m.r=-9}}}
}
