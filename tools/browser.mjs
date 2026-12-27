import puppeteer from 'puppeteer-core'
import {mkdtemp,rm,mkdir} from 'node:fs/promises'
import {rmSync} from 'node:fs'
import path from 'node:path'
let exitTimer
export async function test(run,{url=process.env.CAR_URL||'http://127.0.0.1:5185/',warm=900,flags=[],frameSelector=null,setup=null,quiet=false,lasting=false,viewport={width:1920,height:1080,deviceScaleFactor:1}}={}){
 // A suite can open several browsers in sequence. Never let the cleanup
 // timeout from the previous case terminate the next one during startup.
 clearTimeout(exitTimer)
 const profile=await mkdtemp(path.resolve('.tmp/chrome-'))
 const browser=await puppeteer.launch({
  executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-background-networking','--disable-default-apps','--no-default-browser-check','--no-first-run',...flags],
  userDataDir:profile,headless:true,defaultViewport:viewport,protocolTimeout:300000
 })
 // Whatever ends this script takes its browser and its profile with it.
 process.once('exit',()=>{browser.process()?.kill('SIGKILL');try{rmSync(profile,{recursive:true,force:true,maxRetries:5})}catch{}})
 for(const k of ['SIGTERM','SIGINT','SIGHUP'])process.once(k,()=>process.exit(1))
 try{
  const page=await browser.newPage()
  const errors=[],seen=new Set()
  page.on('console',m=>{if(['warn','warning','error'].includes(m.type())){if(m.type()==='error')errors.push(m.text());if(!seen.has(m.text()))console.log(m.type(),m.text().slice(-1900));seen.add(m.text())}})
  page.on('pageerror',err=>{errors.push(err.message);console.log(String(err),err.stack)})
  page.on('requestfailed',r=>console.log('FAILED',r.url(),r.failure()))
  if(setup)await setup(page)
  const start=Date.now()
  const fatal=new Promise((_,reject)=>page.on('pageerror',reject))
  fatal.catch(()=>{})
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  const frame=frameSelector?await (await page.waitForSelector(frameSelector)).contentFrame():page
  await Promise.race([fatal,frame.waitForFunction(()=>window.susten||document.body.textContent.includes('Loading failed'),{timeout:100000})])
  // Every crash of a check meets an unbroken road, unless it asks otherwise.
  if(!lasting)await frame.evaluate(()=>{if(window.susten?.game)susten.game.lasting=false})
  if(!quiet)console.log('READY',Date.now()-start,await frame.evaluate(()=>{
   const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
   return [c.width,c.height,gl.getParameter(gl.DEPTH_BITS),gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL),document.querySelector('#load').textContent.trim().slice(0,100)]
  }))
  await new Promise(resolve=>setTimeout(resolve,warm))
  await run(page,errors,frame)
  if(errors.length)process.exitCode=1
 } finally {
  // Closing sometimes never returns.
  await Promise.race([browser.close(),new Promise(r=>setTimeout(r,4000))]);browser.process()?.kill('SIGKILL')
  // A forgotten answer must not keep the process alive.
  exitTimer=setTimeout(()=>process.exit(),2500).unref()
  await rm(profile,{recursive:true,force:true,maxRetries:5})
 }
}
export const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function shot(page,s,mode=0,out='main',dir=1,advance=60){
 await page.evaluate(({s,mode,dir,advance})=>{
  const g=window.susten;g.freeze=true;g.mode=mode;g.pilotOn=true
  g.jump(s,dir,Math.min(25,(dir===1?g.pilot.up:g.pilot.down).speed[s]*.85))
  g.simulate(advance)
  document.querySelector('#hint').style.display='none'
 },{s,mode,dir,advance})
 await sleep(110)
 await page.screenshot({path:'reports/'+out+'.jpg',quality:94})
}

