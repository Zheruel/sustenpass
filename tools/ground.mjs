// stage.world.height against the triangles on screen, and what it costs.
import {test} from './browser.mjs'
await test(async page=>{
 console.log(await page.evaluate(()=>{
  const g=susten,w=g.stage.world,r=g.road,land=g.game.film.director.land;while(!land.step(50));
  const out={},rnd=(()=>{let s=5;return()=>(s=(s*16807)%2147483647)/2147483647})()
  // Every tile must have exactly one mesh in the mirror. Rendering a
  // second LOD there adds a second skyline and doubles the shading cost.
  const views=new Map()
  g.stage.scene.traverse(m=>{
   if(!m.userData.land)return
   const pos=m.geometry.getAttribute('position'),mask=m.layers.mask
   const v=views.get(pos)||{main:0,mirror:0,probe:0}
   if(m.visible&&m.layers.test(g.stage.camera.layers))v.main++
   if(mask&12)v.mirror++
   if(mask&4)v.probe++
   views.set(pos,v)
  })
  out.tiles=views.size
  if(!out.tiles||[...views.values()].some(v=>v.main!==1||v.mirror!==1||v.probe!==1))throw Error('Missing or duplicate terrain LOD')
  let worst=0,n=0,miss=0,sum=0;const bad=[]
  for(let i=0;i<4000;i++){const s=rnd()*r.end,p=r.at(s),l=(rnd()*2-1)*110;if(Math.abs(l)<p.width+4)continue;const x=p.x-p.sn*l,z=p.z+p.c*l,a=w.land(x,z),b=land.exact(x,z);if(a<-1e3){miss++;continue}const d=Math.abs(a-b);n++;sum+=d;if(d>worst){worst=d;bad.push([s|0,l|0,+d.toFixed(3)])}}
  out.land={n,miss,mean:sum/n,worst,bad:bad.slice(-3)}
  // Road deck against the vehicle.
  let deck=0;for(let i=0;i<2000;i++){const s=rnd()*(r.end-10)+5,p=r.at(s);if(p.tunnel||p.bridge)continue;const l=(rnd()*2-1)*p.width,d=Math.abs(w.height(p.x-p.sn*l,p.z+p.c*l)-(p.y+p.bank*l));if(d>deck){deck=d;out.at=[s|0,+l.toFixed(1),d]}}
  out.deck=deck
  if(miss||worst>.001||deck>.001)throw Error('Collision and visible surfaces disagree '+JSON.stringify(out))
  const pts=[];for(let i=0;i<20000;i++){const p=r.at(400+i*.02),l=20*Math.sin(i*.01);pts.push(p.x-p.sn*l,p.z+p.c*l)}
  w.height(pts[0],pts[1]);let t=performance.now(),k=0;for(let i=0;i<pts.length;i+=2)k+=w.height(pts[i],pts[i+1]);out.nsPerCall=(performance.now()-t)/20000*1e6
  const tile=w.tiles.find(q=>!q.bins);t=performance.now();if(tile)w.sort(tile);out.sortMs=performance.now()-t
  out.marks=[...w.marks.values()].reduce((a,b)=>a+b.length,0)
  t=performance.now();for(let i=0;i<20000;i+=2)w.hit(pts[i],pts[i+1]);out.hitNs=(performance.now()-t)/10000*1e6
  return JSON.stringify(out)
 }))
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:200})
