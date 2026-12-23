// Photographs the player's car in the real game picture, everything included.
// node tools/carshots.mjs out [mood=morning] [station=840] [dir=1] view ...
// Views: chase, cockpit, a number (camera fitted to that press photo) or a
// name below. Options as key=value: mood, s, dir, v (speed), brake, dirt.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {test,sleep} from './browser.mjs'
const [out='car',...rest]=process.argv.slice(2),opt={mood:'morning',s:840,dir:1,v:18,brake:0},list=[]
for(const a of rest){const i=a.indexOf('=');if(i>0)opt[a.slice(0,i)]=isNaN(+a.slice(i+1))?a.slice(i+1):+a.slice(i+1);else list.push(a)}
let views={};try{views=JSON.parse(readFileSync('reports/comparisons/measurements.json')).views}catch{}
const named={
 tail:[[0,1.05,5.4],[0,.62,1.9],24],tail34:[[-2.6,1.35,5.2],[-.1,.62,1.4],26],lampL:[[-1.0,1.05,3.6],[-.45,.68,2.05],24],
 bar:[[.05,1.0,3.35],[0,.72,2.0],24],diff:[[.6,.42,3.9],[.1,.32,2.0],26],pipes:[[.0,.42,3.5],[0,.25,2.1],17],pipes34:[[-.75,.55,3.1],[0,.25,2.15],19],discF:[[-2.0,.5,-1.75],[-.78,.35,-1.27],22],discR:[[-2.0,.5,1.6],[-.78,.36,1.14],22],
 wingC:[[-1.5,1.7,3.9],[-.1,1.1,2.0],26],lid:[[.0,2.1,3.7],[0,.85,1.7],26],
 rearWheelS:[[-2.5,.62,1.9],[-.78,.36,1.16],22],rearWheel:[[-2.6,.5,1.7],[-.78,.36,1.16],25],frontWheel:[[-2.6,.5,-1.5],[-.78,.36,-1.29],25],
 head:[[.95,.95,-3.4],[.68,.66,-1.75],20],nose:[[0,.8,-5.6],[0,.5,-2],24],nose34:[[2.5,1.2,-5.2],[.1,.55,-1.4],26],
 inConsole:[[-.10,1.08,.05],[.03,.62,-.42],44],inDoor:[[-.25,1.05,.15],[-.70,.72,-.35],44],
 handL:[[-.36,1.02,-.02],[-.50,.80,-.30],36],handR:[[-.30,1.02,-.02],[-.17,.80,-.30],36],frontR:[[2.7,.42,-1.25],[.78,.33,-1.296],23],rearR:[[2.7,.42,1.2],[.78,.345,1.161],23],pipesP:[[1.15,.62,3.75],[.05,.27,2.15],17],sideR:[[7.4,.95,0],[0,.62,0],24],side:[[-7.4,.95,0],[0,.62,0],24],top:[[0,6.4,2],[0,.6,.05],40],arch:[[-2.1,.75,3.2],[-.8,.5,1.3],24],handle:[[-1.9,1,.7],[-.77,.72,.26],22],
 glassS:[[-2.6,1.5,-.6],[-.5,1.05,.1],26],screen:[[.3,1.6,-2.9],[0,1.05,-.4],28]}
mkdirSync('reports/'+out,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(async o=>{
  const g=window.susten;g.freeze=true;g.mode=0;g.pilotOn=true
  // Full size, however busy the machine is.
  const f=g.stage.fit;f.hold=true;f.i=f.top;g.stage.resize();g.stage.economy(0)
  if(o.mood!=='morning')await g.stage.mood(o.mood,0)
  g.jump(o.s,o.dir,o.v);g.simulate(o.sim??50)
  for(const id of ['overlay','hud','hint','drive-hud'])document.getElementById(id)?.style.setProperty('display','none')
  if(o.dirt!==undefined&&g.stage.fx)g.stage.fx.grime=o.dirt
  if(o.brake)g.c.brake=o.brake
  g.frame(.001)
  if(o.hot)g.car.materials.uniforms.discHeat.value.set(o.hot,o.hot)
  // Stripes of a tunnel of lamps: shows every dent the shading hides.
  if(o.zebra){const m=g.car.materials.opaque;m.fragmentShader=m.fragmentShader.replace('col=sqrt(radiance);','vec3 zr=r*mat3(viewMatrix[0].xyz,viewMatrix[1].xyz,viewMatrix[2].xyz);col=vec3(.12+.85*smoothstep(-.12,.12,sin(atan(r.y,length(r.xz))*28.)));');m.needsUpdate=true}
  // Try a line of shader without touching the file: swap='old=>new'.
  if(o.swap){const m=g.car.materials.opaque;for(const x of o.swap.split(';;')){const [a,b]=x.split('=>');if(!m.fragmentShader.includes(a))console.error('swap not found '+a);m.fragmentShader=m.fragmentShader.replace(a,b)}m.needsUpdate=true}
  if(o.pop){g.car.materials.uniforms.pipeGlow.value.set(o.pop,.5)}
  if(o.paint)g.car.paint('#'+o.paint)
 },opt)
 await sleep(300)
 for(const name of list.length?list:['chase']){
  const fit=views[name],set=named[name]
  // These cameras do not pass through car.update, so ask for the full mesh.
  await page.evaluate(k=>{const g=susten;g.mode=/^hand|^in/.test(k)?2:0;g.car.keep=!!k;g.car.update(g.c,g.mode)},fit||set?name:'')
  if(!fit&&!set){
   await page.evaluate(m=>{const g=susten;g.mode=m;for(let i=0;i<14;i++)g.frame(.0001)},{chase:0,hood:1,cockpit:2}[name]??0)
   await sleep(60);await page.screenshot({path:`reports/${out}/${name}-${opt.mood}.jpg`,quality:94})
   await page.evaluate(()=>{susten.mode=0;susten.frame(.0001)});continue
  }
  const jpg=await page.evaluate(({fit,set})=>{
   const g=window.susten,s=g.stage,c=s.camera,b=g.car.root.children[0],V=a=>c.position.clone().fromArray(a)
   b.updateMatrixWorld(true)
   const q=b.getWorldQuaternion(c.quaternion.clone())
   if(fit){c.position.copy(b.localToWorld(V(fit.pos)));c.quaternion.setFromRotationMatrix(c.matrixWorld.clone().makeBasis(...fit.R.map(V))).premultiply(q);c.fov=2*Math.atan(Math.tan(fit.fov*Math.PI/360)*(1250/16*9)/fit.size[1])*180/Math.PI}
   else{c.position.copy(b.localToWorld(V(set[0])));c.up.set(0,1,0).applyQuaternion(q);c.lookAt(b.localToWorld(V(set[1])));c.up.set(0,1,0);c.fov=set[2]}
   c.near=.15;c.far=24000;c.updateProjectionMatrix()
   s.optics.clock=Infinity
   for(let i=0;i<14;i++)s.render(g.c,.0001)
   return s.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
  },{fit,set})
  writeFileSync(`reports/${out}/${name}-${opt.mood}.jpg`,Buffer.from(jpg,'base64'))
 }
},{warm:200,url:process.env.CAR_URL||'http://127.0.0.1:5184/'})
