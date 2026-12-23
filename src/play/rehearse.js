/** One of everything in the first picture, behind the title: a mesh for each
 * material, wherever it is and whether it shows now or not. Otherwise the
 * chip compiles while somebody is already driving. */
export function rehearse(stage){
  let was=[]
  const put=(o,k,v)=>{if(o[k]!==v){was.push([o,k,o[k]]);o[k]=v}}
  ;(stage.warm||=[]).push(on=>{
    if(!on){for(const [o,k,v] of was.reverse())o[k]=v;was=[];return}
    const seen=new Set()
    stage.scene.traverse(o=>{
      if(!o.isMesh||!o.geometry)return
      const all=[].concat(o.material);if(all.every(m=>!m||seen.has(m)))return
      for(const m of all){seen.add(m);if(m)put(m,'visible',true)}
      put(o,'frustumCulled',false);if(o.isInstancedMesh&&!o.count)put(o,'count',1)
      for(let q=o;q;q=q.parent)put(q,'visible',true)
    })
  })
}
