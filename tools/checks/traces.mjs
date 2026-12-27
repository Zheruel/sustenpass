// What a drive leaves behind survives the page, and the road crew repairs it.
//   node tools/checks/traces.mjs [dist] [pictures]
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {test,sleep} from '../browser.mjs'
import {address} from '../lab/index.mjs'
const [dist='dist',out]=process.argv.slice(2);if(out)mkdirSync(out,{recursive:true})
await test(async(page,errors)=>{
 const hush=()=>page.evaluate(()=>{const s=susten;s.freeze=true;s.stage.fit.hold=true;s.stage.economy?.(0);document.head.insertAdjacentHTML('beforeend','<style>body *{visibility:hidden}canvas#drive{visibility:visible!important}</style>')})
 const state=()=>page.evaluate(()=>{const {c,stage,game}=susten,e=c.edges,w=stage.wreck,sum=a=>a.reduce((x,y)=>x+y,0);return {gone:sum(e.gone[1])+sum(e.gone[-1]),bent:[1,-1].reduce((n,s)=>n+e.bend[s].filter(v=>v).length,0),fallen:e.fallen.size,moved:w.moved.size,closed:w.closed.length,grass:game.traces.list.length,shown:sum(game.traces.shown)}})
 const frames=n=>page.evaluate(n=>{for(let i=0;i<n;i++)susten.simulate(1)},n)
 const pic=async(name,q)=>{if(!out)return;await page.evaluate(q=>{const {c,stage:t,road}=susten,p=road.at(q.s,{}),l=q.l,cam=t.camera;cam.position.set(p.x-p.sn*l-p.c*q.back,p.y+q.up,p.z+p.c*l-p.sn*q.back);cam.up.set(0,1,0);const L=q.to;cam.lookAt(p.x-p.sn*L,p.y+.4,p.z+p.c*L);cam.fov=45;cam.updateProjectionMatrix();t.optics.reset?.();for(let i=0;i<30;i++){t.meadow?.update(c);t.render(c,1/60)}},q);await page.screenshot({path:`${out}/${name}.jpg`,quality:92})}
 await hush()
 const spot=await page.evaluate(()=>{
  const {road,c,game,stage}=susten,r=road,find=(k,n=14)=>{for(let s=1500;s<15000;s++)for(const side of [1,-1]){let ok=true;for(let i=-n;i<=n&&ok;i++)ok=r.data[14*(s+i)+(side<0?10:12)]===k&&!r.data[14*(s+i)+8];if(ok&&Math.abs(r.val(s,4))<.006)return {s,side}}}
  const hit=(s,side,v,a)=>{game.jump(s-14,1,0);c.reset(s-14,1,v/3.6,side*.6);c.yaw+=side*a/57.3;c.absorb();susten.pilotOn=false;game.controls={gas:0,brake:0,steer:0};for(let i=0;i<150;i++)susten.simulate(2)}
  const rail=find(1);hit(rail.s,rail.side,125,30)
  // A thing beside the road that a car can push over.
  let thing;for(const list of stage.world.marks.values())for(const m of list)if(!thing&&(m.mesh||m.part)&&/sign|stone|post/.test(m.kind)&&m.s>2000&&m.s<15000)thing=m
  c.edges.log.push({t:game.session.now,mark:thing.group||thing,bent:0,at:thing});(thing.group||thing).gone=true;c.edges.say({type:'mark',mark:thing,kind:thing.kind,x:thing.x,z:thing.z,vx:5,vz:2,n:[1,0]})
  // And a stretch over the meadow.
  let g;for(let s=600;s<16000&&!g;s+=7){const p=road.at(s,{});if(p.tunnel||p.bridge)continue;for(const side of [1,-1]){const l=side*(p.width+3.4),x=p.x-p.sn*l,z=p.z+p.c*l;if(stage.world.surface(x,z)==='grass'&&!stage.world.hit(x,z,2)&&Math.abs(stage.world.land(x,z)-p.y)<.5){g={s,side,l};break}}}
  game.jump(g.s,1,0);const P=road.at(g.s,{});for(let i=0;i<40;i++){const f=-10+i*.6,x=P.x-P.sn*g.l+P.c*f,z=P.z+P.c*g.l+P.sn*f;stage.meadow.trail({x,z,yaw:P.h,away:true,hop:0})}
  return {rail,g,thing:[thing.kind,thing.s,thing.x,thing.z]}
 })
 await frames(4)
 const a=await state();console.log(JSON.stringify(spot),JSON.stringify(a))
 assert(a.gone>0,'the rail broke');assert(a.moved>=1);assert(a.grass>=30)
 await page.evaluate(()=>susten.game.traces.save());await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.susten,{timeout:100000});await sleep(800);await hush()
 await page.evaluate(s=>{susten.game.jump(s,1,0);susten.pilotOn=false},spot.g.s);await frames(90)
 const b=await state();console.log('after reload',JSON.stringify(b))
 assert.equal(b.gone,a.gone,'the gap is still there');assert(b.fallen>=1&&b.moved>=1,'and what was knocked over');assert(b.closed>=1,'closed by the road crew');assert.equal(b.grass,a.grass);assert(b.shown>=18,'the grass is flat again')
 await pic('grass',{s:spot.g.s,l:0,back:9,up:3.2,to:spot.g.l})
 await page.evaluate(s=>susten.game.jump(s-60,1,0),spot.rail.s);await page.evaluate(()=>susten.stage.ortho.ready());await frames(10);await pic('gap',{s:spot.rail.s+3,l:-spot.rail.side*1.5,back:7,up:1.7,to:spot.rail.side*4})
 await page.evaluate(()=>{for(let i=0;i<3;i++)susten.game.lap()});await frames(4)
 const d=await state();console.log('three runs later',JSON.stringify(d))
 assert.equal(d.gone+d.bent+d.fallen+d.moved+d.closed,0,'repaired');await pic('mended',{s:spot.rail.s+3,l:-spot.rail.side*1.5,back:7,up:1.7,to:spot.rail.side*4})
 assert.deepEqual(errors,[]);console.log('Passed: tracks in the grass, broken rails and fallen things survive a reload; the road crew repairs them after three runs.')
},{url:address(dist),warm:500,quiet:true,lasting:true,viewport:{width:1280,height:720,deviceScaleFactor:1}})
