import {test} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const root='reports/stage7b/'+(process.argv[2]||'after')
mkdirSync(root,{recursive:true})
const poses={
 liner:[839,[-1.42,.215,-.73],[-.65,.314,-1.34],51,-.55],
 tray:[839,[.67,.048,-2.74],[.33,.115,-1.96],51,-.55],
 cliff:[16695,[-2,.87,3.8],[-5.66,1.3,1],54],
 alpine:[11366,[.43,1.06,5.2],[0,.6,-6.2],48],
 asphalt:[248,[.35,.72,-2.61],[.23,.17,-6.75],54],
 blocks:[2849,[-2,1.12,-.2],[-5.63,1.01,-5.45],52],
 rail:[8508,[1,1.05,1.76],[2.65,.53,-4.1],49],
 meadow:[232,[-6.9,3.54,4.7],[-5.65,.24,-3],51],
 grass:[247,[-5.9,2.1,2.9],[-6,.1,-1.1],52],
 sign:[259,[1.34,1.73,-.6],[3.32,1.84,5.9],29],
 rock:[16638,[-2.8,1.44,2.7],[-6.28,1.48,-1],52],
 crest:[16685,[-1.85,1.09,2.6],[-5.5,2.4,-5],52],
 snow:[15708,[-2.24,1.15,2.65],[-5.8,1.18,-1],52],
 wall:[14798,[-3,.82,1.5],[-5.12,.56,-1.3],53],
 lock:[839,[-1.86,.137,-2.81],[-.44,.372,-1.46],52,-.55],
 arch:[839,[1.95,.265,-1.975],[.77,.379,-1.28],48,.55],
 splitter:[839,[.26,.041,-3.22],[.06,.159,-2.13],49,.55],
 blue:[241,[-4.7,1.37,3.23],[0,.65,.1],32],
 shade:[2849,[3.64,1.34,-3.53],[0,.65,.1],32],
 pass:[15705,[-5.34,1.42,2.21],[0,.62,.05],34],
 sun:[837,[5.56,1.45,-1.34],[0,.66,0],33]
}
await test(async page=>{
 for(const name of process.argv.length>3?process.argv.slice(3):Object.keys(poses)){
 const jpg=await page.evaluate(([s,eye,aim,fov,steer=0])=>{
  const g=susten
  g.freeze=true;g.mode=0;g.pilotOn=false;g.jump(s,1,0,1.43);g.frame(.016)
  g.car.update({...g.c,steer},0)
  const {camera:c,renderer}=g.stage,base=g.car.root.children[0]
  base.updateWorldMatrix(true,true)
  const point=a=>base.localToWorld(c.position.clone().fromArray(a))
  c.position.copy(point(eye));c.up.set(0,1,0).applyQuaternion(base.getWorldQuaternion(c.quaternion.clone()))
  c.lookAt(point(aim));c.fov=fov;c.near=.063;c.updateProjectionMatrix()
  for(let i=0;i<5;i++)g.stage.render(g.c,.016)
  if(renderer.getContext().getError())throw Error('WebGL')
  return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
 },poses[name])
 writeFileSync(root+'/'+name+'.jpg',Buffer.from(jpg,'base64'))
 }
},{url:process.env.CAR_URL})
