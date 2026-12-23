// Fixed views of the world, for before and after.
// node tools/world.mjs out [name|station,view,dir|@station,lateral,height,yaw,pitch,fov] ...
import {test,sleep} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const [out='after',...args]=process.argv.slice(2)
const dir=process.env.DIR||'reports/v2-world/'+out
mkdirSync(dir,{recursive:true})
const MOOD=process.env.MOOD||''
const HOLD=+(process.env.HOLD||16)
/** Chase camera up and down the road, then places a player looks at closely.
 * @ is a free camera: station, lateral, height, yaw from the road, pitch, lens. */
export const VIEWS={
 'gadmen':'300,0,1','village':'620,0,1','forest':'1500,0,1','bends':'2600,0,1','cut':'3480,0,1','bridge':'5200,0,1','bridge2':'4355,0,-1',
 'climb':'6500,0,1','saageli':'7426,0,1','wall':'8600,0,1','slope':'9800,0,1','stream':'10602,0,1','hotel':'10942,0,1','glacier':'11500,0,1',
 'tunnels':'12500,0,1','hairpin':'13500,0,1','snow':'14592,0,1','upper':'15436,0,1','summit':'15960,0,1',
 'down1':'15300,0,-1','down2':'12700,0,-1','down3':'9200,0,-1','down4':'6000,0,-1','down5':'2300,0,-1','down6':'800,0,-1',
 'x-meadow':'@760,-9,1.3,-25,-6,55','x-above':'@860,-14,6,-60,-28,55','x-tree':'@346,9,1.7,60,8,50','x-tree2':'@1420,-9,1.7,-40,9,55','x-birch':'@1880,-1,1.6,-35,8,45','x-slope':'@2300,2,3,80,14,45','x-face':'@9800,3,4,-70,12,40',
 'x-cut':'@3480,0,1.4,60,8,55','x-snowwall':'@14592,0,1.4,-60,2,55','x-road':'@6500,0,1.1,0,-18,50','x-view':'@13500,4,6,150,-4,50','x-far':'@11500,0,5,20,8,30','x-pin':'@13480,0,6,0,-28,60','x-melt':'@14120,0,1.6,0,-9,55','x-pass':'@16020,-1.5,1.6,-35,0,40','x-cow':'^700,-46,1.9,-60,-6,34','x-gate':'@205,0,1.7,0,5,60','x-crowd':'@16012,-1,1.65,-75,0,38','x-air':'@330,-1,1.7,-25,16,60','x-fire':'@16005,-1,1.7,-25,0,50','x-fest':'@300,0,1.6,0,2,55','x-fest2':'@462,2,1.6,-60,0,50','x-top':'@15925,0,1.7,0,2,60','x-top2':'@16005,-2,1.7,-60,0,55','x-herd':'@700,-30,1.8,-50,-3,45','x-sky':'@560,0,1.7,20,14,50','x-town':'@420,0,1.8,0,-3,60'
}
await test(async(page,errors)=>{
 await page.evaluate(()=>{const g=susten;g.freeze=true;document.querySelector('#overlay').hidden=true;document.querySelector('#title').hidden=true;document.querySelector('#load').style.display='none';g.stage.fit.hold=true;g.stage.economy?.(0);g.game.awake?.(true);g.game.life&&(g.game.life.wait=1e9);g.stage.renderer.setSize(1920,1080,false)})
 // RUN='stage.optics.u.wide.value=0' changes something first.
 if(process.env.RUN)await page.evaluate(code=>new Function('stage','g',code)(susten.stage,susten),process.env.RUN)
 for(const a of args.length?args:Object.keys(VIEWS)){
  if(!VIEWS[a]&&!/^[@~^]?\d/.test(a))throw Error('No view called '+a)
  const v=VIEWS[a]||a,name=VIEWS[a]?a:a.replace(/[@,]/g,'_')
  await page.evaluate(async({v,HOLD,MOOD})=>{
   const g=susten,low=v[0]==='^',free=v[0]==='@'||low,n=(free?v.slice(1):v).split(',').map(Number)
   // The game changes the light by itself on the way up; here it stays as asked.
   const want=MOOD||'morning',d=g.game.day;if(d)Object.defineProperty(d,'auto',{get:()=>false,set(){},configurable:true});g.game.garage.light=want
   if(g.mooded!==want){await new Promise(f=>setTimeout(f,g.mooded?0:1500));await g.stage.mood(want);g.game.moodNow=want;g.mooded=want}
   if(v[0]==='~'){
    // ~ drives on the open land: station, metres off the road, heading from it, seconds.
    const [s,l,turn,sec]=v.slice(1).split(',').map(Number),{road,c}=g,p=road.position(s,l,0)
    g.mode=0;g.pilotOn=false;g.jump(s,1,0)
    c.x=p.x;c.z=p.z;c.y=g.stage.world.height(p.x,p.z);c.yaw=p.h+turn*Math.PI/180;c.u=14;c.v=0
    g.inputs?.keys?.add?.('KeyW')
    for(let j=0;j<sec*30;j++){g.simulate(2)}
    globalThis.driven=[c.away,+c.u.toFixed(1),+c.lateral.toFixed(1),+c.y.toFixed(1)]
   }else if(free){
    const [s,l,h,yaw,pitch,fov]=n,{road,stage,c}=g,cam=stage.camera
    g.mode=0;g.pilotOn=true;g.jump(Math.max(5,s-60),1,0);g.frame(.016)
    const p=road.position(s,l,h),a=p.h+yaw*Math.PI/180,q=pitch*Math.PI/180,ground=low?g.stage.world.height(p.x,p.z):null
    if(low)p.y=ground+h
    cam.position.set(p.x,p.y,p.z);cam.up.set(0,1,0);cam.rotation.order='YXZ';cam.lookAt(p.x+Math.cos(a)*Math.cos(q),p.y+Math.sin(q),p.z+Math.sin(a)*Math.cos(q))
    cam.fov=fov;cam.near=.1;cam.updateProjectionMatrix()
    stage.render(c,.016);await stage.ortho?.ready();for(let j=0;j<14;j++)stage.render(c,.016)
   }else{
    const [s,m,d]=n;g.mode=m;g.pilotOn=true;g.jump(s-d*6,d,Math.min(25,(d>0?g.pilot.up:g.pilot.down).speed[s]*.85))
    g.simulate(2);await g.stage.ortho?.ready();for(let j=0;j<HOLD;j++)g.simulate(2)
   }
  },{v,HOLD,MOOD})
  await sleep(40)
  await page.screenshot({path:`${dir}/${name}.jpg`,quality:93})
 }
 console.log(out,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:300})
