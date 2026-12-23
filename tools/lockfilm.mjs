import {test,sleep} from './browser.mjs'
import {writeFileSync,appendFileSync} from 'node:fs'
const out='.tmp/stage5/master.webm'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(600)
 await page.evaluate(async ()=>{
   const g=susten
   const draw=g.stage.render.bind(g.stage),carUpdate=g.car.update.bind(g.car)
   const poses=[],events=[]
   let action='',start=0,peak=0
   function place(s,m,duration,what=''){
     action=what;start=performance.now()
     g.pilotOn=what!=='lock'
     g.mode=m;g.jump(s,1,what==='lock'||what==='wheel'?0:Math.min(31,g.pilot.up.speed[s]*.85))
   }
   g.car.update=(c,mode)=>{
     if(action==='lock'){
       const rack=.56*Math.sin((performance.now()-start)*.000785398)
       peak=Math.max(peak,Math.abs(rack))
       carUpdate({...c,steer:rack},mode)
     }else carUpdate(c,mode)
   }
   g.stage.render=(c,dt)=>{
    const t=(performance.now()-start)*.001
    if(action==='wheel'||action==='paint'){
      const cam=g.stage.camera,base=g.car.root.children[0]
      base.updateWorldMatrix(true,true)
      const p=a=>base.localToWorld(cam.position.clone().fromArray(a))
      const q=action==='wheel',theta=.43+t*.122
      cam.position.copy(p(q?[-2.5,.51,-1.06]:[-5.66*Math.sin(theta),1.25,-5.66*Math.cos(theta)]))
      cam.up.set(0,1,0).applyQuaternion(base.getWorldQuaternion(cam.quaternion.clone()))
      cam.lookAt(p(q?[-.79,.356,-1.296]:[0,.62,-.13]))
      cam.near=.145;cam.fov=q?32:32.2;cam.updateProjectionMatrix()
      if(q)poses.push(c.u*3.6)
    }
    draw(c,dt)
   }
   const shots=[[840,0,4,'paint'],[260,0,5,'wheel'],[371,2,4],[840,2,8,'lock'],[15385,2,6],[15941,0,4,'paint'],[16049,2,5]]
   place(...shots[0])
   await new Promise(f=>setTimeout(f,320))
   const sound=g.audio.context.createMediaStreamDestination()
   g.audio.node.connect(sound)
   const capture=document.querySelector('#drive').captureStream(60)
   capture.addTrack(sound.stream.getAudioTracks()[0])
   const recorder=new MediaRecorder(capture,{mimeType:'video/webm;codecs=avc1,opus',videoBitsPerSecond:26000000,audioBitsPerSecond:192000})
   const chunks=[]
   recorder.ondataavailable=e=>chunks.push(e.data)
   const finished=new Promise(f=>recorder.onstop=f)
   recorder.start(500)
   for(let i=0;i<shots.length;i++){
     if(i)place(...shots[i])
     await new Promise(f=>setTimeout(f,1000*shots[i][2]))
   }
   recorder.stop();await finished
   g.freeze=true
   window.film=new Blob(chunks);window.sweep=[peak,Math.min(...poses),Math.max(...poses)]
 })
 const size=await page.evaluate(()=>film.size)
 writeFileSync(out,'')
 for(let pos=0;pos<size;pos+=1000000){
   const data=await page.evaluate(pos=>new Promise(f=>{
     const r=new FileReader()
     r.onload=()=>f(r.result.split(',')[1])
     r.readAsDataURL(film.slice(pos,pos+1000000))
   }),pos)
   appendFileSync(out,Buffer.from(data,'base64'))
 }
 console.log(out,size,errors.length,'Peak rack, wheel speed range (km/h)',await page.evaluate(()=>sweep))
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

// Close residual capture timers once the temporary browser has closed.
process.exit(process.exitCode??0)

