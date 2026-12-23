// Milliseconds per frame at full speed, by place, view and size. The heavy
// sections are 840 m (chase) and 3480 m (cockpit). Run it alone.
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
await test(async page=>{
 await seat(page);await page.keyboard.press('w');await sleep(300)
 const r=await page.evaluate(()=>{
  const g=susten.game,st=g.stage,r=st.renderer,gl=r.getContext(),px=new Uint8Array(4),out={};susten.freeze=true;st.fit.hold=true
  const end=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
  const time=()=>{for(let i=0;i<4;i++)g.frame(1/60);end();let b=1e9;for(let k=0;k<4;k++){const t=performance.now();for(let i=0;i<6;i++)g.frame(1/60);end();b=Math.min(b,(performance.now()-t)/6)}return +b.toFixed(1)}
  for(const [s,m] of [[300,0],[840,0],[840,2],[2300,0],[3480,0],[3480,2],[5200,0],[6400,0],[8000,2],[11300,0],[14400,0],[16000,0]]){g.mode=m;g.jump(s,1,20,g.line[s]);const row={};for(const [n,w,h] of [['1080p',1920,1080],['1440p',2560,1440],['Retina',3024,1964],['4K',3840,2160]]){r.setSize(w,h,false);st.camera.aspect=w/h;st.camera.updateProjectionMatrix();row[n]=time()}out[s+' '+['chase','bonnet','cockpit'][m]]=row}
  return out})
 console.table(r)
})
