import {test,sleep} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const [name='after',...selected]=process.argv.slice(2),dir='reports/stage5/'+name
mkdirSync(dir,{recursive:true})
const shots={
 fit2:[[10.95,1.15,.42],[0,1.393,0],16.15,10985],
 fit3:[[0,.644,-9.6],[0,.68,-.3],10.75],
 fit20:[[-6.3,1.026,-11.86],[0,1.173,-.49],13.36,15960],
 fit26:[[-2.71,1.447,6.57],[0,.6,.15],23.16,10985],
 fit65:[[1.028,.867,-2.14],[.709,.667,-1.785],35],
 profile:[[7.81,.879,.72],[0,.71,0],22,10985],photo:[[.05,1.34,-5.7],[0,.718,-.2],27],detail:[[-2.25,.78,-1.96],[-.81,.4,-1.29],29],front:[[0,.87,-8],[0,.65,0],16],side:[[7.94,.885,0],[0,.69,0],21.6,10985],rear:[[0,.96,8],[0,.69,0],16],
 sun:[[-3.88,1.22,-5.7],[0,.66,-.2],27],snow:[[-3.88,1.22,-5.7],[0,.66,-.2],27,15960],tail:[[-4,1.24,5.7],[0,.69,.19],27],
 door:[[-2.65,.78,1.67],[-.81,.61,.08],26],low:[[-2.42,.156,-3.38],[0,.43,-1.62],27],bonnet:[[.31,1.214,-3.22],[0,.799,-1.061],27],
 lamp:[[1.308,1.235,-2.631],[.712,.671,-1.785],22],light:[[-1.613,.755,2.833],[-.66,.657,1.912],25],tyre:[[-1.69,.251,.512],[-.811,.254,1.143],26],
 tunnel:[[-2.4,.84,4.81],[0,.72,.26],33,16205],park:[[15984,3.8,1.52],[15992,10,1],61,15984],walk:[[375,2,1.07],[391,4.8,.46],57,375],square:[[432,-2,1.41],[436,-8.8,.82],62,432],
 rider:[[877,0,1.35],[875,1.33,.87],53,875],cow:[[854.5,-.87,1.15],[852,1.33,.84],53,852],
 cabin:[0,null,null,840],dark:[0,null,null,16205],village:[0,null,null,399],summit:[0,null,null,15960]
}
for(const v of [0,5,12,25,50,100])shots['wheel'+v]=[[-2.34,.545,-1.1],[-.79,.356,-1.296],32,840,v]
for(const d of [45,90,120,180,270,359])for(const side of [-1,1])shots[(side<0?'right':'left')+d]=[side*d]
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.evaluate(async use=>{
   susten.freeze=true;document.querySelector('#overlay').hidden=true
   if(use)window.props=new (await import('/src/encounters.js')).Models(susten.stage)
 },!process.env.CAR_URL)
 for(const id of selected.length?selected:Object.keys(shots)){
   const [eye,aim,fov,s=840,v=0]=shots[id]
   const jpg=await page.evaluate(({eye,aim,fov,s,v,id})=>{
     const g=susten,{road,stage,c}=g,cam=stage.camera,cab=typeof eye==='number',outside=['park','walk','square','cow','rider'].includes(id)
     window.props?.hide()
     g.mode=cab?2:0;g.pilotOn=false;g.jump(outside?s-24:s,1,cab?16:v/3.6,.72)
     if(cab){
      let lo=0,hi=.56
      for(let j=0;j<20;j++){
        const a=(lo+hi)*.5,t=Math.min(1,Math.max(0,(a-.025)/.405))
        if(a*(14.2-3*t*t*(3-2*t))<Math.abs(eye)*Math.PI/180)lo=a;else hi=a
      }
      c.steer=-Math.sign(eye)*(Math.abs(eye)===359?.56:lo)
     }
     for(let j=0;j<4;j++)g.frame(.016)
     if(!cab){
       const base=g.car.root.children[0]
       base.updateMatrixWorld(true)
       const p=a=>outside?road.position(...a):base.localToWorld(cam.position.clone().fromArray(a))
       if(id==='cow'||id==='rider'){
        const set=props.get(id),q=road.position(s,1.33)
        set.legs?.forEach((m,j)=>m.rotation.x=j?.162:-.162)
        props.place(set,q.x,q.y+.005,q.z,q.h,q.grade,q.bank)
       }
       cam.position.copy(p(eye));cam.up.set(0,1,0)
       if(!outside)cam.up.applyQuaternion(base.getWorldQuaternion(cam.quaternion.clone()))
       const target=p(aim);cam.lookAt(target.x,target.y,target.z);cam.fov=fov;cam.near=.085;cam.updateProjectionMatrix()
     }
     for(let j=0;j<10;j++)stage.render(c,.016)
     if(stage.renderer.getContext().getError())throw Error('GL error')
     return stage.renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1]
   },{eye,aim,fov,s,v,id})
   writeFileSync(dir+'/'+id+'.jpg',Buffer.from(jpg,'base64'))
 }
 console.log(name,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

