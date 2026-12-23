// Do the cameras ever stand in, or look through, the real rock and masonry?
// Casts rays through the drawn meshes. node tools/clear.mjs [seconds] [seeds] [0|1]
import {test} from './browser.mjs'
import {seat} from './play.mjs'
const [dur=60,seeds=1,part=0]=process.argv.slice(2).map(Number)
const all=[['quick',300,1],['expert',3000,1],['quick',5000,1],['quick',8000,1],['expert',11300,1],['quick',14300,1],['expert',15800,-1],['quick',12000,-1],['quick',8600,-1],['quick',5600,-1]]
await test(async page=>{
 await seat(page)
 const r=await page.evaluate(async({drives,dur,seeds})=>{
  const g=susten.game,st=g.stage,d=g.film.director,cam=st.camera,road=g.road;susten.freeze=true;d.land.step(20000)
  const T=await import('/node_modules/.vite/deps/three.js').catch(()=>null)
  const ray=new T.Raycaster(),V=T.Vector3,meshes=[]
  // Everything solid beside the road: triangle meshes that are neither land, plants nor the car.
  st.scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.geometry.isInstancedBufferGeometry||o.userData.land||!o.geometry.index)return;for(let p=o;p;p=p.parent)if(p===g.car.root)return;const f=o.material.fragmentShader||'';if(!/cliff|rockN|wallN/.test(f))return;o.geometry.boundingSphere||o.geometry.computeBoundingSphere();const c=o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);meshes.push({o,c,r:o.geometry.boundingSphere.radius})})
  const a=new V(),b=new V(),dir=new V(),bad=[];let frames=0,shots=0
  const hit=(from,to,min=0)=>{dir.subVectors(to,from);const L=dir.length();dir.normalize();ray.set(from,dir);ray.near=min;ray.far=L;let best=null
   for(const m of meshes){if(!m.o.visible&&0)continue;if(ray.ray.distanceSqToPoint(m.c)>m.r*m.r)continue;const l=[];const s=m.o.material.side;m.o.material.side=2;m.o.raycast(ray,l);m.o.material.side=s;for(const h of l)if(!best||h.distance<best.distance)best=h}return best}
  for(const [who,s0,dirn] of drives){
   g.jump(s0,dirn,15,g.line[s0]);sit(who,dirn);for(let i=0;i<dur*120;i++){if(i%2===0)g.controls=person.input(g.c);g.advance(1/120)}
   const t0=g.tape.end-dur+2,q=g.film.actor
   for(let seed=1;seed<=seeds;seed++){d.crew=0;d.reset();d.seed=seed*7919+s0;let shot=null,n=0
    for(let t=t0;t<g.tape.end-1;t+=1/20){g.tape.read(t,q);d.frame(q,t,1/20);cam.updateMatrixWorld()
     if(d.shot!==shot){shot=d.shot;n=0;shots++}
     if(n++%8)continue;frames++
     a.copy(cam.position);let why=''
     // Something right in front of the lens, or between the lens and the roof.
     for(const [x,y] of [[0,0],[.8,.8],[-.8,.8],[.8,-.8],[-.8,-.8]]){b.set(x,y,.5).unproject(cam);dir.subVectors(b,a).normalize();b.copy(a).addScaledVector(dir,.35);if(hit(a,b))why='touching'}
     if(shot.kind!=='board'&&shot.kind!=='seat'){let k=0;for(const [f,h] of [[1.5,.8],[0,1.2],[-1.6,.9]]){b.set(q.x+Math.cos(q.yaw)*f,q.y+h,q.z+Math.sin(q.yaw)*f);const h1=hit(a,b);if(h1){k++;window.by=h1}}if(k>=2){const h=window.by,l=road.locate(h.point.x,h.point.z,q.s,{});why=why||'hidden by style '+(h.object.userData.roadStyle??h.object.name??'?')+' at '+h.distance.toFixed(1)+' of '+a.distanceTo(b).toFixed(1)+' m, '+(Math.abs(l.lateral)-l.width).toFixed(1)+' m off the road, '+(h.point.y-l.y).toFixed(1)+' up, table '+l.left+'/'+l.right+' '+l.lh?.toFixed?.(1)+'/'+l.rh?.toFixed?.(1)}}
     if(why)bad.push([shot.kind,why,'s'+(q.s|0),shot.ride?.name||'',n].join(' '))}}
  }
  // The opening, both arrivals and the idle walk, in and out of the cuttings.
  const walk=[];for(const [s,name,dr] of [[300,'gadmen',1],[16038,'pass',1],[245,'home',-1],...[2600,3500,5500,6900,8400,10200,11900,13200,15400].map(s=>[s,null,1])]){
   g.jump(s,dr,0);g.frame(0);g.wander.start(name);for(let t=0;t<64;t+=2){g.wander.t=t;g.wander.fresh=!t;for(let i=0;i<6;i++)g.wander.frame(g.c,i?.1:0);cam.updateMatrixWorld();a.copy(cam.position);b.set(g.c.x,g.c.y+.9,g.c.z);const l=[];if(hit(a,b))l.push('hidden');b.copy(a);b.y+=.3;if(hit(a,b))l.push('touching');if(l.length)walk.push([s,name,t,l].join(' '))}g.wander.stop()}
  return {solid:meshes.length,shots,frames,bad:bad.length,list:bad.slice(0,24),walk}
 },{drives:all.filter((_,i)=>i%2===part),dur,seeds})
 console.log(JSON.stringify(r,null,1))
})
