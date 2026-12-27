// Runs the shipped shaders on cases with a known answer: width of a penumbra,
// probes read from the sky map, halos of the local exposure. Needs dist.
import {test} from '../browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {readProbes,CELL} from '../../src/world/probes.js'
import {Road} from '../../src/route.js'
const data=n=>new Uint8Array(readFileSync('public/data/'+n+'.bin')).buffer,d=readProbes(data('probes')),road=new Road(new Float32Array(data('line')),[])
// Expected light at some nodes, straight from the file.
const nodes=[];{const start=new Map();let p=0;for(let k=0;k<d.cols*d.rows;k++){const n=d.index[k*3+2];if(n)start.set(k,[p,n]);p+=n*n}
 for(const s of [351,840,3480,9000,12500,14390]){const q=road.at(s),u=(q.x-d.ox)/CELL,v=(q.z-d.oz)/CELL,[b,n]=start.get(Math.floor(v)*d.cols+Math.floor(u)),i=Math.round((u%1)*(n-1)),j=Math.round((v%1)*(n-1)),k=(b+j*n+i)*6
  const at=[d.ox+(Math.floor(u)+Math.min(i,n-1.01)/(n-1))*CELL,q.y,d.oz+(Math.floor(v)+Math.min(j,n-1.01)/(n-1))*CELL]
  nodes.push({s,at,want:[0,1].map(m=>[...d.moods[m].subarray(k,k+4)].map((x,c)=>c<3?(x/255)**2:x/255))})}}
await test(async(page,errors)=>{
 const r=await page.evaluate(async nodes=>{
  const {stage:t,game:g}=susten,r=t.renderer,o=t.optics,Mesh=o.compose.constructor,Mat=o.compose.material.constructor,RT=o.meter.constructor,V3=t.camera.position.constructor
  // A busy machine may have chosen the small shadow map by now.
  susten.freeze=true;t.fit.hold=true;t.economy(0);g.awake(true)
  const src=o.compose.material.fragmentShader,common=src.slice(0,src.indexOf('uniform vec2 lens;')),vertexShader='void main(){gl_Position=vec4(position,1.);}'
  const draw=(body,uniforms,w,h,{to:into,...opts}={})=>{
   const m=new Mesh(o.compose.geometry,new Mat({uniforms:{...t.u,...uniforms},vertexShader,fragmentShader:body,depthTest:false,depthWrite:false,...opts}));m.frustumCulled=false
   const to=into||new RT(w,h,{type:1015,depthBuffer:false});r.setRenderTarget(to);r.render(m,o.draw)
   if(into){r.setRenderTarget(null);return}
   const px=new Float32Array(w*h*4);r.readRenderTargetPixels(to,0,0,w,h,px);r.setRenderTarget(null);to.dispose();return px
  }
  const out={penumbra:[],probes:[]}
  // A half plane so many metres towards the sun, above ground at depth .5.
  const map=t.shadowTarget.clone(),W=400,SPAN=.012
  for(const metres of [.15,1,4,10,20,35]){
   draw(`uniform float at,edge;void main(){gl_FragDepth=gl_FragCoord.x<edge?at:1.;gl_FragColor=vec4(1.);}`,{at:{value:.5-metres/259},edge:{value:map.width/2}},0,0,{to:map,depthTest:true,depthWrite:true,depthFunc:1})
   const px=draw(common+`void main(){gl_FragColor=vec4(nearShade(vec3(.5+(gl_FragCoord.x/${W}.-.5)*${SPAN},.5,.5),.00012));}`,{shadowMapDay:{value:map.depthTexture}},W,1)
   const v=Array.from({length:W},(_,i)=>px[i*4]),cross=q=>{const i=v.findIndex(x=>x>=q);return (i-(v[i]-q)/Math.max(1e-6,v[i]-(v[i-1]??0)))/W*SPAN*52}
   out.penumbra.push({metres,cm:+((cross(.9)-cross(.1))*100).toFixed(1),centre:+((cross(.5)-SPAN*26)*100).toFixed(1),ends:[v[0],v[W-1]],drop:Math.max(0,...v.slice(1).map((x,i)=>v[i]-x))})
  }
  map.dispose()
  for(const mood of ['morning','golden']){
   await t.mood(mood);t.clouds.all()
   for(const {s,at} of nodes)out.probes.push({s,mood,got:[...draw(common+`uniform vec3 at;void main(){probeAt(at,at+vec3(9.,0.,0.));gl_FragColor=vec4(landGlow,landOpen);}`,{at:{value:new V3(...at)}},1,1)]})
  }
  // Local exposure: a dark half against a bright one. Gain has to change at
  // the edge, not before it.
  const {u}=o,keep=u.image.value,step=new RT(1920,1080,{type:1016,depthBuffer:false})
  draw('void main(){float l=gl_FragCoord.x<960.?.02:1.5;gl_FragColor=vec4(vec3(sqrt(l)),4.);}',{},0,0,{to:step})
  const zone=new RT(240,135,{type:1016,format:1030,depthBuffer:false,generateMipmaps:true,minFilter:1008})
  u.image.value=step.texture;r.setRenderTarget(zone);r.render(o.zones,o.draw)
  const fit=new RT(80,45,{type:1015,depthBuffer:false}),dt=u.interval.value;u.zone.value=zone.texture;u.oldGuide.value=o.oldGuide.texture;u.interval.value=10
  r.setRenderTarget(fit);r.render(o.fitLine,o.draw);const px=new Float32Array(80*4);r.readRenderTargetPixels(fit,0,22,80,1,px)
  u.image.value=keep;u.interval.value=dt;r.setRenderTarget(null)
  out.base=Array.from({length:80},(_,i)=>px[i*4]*Math.log2(i<40?.02:1.5)+px[i*4+1])
  out.error=r.getContext().getError();return out
 },nodes)
 console.log(JSON.stringify(r.penumbra));console.log(JSON.stringify(r.base.filter((_,i)=>i%4===3||i>34&&i<45).map(v=>+v.toFixed(2))))
 assert.equal(r.error,0)
 // Sharp at the foot, about as wide as the sun is from afar.
 const w=r.penumbra.map(p=>p.cm)
 assert.ok(w[0]<5.5&&w[2]<9);for(let i=2;i<w.length;i++)assert.ok(w[i]>=w[i-1]-.01,'penumbra narrows')
 assert.ok(w.at(-2)>=2*w[0]&&w.at(-2)<30)
 for(const p of r.penumbra){assert.ok(p.ends[0]<.01&&p.ends[1]>.99,'light leaks at '+p.metres);assert.ok(p.drop<.02,'banding at '+p.metres);assert.ok(Math.abs(p.centre)<4,'edge moved at '+p.metres)}
 for(const p of r.probes){const want=nodes.find(n=>n.s===p.s).want[p.mood==='golden'?1:0];p.got.forEach((v,c)=>assert.ok(Math.abs(v-want[c])<.02+.06*want[c],JSON.stringify({p,want})))}
 const dark=r.base.slice(2,40),light=r.base.slice(40,78)
 assert.ok(Math.max(...dark)-Math.min(...dark)<.5&&Math.max(...light)-Math.min(...light)<.5,'halo')
 assert.deepEqual(errors,[]);console.log('light checks passed')
},{url:pathToFileURL(resolve(process.argv[2]||'dist','index.html')).href,warm:800})
