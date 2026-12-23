import {writeFileSync} from 'node:fs'
const base=process.argv.includes('--before')
const {FlatSix,idleState}=await import(base?'../.tmp/stage6/engine.js':'../src/engine.js')
const folder='reports/stage6/', sr=48000, tag=base?'before':'after'
function render(name,duration,source){
 const engine=new FlatSix(sr),p=idleState(),size=duration*sr,a=new Float32Array(size),b=new Float32Array(size)
 const ts=process.cpuUsage()
 for(let i=0;i<size;i+=800){
   source(i/sr,p)
   engine.set(p)
   for(let j=i;j<i+800;j+=128)engine.render(a.subarray(j,Math.min(j+128,i+800)),b.subarray(j,Math.min(j+128,i+800)))
 }
 const time=process.cpuUsage(ts)
 console.log(name,duration,'s',((time.user+time.system)/duration/1e4).toFixed(2),'% of one core')
 wave(folder+name+'.wav',a,b)
}
function wave(file,a,b){
 const bin=Buffer.alloc(44+a.length*4)
 bin.write('RIFF',0);bin.writeUInt32LE(bin.length-8,4);bin.write('WAVEfmt ',8)
 bin.writeUInt32LE(16,16);bin.writeUInt16LE(1,20);bin.writeUInt16LE(2,22)
 bin.writeUInt32LE(sr,24);bin.writeUInt32LE(sr*4,28);bin.writeUInt16LE(4,32);bin.writeUInt16LE(16,34)
 bin.write('data',36);bin.writeUInt32LE(bin.length-44,40)
 for(let i=0;i<a.length;i++){
   if(!Number.isFinite(a[i]+b[i])||Math.max(Math.abs(a[i]),Math.abs(b[i]))>=1)throw Error('Invalid signal '+i)
   bin.writeInt16LE(Math.round(a[i]*32767),44+4*i)
   bin.writeInt16LE(Math.round(b[i]*32767),46+4*i)
 }
 writeFileSync(file,bin)
}

function interp(t,points){
 for(let i=1;i<points.length;i++){
 const [a,x]=points[i-1],[b,y]=points[i]
 if(t<=b)return x+(y-x)*(t-a)/(b-a)
 }
 return points.at(-1)[1]
}
const curve=[[0,950],[3.6,950],[4.05,4200],[4.6,4900],[5.91,8930],[6.02,5780],[8.65,8880],[8.76,6360],[12.35,8750],[13,8090],[14,5400],[14.15,7410],[15,4540],[15.16,6840],[16.4,3510],[17,3770],[18.8,8820],[18.91,5680],[21.5,8400],[22.6,5900],[22.75,8900],[23,8990],[25,8990],[26.5,6600],[28,5320]]
render(tag,28,(t,p)=>{
 const shift=[5.9,8.64,14,15,18.79,22.6].filter(x=>t>=x).length
 const limit=t>=23&&t<25&&t%.117<.055
 const gas=t<3.6||t>=12.35&&t<16.75||t>=21.5&&t<22.79||t>=25?0:1
 Object.assign(p,{start:1,rpm:interp(t,curve)-(limit?170:0),shift,gear:[1,2,3,2,1,2,1][shift],limiter:+limit,
 gas:limit?0:gas,throttle:gas,speed:interp(t,[[0,0],[3.6,0],[6,21],[8.7,33],[12.35,46],[16.4,9],[18.8,21],[21.5,31],[22.7,21],[25,21],[28,13]]),
 brake:+(t>13&&t<16.35||t>21.6&&t<22.58),slip:Math.max(0,.52-Math.abs(t-16.6)*.73),
 houses:+(t<5),stone:+(t>13&&t<18),tunnel:+(t>18&&t<25.5)})
})
// Rounded firing-order measurements from onboard.wav. Throttle is inferred.
const ref=[[3,5780],[3.4,6500],[4,7330],[4.6,8140],[4.95,8580],[5.12,5970],[5.34,6350],[6.4,7140],[7.4,7840],[8.23,8370],[8.5,8020],[8.72,6650],[10,7150],[11,7500]]
render('match-'+tag,8,(t,p)=>{
 t+=3
 const shift=+(t>=4.94)+ +(t>=8.45)
 Object.assign(p,{shift,gear:2+shift,rpm:interp(t,ref),inside:1,gas:1,throttle:1,speed:30+(t-3)*3.3})
})
if(!base){
 render('flyby',10,(t,p)=>{
 const x=(5-t)*60,d=Math.hypot(x,5)
 Object.assign(p,{rpm:8000,gas:1,throttle:1,speed:60,listener:{distance:d,side:x/d,closing:60*x/d,angle:Math.atan2(5,x)}})
 })
 render('rate',9,(t,p)=>Object.assign(p,{rpm:7200,gas:.82,throttle:.82,rate:t<3?1:t<6?.5:.25}))
 render('cuts',9,(t,p)=>Object.assign(p,{rpm:6700,gas:.93,speed:41,throttle:.93,listener:t<2||t>=7?null:{distance:t<4?85:13,side:t<4?-.5:.8,closing:0,angle:t<4?0:Math.PI,cut:t===2||t===4}}))
 render('verge',16,(t,p)=>Object.assign(p,{rpm:t<6?950:2900,gas:t<6?0:.1,speed:t<6?0:19,water:+(t>3&&t<7),meadow:+(t<3),trees:+(t>2&&t<6),grip:+(t>7&&t<9),jolt:+(t>9&&t<9.06),edge:t<12?-1:1,rough:+(t>10&&t<14)*.62,snow:+(t>12&&t<14),brake:+(t>=14)}))
 render('places',24,(t,p)=>Object.assign(p,{rpm:5500,gas:t%3<1.6?.7:0,throttle:t%3<1.6?.7:0,speed:24,
 houses:+(t<3),trees:+(t>=3&&t<6),stone:+(t>=6&&t<9),left:1.16,right:.38,tunnel:+(t>=12&&t<15),bank:+(t>=15&&t<18),hood:+(t>=18&&t<21),inside:+(t>=21)}))
}
