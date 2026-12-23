// fit.js on machines that do not exist: what it chooses, how fast it comes
// back, how many frames are late. node tools/fitsim.mjs
import {strict as assert} from 'node:assert'
let now=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true})
globalThis.requestAnimationFrame=()=>{};globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.innerWidth=1920;globalThis.innerHeight=1080
const {Fit}=await import('../src/fit.js')
/** fixed and perPixel in milliseconds, busy(t) how many times slower at t.
 * hard: how much heavier the road is than the opening. */
function run({fixed,mega,busy=()=>1,hard=1.35,seconds=90,load=0,calmAfter=false}){
 now=load*1000;let w=1920,h=1080
 const cost=()=>(fixed+mega*w*h/1e6)*busy(now/1000)
 const stage={renderer:{setSize(a,b){w=a;h=b},setRenderTarget(){},getContext:()=>({readPixels(){}}),capabilities:{maxTextureSize:16384},domElement:{get width(){return w},get height(){return h}}},economy(){},resize(){[w,h]=fit.size()}}
 const fit=new Fit(stage),t0=now
 fit.measure(()=>{now+=cost()});const loading=now-t0,first=w;now=0;if(calmAfter)busy=()=>1
 const log=[[0,w]];let late=0,n=0
 while(now<seconds*1000){
  const need=cost()*hard,gap=Math.max(1,Math.ceil(need/16.667-.02))*16.667
  now+=gap;n++;if(gap>17)late++
  fit.frame(gap,3,false);
  fit.settle(false)
  if(w!==log.at(-1)[1])log.push([Math.round(now/1000),w])
 }
 return {loading:Math.round(loading),first,end:w,late:+(100*late/n).toFixed(1),log:log.map(x=>x.join('s ')).join(', ')}
}
const cases={
 'free':{fixed:3.6,mega:1.35},
 'busy while loading':{fixed:3.6,mega:1.35,load:0,busy:t=>t<8?1.9:1,seconds:60},
 'very busy while loading':{fixed:3.6,mega:1.35,busy:t=>4,seconds:60,calmAfter:true},
 'busy in between':{fixed:3.6,mega:1.35,busy:t=>t>20&&t<35?2.2:1},
 'busy and pixels win nothing':{fixed:10.8,mega:.7,busy:t=>t>20&&t<50?1.6:1},
 'slow chip':{fixed:3,mega:6},
 'slow processor':{fixed:14,mega:.6},
 'very slow':{fixed:12,mega:24}
},out={}
for(const [k,c] of Object.entries(cases))out[k]=run(c)
for(const k in out)console.log(k.padEnd(30),JSON.stringify(out[k]))
assert.equal(out.free.end,1920);assert(out.free.late<1)
assert.equal(out['busy while loading'].end,1920);assert.equal(out['very busy while loading'].end,1920);assert.equal(out['busy in between'].end,1920)
assert(out['slow chip'].late<6&&out['slow chip'].end<1600);assert(out['slow processor'].end>=1300)
