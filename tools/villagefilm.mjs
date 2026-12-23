import {test,sleep} from './browser.mjs'
import {writeFileSync,appendFileSync} from 'node:fs'
const out='.tmp/stage4/master.webm'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(600)
 await page.evaluate(async ()=>{
   const g=susten
   const props=new (await import('/src/encounters.js')).Models(g.stage)
   const draw=g.stage.render.bind(g.stage)
   let item=null
   g.stage.render=(c,dt)=>{
    if(item){
      const {set,s,d,y,v}=item,t=(performance.now()-item.start)*.001
      const station=s+t*v,p=g.road.position(station,1.33)
      for(const w of set.wheels??[])w.rotation.x=-v*t/w.position.y
      set.legs?.forEach((m,j)=>m.rotation.x=.22*Math.sin(t*7.8+j*Math.PI))
      set.limbs?.forEach((m,j)=>m.rotation.x=.18*Math.sin(t*4.4+[0,3.14,4.71,1.57][j]))
      if(set.head)set.head.rotation.set(-.05+.096*Math.cos(t*4.4),.117*Math.sin(t*2.7),0)
      props.material.uniforms.glow.value=.5+.5*Math.cos(t*14)
      props.place(set,p.x,p.y+.006,p.z,p.h,p.grade,p.bank)
      const cam=g.stage.camera,angle=.41+t*.262
      cam.position.copy(g.road.position(station+Math.cos(angle)*d,1.33-Math.sin(angle)*d,y))
      const target=g.road.position(station,1.33,set.head?.79:set.legs?.88:1.41)
      cam.lookAt(target.x,target.y,target.z);cam.fov=53;cam.updateProjectionMatrix()
    }
    draw(c,dt)
   }
   function place(s,m,duration,kind,d,y,v){
     props.hide();item=null
     g.pilotOn=true;g.mode=m;g.jump(kind?s-21:s,1,kind?0:Math.min(31,g.pilot.up.speed[s]*.85))
     if(kind){
       g.pilotOn=false
       item={set:props.get(kind),s,d,y,v,start:performance.now()}
     }
   }
   const shots=[[241,0,5],[365,1,4],[470,2,4],[10935,0,5],[15948,1,5],[288,0,3,'bus',10.6,2.2,6],[871,0,3,'rider',2.52,1.38,4],[852,0,3,'cow',3.3,1.12,.73],[15879,0,3,'plough',9.8,2.42,3.6]]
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
   window.film=new Blob(chunks)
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
 console.log(out,size,errors.length)
},{url:process.env.CAR_URL||'http://127.0.0.1:5184/'})

