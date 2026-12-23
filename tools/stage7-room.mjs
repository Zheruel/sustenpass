import puppeteer from 'puppeteer-core'
import {mkdtemp,rm} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const profile=await mkdtemp(path.resolve('.tmp/chrome-'))
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,userDataDir:profile,args:['--mute-audio','--use-angle=metal','--enable-gpu','--disable-background-networking']})
try{
 const page=await browser.newPage()
 page.on('pageerror',err=>{console.error(err);process.exitCode=1})
 for(const file of ['index','views','traversals']){
   await page.goto(pathToFileURL(path.resolve('reports/stage7/'+file+'.html')).href)
   console.log(file,await page.evaluate(async file=>{
     if(file==='index'){
       const p=document.querySelector('audio')
       let count=0
       for(const b of document.querySelectorAll('button')){
         b.click()
         await new Promise((ok,fail)=>{p.onloadedmetadata=ok;p.onerror=fail})
         if(!p.duration)throw Error('missing clip')
         count++
       }
       return count
     }
     const select=document.querySelector('select')
     for(let i=0;i<select.length;i++){
       select.selectedIndex=i
       select.onchange()
       await Promise.all([...document.images].map(img=>img.decode()))
     }
     return select.length
   },file))
 }
}finally{await browser.close();await rm(profile,{recursive:true,force:true})}
