// GPU+CPU ms per frame at 1080p in fixed places. Single frames, cases in turn,
// many rounds, best kept: the gaps between a busy neighbour's work are short.
// Run through gpu.sh. node tools/worldcost.mjs '{"name":"js, on is true before"}' [stations] [rounds]
// SIZE=320x180 leaves almost only what does not depend on the picture size.
// MOOD=rain|mist|golden… measures in that weather.
// BASE=url measures a second server in the same rounds. The first tab reads 0.3
// to 0.5 ms high: run the same build against itself, or swap the two, to know.
import {test} from './browser.mjs'
const cases=process.argv[2]?JSON.parse(process.argv[2]):{all:''},places=(process.argv[3]||'300,0 840,0 1500,0 3480,2 5200,0 8000,0 11300,0 14400,0 16000,0').split(' ').map(p=>p.split(',').map(Number)),rounds=+(process.argv[4]||30)
const prepare=page=>page.evaluate(async(SIZE,MOOD)=>{
 const g=susten.game,st=g.stage,r=st.renderer,gl=r.getContext(),px=new Uint8Array(4);susten.freeze=true;st.fit.hold=true;st.economy?.(0);g.awake?.(true);g.life&&(g.life.wait=1e9);if(MOOD){const d=g.day;Object.defineProperty(d,'auto',{get:()=>false,set(){},configurable:true});await st.mood(MOOD);g.moodNow=MOOD}
 r.setSize(...(SIZE||[1920,1080]),false);st.camera.aspect=16/9;st.camera.updateProjectionMatrix()
 const end=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
 window.goto=(s,m)=>{g.mode=m;g.jump(s,1,20,g.line[s]);for(let i=0;i<8;i++)g.frame(1/60);end()}
 window.time=code=>{const f=new Function('S','on',code);f(st,true);g.frame(1/240);end();let d=1e9;for(let i=0;i<3;i++){const t=performance.now();g.frame(1/240);end();d=Math.min(d,performance.now()-t)}f(st,false);return d}
 window.info=()=>[st.optics.stats.calls,st.optics.stats.triangles/1e3|0]
},process.env.SIZE?.split('x').map(Number),process.env.MOOD)
await test(async page=>{
 let base=null
 if(process.env.BASE){base=await page.browser().newPage();await base.goto(process.env.BASE);await base.waitForFunction(()=>window.susten,{timeout:60000});await prepare(base)}
 await page.bringToFront();await prepare(page);const out={}
 for(const [s,m] of places){
  await page.evaluate((s,m)=>goto(s,m),s,m);if(base)await base.evaluate((s,m)=>goto(s,m),s,m)
  const best={}
  for(let k=0;k<rounds;k++){
   for(const n in cases)best[n]=Math.min(best[n]??1e9,await page.evaluate(c=>time(c),cases[n]))
   if(base&&!process.env.BOTH)best.base=Math.min(best.base??1e9,await base.evaluate(()=>time('')))
   // BOTH=1: every case on both servers, to compare feature by feature.
   if(base&&process.env.BOTH)for(const n in cases)best['b '+n]=Math.min(best['b '+n]??1e9,await base.evaluate(c=>time(c),cases[n]))
  }
  const [calls,ktris]=await page.evaluate(()=>info()),row=out[s+' '+['chase','bonnet','cockpit'][m]]={};for(const n in best)row[n]=+best[n].toFixed(2);row.calls=calls;row.ktris=ktris
 }
 console.table(out)
},{url:process.env.CAR_URL||'http://127.0.0.1:5186/',warm:300})
// Never sit on the shared GPU lock after the last number.
process.exit(process.exitCode||0)
