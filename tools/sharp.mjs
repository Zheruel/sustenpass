// What resolution the game settles on, and how it copes.
// node tools/sharp.mjs [retina|qhd|uhd|hd|fast|resize|load|weak] ...
import {test,sleep} from './browser.mjs'
import {seat} from './play.mjs'
const V=(width,height,deviceScaleFactor)=>({width,height,deviceScaleFactor})
const CASES={
 retina:{viewport:V(1512,982,2)},qhd:{viewport:V(2560,1440,1)},uhd:{viewport:V(1920,1080,2)},hd:{viewport:V(1920,1080,1)},
 fast:{viewport:V(1512,982,2),hz:120},smooth:{viewport:V(1512,982,2),hz:120,smooth:true},resize:{viewport:V(1512,982,2),resize:true},
 // A shader that eats the graphics chip, then a page that eats the processor.
 gpu:{viewport:V(1512,982,2),load:'gpu',ms:5},hard:{viewport:V(1512,982,2),load:'gpu',ms:9},cpu:{viewport:V(1512,982,2),load:'cpu'}
}
const read=page=>page.evaluate(()=>{const f=susten.fps.splice(0).slice(3).sort((a,b)=>a-b),q=susten.stage.fit,d=susten.stage.renderer.domElement
 return JSON.stringify({size:d.width+'x'+d.height,eco:susten.stage.thrift||0,native:+Math.sqrt(d.width*d.height/q.native).toFixed(2),hz:q.rate+'/'+q.every,fps:+(f.length/f.reduce((a,b)=>a+b,0)).toFixed(1),p99:+(f[f.length*.99|0]*1000).toFixed(1),slow:f.filter(x=>x>1.5*q.every/q.rate).length,frames:f.length,page:q.page?.toFixed(1),model:[q.model.a.toFixed(1),q.model.b.toFixed(2)].join('+')})})
for(const name of process.argv.slice(2)){
 const o=CASES[name]
 await test(async(page,errors)=>{
  await seat(page);await sleep(800);console.log(name,'opening',await read(page))
  const at=async(s,who='quick',view=0)=>{await page.evaluate(([s,who,view])=>{const g=susten.game;g.mode=view;g.jump(s,1,18,g.line[s]);sit(who,1);susten.fps.length=0},[s,who,view])}
  if(o.load){
   await at(1500);await sleep(5000);console.log(' before',await read(page))
   await page.evaluate(([kind,want])=>{window.want=want;
    if(kind==='cpu'){window.hog=setInterval(()=>{const t=performance.now();while(performance.now()-t<10);},0);return}
    const c=document.createElement('canvas');c.width=c.height=1024;const gl=c.getContext('webgl2',{powerPreference:'high-performance'}),p=gl.createProgram()
    for(const [t,s] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 o;uniform float n;void main(){float a=gl_FragCoord.x;for(float i=0.;i<n;i++)a=sin(a*1.1+i);o=vec4(a);}']]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}
    gl.linkProgram(p);gl.useProgram(p);const u=gl.getUniformLocation(p,'n');gl.useProgram(p);const spend=n=>{const t=performance.now(),b=new Uint8Array(4);gl.uniform1f(u,n);for(let i=0;i<4;i++)gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);return (performance.now()-t)/4};spend(50);let n=40;while(spend(n)<window.want&&n<4000)n*=1.15;window.loadN=n;console.log('load',n)
    // Like another program that always has work waiting for the chip.
    const flying=[],f=()=>{if(window.stopLoad)return;setTimeout(f,1);while(flying.length&&gl.clientWaitSync(flying[0],0,0)!==gl.TIMEOUT_EXPIRED)gl.deleteSync(flying.shift());while(flying.length<3){window.loads=(window.loads||0)+1;gl.uniform1f(u,window.loadN);gl.drawArrays(gl.TRIANGLES,0,3);flying.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));gl.flush()}};f()
   },[o.load,o.ms])
   for(let i=0;i<4;i++){await sleep(4000);console.log(' loaded',await page.evaluate(()=>(window.loads||0)+' of '+Math.round(window.loadN||0)),await read(page))}
   await page.evaluate(()=>{window.stopLoad=true;clearInterval(window.hog)});await sleep(12000);console.log(' after ',await read(page))
   await page.evaluate(()=>{person=null;susten.jump(5200)});await sleep(9000);console.log(' stopped',await read(page))
  }else if(o.resize){
   await at(1500);await sleep(1500);await read(page)
   for(const [w,h,r] of [[1100,700,2],[900,900,2],[700,1000,2],[1512,982,2],[1512,982,1],[2560,1440,1]]){await page.setViewport({width:w,height:h,deviceScaleFactor:r});await sleep(1800);console.log(' ',w,h,r,await read(page))}
  }else for(const [s,view] of [[840,0],[840,2],[2300,0],[3480,2],[5200,0],[11300,0]]){await at(s-60,'quick',view);await sleep(4000);console.log(' at',s,view?'cockpit':'chase',await read(page))}
  console.log(' changes',JSON.stringify(await page.evaluate(()=>susten.stage.fit.log)),'errors',errors.length)
 },{viewport:o.viewport,setup:async page=>{
  if(o.smooth)await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('susten.1.options',JSON.stringify({smooth:true}))}catch{}})
  // Headless Chrome always runs at 60. A timer stands in for a faster screen.
  if(o.hz)await page.evaluateOnNewDocument(hz=>{const q=new Map();let id=0,n=0;const t0=performance.now(),ch=new MessageChannel();const go=()=>{const t=performance.now();if(t-t0>=n*1000/hz){n=Math.floor((t-t0)*hz/1000)+1;const l=[...q.values()];q.clear();for(const f of l)f(t0+(n-1)*1000/hz)}ch.port2.postMessage(0)};ch.port1.onmessage=go;window.requestAnimationFrame=f=>{q.set(++id,f);return id};window.cancelAnimationFrame=i=>q.delete(i);go()},o.hz)
 }})
}
