// Quarter-width textures keep the full UV layout during the opening. The
// active road surface, collisions, instruments and all soil layers stay native.
export const upgrades='relief canopy frontages twigs twigsN rockN forest forestN crag cragT bark barkN asphaltN turf turfN herbs shrub shrubN wallN concreteN camper bays leaves crown'.split(' ')
export const divisor=name=>name==='relief'||name==='canopy'?5:4

export function refine(stage,queue,load){
 const state={done:0,failed:[],ready:null}
 let uploading=Promise.resolve()
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 async function next(){
  while(queue.length){
   // Reprioritize when a chapter jump puts the driver above the forest.
   const alpine=stage.camera.position.y>1630
   const priority=alpine?['rockN','crag','asphaltN']:['frontages','asphaltN','canopy']
   const choice=queue.findIndex(([k])=>priority.includes(k))
   const [[key,texture]]=queue.splice(Math.max(0,choice),1)
   try{
    const full=await load(key)
    // Uniforms and the daylight cache keep the same texture object. Give
    // the GPU at most one large replacement in any animation frame.
    uploading=uploading.catch(()=>{}).then(async()=>{
     // Yield to a pending terrain array mip rebuild, with a bounded
     // wait so a paused game can always finish loading.
     for(let i=0;i<3;i++){await frame();if(!stage.pageBatch)break}
     stage.pageBatch=true
     const old=texture.image
     texture.dispose();texture.image=full;texture.needsUpdate=true
     stage.renderer.initTexture(texture)
     stage.lastUpload=performance.now()
     old.close?.();state.done++
    })
    await uploading
   }catch{state.failed.push(key)}
  }
 }
 state.ready=Promise.all([next(),next(),next()])
 return state
}
