import {test,sleep} from './browser.mjs'
import {server,domain,nested} from './static.mjs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const web=await server()
try{
 const cases=process.argv.length>2?process.argv.slice(2):['frame','site','file']
 for(const name of cases){
  let requests=0
  const refused=[]
  const opts={
    url:name==='frame'?domain+'/embed':name==='file'?pathToFileURL(path.resolve('dist/index.html')).href:domain+nested,
    warm:700,frameSelector:name==='frame'?'iframe':null,
    setup:page=>page.on('request',req=>{
      const u=req.url()
      requests++
      if(!['blob:','data:','file:',domain+'/'].some(x=>u.startsWith(x)))refused.push(u.slice(0,120))
    })
  }
  await test(async(page,errors,frame)=>{
    const start=await frame.evaluate(()=>susten.c.s)
    await page.mouse.click(588,470)
    await page.keyboard.down('w')
    await sleep(1450)
    await page.keyboard.up('w')
    await page.keyboard.press('c')
    await sleep(500)
    await page.screenshot({path:'reports/build-'+name+'.jpg',quality:94})
    const data=await frame.evaluate(()=>({
      loadMs:Math.round(susten.phases.at(-1)[1]),origin:globalThis.origin,station:susten.c.s,speed:susten.c.u,mode:susten.mode,audio:susten.audio.kind,context:susten.audio.context?.state,
      loaded:document.getElementById('load').classList.contains('done'),err:susten.stage.renderer.getContext().getError()
    }))
    console.log(name,data,{requests,refused,errors:errors.length})
    assert.equal(data.err,0)
    assert.equal(data.context,'running')
    assert(data.audio==='worklet'||data.audio==='processor')
    assert.equal(errors.length,0)
    assert.equal(refused.length,0)
    assert(data.loaded&&data.station>start+1&&data.speed>0&&data.mode===1)
    if(name==='frame')assert.equal(data.origin,'null')
    await page.keyboard.press('c')
    await page.keyboard.press('4')
    await page.keyboard.press('p')
    await page.setViewport({width:937,height:710,deviceScaleFactor:1})
    await sleep(740)
    const resized=await frame.evaluate(()=>[susten.stage.renderer.domElement.width,susten.stage.renderer.domElement.height,susten.mode,susten.pilotOn])
    // Under load the picture has fewer pixels, but always this shape.
    assert(Math.abs(resized[0]/resized[1]-937/710)<.01&&resized[0]<=937,String(resized));assert.deepEqual(resized.slice(2),[2,true])
    // Replay, photo and road book must work without storage or downloads.
    await sleep(2500)
    await page.keyboard.press('f');await sleep(900)
    const film=await frame.evaluate(()=>[susten.game.state,susten.game.film.t>susten.game.tape.start])
    await page.keyboard.press('x');await sleep(1500)
    await page.keyboard.press('Enter')
    await frame.waitForFunction(()=>susten.game.photo.last,{timeout:30000})
    const photo=await frame.evaluate(()=>[susten.game.state,susten.game.photo.last,!!document.getElementById('card')])
    await sleep(500);await page.screenshot({path:'reports/build-'+name+'-photo.jpg',quality:90})
    for(let i=0;i<4&&await frame.evaluate(()=>susten.game.state!=='drive');i++){await page.keyboard.press('Escape');await sleep(300)}
    await page.keyboard.press('Tab');await sleep(400)
    const book=await frame.evaluate(()=>[susten.game.state,document.querySelectorAll('#book .rows button').length])
    await page.keyboard.press('Escape');await sleep(300)
    const end=await frame.evaluate(()=>[susten.game.state,!!susten.game.local,susten.stage.renderer.getContext().getError()])
    console.log(name,JSON.stringify({film,photo,book,end,errors}),refused)
    assert.equal(film[0],'film');assert.equal(photo[0],'photo');assert.deepEqual(book,['book',12]);assert.equal(end[0],'drive');assert.equal(end[2],0)
    assert.equal(errors.length,0);assert.equal(refused.length,0)
  },opts)
 }
}finally{web.closeAllConnections();web.close()}

// Every case has passed. Timers left behind by the browser would keep node up for minutes.
process.exit(process.exitCode||0)
