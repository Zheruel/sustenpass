// How the film frames the car. Drives the road, then steps through the film
// without drawing and projects the car through every shot's camera.
// node tools/framing.mjs [seconds per stretch] [seeds]
import {test} from './browser.mjs'
import {seat} from './play.mjs'
import fs from 'node:fs'
const [dur=100,seeds=2,part='all']=[+(process.argv[2]||100),+(process.argv[3]||2),process.argv[4]||'all']
const all=[['quick',300,1],['expert',3000,1],['beginner',5400,1],['quick',8000,1],['expert',11300,1],['quick',14300,1],['expert',15800,-1],['quick',12000,-1],['cruiser',8600,-1],['quick',5600,-1],['quick',2600,-1]]
const drives=part==='all'?all:all.filter((_,i)=>i%2===+part)
await test(async page=>{
 await seat(page)
 const rows=await page.evaluate(({drives,dur,seeds})=>{
  const g=susten.game,film=g.film,d=film.director,cam=g.stage.camera,road=g.road,out=[],p={}
  susten.freeze=true;d.land.step(20000)
  // Points on the body: length, half width, height.
  const body=[];for(const [f,w,h] of [[2.15,.75,.45],[1.7,.92,.7],[1.2,.95,.75],[.5,.7,1.18],[-.3,.62,1.27],[-1,.68,1.15],[-1.5,.96,.85],[-2.2,.8,.95],[-2.3,.8,.5],[1.35,.95,.3],[-1.2,.96,.3],[0,.95,.55]])for(const s of [-1,1])body.push([f,w*s,h])
  for(const [who,s0,dir] of drives){
   g.jump(s0,dir,15,g.line[s0]);sit(who,dir)
   for(let i=0;i<dur*120;i++){if(i%2===0)g.controls=person.input(g.c);g.advance(1/120)}
   const t0=g.tape.end-dur+2,a=film.actor
   for(let seed=1;seed<=seeds;seed++){
    d.crew=0;d.reset();d.seed=seed*7919+s0;let shot=null,cur=null
    for(let t=t0;t<g.tape.end-1;t+=1/20){
     g.tape.read(t,a);const view=d.frame(a,t,1/20)
     cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
     if(d.shot!==shot){shot=d.shot;cur={who,s:a.s|0,dir,seed,t:+t.toFixed(2),kind:shot.kind,mm:0,n:0,cut:0,cutMax:0,run:0,fence:0,small:0,big:0,wmin:9,wmax:0,x:0,ride:shot.ride?.name||shot.mount?.name||''};out.push(cur)}
     const e=cam.matrixWorldInverse.elements,q=cam.projectionMatrix.elements,cs=Math.cos(a.yaw),sn=Math.sin(a.yaw)
     let inside=0,covered=0,x0=9,x1=-9,y0=9,y1=-9
     for(const [f,r,h] of body){
      const X=a.x+cs*f-sn*r,Y=a.y+h+f*a.grade+r*a.bank,Z=a.z+sn*f+cs*r
      const vx=e[0]*X+e[4]*Y+e[8]*Z+e[12],vy=e[1]*X+e[5]*Y+e[9]*Z+e[13],vz=e[2]*X+e[6]*Y+e[10]*Z+e[14]
      if(vz<-.05){const nx=q[0]*vx/-vz,ny=q[5]*vy/-vz;if(Math.abs(nx)<1&&Math.abs(ny)<1)inside++;x0=Math.min(x0,nx);x1=Math.max(x1,nx);y0=Math.min(y0,ny);y1=Math.max(y1,ny)}
      // Rails, fences and parapets between the lens and this point.
      const c=cam.position,n=Math.max(2,Math.ceil(Math.hypot(c.x-X,c.z-Z)/.8));let was=null,hit=false,g0=a.s
      for(let i=0;i<=n&&!hit;i++){
       const k=i/n,x=X+(c.x-X)*k,y=Y+(c.y-Y)*k,z=Z+(c.z-Z)*k;road.locate(x,z,g0,p);g0=p.s
       const over=Math.abs(p.lateral)-p.width-.47,kind=p.lateral<0?p.left:p.right,h=y-p.y-p.bank*p.lateral
       if(was&&was.over<0&&over>=0&&!p.tunnel){const m=was.over/(was.over-over),hh=was.h+(h-was.h)*m
        hit=kind===1?hh>.3&&hh<.8:kind===6?hh>.4&&hh<.8:kind===2?hh<.75:kind>=3&&kind<=5?hh<(p.lateral<0?p.lh:p.rh):false}
       was={over,h}
      }
      if(hit)covered++
     }
     const N=body.length,w=(x1-x0)/2
     cur.n++;const lost=1-inside/N;cur.cut+=lost;cur.cutMax=Math.max(cur.cutMax,lost);cur.fence+=covered/N>.35?1:0
     cur.wmin=Math.min(cur.wmin,w);cur.wmax=Math.max(cur.wmax,w);cur.small+=w<.09?1:0;cur.big+=lost>.25?1/20:0;cur.x+=Math.abs((x0+x1)/2)
    }
   }
  }
  return out
 },{drives,dur,seeds})
 const r=x=>+x.toFixed(2),free=rows.filter(q=>q.n>12)
 for(const q of free){q.cut=r(q.cut/q.n);q.x=r(q.x/q.n);q.fence=r(q.fence/q.n);q.small=r(q.small/q.n);q.big=r(q.big);q.secs=r(q.n/20);q.cutMax=r(q.cutMax);q.wmin=r(q.wmin);q.wmax=r(q.wmax)}
 const table={}
 for(const kind of ['scene','road','tele','hill','heli','drone','track','board']){const k=free.filter(q=>q.kind===kind);if(k.length)table[kind]={shots:k.length,cropped:k.filter(q=>q.kind!=='board'&&q.big>.3).length,fenced:k.filter(q=>q.fence>.3).length,tiny:k.filter(q=>q.small>.4).length,width:r(k.reduce((a,q)=>a+(q.wmin+q.wmax)/2,0)/k.length),longest:Math.max(...k.map(q=>q.secs))}}
 console.table(table)
 fs.writeFileSync('reports/framing-'+part+'.json',JSON.stringify(free))
 console.log(free.filter(q=>q.kind!=='board'&&(q.big>.3||q.fence>.3||q.small>.4)).slice(0,14).map(q=>[q.kind,q.ride,'s'+q.s,'crop '+q.big+'s','fence '+q.fence,'small '+q.small,'w '+q.wmin+'-'+q.wmax,q.secs+'s'].join('  ')).join('\n'))
})
