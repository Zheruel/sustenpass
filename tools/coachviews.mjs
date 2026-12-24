import {test} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'

const [revision='detail',...selected]=process.argv.slice(2)
const dir='reports/comparisons/'+revision
mkdirSync(dir,{recursive:true})
const cameras={
 // Estimated camera poses from the reference photos. Preserve the angle
 // of view on the short side so the centre crops line up at any resolution.
 photoFront:[[-.012,.942,-8.785],[0,.64,-2.14],12.457],
 photoTail:[[.002,.903,10.225],[-.001,.672,2.1],10.25],
 photoSide:[[-6.698,.449,.019],[-.001,.667,-.05],28.042],
 photoLeft:[[-1.902,1.235,4.356],[-.344,.654,1.773],27.394],
 projector:[[.80,.724,-3.15],[.699,.681,-1.78],13],
 frontReflector:[[-1.408,.938,-2.62],[-.709,.659,-1.78],22],
 doorMirror:[[-1.28,1.05,.48],[-.789,.899,-.447],26],
 mirrorShell:[[-1.57,1.074,-1.16],[-.891,.888,-.396],19],
 // Matched distance and focal length for the 20" and 21" PCCB assemblies.
 frontPCCB:[[-2.8,.371,-1.296],[-.8005,.329,-1.296],24],
 rearPCCB:[[-2.776,.389,1.161],[-.7765,.347,1.161],24],
 caliper:[[-1.85,.478,-1.04],[-.84,.336,-1.24],24],
 rear:[[0,.88,8.35],[0,.66,1.56],13.9],
 diffuser:[[-1.58,.432,3.96],[-.29,.34,2.08],18.8],
 exhaust:[[0,.32,4.7],[.02,.23,2.13],17],
 rearHigh:[[0,4.7,6.6],[0,.63,1.23],23],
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
 await page.evaluate(async({s,dir,speed})=>{
   const g=window.susten
   g.freeze=true;g.car.keep=true;g.mode=0;g.jump(s,dir,speed,.71*dir)
   g.pilotOn=false;g.stage.fit.hold=true;g.stage.renderer.setSize(1920,1080,false)
   await g.stage.ortho.ready()
   for(let i=0;i<24;i++)g.frame(.016)
   for(const id of ['overlay','title','load'])document.getElementById(id).style.display='none'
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
       // Empty temporal history from the previous view and let auto-exposure settle.
       for(let i=0;i<16;i++)s.render(g.c,.016)
       return {jpg:renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1],err:renderer.getContext().getError()}
    },{eye,aim,fov})
    if(err)throw Error('WebGL '+err)
    writeFileSync(dir+'/render-'+name+'.jpg',Buffer.from(jpg,'base64'))
 }
 console.log('Close-ups ready',dir)
 if(errors.length)throw Error(errors.join('\n'))
},{warm:100,url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

