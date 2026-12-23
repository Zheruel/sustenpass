// What blinks. The camera creeps forward 1.5 cm a frame, so passing detail
// cannot be mistaken for it; marked is where a frame differs from both of its
// neighbours while those two agree.
import {test} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const places=(process.argv[2]||'300,0 1000,0 6500,0 9800,0 14592,0 15940,0').split(' ').map(p=>p.split(',').map(Number)),N=+(process.argv[3]||26)
await mkdir('.tmp/flicker',{recursive:true})
await test(async(page,errors)=>{
 await page.evaluate(()=>{const g=susten;g.freeze=true;document.querySelector('#overlay').hidden=true;document.querySelector('#title').hidden=true;g.stage.fit.hold=true;g.stage.economy?.(0);g.game.awake?.(true);g.game.life&&(g.game.life.wait=1e9);g.stage.renderer.setSize(960,540,false)})
 for(const [s,m] of places){
  const r=await page.evaluate(async({s,m,N})=>{
   const g=susten,cv=g.stage.renderer.domElement,W=960,H=540,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true}),f=[]
   g.mode=m;g.pilotOn=true;g.jump(s,1,Math.min(25,g.pilot.up.speed[s]*.85));for(let i=0;i<20;i++)g.simulate(2);await new Promise(r=>setTimeout(r,250))
   const st=g.stage,cam=st.camera,dir=cam.getWorldDirection(cam.position.clone()),pos=cam.position.clone();for(let i=0;i<8;i++)st.render(g.c,1/60)
   for(let i=0;i<N;i++){cam.position.copy(pos).addScaledVector(dir,.015*i);st.render(g.c,1/60);x.drawImage(cv,0,0,W,H);const d=x.getImageData(0,0,W,H).data,y=new Uint8Array(W*H);for(let k=0;k<y.length;k++)y[k]=(d[k*4]*3+d[k*4+1]*6+d[k*4+2])/10;f.push(y)}
   const heat=new Float32Array(W*H),per=[];let sum=0
   for(let i=1;i<N-1;i++){const a=f[i-1],b=f[i],e=f[i+1];let n=0;for(let k=0;k<b.length;k++){const lo=Math.min(a[k],e[k]),hi=Math.max(a[k],e[k]),o=b[k]>hi?b[k]-hi:lo>b[k]?lo-b[k]:0;if(hi-lo<14&&o>26){heat[k]+=o;n++}}per.push(n);sum+=n}
   const im=x.createImageData(W,H),last=f[N-1];for(let k=0;k<heat.length;k++){const h=Math.min(255,heat[k]*2);im.data[k*4]=Math.max(last[k]*.5,h);im.data[k*4+1]=last[k]*.5;im.data[k*4+2]=last[k]*.5;im.data[k*4+3]=255}x.putImageData(im,0,0)
   return {mean:+(sum/(N-2)/W/H*1e3).toFixed(3),worst:+(Math.max(...per)/W/H*1e3).toFixed(3),url:c.toDataURL('image/jpeg',.9)}
  },{s,m,N})
  await writeFile(`.tmp/flicker/${s}.jpg`,Buffer.from(r.url.split(',')[1],'base64'));console.log(s,'blinking pixels per mille: mean',r.mean,'worst frame',r.worst)
 }
 console.log('errors',errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5199/',warm:300})
