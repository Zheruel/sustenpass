// node --test tools/checks/scenery.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,PerspectiveCamera,Quaternion,BoxGeometry,InstancedMesh,Matrix4,Frustum} from 'three'
import {clipRocks,rockGroup} from '../../src/world/visibleRocks.js'
import {Herd} from '../../src/world/herd.js'
import {facadeShade} from '../../src/facadeShade.js'
import {rosettes} from '../../src/world/rosettes.js'
import {shootsOf,stems} from '../../src/world/planting.js'
import {willowherb} from '../../src/world/willowherb.js'
import {yardGround} from '../yardGround.mjs'
import {approaches} from '../../src/world/approaches.js'
import {batter,fieldstone,stoneCharts,wingStones,mortar} from '../../src/fieldstone.js'
import {Batch,face,rand,pos} from '../../src/graphics.js'
import {facade,roofs} from '../../src/joinery.js'
import {pelargonium,plantBox,windowFlowers} from '../../src/windowFlowers.js'
import {blades,louvres} from '../../src/shutters.js'
import {Road} from '../../src/route.js'
import {SURFACE} from '../../src/physics/tyre.js'
import {runoff} from '../runoff.mjs'
import {Streams} from '../../src/world/streambed.js'
import {streamMesh} from '../../src/world/streams.js'
import {crossing,vaults} from '../../src/bridges.js'
import {marker} from '../../src/masonry.js'
import {pipeRail,barrier} from '../../src/guardrails.js'
import {boundary,guideAt,kerbLevel,linkedGuide,roadGap,run} from '../../src/margin.js'
import {footway} from '../../src/footways.js'
import {crossingDeck} from '../../src/dairySpan.js'
import {Vehicle,DT} from '../../src/dynamics.js'
import {note} from '../../src/world/wreck.js'
import {dairy} from '../../src/dairy.js'
import {dairyLane,dairyTurn} from '../../src/world/hardstanding.js'
import {storehouse} from '../../src/storehouse.js'
import {steinalp} from '../../src/steinalp.js'
import {alpenrose} from '../../src/alpenrose.js'
import {plan} from '../../src/elevation.js'
import {innTerrace} from '../../src/alpenPatio.js'
import {diningRoom,hotelFrame} from '../../src/steingletscher.js'
import {windows} from '../../src/dining.js'
import {bindViews,eachPane,paneAtlas} from '../../src/windowViews.js'
import {pierce} from '../../src/apertures.js'
import {cafe,seating} from '../../src/cafe.js'
import {deck,terraceShade} from '../../src/terrace.js'

const read=name=>readFileSync(new URL('../../public/data/'+name,import.meta.url))
const buildings=JSON.parse(read('buildings.json'))
const land=JSON.parse(read('yards.json'))[0]
const line=read('line.bin')
const road=new Road(new Float32Array(line.buffer,line.byteOffset,line.length/4),[])
const paint=[.44,.078,.073]

test('glazing at the surveyed inns clears the eaves and sloping ground',()=>{
 const world=yardGround(road)
 for(const [s,draw,expected] of [[1101,alpenrose,56],[11003,steinalp,52],[10986,storehouse,22],[10992,dairy,23]]){
  const i=buildings.findIndex(row=>row[1]===s)
  const [p,,,,points,,roof,sections]=buildings[i],verts=[]
  const b=new Batch(),fine=new Batch()
  for(let j=0;j<points.length;j+=3)verts.push(p.map((q,k)=>q+points[j+k]/100))
  draw({world,meadow:{exclude(g){g.dispose()}}},b,fine,p,sections,facadeShade([buildings[i]],[land[i]]),verts,roof)
  let count=0
  for(const g of [b,fine]){
   assert.ok(g.p.every(Number.isFinite)&&g.n.every(Number.isFinite))
   for(let j=0;j<g.p.length;j+=3){
    if(Math.floor(g.color[j]/2+.0001)!==4)continue
    for(let k=0;k<4;k++){
     const [x,y,z]=g.p.slice(j+k*3,j+k*3+3)
     assert.ok(y>world.land(x,z)+.35,'partly buried pane at '+s)
     const on=sections.some(([u,v,a,w,,H])=>{
      const along=(x-u)*Math.cos(a)+(z-v)*Math.sin(a)
      const out=(z-v)*Math.cos(a)-(x-u)*Math.sin(a)
      if(along<0||along>w||out<.07||out>.157)return false
      const t=Math.max(0,Math.min(1,(along-.05)/(w-.1)))*(H.length-1)
      const eave=H[Math.floor(t)]*(1-t%1)+H[Math.ceil(t)]*(t%1)
      return y<eave-.41
     })
     assert.ok(on,'pane outside the wall or under a rafter at '+[s,x,y,z].join(', '))
    }
    count++
    j+=9
   }
  }
  assert.equal(count,expected)
 }
})

test('Alpenrose steps and stone walls block the car but leave the lane and shoulder clear',()=>{
 const [p,,,,,,,walls]=buildings.find(b=>b[1]===1101&&b[7].length===12)
 const frame=plan(p[1],walls[11]),world=yardGround(road),mask=terraceShade()
 const meadow={exclude(g){assert.equal(g.index.count,18);g.dispose()}}
 const initial=mask.map.image.data.slice()
 const boxes=[]
 innTerrace({world,meadow},new Batch(),new Batch(),frame,(...box)=>boxes.push(box),()=>{},mask)
 // One channel per terrace, even though both use the same material.
 const pixels=mask.map.image.data
 assert.ok(pixels.some((v,i)=>i%2===1&&v<56))
 assert.ok(pixels.every((v,i)=>i%2===1||v===initial[i]))
 const treads=boxes.filter(([,x,y,z,w,h])=>x>10&&x<11&&w>2.3&&h===.192)
 assert.equal(treads.length,13)
 for(let i=1;i<treads.length;i++){
  const rise=treads[i][2]-treads[i-1][2],run=treads[i][3]-treads[i-1][3]
  assert.ok(rise>.14&&rise<.18&&run>.285&&run<.35)
 }
 assert.ok(Math.abs(treads.at(-1)[2]+.096-1.204)<1e-6)
 for(let u=9.4;u<24.83;u+=.072){
  const [x,,z]=frame.at(u,0,u<11.82?-1.52:-2.119)
  assert.equal(world.hit(x,z,.1)?.kind,'house')
 }
 for(let s=1091;s<1123;s+=.07){
  const p=road.at(s)
  assert.equal(world.hit(p.x+p.sn*p.width,p.z-p.c*p.width,1.07),null)
 }
 mask.map.dispose()
})

test('the reflection lookup remains on one tile across every pane of the restaurant',()=>{
 const hotel=buildings.find(b=>b[1]===11019)
 const [p,,,,,,,sections]=hotel
 const room=windows(),frame=hotelFrame(p[1],sections)
 diningRoom(new Batch(),new Batch(),p,sections,facadeShade([hotel]),frame.at,room)
 const atlas=JSON.parse(read('frontages.json'))
 assert.equal(atlas.length,paneAtlas.columns*paneAtlas.rows)
 const mesh={geometry:room.pane.geom(),userData:{}}
 bindViews(mesh,atlas,true)
 const {position,color}=mesh.geometry.attributes
 let panes=0
 eachPane(mesh,(i,x,y,z,nx,nz)=>{
  const index=Math.floor(color.getY(i)/32)-1
  assert.ok(index>=0&&index<atlas.length)
  const [u,h,v,a,b]=atlas[index]
  assert.ok(nx*a+nz*b>.9998)
  assert.ok(Math.abs((x-u)*a+(z-v)*b)<.19)
  for(let j=i;j<i+4;j++){
   const offset=(position.getX(j)-u)*nz-(position.getZ(j)-v)*nx
   assert.equal(Math.floor(color.getY(j)/32)-1,index)
   assert.ok(Math.abs(color.getY(j)%32-16-offset)<.0006)
   assert.ok(Math.abs(color.getZ(j)+h-position.getY(j))<.0002)
  }
  panes++
 })
 assert.equal(panes,9)
 mesh.geometry.dispose()
})

test('all nine restaurant windows open through the survey walls and leave the roof line intact',()=>{
 const hotel=buildings.find(b=>b[1]===11019)
 const [p,,,,verts,wall,,sections]=hotel
 const frame=hotelFrame(p[1],sections),room=windows()
 diningRoom(new Batch(),new Batch(),p,sections,facadeShade([hotel]),frame.at,room)
 assert.equal(room.cuts.length,9)
 assert.equal(room.pane.indices.length,9*6)
 const area=([a,b,c])=>.5*Math.hypot(
  (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]),
  (b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1]))
 let loss=0
 for(let i=0;i<wall.length;i+=3){
  const tri=wall.slice(i,i+3).map(k=>p.map((x,j)=>x+verts[3*k+j]/100))
  const parts=pierce(tri,room.cuts)
  if(tri.every(v=>v[1]>p[1]+2.1))assert.deepEqual(parts,[tri])
  const n=face(...tri)
  for(const part of parts){
   const m=face(...part)
   assert.ok(m[0]*n[0]+m[1]*n[1]+m[2]*n[2]>.9999)
   loss-=area(part)
  }
  loss+=area(tri)
 }
 const glass=room.cuts.reduce((x,k)=>x+2*k.half*k.height,0)
 assert.ok(Math.abs(loss-glass)<.001,'Removed '+loss+' m² of wall, openings cover '+glass)
})

test('café tables and seats leave a walk from the stairs to the hotel entrance',()=>{
 const b=new Batch(),f=new Batch(),mask=terraceShade()
 const frame={at:(x,y,z)=>[x,y,z],across:[1,0,0],inward:[0,0,1]}
 cafe(b,f,frame,deck,mask.dab)
 const pixels=mask.map.image.data
 assert.ok(pixels.some(v=>v===255)&&pixels.some(v=>v<51))
 assert.ok(seating.some(a=>a[2]>0)&&seating.some(a=>a[2]<0))
 for(const batch of [b,f]){
  assert.ok(batch.p.every(Number.isFinite)&&batch.n.every(Number.isFinite))
  for(let i=0;i<batch.p.length;i+=3){
   const [u,y,v]=batch.p.slice(i,i+3)
   if(y-deck>1.92)continue
   assert.ok(y>=deck-.027)
   assert.ok(u<18.45||u>20.27||v>3.32)
   assert.ok(u>19.44||v<1.726||v>3.25)
  }
 }
})

test('near stonework and all the wing walls fit the distant relief map',()=>{
 const route=new Road(road.data,[])
 route.setOpenings(JSON.parse(read('junctions.json')))
 const charts=stoneCharts(route)
 const webp=readFileSync(new URL('../../public/art/facing.webp',import.meta.url))
 assert.equal(webp.toString('ascii',12,16),'VP8X')
 assert.equal(webp.readUIntLE(24,3)+1,charts.w)
 assert.equal(webp.readUIntLE(27,3)+1,charts.h)
 let count=0,returns=0,drains=0,expected=0
 for(const tile of charts.tiles){
   const {s,side}=tile,k=side>0?'rh':'lh'
   const shell=new Batch(),bed=new Batch()
   for(const wing of tile.returns){
     wingStones(shell,bed,wing)
     returns++
   }
   for(let j=s;j<s+8&&j<route.end;j++){
     const p=route.at(j),q=route.at(j+1)
     if(boundary(route,j,side)!==3||p.tunnel||q.tunnel)continue
     const end=boundary(route,j+1,side)!==3
     for(const dir of [-1,1]){
       if(dir>0?!end:boundary(route,j-1,side)===3)continue
       const at=dir>0?q:p
       const wing=charts.wing(at.s,side,dir)
       const corner=wing.at(wing.start+(dir>0?0:3))
       const a=pos(at,side*(at.width+.47+batter(p[k])),p[k])
       const b=pos(corner,side*(corner.width+.47+batter(corner.height)),corner.height)
       assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.0001))
       expected++
     }
     fieldstone(shell,route,p,q,side,p[k],end?p[k]:q[k])
     mortar(bed,p,q,side,p[k],end?p[k]:q[k])
     count++
   }
   for(const batch of [shell,bed]){
     assert.ok(batch.p.every(Number.isFinite)&&batch.n.every(Number.isFinite))
     assert.ok(batch.indices.every(i=>i>=0&&i*3<batch.p.length))
     for(let j=0;j<batch.uv.length;j+=2){
       const x=batch.uv[j]-s,y=(1+batch.uv[j+1])*charts.scale
       if(x<-.5||x>8.5||y<0||y>=tile.h)assert.fail('stone outside its chart at '+s)
       if(batch.color[j/2*3]===.021)drains++
     }
   }
 }
 assert.equal(returns,expected)
 assert.ok(count>3000&&returns>150&&drains>400)
})

test('the tracks through the masonry cuts have no steps at the shoulder',()=>{
 const ground=yardGround(road)
 for(const [s,k,,shift,run] of approaches){
   let last
   for(let e=0;e<=4;e+=.125){
     const u=s+shift+e*run
     const p=road.position(u,k*(road.val(u,7)+e))
     const h=ground.height(p.x,p.z)-p.y
     if(!e)assert.ok(Math.abs(h)<.001)
     else assert.ok(Math.abs(h-last)<.0375*Math.hypot(run,1),'step at '+u)
     last=h
   }
 }
})

test('tyres cross the lowered driveway and zebra kerbs at rendered height',()=>{
 const local=new Road(road.data,[])
 local.openings=[new Float32Array(road.end+1),new Float32Array(road.end+1)]
 local.openings[0].fill(1,400,410)
 const car=new Vehicle(local,375)
 car.field={height:()=>-1}
 const at=(s,d,side=-1)=>{
   const p=local.at(s),l=side*(p.width+d)
   const {x,z,y}=local.position(s,l)
   return car.ground(x,z,{},s).y-y
 }
 for(const side of [-1,1]){
   const b=new Batch(),p=road.at(380),q=road.at(381)
   footway(b,p,q,side,kerbLevel(local,p.s,side),kerbLevel(local,q.s,side))
   assert.ok(b.p.every(Number.isFinite)&&b.n.every(Number.isFinite))
   assert.ok(b.indices.every(i=>i>=0&&i*3<b.p.length))
   assert.ok(Math.abs(at(380,.2,side)-.105)<1e-5)
   assert.ok(Math.abs(at(380,.72,side)-.09)<1e-5)
   assert.ok(at(384,.2,side)<.023)
 }
 assert.ok(at(405,.2)<.023)
 assert.ok(at(405,.2,1)>.1)
 assert.ok(Math.abs(at(399.5,.2)-.063)<1e-4)
})

test('arched crossings leave the surveyed streams and roadway clear',()=>{
 const spans=JSON.parse(read('spans.json')).filter(s=>s[2]==='Bruecke')
 const [rivers]=JSON.parse(read('water.json'))
 assert.equal(vaults.size,spans.length)
 let known=0
 for(const [a,b] of spans){
   const deck=crossing(road,a,b)
   for(const batch of Object.values(deck)){
     assert.ok(batch.p.length>0&&batch.p.every(Number.isFinite)&&batch.n.every(Number.isFinite))
     assert.ok(batch.indices.every(i=>i>=0&&i*3<batch.p.length))
   }
   const openings=vaults.get(a)
   const centre=road.at((a+b)/2)
   let last=a-1
   for(const [s,w,rise] of openings){
     assert.ok(s-w>last&&s+w<b+1&&rise>0)
     last=s+w
   }
   for(const [,points] of rivers)for(const [x,,z] of points){
     if(Math.hypot(x-centre.x,z-centre.z)>b-a+12)continue
     const {s,lateral}=road.locate(x,z,centre.s)
     if(Math.abs(lateral)>4.12||s<a||s>b)continue
     assert.ok(openings.some(([mid,w])=>Math.abs(mid-s)<w-.2),'pier in channel at '+s)
     known++
   }
 }
 assert.ok(known>30)
})

test('a shadow view cannot hide a stone in the driving view or disturb survey order',()=>{
 const shape=new BoxGeometry(1,1,1)
 shape.computeBoundingSphere()
 const instances=new InstancedMesh(shape,undefined,7)
 const x=[-18,2,14,-3,-4.75,7,0]
 for(const [j,t] of x.entries())instances.setMatrixAt(j,new Matrix4().makeTranslation(t,0,0))
 const group=rockGroup(instances)
 const driver=new Frustum().setFromProjectionMatrix(new Matrix4().makeOrthographic(-4,4,3,-3,-5,5))
 const sunlight=new Frustum().setFromProjectionMatrix(new Matrix4().makeOrthographic(6,21,5,-5,-5,5))
 const visible=()=>Array.from({length:instances.count},(_,i)=>instances.instanceMatrix.array[i*16+12])
 clipRocks(group,driver.planes)
 assert.deepEqual(visible(),[2,-3,-4.75,0])
 const main=instances.instanceMatrix,v=main.version
 clipRocks(group,sunlight.planes,true)
 assert.notEqual(instances.instanceMatrix,main)
 assert.deepEqual(visible(),[14,7])
 clipRocks(group,driver.planes)
 assert.equal(instances.instanceMatrix,main)
 assert.equal(main.version,v)
 assert.deepEqual(visible(),[2,-3,-4.75,0])
 clipRocks(group,null)
 assert.deepEqual(visible(),x)
 instances.dispose()
 shape.dispose()
})

test('a boulder splits the current and leaves aerated water on its shoulders',()=>{
 const rows=112,cols=23,n=rows*cols
 const bed=Float64Array.from({length:n},(_,i)=>-.059*Math.floor(i/cols))
 const inlet=new Float32Array(n)
 const dry=runoff(cols,rows,.21,bed,inlet)
 assert.ok(dry.h.every(h=>h===0))
 inlet.fill(.18)
 const clear=runoff(cols,rows,.21,bed,inlet)
 const centre=54*cols+11
 assert.ok(clear.south[centre]>1&&Math.abs(clear.east[centre])<1e-4)
 for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++)bed[centre+i*cols+j]+=.921
 const blocked=runoff(cols,rows,.21,bed,inlet)
 assert.ok(blocked.h.every(h=>Number.isFinite(h)&&h>=0))
 assert.ok(blocked.h[centre]<.02)
 assert.ok(blocked.east[centre-4]<-.1&&blocked.east[centre+4]>.1)
 assert.ok(blocked.east[centre+24*cols-4]>0&&blocked.east[centre+24*cols+4]<0)
 assert.ok(blocked.air[centre-4]>clear.air[centre-4]+.2)
})

test('the access bridge has one dry driving surface and an independent riverbed',()=>{
 const world=yardGround(road),span=world.spur
 const bytes=read('streams.bin')
 world.streams=new Streams(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
 const deck=new Batch()
 crossingDeck(deck,span)
 const car=new Vehicle(road,10996)
 car.field=world
 // Sample interior points of every triangle, including both bank transitions.
 for(let i=0;i<deck.indices.length;i+=3){
  const tri=deck.indices.slice(i,i+3)
  for(const [a,b] of [[.13,.37],[.7,.15],[.2,.7]]){
   const [x,y,z]=[0,1,2].map(j=>deck.p[3*tri[0]+j]*a+deck.p[3*tri[1]+j]*b+deck.p[3*tri[2]+j]*(1-a-b))
   assert.ok(Math.abs(y-span.height(x,z))<.00001)
   assert.ok(Math.abs(Math.max(y,world.land(x,z))-world.height(x,z))<.00001)
  }
 }
 const [x,y,z]=span.point(19,0),bottom=world.land(x,z)
 assert.ok(y-bottom>6&&world.streams.depth(x,z)>.25)
 assert.equal(world.waterDepth(x,z),0)
 assert.equal(world.height(x,z,bottom),bottom)
 assert.equal(world.surface(x,z,bottom),'water')
 car.y=bottom
 assert.equal(car.ground(x,z,{}).surface,SURFACE.water)
 car.y=y
 assert.equal(car.ground(x,z,{}).surface,SURFACE.road)
 for(const dir of [-1,1]){
  const [u,,v]=span.point(18,dir*1.52)
  assert.equal(world.hit(u,v,.03).kind,'bridge')
  assert.equal(world.hit(x,z,1.05),null)
 }
})

test('GT3 crosses the Steinwasser on all four tyres in either direction',()=>{
 const world=yardGround(road),span=world.spur
 for(const speed of [8,12,16])for(const dir of [-1,1]){
  const car=new Vehicle(road,10996)
  car.field=world;car.reset(10996,1,speed)
  const cs=span.c*dir,sn=span.sn*dir
  const [x,,z]=span.point(dir>0?-4.5:37.5)
  const n=world.normal(x,z,{})
  car.lay([cs,-(cs*n.x+sn*n.z)/n.y,sn],[-sn,(sn*n.x-cs*n.z)/n.y,cs])
  for(let i=0;i<3;i++){
   car.P[i]=[x,world.height(x,z)+.024,z][i]+car.U[i]*.455
   car.V[i]=car.F[i]*speed
  }
  car.publish(0)
  let reached=false
  for(let i=0;i<9/DT;i++){
   car.step({gas:.11,steer:0})
   const dx=car.x-span.x,dz=car.z-span.z
   const s=dx*span.c+dz*span.sn,l=dz*span.c-dx*span.sn
   if(dir>0?s>37.75:s<-5){reached=true;break}
   if(s>2&&s<32){
    assert.ok(car.wheels.every(w=>w.on&&w.surface===SURFACE.road))
    assert.ok(Math.abs(l)<.17&&Math.abs(car.y-span.level(s,l))<.038)
    assert.equal(car.hop,0)
   }
  }
  assert.ok(reached&&!car.struck)
  assert.equal(car.under,dir>0?'gravel':'road')
 }
})

test('both wheel paths clear the bend from the bridge and the raised shop terrace',()=>{
 const world=yardGround(road),i=buildings.findIndex(row=>row[1]===10992)
 const [p,,,,points,,roof,sections]=buildings[i],verts=[]
 for(let j=0;j<points.length;j+=3)verts.push(p.map((q,k)=>q+points[j+k]/100))
 const meadow={exclude(g){assert.equal(g.index.count,12);g.dispose()}}
 dairy({world,meadow},new Batch(),new Batch(),p,sections,facadeShade([buildings[i]]),verts,roof)
 const car=new Vehicle(road,10996)
 car.field=world
 assert.deepEqual(dairyTurn.at(-1),dairyLane[0])
 const lane=[...dairyTurn.slice(1,-1),...dairyLane]
 for(let i=1;i<lane.length;i++){
  const [x0,z0]=lane[i-1],[x1,z1]=lane[i]
  const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz)
  // A path through all three points has to be turnable at parking speed.
  if(i<lane.length-1){
   const [x2,z2]=lane[i+1],u=x2-x1,v=z2-z1
   const curvature=2*Math.abs(dx*v-dz*u)/(L*Math.hypot(u,v)*Math.hypot(dx+u,dz+v))
   assert.ok(curvature<.21,'turn radius under 4.76 m at '+[x1,z1])
  }
  for(let j=0;j<=32;j++){
   const x=x0+dx*j/32,z=z0+dz*j/32
   assert.equal(world.hit(x,z,1.65),null)
   car.y=world.land(x,z)
   for(const l of [-.85,.85]){
    const a=x-l*dz/L,b=z+l*dx/L
    assert.equal(world.hit(a,b,.72),null)
    assert.equal(world.surface(a,b),'gravel')
    assert.equal(car.ground(a,b,{}).surface,SURFACE.gravel)
   }
  }
 }
})

test('both parking areas have paved grip beneath the measured wheel patches',()=>{
 const world=yardGround(road),car=new Vehicle(road,10996)
 car.field=world
 const rows=JSON.parse(read('yards.json'))[1].filter(([kind,s])=>kind==='car'&&s>10000)
 assert.ok(rows.length>=18)
 for(const [,station,,x,y,z,yaw] of rows){
  car.y=y
  const c=Math.cos(yaw),a=Math.sin(yaw)
  for(const u of [-1.376,1.352])for(const v of [-.831,.831]){
   const X=x+u*c-v*a,Z=z+u*a+v*c
   assert.equal(world.surface(X,Z),'road','grip at '+X+', '+Z)
   assert.equal(car.ground(X,Z,{},station).surface,SURFACE.road)
  }
 }
})

test('baked streams stay on their banks and clear all eleven wet crossings',()=>{
 const spans=JSON.parse(read('spans.json'))
 const route=new Road(road.data,spans),world=yardGround(route)
 const bytes=read('streams.bin'),streams=new Streams(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 world.streams=streams
 const car=new Vehicle(route,1475)
 car.field=world
 for(const [s,l,dry] of [[1475.2,.1,true],[13917.8,.1,true],[1474.61,7.4,false],[13920.87,-12.12,false]]){
   const {x,z}=route.position(s,l)
   assert.ok(streams.depth(x,z)>.09)
   assert.equal(world.surface(x,z),dry?'road':'water')
   assert.equal(car.ground(x,z,{},s).surface,dry?SURFACE.road:SURFACE.water)
 }
 const crossings=new Set()
 let wet=0,stones=0
 for(const course of streams.courses){
   const mesh=streamMesh(course)
   const {position,normal,section}=mesh.attributes
   assert.ok(mesh.index.count&&normal.array.every(Number.isFinite))
   for(let i=0;i<position.count;i++){
     if(section.getX(i)<.01||section.getY(i)<.9)continue
     const x=position.getX(i),z=position.getZ(i),y=position.getY(i)
     const depth=y-world.land(x,z)
     assert.ok(normal.getY(i)>0&&depth>=0,'folded or buried water')
     if(section.getX(i)<.14)assert.ok(depth<section.getX(i)+.026,'floating shoreline')
     const p=world.beside(x,z)
     if(p&&!p.tunnel&&Math.abs(p.lateral)<p.width+.67){
       assert.ok(p.y-y>.68)
       for(const [a,b,type] of spans)if(type==='Bruecke'&&p.s>=a&&p.s<=b)crossings.add(a)
     }
     wet++
   }
   const data=course.stones
   for(let b=0;b<data.byteLength;b+=12){
     const q=course.points[data.getUint16(b,true)]
     const l=data.getInt16(b+2,true)*.001,size=data.getUint16(b+6,true)*.001
     const x=q.x-q.s*l,z=q.z+q.c*l,y=q.y+data.getInt16(b+4,true)*.001
     assert.ok(Math.abs(y-world.land(x,z))<.021,'loose stone detached from the bed')
     const p=world.beside(x,z)
     if(p&&!p.tunnel&&!p.bridge)assert.ok(Math.abs(p.lateral)>p.width+.81+size*.59)
     stones++
   }
 }
 assert.equal(crossings.size,11)
 assert.ok(stones>50000&&wet>180000)
})

test('bending and tearing a steel railing stop at the adjacent masonry',()=>{
 const route=new Road(road.data.slice(),[])
 for(let i=100;i<120;i++){
   route.data[i*14+12]=2
   route.data[i*14+9]=i>=105&&i<115?1:0
 }
 const car=new Vehicle(route,112)
 car.reset(112,1,29,route.at(112).width-.405)
 const edge=car.edges
 const hits=edge.near(car,[[1.6,.89,.53]])
 assert.equal(hits.length,1)
 const hit=hits[0]
 assert.equal(hit.kind,'rail')
 assert.ok(hit.q.top>.91)
 const before=hit.s
 edge.settle(car,[{...hit,j:1200,vn:8,pen:.69}],1/120)
 assert.equal(edge.kind(before,1),0)
 assert.equal(edge.kind(115.1,1),2)
 assert.equal(edge.kind(104.1,1),2)
 edge.back(-1)
 assert.equal(edge.kind(before,1),2)
})

test('the guide stones and pipes use the same positions as the open gaps',()=>{
 const route=new Road(road.data,[])
 route.setOpenings(JSON.parse(read('junctions.json')))
 let tall=0,short=0,linked=0
 for(const side of [-1,1])for(let s=0;s<road.end;s++){
   if(!guideAt(route,s,side))continue
   const bs=Array.from({length:10},()=>new Batch()),p=route.at(s),pipe=linkedGuide(s,side)
   const h=marker(bs,p,side,pipe)
   const u=pos(p,side*(p.width+.513),h)
   assert.ok(bs[9].p.every(Number.isFinite))
   const top=Math.max(...bs[9].p.filter((_,i)=>i%3===1))
   assert.ok(Math.abs(u[1]-top)<.07)
   assert.ok(Math.abs(roadGap(route,s,side,.3,8)-(pipe?.39:.348))<1e-5)
   if(pipe)linked++
   if(p.y<1630){assert.ok(h>.6);tall++}
   else{assert.ok(h<.60);short++}
 }
 assert.ok(short>1000&&tall>100&&linked>70)
})

test('bolts, post clips and reflectors break away with their own metre of rail',()=>{
 const used=new Set()
 for(const side of [-1,1])for(const kind of [1,6]){
   const batches=Array.from({length:13},()=>new Batch())
   let s=12
   while(s<road.end-12&&run(road,s,side,kind,6)!==1)s+=12
   assert.ok(s<road.end-12)
   for(let j=s-3;j<s+3;j++){
     assert.equal(boundary(road,j,side),kind)
     const p=road.at(j),q=road.at(j+1)
     const parts=note(batches,()=>{
       if(kind===1)barrier(batches,p,q,road,side)
       else pipeRail(batches,p,q,(p.width+.47)*side,(q.width+.47)*side,side,j===s+2,j===s-3)
     })
     for(const {batch:b,v0,v1,i0,i1} of parts){
       assert.ok(i1>i0&&(i1-i0)%3===0)
       assert.ok(b.indices.slice(i0,i1).every(i=>i>=v0&&i<v1))
       assert.ok(b.p.slice(3*v0,3*v1).every(Number.isFinite))
       assert.ok(b.n.slice(3*v0,3*v1).every(Number.isFinite))
       if(j===s)used.add(batches.indexOf(b))
     }
     // Nearest face of each span against the collision plane. Measure
     // at this section only, before the next bend rotates the lateral.
     const {batch:b,v0,v1}=parts.find(part=>part.batch===batches[6])
     let gap=Infinity
     for(let i=3*v0;i<3*v1;i+=3){
       const dx=b.p[i]-p.x,dz=b.p[i+2]-p.z
       if(Math.abs(dx*p.c+dz*p.sn)>.002)continue
       gap=Math.min(gap,side*(p.c*dz-p.sn*dx)-p.width)
     }
     assert.ok(Math.abs(gap-roadGap(road,j,side,.3,kind))<.035)
   }
 }
 assert.deepEqual(used,new Set([0,6,7,12]))
})

test('deep foundations and eaves stay inside their own wall mask',()=>{
 const a=[0,0,0,8,100,[105,105]],b=[0,3,0,8,100,[105,105]]
 const points=[[4,96,0],[4,102,0],[6,105,0]]
 const shade=facadeShade([[[0,100,0],0,20,0,[0,-400,0,0,500,0],[0,1],[],[a,b]]])
 const {data,width,height}=shade.map.image
 const values=sec=>{
  const uv=[]
  shade.project([sec],points.map(([x,y])=>[x,y,sec[1]]),[0,0,1],uv)
  return [0,2,4].map(i=>data[2*(Math.floor(uv[i+1]*height)*width+Math.floor(uv[i]*width))])
 }
 const original=values(b)
 assert.deepEqual(original,[0,0,123])
 shade.stamp(a)(4,2,1,1,.4,.6)
 assert.deepEqual(values(a),[0,153,123])
 assert.deepEqual(values(b),original)
})

test('a sloping foundation meets its own ground independently of window shadows',()=>{
 const wall=[0,0,0,8,98,[105,105]]
 const shade=facadeShade([[[0,100,0],0,10,0,[0,-200,0,0,500,0],[0,1],[],[wall]]],[[[-1,1]]])
 const {data,width,height}=shade.map.image,uv=[]
 shade.project([wall],[[0,100,0],[4,100,0],[8,101,0]],[0,0,1],uv)
 const values=()=>[0,2,4].map(i=>data[2*(Math.floor(uv[i+1]*height)*width+Math.floor(uv[i]*width))+1])
 const before=values()
 assert.ok(before[0]<14&&before[1]===255&&before[2]===255)
 shade.stamp(wall)(4,0,2,1,.4,.7)
 assert.deepEqual(values(),before)
})

test('all surveyed wall triangles produce valid texture coordinates',()=>{
 const shade=facadeShade(buildings)
 let mapped=0
 for(const [p,,,,vertices,walls,,sections] of buildings){
  for(let i=0;i<walls.length;i+=3){
   const points=walls.slice(i,i+3).map(k=>p.map((x,j)=>x+vertices[3*k+j]/100))
   const uv=[]
   shade.project(sections,points,face(...points),uv)
   assert.equal(uv.length,6)
   if(uv.every(x=>x===0))continue
   assert.ok(uv.every(x=>x>0&&x<1))
   mapped++
  }
 }
 assert.ok(mapped>3500)
})

test('window plants keep their crown and trailing growth through detail changes',()=>{
 for(let kind=0;kind<4;kind++){
  let bounds,triangles=Infinity
  for(let n=0;n<3;n++){
   const g=pelargonium(kind,n)
   g.computeBoundingBox()
   assert.ok(Object.values(g.attributes).every(a=>a.array.every(Number.isFinite)))
   assert.ok(g.index.array.every(j=>j<g.attributes.position.count))
   assert.ok(g.index.count/3<triangles)
   triangles=g.index.count/3
   bounds??=g.boundingBox
   assert.ok(bounds.min.distanceTo(g.boundingBox.min)<.052)
   assert.ok(bounds.max.distanceTo(g.boundingBox.max)<.052)
   assert.equal(g.boundingBox.min.y<-.126,kind>1)
   g.dispose()
  }
 }
})

test('mounted geraniums clear the window even with an offset root and a rotated stem',()=>{
 for(const [t,depth] of [[.294,.23],[.301,.251],[.374,.302]]){
  const b=new Batch()
  for(let i=0;i<8;i++)plantBox(b,[i,0,t],[i+1,0,t],depth,paint,{mounted:true})
  for(let kind=0;kind<4;kind++)for(let level=0;level<3;level++){
   const g=pelargonium(kind,level)
   const p=g.attributes.position
   for(const plant of b.plants){
    if(plant.kind!==kind)continue
    const m=plant.m.elements
    assert.ok(plant.pos.z>t-depth*.5&&plant.pos.z<t+depth*.5)
    for(let i=0;i<p.count;i++){
     const z=p.getX(i)*m[2]+p.getZ(i)*m[10]+m[14]
     assert.ok(z>.167,'foliage behind the sash')
    }
   }
   g.dispose()
  }
 }
})

test('a louvre rotates with the shutter and stays inside its frame on both faces',()=>{
 const b=new Batch(),w=.417,h=1.305
 for(const angle of [0,.151,.621,1.976,2.4]){
  for(const sign of [-1,1]){
   const c=Math.cos(angle),s=Math.sin(angle)
   const point=(u,y,v)=>[u*c-v*s,y,u*s+v*c]
   louvres(b,(u,y,v)=>point(u,y,v*sign),[-s*sign,0,c*sign],w,h,paint)
  }
 }
 const geometry=blades()
 for(const {m,center} of b.louvres){
  const e=m.elements
  assert.ok(Math.abs(m.determinant()-w*h)<1e-6)
  const p=geometry.attributes.position.clone().applyMatrix4(m)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)-center.x,z=p.getZ(i)-center.z
   const depth=x*e[8]+z*e[10]
   assert.ok(depth>.002&&depth<.034)
   assert.ok(Math.abs(p.getY(i)-h*.5)<h*.417)
   assert.ok(Math.abs(x*e[10]-z*e[8])<w*.4)
  }
 }
 geometry.dispose()
})

test('the flower boxes are culled for each eye and shadow pass independently',()=>{
 const stage={scene:new Scene(),u:{},camera:new PerspectiveCamera(65,1,.05,110)}
 const b=new Batch()
 for(const z of [-3,4,36,82])plantBox(b,[-.5,0,z],[.5,0,z],.342,paint)
 const visible=(angle,layer)=>{
  const c=new PerspectiveCamera(65,1,.05,110)
  c.layers.set(layer)
  c.rotation.y=angle;c.updateMatrixWorld()
  stage.scene.onBeforeRender(null,stage.scene,c,null)
  return stage.scene.children.reduce((sum,m)=>sum+(m.visible?m.count:0),0)
 }
 windowFlowers(stage,b.plants)
 assert.equal(visible(0,0),5)
 assert.equal(visible(Math.PI,1),15)
 assert.equal(visible(0,0),5)
 assert.equal(visible(Math.PI/2,1),0)
 assert.equal(visible(Math.PI,0),15)
})

test('flat roof flashing stays on the perimeter and only pitched roofs get rafters',()=>{
 const geometry=rise=>{
   const b=new Batch()
   roofs(b,[0,0,0],[[0,0,0],[6,0,0],[6,rise,4],[0,rise,4]],[0,1,2,2,3,0],paint)
   return b.p.filter((v,k)=>k%3===0&&v>.25&&v<5.75&&b.p[k+2]>.25&&b.p[k+2]<3.75)
 }
 assert.equal(geometry(0).length,0)
 assert.equal(geometry(.05).length,0)
 assert.ok(geometry(2).length>0)
})

test('the Gadmen garage clears the low roof even where the gable shares the plane',()=>{
 const i=buildings.findIndex(b=>b[1]===391)
 const [p,s,,kind,,,,sections]=buildings[i]
 const j=sections.findIndex(([x,z,a,w,l,h])=>Math.max(...h)>p[1]+4&&h[h.length>>1]<p[1]+1.5)
 const sec=sections[j],doors=[]
 class Openings extends Batch {
  quad(a,b,c,d,shade,...args){
   if(Math.floor(shade[0]/2)===7)doors.push([a,b,c,d])
   super.quad(a,b,c,d,shade,...args)
  }
 }
 facade(new Openings(),p,sec,kind,paint,rand(76),s,road.at(s),land[i][j],false,true,()=>{})
 assert.equal(doors.length,2)
 for(const [a,b,c] of doors){
   assert.ok(Math.hypot(b[0]-a[0],b[2]-a[2])>2.45)
   assert.ok(c[1]-b[1]>=1.9)
   assert.ok(c[1]<Math.min(...sec[5])-.175)
 }
})

test('the balcony braces land between openings and clear both end windows',()=>{
 const b=new Batch(),w=15.12
 facade(b,[0,0,0],[0,0,0,w,-2,[8,8]],0,paint,rand(32),384,{x:6,z:10},[0,0],true,true,()=>{})
 const feet=[]
 for(let k=0;k<b.p.length;k+=3){
   const [x,y,z]=b.p.slice(k,k+3)
   if(y>1.49&&y<1.78&&z>.001&&z<.14&&b.color[k]===.3)feet.push(x)
 }
 assert.ok(feet.length>10)
 for(const x of feet){
   for(let j=0;j<5;j++)assert.ok(Math.abs(x-(j+.5)*w/5)>.96)
 }
})

test('surveyed facade geometry and near fittings stay finite in every village',()=>{
 let walls=0,triangles=0
 for(const [i,[p,s,d,kind,,,,sections]] of buildings.entries()){
   if(d>153)continue
   for(const [j,sec] of sections.entries()){
    const b=new Batch(),fine=new Batch()
    facade(b,p,sec,kind,paint,rand(i*89+j),s,road.at(s),land[i][j],kind===1,d<51||kind===1||kind===2,()=>{},fine)
    for(const g of [b,fine]){
      for(const a of [g.p,g.n,g.uv,g.color])assert.ok(a.every(Number.isFinite),'wall '+i+'/'+j)
      triangles+=g.indices.length/3
    }
    walls++
   }
 }
 assert.ok(walls>300&&triangles>100000)
})

for(const plant of [rosettes,willowherb])test(plant.name+' keeps every triangle attached to one root',()=>{
 const g=plant(rand(91)),{position,root}=g.attributes
 for(const attr of Object.values(g.attributes)){
  assert.equal(attr.count,position.count)
  assert.ok(attr.array.every(Number.isFinite))
 }
 const indices=g.index.array
 assert.ok(indices.length>0)
 for(let i=0;i<indices.length;i++){
  const k=indices[i],first=indices[i-i%3]
  assert.ok(k<position.count)
  assert.equal(root.getX(k),root.getX(first))
  assert.equal(root.getY(k),root.getY(first))
   assert.equal(root.getZ(k),root.getZ(first))
   assert.equal(root.getW(k),root.getW(first))
 }
})

for(const plant of [rosettes,willowherb])test(plant.name+' keeps its complete mesh when culled one stem at a time',()=>{
 const g=plant(rand(708)),parts=shootsOf(g)
 let at=0
 assert.equal(parts.length,plant===rosettes?16:18)
 for(const p of parts){
  assert.equal(p.g.index,g.index)
  const {start,count}=p.g.drawRange
  assert.equal(start,at)
  assert.ok(count>0&&count%3===0)
  for(let i=at;i<at+count;i++){
   const k=g.index.getX(i)
   const {root}=g.attributes
   assert.equal(root.getX(k),p.root.x)
   assert.equal(root.getY(k),p.root.y)
   assert.equal(root.getZ(k),p.root.z)
  }
  at+=count
 }
 assert.equal(at,g.index.count)
})

test('plant masks retain high bits and fall back at the map edge',()=>{
 const side=224,l={l:{size:4.5},size:51,start:57*57}
 const x=-3167.25,z=935.25,a=new Uint8Array(side*256*4)
 const i=Math.floor(x/l.l.size),j=Math.floor(z/l.l.size)
 a.set([9,206,3,255],4*(side*side+l.start+21*l.size+12))
 assert.equal(stems(l,i+12,j+21,{x,z,a},side),0x03ce09)
 assert.equal(stems(l,i+13,j+21,{x,z,a},side),0)
 assert.equal(stems(l,i+12,j+21,null,side),-1)
 for(const [u,v] of [[-1,3],[0,0],[1,50],[49,2],[13,62]])assert.equal(stems(l,i+u,j+v,{x,z,a},side),-1)
})

test('willowherb buds sit above the open flowers on every stem',()=>{
 const {root,position,organ}=willowherb(rand(708)).attributes,stems=new Map()
 for(let i=0;i<root.count;i++){
  const key=root.getW(i)
  let head=stems.get(key)
  if(!head)stems.set(key,head={bud:-Infinity,open:-Infinity})
  if(organ.getX(i)===2)head.bud=Math.max(head.bud,position.getY(i))
  if(organ.getX(i)===3)head.open=Math.max(head.open,position.getY(i))
 }
 assert.ok(stems.size>5)
 for(const {open,bud} of stems.values())assert.ok(open>.35&&open<bud&&bud<1.3)
})

test('grazing cattle keep their joints at every detail level, including the shadow pass',()=>{
 const stage={scene:new Scene(),cutouts:new Scene(),u:{},camera:new PerspectiveCamera()}
 const herd=new Herd(stage)
 herd.group([[0,0,0,new Quaternion()],[55,0,0,new Quaternion()]],rand(2))
 const {near,mid,far,shadow}=herd.groups[0]
 for(const mesh of [near,mid,far]){
  const {attributes:{part,position,normal},index}=mesh.geometry
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  const seen=new Set()
  for(let i=0;i<(index?.count||position.count);i+=3){
   const joint=k=>part.getX(index?index.getX(i+k):i+k)
   assert.equal(joint(0),joint(1))
   assert.equal(joint(0),joint(2))
   seen.add(joint(0))
  }
  assert.equal(seen.size,7)
 }
 assert.equal(shadow.geometry.attributes.part,far.geometry.attributes.part)
 assert.equal(shadow.material.vertexShader,near.material.vertexShader)
 for(const [x,want] of [[56,near],[80,mid],[110,far]]){
   stage.camera.position.set(x,1,1);herd.update()
   assert.ok(want.visible)
   assert.equal([near,mid,far].filter(m=>m.visible).length,1)
 }
})
