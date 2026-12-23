import {test,sleep} from './browser.mjs'
import {writeFileSync,appendFileSync} from 'node:fs'
const draft=process.argv.includes('--draft')
const spring=process.argv.includes('--spring')
const edges=spring||process.argv.includes('--edges')
const out=spring?'.tmp/stage3/master.webm':edges?(draft?'.tmp/stage2/sample.webm':'.tmp/stage2/master.webm'):draft?'.tmp/draft.webm':'.tmp/master.webm'
await test(async(page,errors)=>{
 await page.keyboard.press('p')
 await sleep(600)
 await page.evaluate(async ({draft,edges,spring})=>{
   const g=susten
   function place(s,m){
     g.pilotOn=true;g.mode=m;g.jump(s,1,Math.min(31,g.pilot.up.speed[s]*.85))
   }
   const shots=spring?[[228,0,5],[795,1,5],[2560,0,4],[3423,2,5],[5360,1,4],[6150,0,4],[7378,2,4],[10557,1,4]]:edges?(draft?[[10578,0,5],[14558,1,5],[15683,0,5]]:[[238,0,4],[1668,1,4],[5365,0,5],[7378,2,4],[10571,0,5],[11716,1,4],[14560,0,5],[15695,1,4]]):draft?[[4250,0,8],[7380,2,4]]:[[241,0,6],[2540,1,5],[4240,0,9],[7360,2,6],[12475,0,6],[14520,0,7]]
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
 },{draft,edges,spring})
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
},{url:process.env.CAR_URL||'http://127.0.0.1:5185/'})

