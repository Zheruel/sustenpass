// Runs inside the game. Two things every measurement here relies on: the view
// stands still, and the candidates take turns every few frames, so whatever
// else the computer does hits them alike.
window.lab=(()=>{
 const {stage:t,game:g}=susten,r=t.renderer,o=t.optics,gl=r.getContext(),px=new Uint8Array(4),DT=1/120
 const flush=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
 // Waiting on the screen says nothing about work still queued for another target.
 const drain=()=>{r.setRenderTarget(o.main);gl.readPixels(0,0,1,1,gl.RGBA,o.hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,o.hdr?new Uint16Array(4):px);r.setRenderTarget(null)}
 const materials=()=>{const m=new Set();for(const s of [t.scene,t.cutouts,t.carShadow].filter(Boolean))s.traverse(q=>{for(const x of [q.material].flat())if(x)m.add(x)});for(const k in o)if(o[k]?.isScene||o[k]?.material)m.add(o[k].material||o[k].children[0]?.material);m.delete(undefined);return [...m]}
 const lab={
  flush,drain,materials,
  async ready({rate=120}={}){susten.freeze=true;t.fit.rate=rate;t.fit.pace=()=>{};t.fit.frame=()=>{};t.fit.predict=()=>{};g.awake(true);await t.detail.ready},
  async go(s,mode=0,mood='morning',step=7){
   if(t.moods.name!==mood){g.garage.light=mood;await t.mood(mood);g.moodNow=mood}
   if(t.fit.i!==step)t.fit.put(step)
   g.mode=mode;g.jump(s,1,25,g.line[s]);g.pilotOn=true;g.frame(DT);await t.ortho.ready();g.frame(DT);await t.meadow.planted
   for(let i=0;i<24;i++)susten.simulate(1)
   flush()
  },
  // One whole frame, one frame of driving, or the main pass by itself.
  frame(){g.frame(DT)},
  drive(){susten.simulate(1)},
  main(){const auto=r.autoClear;r.setRenderTarget(o.main);t.cullLand?.();try{if(o.primed!==false&&t.prime){t.prime(r,t.camera);r.autoClear=false}r.render(t.scene,t.camera)}finally{r.autoClear=auto;t.visibility?.restore()}},
  /** One full-screen pass by itself, on the inputs of the last frame. */
  target:{airLight:()=>o.rough,smoothAir:()=>o.beams,compose:()=>o.airy_,integrate:()=>o.history,bright:()=>o.bloom,develop:()=>null},
  pass(k){r.setRenderTarget(lab.target[k]());r.render(o[k],o.draw)},
  read(k){const q=lab.target[k]();if(!q){const w=r.domElement.width,h=r.domElement.height,p=new Uint8Array(w*h*4);lab.pass(k);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);return [p]}
   lab.pass(k);return q.textures.map((x,i)=>{if(x.type!==1016)return new Uint16Array(4);const p=new Uint16Array(q.width*q.height*4);r.readRenderTargetPixels(q,0,0,q.width,q.height,p,undefined,i);return p})},
  /** Milliseconds per run of a pass, original and edited, taking turns; and how
   * far the results differ (attachment by attachment, in 1/255). */
  async tune(k,edits,{rounds=15,runs=14}={}){
   const m=o[k].material||o[k].children[0].material,src=m.fragmentShader,out={},wait=()=>{const q=lab.target[k]();r.setRenderTarget(q);q?(gl.readBuffer(gl.COLOR_ATTACHMENT0),gl.readPixels(0,0,1,1,gl.RGBA,gl.HALF_FLOAT,new Uint16Array(4))):gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
   const list=[['base',src],...Object.entries(edits).map(([n,pairs])=>{let s=src;for(const [a,b] of pairs){if(!s.includes(a))throw Error(n+': missing '+a.slice(0,60));s=s.split(a).join(b)}return [n,s]})]
   const put=s=>{if(m.fragmentShader!==s){m.fragmentShader=s;m.needsUpdate=true}}
   const time={};for(const [n,s] of list){put(s);lab.pass(k);wait();time[n]=[]}
   for(let i=0;i<rounds;i++){for(const [n,s] of i&1?[...list].reverse():list){put(s);lab.pass(k);wait();const a=performance.now();for(let j=0;j<runs;j++)lab.pass(k);wait();time[n].push((performance.now()-a)/runs)}await new Promise(q=>setTimeout(q))}
   put(src);const ref=lab.read(k)
   for(const [n,s] of list){put(s);const got=lab.read(k);out[n]={time:time[n],diff:got.map((p,i)=>{let c=0,sum=0,max=0;const f=p instanceof Uint8Array?x=>x/255:lab.half;for(let j=0;j<p.length;j++)if(p[j]!==ref[i][j]){const e=Math.abs(f(p[j])-f(ref[i][j]))*255;c++;sum+=e;max=Math.max(max,e)}return [c/p.length*100,sum/p.length,max]})}}
   put(src);r.setRenderTarget(null);return out
  },
  /** An empty picture is fast, and proves nothing. */
  alive(){
   if(gl.isContextLost())throw Error('The graphics context was lost')
   lab.main();const p=new Uint16Array(4*64);r.readRenderTargetPixels(o.main,o.main.width>>1,o.main.height>>2,64,1,p);if(o.hdr&&!p.some(Boolean))throw Error('Nothing was drawn')
   const e=gl.getError();if(e)console.log('gl error '+e)
  },
  /** Milliseconds per call of `what`, up to the finished picture. */
  burst(what,n){const f=lab[what],end=what==='main'?drain:flush;for(let i=0;i<2;i++)f();end();const a=performance.now();for(let i=0;i<n;i++)f();end();return (performance.now()-a)/n},
  /** Replace shader text wherever it occurs. Says how many materials changed. */
  edit(pairs){
   const list=[]
   for(const m of materials()){
    if(!m.isShaderMaterial)continue
    const was=[m.vertexShader,m.fragmentShader];let now=was
    for(const [a,b] of pairs)now=now.map(s=>s.split(a).join(b))
    if(now[0]!==was[0]||now[1]!==was[1])list.push([m,was,now])
   }
   const put=k=>{for(const x of list){[x[0].vertexShader,x[0].fragmentShader]=x[k];x[0].needsUpdate=true}}
   return {on(){put(2)},off(){put(1)},count:list.length}
  },
  hide(test){const l=[];t.scene.traverse(q=>{if((q.isMesh||q.isLine||q.isPoints)&&test(q))l.push(q)});return {on(){for(const q of l){q.wasLayers=q.layers.mask;q.layers.mask=0}},off(){for(const q of l)q.layers.mask=q.wasLayers},count:l.length}},
  variants:{base:{on(){},off(){}}},
  /** Which variants take turns, and for how long. Returns raw rounds. */
  async race(names,{what='main',frames=6,ms=2500,min=8}={}){
   const rows=[],end=performance.now()+ms
   lab.alive()
   // Compile and upload before the clock runs.
   for(const n of names){const v=lab.variants[n];v.on();for(let i=0;i<3;i++)lab[what]();drain();v.off()}
   for(let k=0;performance.now()<end||k<min;k++){
    const row={},order=k&1?[...names].reverse():names
    for(const n of order){const v=lab.variants[n];v.on();row[n]=lab.burst(what,frames);v.off()}
    rows.push(row);if(k%4===3)await new Promise(q=>setTimeout(q,0))
   }
   lab.alive();return rows
  },
  /** The unfiltered main picture, square root of light, as floats. */
  snap(name='base',target=o.main){
   const v=lab.variants[name];v.on();lab.main();const n=target.width*target.height*4
   const raw=o.hdr?new Uint16Array(n):new Uint8Array(n);r.readRenderTargetPixels(target,0,0,target.width,target.height,raw);v.off()
   return {w:target.width,h:target.height,raw}
  },
  half(x){const e=x>>10&31,f=x&1023,s=x&32768?-1:1;return s*(e?e===31?64:2**(e-15)*(1+f/1024):f*2**-24)},
  /** How far a variant's picture is from another's, in 1/255 of display range. */
  differ(a,b){
   const p=lab.snap(a),q=lab.snap(b),k=p.w*p.h,d=new Float32Array(k);let changed=0,sum=0,signed=0
   for(let i=0;i<k;i++){let m=0;for(let c=0;c<3;c++){const x=p.raw[i*4+c],y=q.raw[i*4+c];if(x!==y){const e=(Math.min(1.5,lab.half(y))-Math.min(1.5,lab.half(x)))*255;m=Math.max(m,Math.abs(e));signed+=e}}if(m){changed++;sum+=m;d[i]=m}}
   const s=d.slice().sort();return {changed:changed/k,mean:sum/k,bias:signed/k/3,p99:s[k*.99|0],p999:s[k*.999|0],max:s[k-1]}
  }
 }
 return lab
})()
