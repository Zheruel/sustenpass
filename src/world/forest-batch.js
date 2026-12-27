import {DynamicDrawUsage,InstancedBufferAttribute,InstancedBufferGeometry,Mesh} from 'three'

// All far stands share one quad and material. Keep the per-cell bounds for
// visibility, then submit only their visible instances to the main camera.
export function forestBatch(scene,tiles){
 const stands=tiles.filter(t=>t.forest)
 if(!stands.length)return
 const first=stands[0].full,g=new InstancedBufferGeometry()
 g.setIndex(first.geometry.index)
 const total=stands.reduce((n,t)=>n+t.full.geometry.instanceCount,0)
 const streams=[]
 for(const [name,a] of Object.entries(first.geometry.attributes)){
  if(!a.isInstancedBufferAttribute){g.setAttribute(name,a);continue}
  const dst=new InstancedBufferAttribute(new a.array.constructor(total*a.itemSize),a.itemSize,a.normalized)
  g.setAttribute(name,dst.setUsage(DynamicDrawUsage))
  streams.push([name,dst])
 }
 const mesh=new Mesh(g,first.material)
 mesh.renderOrder=first.renderOrder;mesh.frustumCulled=false;mesh.visible=false
 scene.add(mesh)
 let dirty=true
 return {
  select(tile,show){
   if(tile.selected!==show){tile.selected=show;dirty=true}
  },
  submit(){
   if(dirty){
    let n=0
    for(const t of stands){
     if(!t.selected)continue
     const src=t.full.geometry
     for(const [name,dst] of streams)dst.array.set(src.attributes[name].array,n*dst.itemSize)
     n+=src.instanceCount
    }
    g.instanceCount=n
    if(n)for(const [,dst] of streams){
     dst.clearUpdateRanges();dst.addUpdateRange(0,n*dst.itemSize);dst.needsUpdate=true
    }
    dirty=false
   }
   mesh.visible=g.instanceCount>0
  },
  restore(){mesh.visible=false}
 }
}
