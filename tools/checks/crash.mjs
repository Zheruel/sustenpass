// node crash.mjs out '[{"k":1,"v":100,"a":20,"at":[0.4,1,2.5],"view":0}]'
import {test,sleep} from '../../tools/browser.mjs'
import {mkdirSync} from 'node:fs'
const [out,list]=process.argv.slice(2);mkdirSync('.tmp/d/'+out,{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(()=>{const g=susten;g.freeze=true;document.querySelector('#overlay').hidden=true;document.querySelector('#title').hidden=true;document.querySelector('#load').style.display='none';g.stage.fit.hold=true
  const d=g.game.day;if(d)Object.defineProperty(d,'auto',{get:()=>false,set(){},configurable:true});g.pilotOn=false
  g.find=(k,side,n=40)=>{const r=g.road,open=r.openings;for(let s=700;s<16000;s++){let ok=true;for(let i=-n;i<=n&&ok;i++)ok=r.data[14*(s+i)+(side<0?10:12)]===k&&!(open?.[side>0?1:0]?.[s+i]>.24)&&!r.data[14*(s+i)+8];if(ok&&Math.abs(r.val(s,4))<.004)return s}}})
 let n=0
 for(const q of JSON.parse(list)){
  const at=await page.evaluate(q=>{const g=susten,{c}=g;let side=q.side||1,s=q.s;if(!s){s=g.find(q.k,1);if(!s){side=-1;s=g.find(q.k,-1)}}
   g.jump(s-(q.back||16),1,0);const p=g.road.position(s-(q.back||16),side*(q.l??.6));c.restore({...c,...c.pose});c.reset(s-(q.back||16),1,q.v/3.6,side*(q.l??.6));c.yaw+=side*q.a/57.3;c.absorb();g.game.rig.cut(c);g.q={...q,side,s,t:0};g.pilotOn=false;g.frame(.001);return [s,side]},q)
  let t=0;for(const [i,T] of (q.at||[.5,1.2,3]).entries()){
   const r=await page.evaluate(async({n,view})=>{const g=susten,k=Math.round(n*120);g.game.controls={gas:g.q.gas||0,brake:g.q.brake||0,steer:g.q.steer||0};for(let i=0;i<k;i+=2)g.simulate(2)
    const {c}=g;if(view){const cam=g.stage.camera,a=c.yaw+view[0]/57.3;cam.position.set(c.x+Math.cos(a)*view[1],c.y+view[2],c.z+Math.sin(a)*view[1]);cam.up.set(0,1,0);cam.lookAt(c.x,c.y+.6,c.z);cam.fov=view[3]||38;cam.updateProjectionMatrix();g.stage.optics.reset?.();for(let j=0;j<6;j++)g.stage.render(c,.0001)}
    return {v:+(Math.hypot(c.u,c.v)*3.6).toFixed(0),lat:+c.lateral.toFixed(1),level:+c.damage.level.toFixed(2),dents:c.damage.dents.map(d=>[d.f,d.r,d.h,d.deep].map(x=>+x.toFixed(2))),gone:c.edges.gone[g.q.side].reduce((a,b)=>a+b,0),pieces:g.stage.wreck.pieces.length,flip:c.flipped,air:+c.air.toFixed(1)}},{n:T-t,view:(q.views||[])[i]});t=T
   await sleep(60);await page.screenshot({path:`.tmp/d/${out}/${n}_${i}.jpg`,quality:90});console.log(n,i,JSON.stringify(at),T,JSON.stringify(r))}
  n++}
 console.log('errors',errors.length)
},{url:'http://127.0.0.1:5186/',warm:300,viewport:{width:1280,height:720,deviceScaleFactor:1}})
