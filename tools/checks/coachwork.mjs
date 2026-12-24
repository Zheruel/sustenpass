import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Ray,Vector3,Vector4,Raycaster,Mesh,MeshBasicMaterial,DoubleSide} from 'three'
import {tachCentre,tachPitch} from '../../src/cabin/dash.js'
import {hub,columnAngle} from '../../src/cabin/rim.js'
import {rubber} from '../../src/coach/wipers.js'
import {blades,motor} from '../../src/coach/sweep.js'
import {duck,lampRail} from '../../src/coach/deck.js'
import {tail,across,lampTop,lampBottom} from '../../src/coach/tail.js'
import {bumper} from '../../src/coach/front.js'
import {PDLS} from '../../src/coach/optics.js'
import {diffuser,PIPE_AT,tray} from '../../src/coach/diffuser.js'
import {uncrate} from '../../src/coach/packed.js'
import {mirrors} from '../../src/coach/mirrors.js'
import {mirrorSubset,mirrorView} from '../../src/mirrorView.js'
import {Kit,PAINT,LED,STOP,MIRROR} from '../../src/model.js'

test('both wiper inserts follow the glass at their fitted lengths without crossing',()=>{
 const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 for(let i=0;i<=40;i++){
   const [driver,passenger]=blades.map(b=>rubber(b,i/40))
   for(const [ps,length] of [[driver,525],[passenger,575]]){
     const mm=ps.slice(1).reduce((sum,p,j)=>sum+gap(p,ps[j]),0)
     assert.ok(Math.abs(mm-length)<.15)
     for(const p of ps){
       assert.ok(p[1]>854&&p[1]<1218&&p[2]>-965&&p[2]<-204)
       assert.ok(Math.abs(p[0])<676)
     }
   }
   for(const a of driver)for(const b of passenger)assert.ok(gap(a,b)>17)
 }
})
test('the wipers hold while paused, park under cover, then resume outside',()=>{
 const turn=motor(),state=new Vector4()
 turn(state,0,1,-1)
 turn(state,.3,1,-1)
 assert.ok(state.x>.4&&state.x<.5)
 const paused=state.clone()
 turn(state,.3,1,-1)
 assert.ok(state.equals(paused))
 for(let i=4;i<=40;i++)turn(state,i*.1,1,16)
 assert.equal(state.x,0)
 assert.ok(state.z<.04)
 for(let i=41;i<=46;i++)turn(state,i*.1,1,-2)
 assert.ok(state.x>.98&&state.z>.8)
})

test('each convex door glass has a single tangent through the centre of all radial strips',()=>{
 const body=new Kit()
 mirrors(body)
 assert.ok(body.p.every(Number.isFinite)&&body.n.every(Number.isFinite))
 const count=[0,0],pole=[0,0]
 for(let i=0;i<body.typ.length;i++){
   if(body.typ[i]!==MIRROR)continue
   const [x,y,z]=body.p.slice(3*i,3*i+3),s=Math.sign(x),side=Number(x>0)
   const dx=x-s*915,dy=y-904
   const n=new Vector3().fromArray(body.n,i*3)
   assert.ok(Math.abs(n.length()-1)<1e-6&&n.z>.93)
   assert.ok(Math.abs(n.x/n.z+.203*s-dx/1080)<1e-6)
   assert.ok(Math.abs(n.y/n.z-.076-dy/1080)<1e-6)
   if(!dx&&!dy){pole[side]++;assert.ok(Math.abs(z+319.14)<1e-6)}
   count[side]++
 }
 assert.equal(count[0],count[1])
 assert.ok(count[0]>100&&pole[0]>16&&pole[0]===pole[1])
})

test('the rear-view mirror sees the full wing and both door mirrors see the near shoulder',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const body=read('body'),seats=read('seats')
 for(const side of [0,-1,1]){
   const v=mirrorView(side),g=mirrorSubset(body,side)
   const {position:p,kind}=g.attributes
   assert.equal(p,body.attributes.position)
   assert.ok(g.index.count>0&&g.index.count<body.index.count*.2)
   const visible=new Set()
   for(const i of g.index.array){
     assert.notEqual(kind.getX(i),MIRROR)
     if(kind.getX(i)!==PAINT)continue
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=(v.x-x)/(z-v.z),w=(y-v.y)/(z-v.z)
     if(u<v.left||u>v.right||w<v.bottom||w>v.top)continue
     if(!side&&z>1.7&&y>1.04)visible.add(Math.sign(Math.round(x*10)))
     if(side&&x*side>.83&&z>.6&&y<.85)visible.add(Math.sign(x))
   }
   assert.deepEqual(visible,new Set(side?[side]:[-1,0,1]))
 }
 assert.ok(mirrorSubset(seats,0).index.count>0)
})

test('all eight running lights and both projectors align with the optical centres behind the covers',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const {position,kind}=read('body').attributes
 const glass=read('glass'),lens=glass.attributes
 const triangles=[]
 for(let i=0;i<glass.index.count;i+=3){
   const ids=[0,1,2].map(j=>glass.index.getX(i+j))
   if(lens.kind.getX(ids[0])===41)triangles.push(ids.map(j=>new Vector3().fromBufferAttribute(lens.position,j)))
 }
 const faces=[]
 for(let i=0;i<kind.count;i++){
   const k=kind.getX(i)
   if(k===LED||k===42)faces.push([k,new Vector3().fromBufferAttribute(position,i).multiplyScalar(1000)])
 }
 const ray=new Ray(new Vector3(),new Vector3(0,0,-1)),hit=new Vector3()
 function check(k,x,y,z,r){
   const centre=new Vector3(x,y,z)
   assert.ok(faces.some(([type,v])=>type===k&&v.distanceTo(centre)<.07),`optical centre ${x},${y},${z}`)
   // Trace forward from the rim as well as the centre. The outside
   // upper lights have the least clearance under the raked glass.
   for(let j=0;j<13;j++){
     const a=j*Math.PI/6,rad=j===12?0:r
     ray.origin.set(x+rad*Math.cos(a),y+rad*Math.sin(a),z).multiplyScalar(.001)
     const exposed=triangles.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&ray.origin.z-hit.z>.010)
     assert.ok(exposed,`cover clearance at ${ray.origin.toArray()}`)
   }
 }
 const {x,y,dx,dy,top,lower,core}=PDLS
 for(const side of [-1,1]){
   check(42,side*x,y,core,27)
   for(const a of [-1,1]){
     check(LED,side*x+a*dx,y+dy,top,13.2)
     check(LED,side*x+a*dx,y-dy,lower,13.2)
   }
 }
})

test('the stitched brow and straight rim leave the full rev scale, gear and speed visible',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const material=new MeshBasicMaterial({side:DoubleSide})
 const wheel=new Mesh(read('wheel'),material),dash=new Mesh(read('dashboard'),material)
 wheel.position.fromArray(hub).multiplyScalar(.001)
 wheel.rotation.x=columnAngle
 wheel.updateMatrixWorld()
 const targets=[[-9,-23],[0,-23],[14.5,-21.5]]
 for(let i=0;i<=40;i++){
  const a=Math.PI*(.85+.0325*i)
  targets.push([44*Math.cos(a),-44*Math.sin(a)])
 }
 // Driver camera relative to the shell, through its normal fore/aft travel.
 const ray=new Raycaster(),axis=new Vector3(1,0,0),origin=new Vector3(...tachCentre)
 for(const z of [.162,.1892,.217]){
  const eye=new Vector3(-.345,1.042,z)
  for(const [x,y] of targets){
   const p=new Vector3(x,y,10.05).applyAxisAngle(axis,tachPitch).add(origin).multiplyScalar(.001)
   ray.set(eye,p.clone().sub(eye).normalize())
   ray.far=eye.distanceTo(p)-.0001
   assert.equal(ray.intersectObjects([dash,wheel]).length,0,'obstruction at '+[x,y,z])
  }
 }
})

function spans(xs,gap){
 const result=[]
 for(const x of xs.sort((a,b)=>a-b)){
   const last=result.at(-1)
   if(!last||x>last[1]+gap)result.push([x,x])
   else last[1]=x
 }
 return result
}

test('each rear lamp has two separate brake modules, below the running light',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const {position,kind}=read('body').attributes
 for(const side of [-1,1]){
   const xs=[]
   for(let i=0;i<kind.count;i++){
     if(kind.getX(i)!==STOP||position.getZ(i)<1.5)continue
     const x=position.getX(i)*side,y=position.getY(i)
     if(x>.48&&y>.72&&y<.738)xs.push(x)
   }
   const bars=spans(xs,.009)
   assert.equal(bars.length,2)
   for(const [a,b] of bars)assert.ok(b-a>.065&&b-a<.084)
   assert.ok(bars[0][0]>.53,'space for reversing lamp')
 }
})

test('the diffuser clears both pipes and carries three strakes on each side',()=>{
 const body=new Kit(),fins=[]
 diffuser(body)
 const {x:X,y:Y,z:Z,outer}=PIPE_AT
 for(let i=0;i<body.typ.length;i++){
   if(body.typ[i]!==45)continue
   const [x,y,z]=body.p.slice(3*i,3*i+3)
   // The outside pair starts farther forward, following the corner.
   if(z>1710&&y<119)fins.push(x)
   if(z<Z-185||z>Z+4)continue
   const d=Math.hypot(Math.abs(x)-X,y-Y+.035*(Z-z))
   assert.ok(d>outer+4,`pipe clearance at ${x},${y},${z}`)
 }
 const blades=spans(fins,12)
 assert.equal(blades.length,6)
 for(const [a,b] of blades)assert.ok(b-a>5&&b-a<10)
 for(const x of [154,306,468]){
   let [,lastY,lastZ]=tray(x,0)
   for(let i=1;i<=128;i++){
     const [,y,z]=tray(x,i/128)
     assert.ok(y>lastY&&z>lastZ,`fold at station ${i} on blade ${x}`)
     lastY=y
     lastZ=z
   }
 }
})

test('the engine lid meets the lamp rail without folding into the lens',()=>{
 // Include the inside of every spline interval, especially the short return
 // beside the quarter panel. The control points alone missed the fold.
 for(let i=0;i<=120;i++){
   const a=i/20,lip=lampRail(a),q=across(lip[0],lip[1])
   const lamp=tail(q,lampTop(q)[0]),end=duck(a,9)
   assert.ok(Math.hypot(...lamp.map((x,j)=>x-end[j]))<.1)
   let height=duck(a,8)[1]
   for(let j=1;j<=20;j++){
     const y=duck(a,8+j/20)[1]
     assert.ok(y<height&&y>=lip[1]-.001,`lid height at ${a}, step ${j}`)
     height=y
   }
 }
})

test('the lamp returns taper into the rear quarter without a point sticking out',()=>{
 let lastZ=Infinity
 const joint=tail(1,lampTop(1)[0])
 for(let i=0;i<=1000;i++){
   const q=i/1000,bottom=lampBottom(q)[0],height=lampTop(q)[0]-bottom
   // The lens sits inside 1.5 mm and 1.2 mm seals up to the end cap.
   if(q<=.989)assert.ok(height>2.7,`clearance at ${q}`)
   assert.ok(height>=0)
   if(q<.85)continue
   const [x,,z]=tail(q,bottom)
   assert.ok(Math.abs(x-joint[0])<6,`shoulder at ${q}`)
   assert.ok(z<lastZ,`fold at ${q}`)
   lastZ=z
 }
 assert.equal(lampTop(1)[0],lampBottom(1)[0])
})

test('packed lamp covers retain the edge coordinates on both sides',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const {kind,uv,position}=read('glass').attributes
 for(const side of [-1,1])for(const lamp of ['headlight','taillight','reflector']){
   const corners=new Set()
   for(let i=0;i<kind.count;i++){
     if(position.getX(i)*side<0)continue
     if(kind.getX(i)!==(lamp==='headlight'?41:20))continue
     if((position.getY(i)<.50)!==(lamp==='reflector'))continue
     const u=uv.getX(i),v=uv.getY(i)
     if((u===0||u===1)&&(v===0||v===1))corners.add(2*u+v)
   }
   assert.equal(corners.size,4,`${lamp} on side ${side}`)
 }
})

test('the front arch mouldings wrap around the lip into both wheel wells',()=>{
 const bytes=readFileSync(new URL('../../public/data/vehicle.bin',import.meta.url))
 const read=uncrate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const g=read('body'),body=new Mesh(g,new MeshBasicMaterial({side:DoubleSide}))
 // Sight along the car's width at the rolled edge and just inside the
 // opening. Test the exported body, including the flange under the spat.
 const ray=new Raycaster()
 for(const s of [-1,1])for(const y of [168,233,324,367,410,453]){
   const lip=-1296-380*Math.sqrt(1-(Math.max(0,y-331)/362)**2)
   for(const dz of [-5,1.8]){
     ray.ray.origin.set(1.05*s,y*.001,(lip+dz)*.001)
     ray.ray.direction.set(-s,0,0)
     const [hit]=ray.intersectObject(body,false)
     assert.ok(hit&&hit.distance<.20)
     assert.equal(g.attributes.kind.getX(hit.face.a),45,`front arch ${s} at ${y} mm, offset ${dz}`)
   }
 }
})

test('the painted front corners rake back towards the splitter on both sides',()=>{
 const body=new Kit()
 bumper(body,new Kit())
 assert.ok(body.p.every(Number.isFinite)&&body.n.every(Number.isFinite))
 for(const side of [-1,1]){
   const edge=y=>{
     let z=Infinity
     for(let i=0;i<body.typ.length;i++){
       if(body.typ[i]!==PAINT||body.p[i*3]*side<700)continue
       if(Math.abs(body.p[i*3+1]-y)<6)z=Math.min(z,body.p[i*3+2])
     }
     assert.ok(Number.isFinite(z))
     return z
   }
   assert.ok(edge(149)-edge(359)>60)
 }
})
