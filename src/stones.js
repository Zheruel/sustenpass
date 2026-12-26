import * as T from 'three'
import {shader,vec,rand} from './graphics.js'
import {readScans,treeRoots} from './world/outcrops.js'
import {rockVisibility} from './world/visibleRocks.js'
import {groups} from './verge.js'
import {grainy} from './world/land.js'

const stoneV=`
  #ifdef STREAM
  attribute float waterline;
  varying float vWash;
  #endif
  varying vec2 vUV;
  varying vec3 vC,vP,vN;
  void main(){
    vec3 o=instanceMatrix[3].xyz;
    float d=distance(o,cameraPosition);
    float sz=length(instanceMatrix[0].xyz);
    float range=sz<.27?62.:min(510.,123.+sz*133.);
    #ifdef BANK_SCREE
    range=min(range,sz<.75?91.:191.);
    #endif
    #ifdef STREAM
    range=sz>.79?139.:min(63.,17.+sz*76.);
    if(d>=range){gl_Position=vec4(3.,3.,3.,1.);return;}
    #endif
    float k=1.-smoothstep(range*.61,range,d);
    vec3 pt=position;
    pt.y-=.678*(1.-k);
    vP=(instanceMatrix*vec4(pt,1.)).xyz;
    #ifdef STREAM
    vWash=waterline+.012-(vP.y-o.y);
    #endif
    mat3 axes=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
    vN=normalize(axes*(normal/max(scale2,vec3(.000001))));
    vUV=uv;
    vC=vec3(position.y,sz,instanceMatrix[0].x/max(.01,sz));
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`
const stoneF=grainy+`
  #ifdef STREAM
  varying float vWash;
  #endif
  uniform sampler2D stones,stonesN,rock;
  void main(){
    vec3 n=normalize(vN),to=cameraPosition-vP;float d=length(to);
    if(dot(n,to)<0.)n=-n;
    vec3 q0=dFdx(vP),q1=dFdy(vP);vec2 s0=dFdx(vUV),s1=dFdy(vUV);
    vec3 T=normalize(q0*s1.y-q1*s0.y+n*1e-5),B=normalize(q1*s0.x-q0*s1.x+n*1e-5);if(dot(cross(q0,q1),n)*(s0.x*s1.y-s0.y*s1.x)<0.){T=-T;B=-B;}
    #ifdef FRACTURE
    vec3 norm=normalize(mix(n,normalize(cross(q0,q1)),.27));
    #else
    vec3 m=texture2D(stonesN,vUV).rgb*2.-1.,norm=normalize(n+(T*m.x-B*m.y)*1.15);
    #endif
    // Boulders of the pass: grey gneiss, pale lichen, moss where it is low.
    vec3 scan=texture2D(stones,vUV).rgb;float g=dot(scan,vec3(.31,.52,.17));
    vec2 q=vP.xz*.9+vP.y*.7;float grain=dot(texture2D(rock,q).rgb,vec3(.31,.52,.17)),patch_=nz(vP.xz*1.9+vP.y*2.3);
    vec3 alb=mix(vec3(g),scan,.35)*1.42*(.62+.85*grain)*(1.+.12*vC.z)+.03;
    alb=mix(alb,vec3(.60,.61,.53)*(.7+.6*grain),smoothstep(.56,.72,patch_)*smoothstep(-.1,.5,norm.y)*.5);
    #ifdef STREAM
    float wet=smoothstep(-.082,.022,vWash+.045*(patch_-.4));
    float foot=smoothstep(-.09,.21,vC.x+.09*(patch_-.5));
    float sheen=smoothstep(-.036,.01,vWash+.03*grain);
    float vis=shadeAt(vP,n);
    alb=mix(vec3(dot(alb,vec3(.31,.52,.17))),alb,.53);
    // On glacial blocks the broad scan has stretched sides underneath.
    // Project the fresh split and its lamination on all three planes.
    vec3 planes=n*n;planes*=planes;planes/=dot(planes,vec3(1.));
    vec3 p=vP*1.22;
    vec3 chips=texture2D(rock,p.xz).rgb*planes.y+texture2D(rock,p.zy).rgb*planes.x+texture2D(rock,p.xy).rgb*planes.z;
    vec3 fracture=texture2D(rock,p.zy*.42).rgb*planes.x+texture2D(rock,p.xy*.42).rgb*planes.z+texture2D(rock,p.xz*.42).rgb*planes.y;
    alb=mix(alb,fracture*vec3(1.18,1.21,1.24),.32+.46*(1.-abs(n.y)));
    float flecks=dot(chips,vec3(.18,.63,.19));
    alb*=mix(vec3(.887,.914,.939),vec3(.389,.413,.429),wet)*(.64+.36*foot);
    alb*=.675+.95*flecks+.16*(patch_-.52);
    alb+=vec3(.139,.134,.112)*smoothstep(.495,.73,flecks)*(1.-wet*.71);
    float moss=(1.-wet)*smoothstep(.42,.82,patch_+.27*(norm.y-.5));
    alb*=mix(vec3(1.),vec3(.81,.856,.603),moss*.87);
    vec3 col=lit(alb,norm,vis,.55+.45*foot);
    if(wet>.01){
      vec3 eye=normalize(to);
      float glint=pow(max(0.,dot(norm,normalize(eye+sun))),49.);
      col+=wet*(.031+.15*sheen)*skyTint*pow(1.-sat(dot(norm,eye)),4.)+sunTint*wet*vis*glint*.49;
    }
    #else
    float low=smoothstep(1950.,1400.,vP.y);
    alb=mix(alb,vec3(.22,.25,.12)*(.6+.9*grain),smoothstep(.62,.9,norm.y+.6*(nz(vP.xz*3.1)-.5))*(.25+.6*low));
    // The foot stands in turf: dark, and as green as what grows around it.
    float foot=smoothstep(-.16,.16,vC.x+.10*(patch_-.5)),ao=mix(.34,1.,foot);
    alb=mix(vec3(.20,.235,.115),alb,.35+.65*foot);
    vec3 col=lit(alb,norm,shadeAt(vP,n)*mix(.55,1.,foot),ao);
    #endif
    gl_FragColor=vec4(fogged(col,vP,d),1.);
  }`
function geometry([v,i]){
 const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(v),8)
 g.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0))
 g.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3))
 g.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,6))
 g.setIndex(i)
 g.computeBoundingSphere()
 return g
}
export function scree(stage,data){
 const register=rockVisibility(stage)
 const scans=readScans(data.outcrops)
 treeRoots(stage,new Float32Array(data.forest),scans)
 const split=shader(stage.u,stoneF,stoneV,{defines:{FRACTURE:1}})
 split.uniforms={...stage.u,stones:stage.u.outcrops}
 stage.outcropCount=0
 const stone=shader(stage.u,stoneF,stoneV)
 const rockTypes=data.stones.map(types=>types.map(geometry))
 streamStones(stage,rockTypes,shader(stage.u,stoneF,stoneV,{defines:{STREAM:1}}))
 bankScree(stage,rockTypes,shader(stage.u,stoneF,stoneV,{defines:{BANK_SCREE:1}}),register)
 const rng=rand(5556773)
 const m=new T.Matrix4(),v=vec(),q=new T.Quaternion(),e=new T.Euler(),k=vec()
 for(const coarse of [true,false]){
  groups(coarse?data.boulders:data.scree,(points,x,y,z)=>{
    const levels=[[],[],[]]
    for(let i=0;i<points.length;i+=4){
      const size=(points[i+3]&255)
      levels[coarse?(size>58?0:1):2].push(i)
    }
    const idx=rng()*4|0
    for(let j=0;j<3;j++){
      const group=levels[j]
      if(!group.length)continue
      const type=(idx+j)%4
      // Reuse the measured locations, sizes and collision envelopes.
      const slab=coarse&&j===0&&type===3
      if(slab)stage.outcropCount+=group.length
      const mesh=new T.InstancedMesh(slab?scans[0]:rockTypes[type][j],slab?split:stone,group.length)
      for(let ii=0;ii<group.length;ii++){
        const i=group[ii]
        const seed=(points[i+3]>>8)/256
        const size=(points[i+3]&255)/(coarse?51:1000)
        const height=size*(.69+rng()*.408)
        const X=x+points[i]/256,Z=z+points[i+2]/256,land=stage.world?.land(X,Z)??-1e4
        // They were placed on an older ground, some on snow that is gone.
        v.set(X,(land>-1e3?land:y+points[i+1]/256)+height*(coarse?.02:.06),Z)
        e.set((rng()-.5)*.628,seed*6.28,(rng()-.5)*.656,'YXZ')
        q.setFromEuler(e)
        k.set(size,height,size*(.71+.533*rng()))
        mesh.setMatrixAt(ii,m.compose(v,q,k))
      }
      mesh.computeBoundingSphere()
      register(mesh,j<2&&!slab?rockTypes[type][j+1]:null,j===0?122:52)
      const s=mesh.boundingSphere
      if(coarse)mesh.layers.enable(1)
      mesh.matrixAutoUpdate=false
      stage.chunk(mesh,s.center,s.radius,[519,291,66][j])
      stage.scene.add(mesh)
    }
  })
 }
}


// A fan of scree below each outcrop. Sample the finished road cuts, including
// the opposite lane of a switchback, before seating a rock on the slope.
function bankScree(stage,types,material,register){
 const {road,world}=stage,r=rand(33517)
 const normal=vec(),up=vec(0,1,0),q=new T.Quaternion(),spin=new T.Quaternion()
 for(const group of stage.rockeries||[]){
  const pick=rand(17891)
  for(let k=0;k<types.length;k++){
   const set=group.filter((_,i)=>i%types.length===k)
   if(!set.length)continue
   const mesh=new T.InstancedMesh(types[k][1],material,set.length)
   for(const [j,[x,y,z,size]] of set.entries()){
    world.normal(x,z,normal,size*.45)
    q.setFromUnitVectors(up,normal).multiply(spin.setFromAxisAngle(up,pick()*Math.PI*2))
    const pos=vec(x,y,z).addScaledVector(normal,-size*.139)
    const scale=vec(size,size*(.85+pick()*.528),size*(.83+pick()*.337))
    mesh.setMatrixAt(j,new T.Matrix4().compose(pos,q,scale))
   }
   mesh.computeBoundingSphere()
   register(mesh)
   mesh.layers.enable(1);mesh.matrixAutoUpdate=false
   stage.chunk(mesh,mesh.boundingSphere.center,mesh.boundingSphere.radius,170)
   stage.scene.add(mesh)
  }
 }
 for(let start=0;start<road.end;start+=160){
   const matrices=[[],[]]
   for(let s=start;s<Math.min(start+160,road.end);s+=2+5*r()){
     const p=road.at(s)
     if(p.tunnel||p.bridge||p.y<1280)continue
     const side=r()<.5?1:-1,kind=side<0?p.left:p.right
     if(kind===7||kind===1||kind===2)continue
     const gap=1.6+10*r(),centre=road.position(s,side*(p.width+gap))
     const h=world.land(centre.x,centre.z)
     if(h<p.y+1||h>p.y+gap*1.6+8)continue
     const span=.65+2.35*r(),count=6+Math.floor(span*6)
     for(let i=0;i<count;i++){
       const f=i/count,size=span*(1-.82*f)*(.54+.65*r())
       const at=road.position(s+(r()-.5)*span*(1.1+3*f),side*(p.width+gap-span*f*(.4+r())))
       const near=world.beside(at.x,at.z)
       if(near&&Math.abs(near.lateral)<near.width+1.3+size*.7)continue
       const y=world.land(at.x,at.z)
       if(y<p.y+.64||y>h+3)continue
       world.normal(at.x,at.z,normal,Math.min(.7,size*.41))
       if(normal.y<.28||normal.y>.93)continue
       q.setFromUnitVectors(up,normal).multiply(spin.setFromAxisAngle(up,r()*Math.PI*2))
       const pos=vec(at.x,y,at.z).addScaledVector(normal,-size*.104)
       const scale=vec(size,size*(.87+.51*r()),size*(.76+.59*r()))
       matrices[size>=.75?0:1].push(new T.Matrix4().compose(pos,q,scale))
     }
   }
   matrices.forEach((list,j)=>{
     if(!list.length)return
     const mesh=new T.InstancedMesh(types[Math.floor(r()*types.length)][j+1],material,list.length)
     list.forEach((m,i)=>mesh.setMatrixAt(i,m))
     mesh.computeBoundingSphere()
     register(mesh)
     if(!j)mesh.layers.enable(1)
     mesh.matrixAutoUpdate=false
     stage.chunk(mesh,mesh.boundingSphere.center,mesh.boundingSphere.radius,j?95:197)
     stage.scene.add(mesh)
   })
 }
}

// Reuse the scanned rock meshes. Their placement and water marks come
// from the obstacles in the flow solve, including the stones in the wash.
function streamStones(stage,types,material){
 const random=rand(821735),spin=new T.Quaternion(),tilt=new T.Euler()
 const at=vec(),scale=vec(),levels=[]
 for(const {points,stones,step} of stage.world.streams.courses){
   const groups=new Map()
   for(let j=0;j<stones.byteLength;j+=12){
     const i=stones.getUint16(j,true),p=points[i],l=stones.getInt16(j+2,true)*.001
     const y=p.y+stones.getInt16(j+4,true)*.001
     const size=stones.getUint16(j+6,true)*.001,h=stones.getUint16(j+8,true)*.001
     const type=stones.getUint8(j+10),water=(stones.getUint8(j+11)-128)/126
     const lod=size>.79?1:2,key=Math.floor(i*step/69)*16+4*lod+type
     if(!groups.has(key))groups.set(key,{type,list:[],marks:[],lod})
     const g=groups.get(key)
     at.set(p.x-p.s*l,y-h*.059,p.z+p.c*l)
     tilt.set((random()-.5)*.49,random()*2*Math.PI,(random()-.5)*.48,'YXZ')
     spin.setFromEuler(tilt)
     scale.set(size,h,size*(.762+.352*random()))
     g.list.push(new T.Matrix4().compose(at,spin,scale))
     g.marks.push(water+h*.059)
     if(size>.79){
       const near=stage.world.beside(at.x,at.z)
       if(!near?.bridge||Math.abs(near.lateral)>near.width+1+size*.6)
         stage.world.mark(at.x,at.z,size*.39,'rock',h*.37).y=at.y
     }
   }
   for(const {type,list,marks,lod} of groups.values()){
     // The per-instance waterline varies by draw. All other attributes
     // and the index are shared, including their GPU buffers.
     const wet=new T.InstancedBufferAttribute(new Float32Array(marks),1)
     const shape=geometry=>{
       const g=new T.BufferGeometry()
       for(const name in geometry.attributes)g.setAttribute(name,geometry.attributes[name])
       g.setIndex(geometry.index)
       g.boundingSphere=geometry.boundingSphere
       g.setAttribute('waterline',wet)
       return g
     }
     const g=shape(types[type][lod])
     const mesh=new T.InstancedMesh(g,material,list.length)
     list.forEach((m,i)=>mesh.setMatrixAt(i,m))
     mesh.computeBoundingSphere()
     if(lod===1){
       mesh.layers.enable(1)
       levels.push([mesh,g,shape(types[type][2])])
     }
     mesh.matrixAutoUpdate=false
     stage.chunk(mesh,mesh.boundingSphere.center,mesh.boundingSphere.radius,lod===1?144:67)
     stage.scene.add(mesh)
   }
 }
 ;(stage.alive||=[]).push(()=>{
   for(const [mesh,near,far] of levels){
     if(!mesh.visible)continue
     const {center,radius}=mesh.boundingSphere
     mesh.geometry=stage.camera.position.distanceToSquared(center)<(radius+27)**2?near:far
   }
 })
}
