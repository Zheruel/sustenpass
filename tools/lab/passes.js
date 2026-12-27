// Whole-frame cost of each pass and of the pixels of each group. Use WHAT=frame:
// passes overlap on the chip, so costs of isolated passes do not add up.
{const o=susten.stage.optics,empty=new (o.compose.constructor)()
 for(const k of ['airLight','smoothAir','compose','integrate','bright','zones','develop']){let was;lab.variants['no '+k]={on(){was=o[k];o[k]=empty},off(){o[k]=was}}}
 const t=susten.stage,clouds=t.clouds.update,reflect=t.reflect,shadows=t.shadows
 lab.variants['no clouds']={on(){t.clouds.update=()=>{}},off(){delete t.clouds.update;if(t.clouds.update!==clouds)t.clouds.update=clouds}}
 lab.variants['no reflect']={on(){t.reflect=()=>{}},off(){t.reflect=reflect}}
 lab.variants['no shadows']={on(){t.shadows=()=>{}},off(){delete t.shadows;if(t.shadows!==shadows)t.shadows=shadows}}
 const kind=q=>{const d=q.userData,a=q.geometry?.attributes||{},m=[q.material].flat()[0];return d.land?'terrain':d.meadow?'meadow':a.driven||d.roadStyle!=null?'road':a.kind&&m?.fragmentShader?.includes('hubMap')?'car':a.shelter&&a.origin||a.iMood||m?.defines?.NEARBY?'trees':q.renderOrder===10?'sky':'rest'}
 // Same shapes and holes would need the real shader; a flat colour shows what the shader costs.
 const groups={};t.scene.traverse(q=>{if(q.isMesh)for(const m of [q.material].flat())if(m.isShaderMaterial)(groups[kind(q)]??=new Set()).add(m)})
 for(const k in groups){
  const l=[...groups[k]].map(m=>{const s=m.fragmentShader,i=s.search(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/),b=s.indexOf('{',i)+1;return [m,s,s.slice(0,b)+'gl_FragColor=vec4(.3,.3,.3,1.);if(gl_FragCoord.x>-1.)return;'+s.slice(b)]})
  lab.variants['flat '+k]={count:l.length,on(){for(const [m,,n] of l){m.fragmentShader=n;m.needsUpdate=true}},off(){for(const [m,s] of l){m.fragmentShader=s;m.needsUpdate=true}}}
  const h=lab.hide(q=>kind(q)===k);lab.variants['hide '+k]=h
 }
}
