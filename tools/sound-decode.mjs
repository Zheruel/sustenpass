import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export function decodeField(index,data){
 const dir=mkdtempSync(join(tmpdir(),'susten-')),file=join(dir,'field.mp3')
 try{
  // FFmpeg needs a seekable input for gapless trim.
  writeFileSync(file,Buffer.from(data,'base64'))
  const b=execFileSync('ffmpeg',['-v','error','-i',file,'-f','s16le','-'],{maxBuffer:48e6})
  return {index,wave:new Int16Array(b.buffer,b.byteOffset,b.length/2)}
 }finally{rmSync(dir,{recursive:true})}
}

export function pcmBank(index,data){
 const b=Buffer.from(data,'base64')
 return {index,wave:new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)}
}
export async function extendedBank(){
 let bank
 window.sustenRuns=(index,data)=>{
   bank=decodeField(index,data)
   const x=bank.wave
   let peak=0
   for(let i=1;i<5760;i++)if(Math.abs(x[i])>Math.abs(x[peak]))peak=i
   if(x[peak]<6500||peak<index.sync)throw Error('Missing MP3 alignment marker')
   bank.wave=x.subarray(peak-index.sync)
 }
 await import('../public/sound/gt3-runs.js')
 return bank
}
