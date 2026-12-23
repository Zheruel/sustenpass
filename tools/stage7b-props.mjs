import {test,sleep} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const [name='after',...args]=process.argv.slice(2)
const dir='reports/stage7b/'+name
mkdirSync(dir,{recursive:true})
const houses={apron:[11013,1,1.52,5,8,1.51],park:[15996,1,1.71,5,9.3,1.34],trailer:[359,1,1.62,4,8.2,1.05],auto:[327,1,1.56,4.6,7.8,1.1],church:[524,-1,5,17,39,11],bike:[393,1,1.25,2.1,5.7,.74],farm:[339,-1,2.1,3.8,11,4.2],white:[384,1,1.58,4.7,13,2.56],inn:[500,1,1.82,5,17,3.6],hotel:[11017,1,4,22,40,8],store:[10986,1,1.66,6,18,3],hospice:[16033,1,4,12,27,9.3],square:[436,-1,1.64,4,8.8,1.1],meadow:[841,1,.65,3,7,.21]}
const models={bus:[291,10.6,2.11],busShade:[2600,10.6,2.11],ploughShade:[2849,9,2.44],rider:[875,2.27,1.24],cow:[852,3.08,1.09],plough:[15879,9,2.44]}
const states=args.length?args:[241,300,340,400,445,500,550,840,1700,4300,8600,10602,10942,10985,11020,14592,15436,15705,15960,16059,'16450r','16433r',...Object.keys(houses).slice(6),...Object.keys(models)]
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await page.evaluate(async use=>{
   susten.freeze=true;document.querySelector('#overlay').hidden=true
   if(use)window.props=new (await import('/src/encounters.js')).Models(susten.stage)
 },states.some(a=>models[a]))
 for(const a of states){
   await page.evaluate(({s,detail,model,kind,dir})=>{
     const g=susten,{road,stage,c}=g,cam=stage.camera
     window.props?.hide()
     g.mode=0;g.pilotOn=true;g.jump(detail||model?s-21:s-6*dir,dir,detail||model?0:Math.min(25,g.pilot.up.speed[s]*.85))
     if(detail||model){
       g.frame(.016)
       let eye,target
       if(detail){
        const [,side,height,offset,l,aim]=detail
        eye=road.position(s-offset,side*(kind==='meadow'?3.55:1.55),height);target=road.position(s,l*side,aim)
       }else{
        const [,d,y]=model
        const set=props.get(kind.replace("Shade","")),p=road.position(s,1.33)
        props.place(set,p.x,p.y+.006,p.z,p.h,p.grade,p.bank)
        props.material.uniforms.glow.value=.95
        eye=road.position(s+d*.723,1.33-d*.691,y)
        target=road.position(s,1.33,kind==='rider'?.88:kind==='cow'?.79:1.41)
       }
       cam.position.copy(eye);cam.lookAt(target.x,target.y,target.z)
       cam.fov=model?53:62;cam.updateProjectionMatrix()
       for(let j=0;j<12;j++)stage.render(c,.016)
     }else for(let j=0;j<16;j++)g.simulate(2)
   },{s:houses[a]?.[0]??models[a]?.[0]??parseInt(a),detail:houses[a],model:models[a],kind:a,dir:String(a).endsWith('r')?-1:1})
   await sleep(55)
   await page.screenshot({path:dir+'/'+a+'.jpg',quality:96})
 }
 console.log(name,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

