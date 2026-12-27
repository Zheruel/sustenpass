import {bridges} from './bridges.js'
import {sealMap} from './repairs.js'
import {batter,fieldstone,crests,nearStones,stoneVertex,stoneShader,mortar,wallWings,wingStones} from './fieldstone.js'
import {approaches,looseGravel} from './world/approaches.js'
import {footway,silt} from './footways.js'
import {boundary,guideAt,hash,kerbLevel,linkedGuide} from './margin.js'
import {marker,coping,delineator} from './masonry.js'
import {barrier,bridgeRail,cylinder,pipeRail,reflector} from './guardrails.js'
import {Wreck,note,spent} from './world/wreck.js'
import {escarpment,against,quarry} from './fracture.js'
import {grainy} from './world/land.js'
import {bore} from './tunnel.js'
import * as T from 'three'
import {surfaceSample,surfaceLight,treadUniforms} from './road/surface.js'
import {worksShader,worksUniforms,roadworks} from './road/works.js'
import {detailsShader} from './road/details.js'
import {objectMaterials} from './road/objects.js'
import {shader,basicVertex,vec,Batch,face,pos,box,add,mult} from './graphics.js'
import {mix,clamp,smooth,heaveAt} from './route.js'

const pavement=grainy+`
uniform sampler2D asphalt,asphaltN,cracks,earth,earthN,sealant;
uniform sampler2D wearMap;
varying float vLine;varying vec4 vEdge;
varying float vWalk;
float stripe(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
void main(){
  float l=vUV.x,s=vUV.y,w=vC.x;
  vec3 eye=cameraPosition-vP;
  float away=length(eye),d=length(eye+lodShift);
  eye/=max(.001,away);
  float aa=min(.185,fwidth(l)*.55+.002);
  vec2 ground=vP.xz;
${surfaceSample}${worksShader}${detailsShader}${surfaceLight}
  gl_FragColor=vec4(fogged(color,vP,away),1.+hot);
}`

function sweep(batch,p,q,l1,l2,h1,h2,h3,h4,c,w=3,v=0,wt=1){
  const a=pos(p,l1,h1), b=pos(q,l2,h2), d=pos(p,l1,h3), e=pos(q,l2,h4)
  const n=face(a,b,d)
  const i=batch.vertex(a,n,p.s/w,v+h1/w,mult(c,wt))
  batch.vertex(b,n,q.s/w,v+h2/w,mult(c,wt))
  batch.vertex(e,n,q.s/w,v+h4/w,c);batch.vertex(d,n,p.s/w,v+h3/w,c)
  batch.indices.push(i,i+1,i+2,i,i+2,i+3)
}
function cap(batch,p,q,l1,l2,h1,h2,width,col){
  batch.quad(pos(p,l1,h1),pos(q,l2,h2),pos(q,l2+width,h2),pos(p,l1+width,h1),col,(q.s-p.s)/3,width/3,p.s/3)
}
const rockTint=[.998,1.02,1.04],gray=[.9,.94,.948]
function roadSide(bs,side,p,q,road,stage,wings){
  const key=side<0?'left':'right',kh=side<0?'lh':'rh'
  const kind=p[key]
  let a=(p.width+.47)*side,b=(q.width+.47)*side
  const next=boundary(road,q.s,side)
  const bridge=kind===2&&!!p.bridge
  const end=kind!==next||kind===2&&q.bridge!==p.bridge
  const s=p.s,keep=run=>{
    const parts=note(bs,run),what=kind===2&&!bridge?'parapet':'rail';if(parts.length){for(const q of parts)q.what=what;stage.fixtures[side].set(s,parts)}
  }
  // Single things that can be run over.
  const stand=(kind,l,r,h,run)=>{const part=note(bs,run),at=pos(p,l);Object.assign(stage.world.mark(at[0],at[2],r,kind,h),{part,s,y:at[1]})}
  if(p.tunnel||q.tunnel)return
  if(kind!==7&&road.openings[side>0?1:0][p.s]>.24)return
  // Wind and wheels gather chips and dry leaves along the open shoulder.
  if(!bridge&&(kind===0||kind===1||kind===4)&&hash(19*p.s+side*7)>.937)
    silt(bs[15],p,q,side,219*p.s+side,.042+.076*hash(71*p.s))
  if(bridge)keep(()=>bridgeRail(bs,p,q,side,!road.val(s-1,9)||boundary(road,s-1,side)!==2,end))
  else if(kind===1||kind===6)keep(()=>{
    if(kind===1)barrier(bs,p,q,road,side)
    else pipeRail(bs,p,q,a,b,side,end,s===0||road.at(s-1)[key]!==kind)
  })
  else if(kind===2||kind===3||kind===7)keep(()=>{
    const high=kind===3?p[kh]:kind===7?kerbLevel(road,p.s,side):.71
    const highQ=kind===3?(end?high:q[kh]):kind===7?kerbLevel(road,q.s,side):high
    const width=kind===3?.46:kind===7?1.38:.44
    const wall=kind===7?bs[11]:bs[10]
    if(kind===7){a-=side*.37;b-=side*.37}
    if(kind===3){
      mortar(bs[14],p,q,side,high,highQ)
      fieldstone(bs[13],road,p,q,side,high,highQ)
      if(hash(p.s+side*111)>.815)silt(bs[15],p,q,side,177*p.s+side,.426)
      a+=side*batter(high);b+=side*batter(highQ)
      // Suppress planting across the whole stone footprint, including
      // the back of the cap. A blade on the bank can lean into the face.
      bs[14].footprint??=new Batch()
      bs[14].footprint.quad(pos(p,side*(p.width+.341),-.097),pos(q,side*(q.width+.341),-.097),
        pos(q,b+side*.49,highQ),pos(p,a+side*.49,high))
    }else if(kind===2)sweep(wall,p,q,a,b,-.37,-.37,high,highQ,rockTint,1,0,.72)
    if(kind===2)sweep(wall,p,q,a+side*width,b+side*width,-1.02,-1.02,high,highQ,rockTint,1,0,.6)
    if(kind===7)footway(wall,p,q,side,high,highQ)
    else cap(bs[2],p,q,a,b,high,highQ,side*width,gray)
    if(kind!==7)coping(bs,p,q,a,b,side,high,highQ)
    for(const direction of [-1,1]){
      if(direction===1?!end:s>0&&boundary(road,s-1,side)===kind)continue
      const rock=direction>0?q:p,lat=direction>0?b:a,height=direction>0?highQ:high
      if(kind===2)box(bs[9],rock,lat+side*width*.5,height*.5-.19,0,width,height+.38,.038,gray)
      if(kind===3){
        const wing=wings(rock.s,side,direction)
        wingStones(bs[13],bs[14],wing)
        const u=wing.at(wing.start),v=wing.at(wing.start+3)
        const A=side*(u.width+.47+batter(u.height)),B=side*(v.width+.47+batter(v.height))
        cap(bs[2],u,v,A,B,u.height,v.height,side*width,gray)
        coping(bs,u,v,A,B,side,u.height,v.height,wing.length)
        const last=direction>0?v:u,lip=direction>0?B:A
        const toe=side*(last.width+.47+batter(-.79))
        bs[9].quad(pos(last,toe,-.79),pos(last,toe+side*width,-.79),pos(last,lip+side*width,last.height),pos(last,lip,last.height),gray,width,last.height+.79,0,-.79)
        bs[9].quad(pos(u,A+side*width,u.height),pos(v,B+side*width,v.height),
          pos(v,B+side*width,-.79),pos(u,A+side*width,-.79),gray,wing.length,1.6)
        bs[14].footprint.quad(pos(u,side*(u.width+.36),-.1),pos(v,side*(v.width+.36),-.1),
          pos(v,B+side*.49,v.height),pos(u,A+side*.49,u.height))
      }
    }
    if(kind===2&&s%12===0)reflector(bs,p,a-.058*side,.52,side)
  })
  else if(kind===4||kind===5){
    if(kind===5)escarpment(bs,side,p,q,road,false,true)
    escarpment(bs,side,p,q,road,kind===5)
  }else if(kind===8){
    const linked=linkedGuide(s,side)
    // Only the masonry on a dropping shoulder has a continuous coping.
    // On a grass bank the stones are rooted independently in the ground.
    const toe=pos(p,side*(p.width+1.83))
    const fall=toe[1]-stage.world.land(toe[0],toe[2])
    if(fall>.66&&fall<35){
      const x=side*(p.width+.79),y=side*(q.width+.79)
      sweep(bs[10],p,q,x,y,-.92,-.92,-.026,-.026,rockTint,1,1,.71)
      coping(bs,p,q,a-.17*side,b-.17*side,side,.017,.017,1,true)
    }
    const build=()=>{
      if(linked&&!end)cylinder(bs[6],p,q,side*(p.width+.513),side*(q.width+.513),.762,.027,[.451,.47,.482])
      if(guideAt(road,s,side))marker(bs,p,side,linked)
    }
    if(linked)keep(build)
    else if(guideAt(road,s,side))stand('stone',side*(p.width+.513),.165,p.y<1630?.73:.548,build)
  }
  if(p.y>1840&&s%26===0&&kind!==4&&kind!==3){
    const l=a+side*(kind===5?.26:.27)
    const high=kind===5?Math.max(1.82,p[kh]+.41):1.81
    stand('snow',l,.03,high,()=>{
    box(bs[0],p,l,high*.5-.24,0,.047,high+.48,.047,[.802,.192,.088])
    box(bs[0],p,l,high-.219,0,.051,.157,.051,[.961,.838,.462])
    box(bs[7],p,l,high-.03,0,.054,.072,.054,[.975,.473,.167])
    })
  }else if((kind===0||kind===1||kind===6)&&s%34===0&&(s<228||s>550)){
    const l=a+side*(kind===0?.09:.22)
    stand('post',l,.06,1,()=>delineator(bs,p,l,side))
  }
}
// Small clusters on the sloping shoulder, below the painted edge.
function shoulderChips(batch,p,s){
 if(p.tunnel||p.bridge||hash(s+1519)>.19)return
 const side=hash(s+271)<.5?-1:1
 if((side<0?p.left:p.right)>=3)return
 let seed=s*17
 const next=()=>hash(seed+=33)
 // They rest on the shoulder as the mesh runs it: from the deck's edge down.
 const rim=heaveAt(p.s,side*p.width,p.tunnel)
 for(let j=0;j<6;j++){
  const gap=.09+next()*.26,f=next()*.82,r=.012+.034*next()**2
  const tone=.146+next()*.245,c=[tone,tone*.98,tone*.93]
  const point=(x,z,h)=>pos(p,side*gap+side*p.width+x,h+mix(rim,-.048,(gap+side*x)/.44),f+z)
  // Broken chips, not pyramids: corners at their own reach, the top off centre.
  const top=point(r*(next()-.5)*.7,r*(next()-.5)*.7,r*(.3+.3*next())),a=next()*6.28
  const ring=[0,1,2,3,4].map(k=>{const t=a+(k+next()*.6)*1.2566,m=r*(.6+.8*next());return point(m*Math.cos(t),m*1.3*Math.sin(t),-.003)})
  for(let k=0;k<5;k++){const v=c.map(x=>x*(.85+.3*next()));batch.tri(ring[k],ring[(k+1)%5],top,v,[[0,6],[1,6],[.51,6.122]])}
 }
}
export function roadway(stage,data,line){
  const pavementVS='attribute float driven;attribute vec4 margin; varying float vLine;varying vec4 vEdge; attribute float walkEdge; varying float vWalk;\n'+basicVertex.replace('vP=position;','vLine=driven; vEdge=margin; vWalk=walkEdge; vP=position; vP.y-=(1.-smoothstep(.06,.32,abs(abs(abs(uv.x)-color.x*.5)-.79)))*.0035*(1.-smoothstep(.15,.55,color.y));')
  against(stage.world);quarry(data.crag);stage.fixtures={[-1]:new Map(),1:new Map()}
  const road=stage.road,asphalt=shader({...stage.u,sealant:{value:sealMap()},...treadUniforms(stage),...worksUniforms(stage)},pavement,pavementVS)
  const materials=stage.solids=objectMaterials(stage),cuts=[]
  // Fasteners share the zinc finish but only the near spans need them.
  const wallMaterial=shader({...stage.u,wallEye:{value:stage.camera.position}},grainy+stoneShader,stoneVertex)
  materials.push(materials[6],wallMaterial,wallMaterial,materials[11])
  const wings=wallWings(road)
  bridges(stage)
  ;(stage.alive||=[]).push(()=>{const p=stage.eye;for(const [near,far,c,r] of cuts)far.visible=!(near.visible=p.distanceToSquared(c)<r*r)})
  for(let start=0;start<road.end;start+=160){
    const stop=Math.min(road.end,start+160),extra=[],paths=[],driven=[],chips=new Batch(),lane=new Batch(),bs=materials.map(()=>new Batch())
    const b=new T.Group()
    const mid=road.at((start+stop)/2)
    stage.scene.add(b)
    stage.chunk(b,vec(mid.x,mid.y,mid.z),95,1450)
    let p=road.at(start)
    for(let s=start;s<=stop;s++){
      const q=road.at(s)
      if(s<stop)shoulderChips(chips,q,s)
      if(s>start)roadworks(chips,p,q,road,stage,line,bs[11])
      const n=[-q.c*q.grade+q.sn*q.bank,1,-q.sn*q.grade-q.c*q.bank]
      const solid=smooth(.008,.015,Math.abs(road.val(s+8,3)-road.val(s-8,3))/16)
      const cover=smooth(-2.2,6,road.shelter(s))
      const info=[q.width,cover,Math.max(cover,solid)]
      const w=q.width
      const cross=[-w-.831,-w-.44,-w,-w*.5,0,w*.5,w,w+.44,w+.831]
      for(let j=0;j<cross.length;j++){
        const lat=cross[j]
        const y=j===0||j===8?-.215:j===1||j===7?-.048:heaveAt(s,lat,q.tunnel)
        const kind=lat<0?q.left:q.right
        const snowy=kind===5?1:0
        const channel=kind===4||kind===3?1:0
        const hard=lat>0&&s>10955&&s<11040||lat<0&&s>15920&&s<15961||s>15969&&s<16044
        const corner=road.val(s+(lat>0?15:-15),4)
        extra.push(clamp((q.curve+corner*.43)*14,-1,1),channel,snowy,hard?1:0)
        paths.push(kind===7?1:0);driven.push(line?.[s]||0)
        const i=lane.vertex(pos(q,lat,y),n,lat,s,info)
        if(s>start&&j>0)lane.join(i-cross.length-1,cross.length)
      }
      if(s>start){
        for(const side of [-1,1])roadSide(bs,side,p,q,road,stage,wings)
        if(p.tunnel||q.tunnel)bore(bs,p,q,road)
        // Nothing roots in the lanes. Tall herbs below a bridge or its ramp
        // would come up through the deck; those on top of a tunnel may stay.
        if(!p.tunnel&&!q.tunnel){
          const rim=p.bridge||q.bridge?.6:-.35
          ;(bs.decks??=new Batch()).quad(pos(p,-p.width-rim,-.1),pos(q,-q.width-rim,-.1),pos(q,q.width+rim,-.1),pos(p,p.width+rim,-.1))
        }
      }
      p=q
    }
    for(const entry of approaches)if(entry[0]>=start&&entry[0]<stop)looseGravel(bs[15],stage.world,entry)
    if(bs.decks)stage.meadow.exclude(bs.decks.geom())
    const stones=chips.mesh(materials[11],b,false)
    if(stones){
      const {center,radius}=stones.geometry.boundingSphere
      stage.chunk(stones,center,radius,80)
    }
    const deck=lane.mesh(asphalt,b,false)
    deck.geometry.setAttribute("driven",new T.Float32BufferAttribute(driven,1))
    deck.geometry.setAttribute("margin",new T.Float32BufferAttribute(extra,4))
    deck.geometry.setAttribute("walkEdge",new T.Float32BufferAttribute(paths,1))
    bs.forEach((batch,j)=>{
      const mesh=batch.mesh(materials[j],b,j!==7)
      if(!mesh)return
      mesh.userData.roadStyle=j
      if(j===13||j===14)crests(mesh,batch.sections)
      if(j===14){
        stage.meadow.exclude(batch.footprint.geom())
        delete batch.footprint
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,642)
      }
      if(j===13)nearStones(stage,mesh,batch.sections)
      if(j===15){
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,32)
      }
      if(j===12){
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,60)
        mesh.userData.fittings=true
      }
      if(j===11)stage.meadow.exclude(mesh.geometry)
      if(j===8||j===9||j===4||j===3||j===6||j===7){
        const {center,radius}=mesh.geometry.boundingSphere
        const range=[0,0,0,660,508,0,582,312,177,294][j]
        if(batch.coarse){
          // Two meshes on the same corners: every block near, metre by metre far.
          const both=new T.Group(),g=new T.BufferGeometry();for(const k in mesh.geometry.attributes)g.setAttribute(k,mesh.geometry.attributes[k])
          g.setIndex(batch.coarse);g.boundingSphere=mesh.geometry.boundingSphere
          const far=new T.Mesh(g,mesh.material);far.layers.mask=mesh.layers.mask;far.visible=false;far.raycast=()=>{}
          both.add(mesh,far);b.add(both);(stage.banks||=[]).push(g);cuts.push([mesh,far,center,radius+150]);stage.chunk(both,center,radius,range)
        }else stage.chunk(mesh,center,radius,range)
      }
    })
    spent(bs)
  }
  stage.wreck=new Wreck(stage)
}

