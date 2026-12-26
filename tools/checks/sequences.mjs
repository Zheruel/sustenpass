// Fixed 40 fps captures from the unmodified output, including camera cuts.
import {test} from '../browser.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const url=process.env.CAR_URL||pathToFileURL(resolve('dist/index.html')).href
const out=process.argv[2]||'.tmp/sequences'
await test(async(page,errors)=>{
 for(const native of [true,false]){
  for(const [name,s,dir,view,v,paint] of [
   ['forest',3455,1,0,26,'#c2121f'],['rails',14377,1,0,39,'#f3f6f8'],['exit',4371,1,2,23],
   ['down',2525,-1,2,13],['brake',1118,-1,1,32],['cuts',836,1,0,26,'#3f8f3a'],
   ['village',439,-1,1,20],['cliff',5350,-1,1,22]]){
   if(process.env.CUTS&&name!=='cuts')continue
   const path=out+'/'+(native?'native':'reconstructed')+'/'+name
   mkdirSync(path,{recursive:true})
   const result=await page.evaluate(async({name,native,s,dir,view,v,paint})=>{
    const {stage:t,game:g,c}=susten,r=t.renderer
    susten.freeze=true;t.fit.hold=native;g.awake(true);t.economy(0)
    if(native)r.setSize(1920,1080,false)
    else t.fit.put(10)
    g.garage.paint=paint||'#1b67c9';g.wear();g.mode=view
    g.jump(s,dir,v,(dir>0?g.pilot.up:g.pilot.down).line[s]);g.pilotOn=true
    g.frame(1/60);await t.ortho.ready();g.frame(0);await t.meadow.planted
    for(let i=0;i<12;i++)susten.simulate(3)
    const frames=[],start=c.s,speed=c.u
    for(let i=0;i<48;i++){
     if(name==='cuts')g.mode=Math.floor(i/16)
     if(name==='brake'&&i===5){g.pilotOn=false;g.controls.brake=1}
     susten.simulate(3)
     frames.push(r.domElement.toDataURL('image/jpeg',.92).split(',')[1])
    }
    if(name==='brake')g.controls.brake=0
    return {frames,start,end:c.s,speed,final:c.u,input:t.optics.main.width,output:t.optics.history.width,gl:r.getContext().getError()}
   },{name,native,s,dir,view,v,paint})
   const {frames,...stats}=result
   console.log(name,JSON.stringify(stats));assert.equal(stats.gl,0)
   assert.ok(native?stats.input===stats.output:stats.input<stats.output)
   frames.forEach((f,i)=>writeFileSync(path+'/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(f,'base64')))
  }
 }
 assert.deepEqual(errors,[])
},{url})
