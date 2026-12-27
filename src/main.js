import {streamDecoder} from './assets.js'
import payload from './world/payload.js?raw'
import {compress} from './world/compress.js'
import {festival} from './world/fest.js'
import {forestFloor} from './world/floor.js'
import {wildflowers} from './world/flora.js'
import './style.css'
import {Controls} from './controls.js'
import {reflections} from './reflections.js'
import {Sound} from './audio.js'
import {Stage,collectAssets} from './graphics.js'
import {mountains} from './terrain.js'
import {scree} from './stones.js'
import {groundCover} from './verge.js'
import {growForest} from './forest.js'
import {waterFeatures} from './water.js'
import {settlements} from './settlements.js'
import {furniture} from './signage.js'
import {roadway} from './roadway.js'
import {Vehicle,DT} from './dynamics.js'
import {Pilot} from './pilot.js'
import {STATIONS} from './route.js'
import {Game,loadPace} from './play/game.js'
import {makeCar} from './car.js'
import {rehearse} from './play/rehearse.js'

const el=id=>document.getElementById(id)
const audio=new Sound()
let stage
try{stage=new Stage(el('drive'))}catch(e){sorry('This road needs WebGL 2. A current Chrome, Edge, Firefox or Safari has it, with graphics acceleration switched on.');throw e}
let fps=[],enabled=false
let c,pilot,road,car,game
let inputs
let last=0
function tick(now){
  requestAnimationFrame(tick)
  if(!stage.fit.turn(now))return
  const elapsed=last?Math.max(.001,(now-last)/1000):1/60
  const dt=Math.min(.10,elapsed)
  last=now
  if(!window.susten.freeze){
    game.input(dt)
    game.rest+=dt*game.pace
    while(game.rest>=DT){game.advance(DT);game.rest-=DT}
    const began=performance.now()
    stage.calm=game.calm
    game.frame(dt)
    stage.fit.frame(elapsed*1000,performance.now()-began,game.state==='photo')
    fps.push(elapsed)
    if(fps.length>7000)fps.splice(0,2000)
  }
}
async function start(){
  const phases=[]
  const mark=name=>phases.push([name,performance.now()])
  const commands=[]
  inputs=new Controls(el('drive'),code=>{
    if(enabled)game.handle(code)
    else if(commands.length<32)commands.push(code)
  },()=>audio.start())
  const meter=x=>el('fill').style.transform='scaleX('+x+')'
  const checkpoint=async x=>{
     meter(x)
     if(globalThis.scheduler?.yield)await scheduler.yield()
     else await new Promise(resolve=>setTimeout(resolve,0))
  }
  mark('module')
  const assets=await collectAssets(stage.renderer,x=>meter(.04+x*.54))
  mark('assets')
  stage.init(assets)
  road=assets.road
  const pace=loadPace(road)
  mountains(stage,assets.data)
  mark('mountains')
  await checkpoint(.62)
  roadway(stage,assets.data,(await pace).line)
  mark('roadway')
  const landscape=stage.renderer.compileAsync(stage.scene,stage.camera)
  await checkpoint(.69)
  furniture(stage,assets.data)
  settlements(stage,assets.data)
  waterFeatures(stage,assets.data)
  mark('village')
  await checkpoint(.748)
  growForest(stage,assets.data)
  groundCover(stage,assets.data)
  scree(stage,assets.data)
  wildflowers(stage,assets.data)
  forestFloor(stage,assets.data)
  festival(stage,assets.data)
  mark('vegetation')
  await checkpoint(.807)
  const worldCompiled=stage.renderer.compileAsync(stage.scene,stage.camera)
  c=new Vehicle(road);pilot=new Pilot(road)
  reflections(stage)
  mark('reflections')
  car=makeCar(stage,assets.data.coach,assets.data.vehicle)
  stage.station(car)
  delete assets.data.vehicle
  mark('car')
  await checkpoint(.885)
  game=new Game({stage,road,c,pilot,car,audio,inputs,data:assets.data,pace:await pace})
  rehearse(stage)
  game.jump(STATIONS[0])
  const ready=stage.renderer.compileAsync(car.root,stage.camera,stage.scene)
  await Promise.all([landscape,worldCompiled,ready])
  mark('programs')
  await checkpoint(.949)
  enabled=true
  document.addEventListener('visibilitychange',()=>{
    // Frames stop with the page, so the sound has to be stopped by hand.
    if(document.hidden){inputs.clear();game.hearing.hush();game.hearing.update(c,game.mode,1/60,true);setTimeout(()=>{if(document.hidden)audio.context?.suspend()},150)}
    else if(audio.enabled)audio.context.resume().catch(()=>{})
    last=0
  })
  window.addEventListener('resize',()=>stage.fit.window())
  window.susten={phases,audio,stage,road,car,c,pilot,held:inputs.keys,controls:inputs.value,inputs,fps,game,freeze:false,
    jump:game.jump.bind(game),frame:game.frame.bind(game),advance:game.advance.bind(game),handle:game.handle.bind(game),
    get paused(){return game.paused},
    get mode(){return game.mode},set mode(v){game.mode=v},get pilotOn(){return game.pilotOn},set pilotOn(v){game.pilotOn=v},
    simulate(n=1){for(let i=0;i<n;i++)game.advance(DT);game.frame(DT)}
  }
  game.intro()
  for(const key of commands)game.handle(key)
  game.frame(1/60)
  stage.fit.measure(()=>game.frame(0))
  game.frame(1/60)
  meter(1)
  mark('frame')
  game.reveal()
  requestAnimationFrame(()=>{
    mark('shown')
    streamDecoder(payload)
    audio.recordings()
    stage.detail=assets.detail(stage)
    compress(stage)
    stage.ortho.prefetch(c.s,c.direction,c.u)
  })
  requestAnimationFrame(tick)
}
/** The loading screen, with something to say. */
function sorry(text){
  const load=el('load');load.classList.remove('done');load.style.pointerEvents='auto';load.onclick=()=>location.reload()
  load.innerHTML='<p></p>';load.firstChild.textContent=text
}
el('drive').addEventListener('webglcontextlost',e=>{e.preventDefault();sorry('The graphics stopped. Click to load the road again.')})
// A valley takes a while on a slow line. Say so, once it does.
const patience=setTimeout(()=>{const foot=document.querySelector('#load .foot');if(foot)foot.textContent='Preparing the road. Finer scenery loads as you drive.'},7000)
start().catch(e=>{console.error(e);sorry('Loading failed. Click to try again.  ·  '+e.message)}).finally(()=>clearTimeout(patience))

