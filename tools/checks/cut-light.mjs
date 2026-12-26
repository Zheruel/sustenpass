// Feed the captured pixels back into the check. Motion-vector resets alone
// cannot detect stale indirect illumination on the first frame after a cut.
import sharp from 'sharp'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'.tmp/sequences'
let worst=0
for(const mode of ['native','reconstructed']){
 const values=[]
 for(let i=32;i<40;i++){
  const file=dir+'/'+mode+'/cuts/'+String(i).padStart(3,'0')+'.jpg'
  const img=sharp(file),{width:w,height:h}=await img.metadata()
  const pixels=await img.extract({left:0,top:Math.floor(h*.55),width:Math.floor(w*.5),height:Math.floor(h*.45)}).greyscale().raw().toBuffer()
  values.push(+(pixels.reduce((n,x)=>n+x,0)/pixels.length).toFixed(2))
 }
 const [first,...rest]=values
 const change=Math.max(...rest.map(v=>Math.abs(first-v)))
 console.log(mode,JSON.stringify({values,change}))
 worst=Math.max(worst,change)
}
assert.ok(worst<=15,'cockpit light changed by '+worst.toFixed(2)+' levels on cut')
