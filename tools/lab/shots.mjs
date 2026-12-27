// The same pictures of one or two builds, side by side. Free cameras.
// node tools/lab/shots.mjs out [dist] [old]    ONLY=name,name   MOOD=golden
// A view: {at: metres of road to stand near, from:[x,y,z]|[side,up], to:[x,y,z]|[turn,pitch], fov}
import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {open} from './index.mjs'
const {VIEWS}=await import(pathToFileURL(process.env.VIEWS||'tools/lab/views.mjs').href)
const [out='.tmp/shots',now='dist',old]=process.argv.slice(2),only=process.env.ONLY?.split(',')
mkdirSync(out,{recursive:true})
const dirs=old?[old,now]:[now]
await open(dirs,async pages=>{
 for(const p of pages)await p.evaluate(()=>{const {game:g,stage:t}=susten;t.fit.hold=true;t.economy(0);const d=g.day;if(d)Object.defineProperty(d,'auto',{get:()=>false,set(){},configurable:true})
  document.head.insertAdjacentHTML('beforeend','<style>body *{visibility:hidden}canvas#drive{visibility:visible!important}</style>')})
 for(const v of VIEWS){
  if(only&&!only.includes(v.name))continue
  const shots=[]
  for(const p of pages){
   await p.bringToFront()
   await p.evaluate(async({v,mood})=>{
    const {stage:t,game:g,road,c}=susten
    if(t.moods.name!==mood){g.garage.light=mood;await t.mood(mood);g.moodNow=mood}
    t.u.t.value=40;g.mode=v.mode??0;g.pilotOn=true;g.jump(v.at,1,v.chase?22:0,g.line[v.at]);g.frame(1/120)
    if(v.chase){await t.ortho.ready();for(let i=0;i<20;i++)susten.simulate(1)}
    else{
     const cam=t.camera,q=road.position(v.at,v.from?.[0]||0,0)
     const from=v.from?.length===3?v.from:[q.x,(v.ground?t.world.height(q.x,q.z):q.y)+(v.from?.[1]??1.4),q.z]
     let to=v.to;if(to.length===2){const a=q.h+to[0]*Math.PI/180,e=to[1]*Math.PI/180;to=[from[0]+Math.cos(a)*Math.cos(e),from[1]+Math.sin(e),from[2]+Math.sin(a)*Math.cos(e)]}
     cam.position.set(...from);cam.up.set(0,1,0);cam.lookAt(...to);cam.fov=v.fov||50;cam.near=.3;cam.updateProjectionMatrix()
     t.render(c,1/60);await t.ortho.ready();for(let i=0;i<40;i++){t.u.t.value=40+i/60;t.render(c,1/60)}
    }
    lab.flush()
   },{v,mood:process.env.MOOD||v.mood||'morning'})
   shots.push(await p.screenshot({type:'png'}))
  }
  const W=1600,H=900,imgs=await Promise.all(shots.map(s=>sharp(s).resize(W,H).toBuffer()))
  await sharp({create:{width:W*imgs.length,height:H,channels:3,background:'#000'}}).composite(imgs.map((input,i)=>({input,left:W*i,top:0}))).jpeg({quality:92}).toFile(`${out}/${v.name}.jpg`)
  console.log(v.name)
 }
},{viewport:{width:1600,height:900,deviceScaleFactor:1}})
