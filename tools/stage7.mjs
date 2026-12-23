import {writeFileSync} from 'node:fs'
const base=process.argv.includes('--before')
const {FlatSix,idleState}=await import(base?'../.tmp/stage7/src/engine.js':'../src/engine.js')
const folder='reports/stage7/', sr=48000, tag=base?'6':'7'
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
render('drive-'+tag,28,(t,p)=>{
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
render('cockpit-'+tag,8,(t,p)=>{
 t+=3
 const shift=+(t>=4.94)+ +(t>=8.45)
 Object.assign(p,{shift,gear:2+shift,rpm:interp(t,ref),inside:1,gas:1,throttle:1,speed:30+(t-3)*3.3})
})
const tests=[
 ['chase',[[0,1850],[.45,2700],[1,3600],[2.35,6800],[2.55,4500],[4.02,6270],[4.18,4780],[4.39,5750],[4.84,3200],[5.16,4060],[5.52,5660],[5.91,3910],[6.55,5810],[6.99,5170],[7.28,4000],[7.86,6790],[8.49,5560],[9,5900]],[2.35,4.14,5.15],[[0,2.4],[2.51,3.98],[4.16,4.39],[5.19,5.55],[6.19,6.65],[7.31,7.88],[8.55,9]]],
 ['highlights',[[0,6440],[1.84,8870],[1.99,6360],[3.57,7490],[3.8,8130],[4.39,8520],[4.66,8780],[5,8580],[5.42,7950],[8.52,8990],[8.77,5530],[9,6030]],[1.84,8.52],[[0,4.69],[5.42,9]]],
 ['press',[[0,6920],[.37,7000],[.48,5830],[2,8130],[2.53,7510],[2.8,5530],[5,7370],[5.23,6600],[5.81,8100],[6.1,5400],[6.5,6000],[6.75,7800],[7.31,6350],[8,6680],[9,4200]],[.36,2.55,5.22,5.84,6.56],[[.4,2.11],[2.79,4.95],[5.21,5.82],[6.1,6.7],[7.31,8]]]
]
for(const [name,pts,shifts,ranges] of tests)render(name+'-'+tag,9,(t,p)=>{
 const shift=shifts.filter(u=>t>=u).length
 const gas=+ranges.some(([a,b])=>t>=a&&t<b)
 const gear=name==='press'?[2,3,4,3,4,3][shift]:[1,2,3,2][shift]
 Object.assign(p,{rpm:interp(t,pts),gas,throttle:gas,speed:name==='chase'?16:38,gear,shift})
})
if(process.argv.includes('--long')){
 const {Road}=await import('../src/route.js'),{Vehicle}=await import('../src/dynamics.js'),{Pilot}=await import('../src/pilot.js'),{driverSound}=await import('../src/sound-state.js')
 const {readFileSync}=await import('node:fs')
 const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),JSON.parse(readFileSync('public/data/spans.json')))
 road.water=readFileSync('public/data/soundings.bin')
 const pilot=new Pilot(road),c=new Vehicle(road,241)
 render('tour-'+tag,300,(t,p)=>{
   if(t===86)c.reset(10870,1,25)
   if(t===185)c.reset(14550,1,20)
   if(t===264)c.reset(16340,-1,22)
   for(let j=0;j<2;j++)c.step(pilot.command(c))
   driverSound(c,t<115?0:t<177?2:t<216?1:0,1/60,p,(road.water[c.s|0]||0)/255)
 })
}
