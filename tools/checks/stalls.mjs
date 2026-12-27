// Names what the renderer did around every late frame of a live drive: page
// uploads, mip rebuilds, shadow refreshes, resolution changes. A late frame with
// nothing beside it was probably another program. node stalls.mjs [dist] [seconds]
import {test,sleep} from '../browser.mjs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path'
await test(async page=>{
 await page.evaluate(()=>{const {game:g}=susten;g.awake(true);g.jump(2960,1,25,g.line[2960]);g.pilotOn=true});await sleep(2200)
 const r=await page.evaluate(async secs=>{
  const {game:g,stage:t,c}=susten,gl=t.renderer.getContext(),ev=[];let now0=performance.now();const log=(k,x='')=>ev.push([Math.round(performance.now()-now0),k+x])
  const wrap=(o,k,n,f)=>{const q=o[k];o[k]=function(...a){const s=performance.now(),v=q.apply(this,a),d=performance.now()-s;log(n,(f?f(a):'')+(d>4?' cpu'+d.toFixed(0):''));return v}}
  wrap(gl,'generateMipmap','mip',a=>a[0]===gl.TEXTURE_2D_ARRAY?'Array':'')
  const tex=gl.texSubImage3D;gl.texSubImage3D=function(...a){if(a.length>8)log('page');return tex.apply(this,a)}
  wrap(t,'drawShadow','shadow',a=>a[0]===t.ridgeCamera?'Ridge':'Near');wrap(t.optics,'survey','survey');wrap(t.clouds,'turn','sky');wrap(t.fit,'put','size',a=>a[0])
  let heavy=0;const fr=t.render;t.render=function(...a){const s=performance.now();const v=fr.apply(this,a);const d=performance.now()-s;if(d>14)log('render',d.toFixed(0));return v}
  const gaps=[];let old,first
  await new Promise(done=>{const tick=n=>{first??=n;const e=n-first;if(old)gaps.push([Math.round(performance.now()-now0),n-old,Math.round(c.s),g.mode]);old=n
   const mode=Math.floor(e/6000+(e%18000>15000?(e%18000-15000)/475:0))%3;if(g.mode!==mode){g.mode=mode;log('view',mode)}
   if(e<secs*1000)requestAnimationFrame(tick);else done()};requestAnimationFrame(tick)})
  return {ev,gaps}
 },+process.argv[3]||24)
 const n={};for(const [,k] of r.ev){const q=k.replace(/ cpu.*|\d+$/g,'');n[q]=(n[q]||0)+1};delete n.mip
 console.log('late',r.gaps.filter(g=>g[1]>25).length,'over40',r.gaps.filter(g=>g[1]>40).length,'max',Math.max(...r.gaps.map(g=>g[1])).toFixed(0),JSON.stringify(n))
 for(const [t,g,s,m] of r.gaps.filter(g=>g[1]>25))console.log(t,g.toFixed(0),'s'+s,'v'+m,r.ev.filter(e=>e[0]>t-g-40&&e[0]<=t&&e[1]!=='mip').map(e=>e[0]-t+e[1]).join(' '))
},{url:pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href,viewport:{width:2560,height:1440,deviceScaleFactor:1}})
