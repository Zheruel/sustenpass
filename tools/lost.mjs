// Leaves the road everywhere at speed and at an angle, then lets somebody who
// only knows full throttle try to get back. Lists the places nobody leaves.
// node tools/lost.mjs [step in metres] [seed] [-t]
import {test} from './browser.mjs'
const step=+process.argv[2]||40,seed=+process.argv[3]||1
await test(async page=>{
 const r=await page.evaluate(async({step,seed,trace})=>{
  const m=await import('/tools/people.js'),g=susten.game,{c}=g;m.use(g.road,g.line);susten.freeze=true;g.wander.stop();g.opening=false;g.forget()
  let n=seed*7919;const rand=()=>{n=(Math.imul(n,1664525)+1013904223)|0;return (n>>>0)/4294967296}
  let helped=0;const R=g.recover;g.recover=function(){helped++;R.call(this)}
  const out=[],times=[];let runs=0,left=0
  for(let s=400;s<16000;s+=step){
   const dir=rand()<.5?1:-1,side=rand()<.5?1:-1,turn=.25+rand()*.5
   g.jump(s,dir,25+rand()*35);const who=m.PEOPLE.wrecker(dir);runs++
   const track=[];let off=0,longest=0,where=null,held=60+rand()*60;helped=0
   for(let i=0;i<120*50;i++){
    const k=i<held?{gas:1,brake:0,steer:side*turn,handbrake:false,boost:true}:who.input(c)
    Object.assign(g.controls,{gas:0,brake:0,steer:0,handbrake:false,boost:false,analog:false},k);g.advance(1/120)
    const lost=c.away||Math.abs(c.lateral)>c.path.width+1;off=lost?off+1/120:0
    if(off>longest){longest=off;where=[c.s|0,c.lateral|0,(c.u*3.6)|0,c.under,c.struck].join(' ')}
    if(i%30===0)track.push([c.s|0,c.lateral.toFixed(1),c.path.width.toFixed(1),(c.u*3.6)|0,c.v.toFixed(1),c.contact||0,c.over.toFixed(1),c.lean.toFixed(2),(c.y-c.path.y).toFixed(1),c.hop.toFixed(1),(c.yaw-c.path.h).toFixed(2),c.backing>0?'back':'',c.struck||''].join('/'))
    if(i>120*12&&off===0)break
   }
   if(longest>1)left++;times.push(longest);if(longest>12)out.push(s+' '+dir+' '+longest.toFixed(0)+'s helped '+helped+' at '+where+(trace?'\n'+track.slice(-80,-20).join('  '):''))
  }
  times.sort((a,b)=>a-b);return {runs,left,median:times[times.length>>1],p95:times[times.length*.95|0],out}
 },{step,seed,trace:process.argv.includes('-t')})
 console.log(r.out.join('\n'));delete r.out;console.log(r)
})
