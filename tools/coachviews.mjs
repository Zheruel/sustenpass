import {test} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'

const [revision='detail',...selected]=process.argv.slice(2)
const dir='reports/comparisons/'+revision
mkdirSync(dir,{recursive:true})
const cameras={
 optical:[[1.308,1.235,-2.631],[.712,.671,-1.785],22],
 eyes:[[.72,.69,-3.39],[.702,.666,-1.748],14],
 fender:[[2.83,1.15,-3.8],[.519,.574,-1.69],24],
 grille:[[-.54,.456,-4.051],[0,.292,-2.21],27],
 hood:[[.2,1.79,-3.65],[.01,.578,-1.88],29],
 frontWheel:[[2.441,.705,-1.087],[.797,.366,-1.26],34],
 rearWheel:[[-2.556,.51,1.737],[-.784,.361,1.16],28],
 handle:[[-1.88,.958,.726],[-.773,.72,.258],22],
 deck:[[-1.596,1.16,3.456],[-.461,.758,1.975],29],
 reflector:[[-1.613,.755,2.833],[-.66,.657,1.912],25],
 wing:[[-.922,1.852,3.127],[0,1.042,1.79],35],
 fences:[[.258,.436,3.864],[0,.357,2.071],34],
 mirror:[[-1.735,1.061,-.092],[-.884,.939,-.498],27],
 wind:[[.237,1.513,-2.283],[0,1.047,-.306],31],
 shadow:[[-3.709,1.809,5.08],[0,.65,.311],28],
 road:[[-2.65,.819,-5.51],[0,.72,-.371],30],
 orbit:[[-3.63,1.379,3.836],[0,.64,-.16],32],
 plan:[[.8,5.364,-.4],[0,.618,.074],62]
}
await test(async(page,errors)=>{
 await page.evaluate(({s,dir,speed})=>{
   const g=window.susten
   g.freeze=true;g.mode=0;g.jump(s,dir,speed,.71*dir)
   g.pilotOn=false;g.frame(.016)
   document.getElementById('overlay').style.display='none'
   const m=[]
   g.car.root.traverse(o=>{
     const a=o.geometry?.attributes.ambient
     if(a)m.push([o.name,a.count,a.array[0],a.array[103]])
   })
   console.log(JSON.stringify(m))
 },{s:+(process.env.S||837),dir:+(process.env.D||1),speed:+(process.env.V||0)})
 for(const name of selected.length?selected:Object.keys(cameras)){
    const [eye,aim,fov]=cameras[name]
    const {jpg,err}=await page.evaluate(({eye,aim,fov})=>{
       const g=window.susten,{stage:s}=g,{camera:c,scene,renderer}=s,base=g.car.root.children[0]
       const p=a=>base.localToWorld(c.position.clone().fromArray(a))
       base.updateMatrixWorld(true)
       c.position.copy(p(eye))
       c.up.set(0,1,0).applyQuaternion(base.getWorldQuaternion(c.quaternion.clone()))
       c.lookAt(p(aim));c.fov=fov;c.near=Math.max(.148,c.position.distanceTo(p(aim))*.13)
       c.far=24000;c.aspect=16/9;c.updateProjectionMatrix()
       s.render(g.c,.016)
       return {jpg:renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1],err:renderer.getContext().getError()}
    },{eye,aim,fov})
    if(err)throw Error('WebGL '+err)
    writeFileSync(dir+'/render-'+name+'.jpg',Buffer.from(jpg,'base64'))
 }
 console.log('Close-ups ready',dir)
},{warm:100,url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

