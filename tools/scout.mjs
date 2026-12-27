// Looks for places to put a camera: node tools/scout.mjs out dist
// At every station it tries many positions, keeps those that see the car for
// long enough with a skyline and depth, and draws the best as contact sheets.
// Chosen ones go into src/play/scenes.js.
//   AT=430,840  stations   KEEP=4  pictures each   TRY=900   MOOD=morning
import sharp from 'sharp'
import {mkdirSync,writeFileSync} from 'node:fs'
import {open} from './lab/index.mjs'
const [out='.tmp/scout',dir='dist']=process.argv.slice(2),KEEP=+(process.env.KEEP||4),TRY=+(process.env.TRY||900)
const AT=(process.env.AT||'430,840,1500,2140,3240,3712,4240,4745,5130,6030,7434,8450,9760,11020,11330,12226,12900,14390,15300,16040').split(',').map(Number)
mkdirSync(out,{recursive:true})
await open([dir],async([p])=>{
 const found=await p.evaluate(({AT,TRY,KEEP})=>{
  const {stage:t,game:g}=susten,{road}=g,land=g.film.director.land,world=t.world;land.step(Infinity)
  let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const sun=t.u.sun.value,all={}
  for(const s0 of AT){
   const path=[];for(let s=Math.max(4,s0-230);s<=Math.min(road.end-4,s0+230);s+=6){const q=road.at(s,{});path.push({s,x:q.x,y:q.y+.7,z:q.z,dark:q.tunnel||road.shelter(s)>-2})}
   const list=[]
   for(let n=0;n<TRY;n++){
    const p=road.at(Math.min(road.end-4,Math.max(4,s0+(rnd()*2-1)*170)),{}),side=rnd()<.5?-1:1,l=side*(p.width+2.5+rnd()*rnd()*120)
    const x=p.x-p.sn*l,z=p.z+p.c*l,y=land.cover(x,z)+(rnd()<.5?1.1+rnd()*1.6:3+rnd()*rnd()*32),mm=[21,24,28,35,50,70,100][rnd()*7|0]
    if(y-p.y>60||y-p.y<-45)continue
    const aim=path[path.findIndex(q=>q.s>=s0-36+rnd()*72)]||path[path.length>>1];if(aim.dark)continue
    const d=Math.hypot(aim.x-x,aim.y-y,aim.z-z);if(d<14||d>330)continue
    const th=12/mm,tw=th*16/9,yaw=Math.atan2(aim.z-z,aim.x-x)+(rnd()*2-1)*.55*Math.atan(tw),pitch=Math.atan2(aim.y-y,Math.hypot(aim.x-x,aim.z-z))+(rnd()*.75-.05)*Math.atan(th)
    if(Math.abs(pitch)>.62)continue
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
    const project=q=>{const dx=q.x-x,dy=q.y-y,dz=q.z-z,h=dx*cy+dz*sy,f=h*cp+dy*sp;return f<2?null:[(-dx*sy+dz*cy)/f/tw,(-h*sp+dy*cp)/f/th,f]}
    let best=null,run=null
    for(const q of path){
     const a=!q.dark&&project(q),ok=a&&Math.abs(a[0])<.95&&Math.abs(a[1])<.88&&land.clear(x,y,z,q.x,q.y,q.z)
     if(!ok){run=null;continue}
     if(!run)run={a:q.s,way:0,big:0}
     if(run.last)run.way+=Math.hypot((a[0]-run.last[0])*1.78,a[1]-run.last[1])
     run.last=a;run.b=q.s;run.big=Math.max(run.big,1.3/(2*a[2]*th))
     if(!best||run.b-run.a>best.b-best.a)best=run
    }
    if(!best||best.b-best.a<54)continue
    const span=best.b-best.a
    let score=Math.min(1,span/130)*.9+Math.min(1.4,best.way)*.9-Math.abs(Math.log(best.big/.055))*.45
    list.push({x,y,z,mm,yaw,pitch,a:best.a,b:best.b,big:best.big,way:best.way,score,high:y-land.height(x,z)})
   }
   list.sort((a,b)=>b.score-a.score)
   for(const q of list.slice(0,70)){
    // Sky, depth and light of the frame.
    const th=12/q.mm,tw=th*16/9;let sky=0,near=0;const far=[]
    for(let j=0;j<7;j++)for(let i=0;i<11;i++){
     const u=((i+.5)/11*2-1)*tw,v=((j+.5)/7*2-1)*th,cp=Math.cos(q.pitch),sp=Math.sin(q.pitch),f=cp-v*sp,dy=sp+v*cp,cy=Math.cos(q.yaw),sy=Math.sin(q.yaw)
     const dx=f*cy-u*sy,dz=f*sy+u*cy,k=1/Math.hypot(dx,dy,dz);let hit=0
     for(let r=2;r<9000;r*=1.13){const X=q.x+dx*k*r,Y=q.y+dy*k*r,Z=q.z+dz*k*r;if((r<260?land.cover(X,Z):world.land(X,Z))>Y){hit=r;break}}
     if(!hit)sky++;else{far.push(Math.log(hit));if(hit<4.5)near++}
    }
    sky/=77;near/=77;const m=far.reduce((a,b)=>a+b,0)/Math.max(1,far.length),dev=Math.sqrt(far.reduce((a,b)=>a+(b-m)**2,0)/Math.max(1,far.length))
    const light=(Math.cos(q.yaw)*sun.x+Math.sin(q.yaw)*sun.z)/Math.hypot(sun.x,sun.z)
    q.sky=sky;q.score+=.9*Math.max(0,1-Math.abs(sky-.24)/.24)+.55*Math.min(1.6,dev)-3*near-.5*Math.max(0,-light-.75)*4+.25*Math.max(0,light)
   }
   const good=[];for(const q of list.slice(0,70).sort((a,b)=>b.score-a.score)){
    if(good.some(o=>Math.hypot(o.x-q.x,o.z-q.z)<26&&Math.abs(o.yaw-q.yaw)<.5))continue
    good.push(q);if(good.length>=KEEP)break
   }
   all[s0]=good
  }
  return all
 },{AT,TRY,KEEP})
 await p.evaluate(async mood=>{const {stage:t,game:g}=susten;susten.freeze=true;t.fit.hold=true;t.economy(0);if(g.state!=='drive')g.open('drive')
  if(t.moods.name!==mood){g.garage.light=mood;await t.mood(mood);g.moodNow=mood}
  document.head.insertAdjacentHTML('beforeend','<style>body *{visibility:hidden}canvas#drive{visibility:visible!important}</style>')},process.env.MOOD||'morning')
 const tiles=[],lines=[]
 for(const s of AT)for(const [i,q] of found[s].entries()){
  await p.evaluate(async q=>{
   const {stage:t,game:g}=susten,cam=t.camera,s=(q.a+q.b)/2
   g.mode=0;g.pilotOn=false;g.jump(s,1,12,g.line[Math.round(s)]);g.frame(1/120)
   const set=()=>{cam.near=.4;g.film.director.set(cam,q.x,q.y,q.z,q.x+Math.cos(q.yaw)*Math.cos(q.pitch)*50,q.y+Math.sin(q.pitch)*50,q.z+Math.sin(q.yaw)*Math.cos(q.pitch)*50,q.mm);t.view=0;t.lens={mm:q.mm,stop:5.6,focus:Math.hypot(g.c.x-q.x,g.c.z-q.z),grain:.9,spot:{x:g.c.x,y:g.c.y+.6,z:g.c.z}}}
   g.car.update(g.c,0);g.guide.mesh.visible=false
   for(let n=0;n<2;n++){set();t.optics.clock=Infinity;for(let k=0;k<(n?16:3);k++){set();t.render(g.c,1/60)}await t.ortho.ready();await new Promise(r=>setTimeout(r,60))}
   lab.flush?.();t.lens=null
  },q)
  const name=`${s}.${i}  ${q.mm}mm  ${Math.round(q.a)}-${Math.round(q.b)}  +${q.high.toFixed(0)}m`
  tiles.push(await sharp(await p.screenshot({type:'png'})).resize(640,360).composite([{input:Buffer.from(`<svg width="640" height="24"><rect width="300" height="24" fill="#000a"/><text x="6" y="17" font-size="15" fill="#fff" font-family="Helvetica">${name}</text></svg>`),left:0,top:0}]).png().toBuffer())
  lines.push({at:s,i,...Object.fromEntries(Object.entries(q).map(([k,v])=>[k,+v.toFixed(3)]))})
 }
 writeFileSync(out+'/places.json',JSON.stringify(lines,null,0).replaceAll('},{','},\n{'))
 for(let n=0;n*12<tiles.length;n++){const part=tiles.slice(n*12,n*12+12);await sharp({create:{width:1920,height:360*Math.ceil(part.length/3),channels:3,background:'#000'}}).composite(part.map((input,i)=>({input,left:640*(i%3),top:360*(i/3|0)}))).jpeg({quality:85}).toFile(`${out}/${n}.jpg`)}
 console.log(tiles.length,'places')
},{viewport:{width:1280,height:720,deviceScaleFactor:1}})
