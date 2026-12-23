import * as T from 'three'
import {shader,vec,rand} from './graphics.js'
import {groups} from './verge.js'
import {grainy} from './world/land.js'

const stoneV=`
  varying vec2 vUV;
  varying vec3 vC,vP,vN;
  void main(){
    vec3 o=instanceMatrix[3].xyz;
    float d=distance(o,cameraPosition);
    float sz=length(instanceMatrix[0].xyz);
    float range=sz<.27?62.:min(510.,123.+sz*133.);
    float k=1.-smoothstep(range*.61,range,d);
    vec3 pt=position;
    pt.y-=.678*(1.-k);
    vP=(instanceMatrix*vec4(pt,1.)).xyz;
    vN=normalize(mat3(instanceMatrix)*normal);
    vUV=uv;
    vC=vec3(position.y,sz,instanceMatrix[0].x/max(.01,sz));
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`
const stoneF=grainy+`
  uniform sampler2D stones,stonesN,rock;
  void main(){
    vec3 n=normalize(vN),to=cameraPosition-vP;float d=length(to);
    if(dot(n,to)<0.)n=-n;
    vec3 q0=dFdx(vP),q1=dFdy(vP);vec2 s0=dFdx(vUV),s1=dFdy(vUV);
    vec3 T=normalize(q0*s1.y-q1*s0.y+n*1e-5),B=normalize(q1*s0.x-q0*s1.x+n*1e-5);if(dot(cross(q0,q1),n)*(s0.x*s1.y-s0.y*s1.x)<0.){T=-T;B=-B;}
    vec3 m=texture2D(stonesN,vUV).rgb*2.-1.,norm=normalize(n+(T*m.x-B*m.y)*1.15);
    // Boulders of the pass: grey gneiss, pale lichen, moss where it is low.
    vec3 scan=texture2D(stones,vUV).rgb;float g=dot(scan,vec3(.31,.52,.17));
    vec2 q=vP.xz*.9+vP.y*.7;float grain=dot(texture2D(rock,q).rgb,vec3(.31,.52,.17)),patch_=nz(vP.xz*1.9+vP.y*2.3);
    vec3 alb=mix(vec3(g),scan,.35)*1.42*(.62+.85*grain)*(1.+.12*vC.z)+.03;
    alb=mix(alb,vec3(.60,.61,.53)*(.7+.6*grain),smoothstep(.56,.72,patch_)*smoothstep(-.1,.5,norm.y)*.5);
    float low=smoothstep(1950.,1400.,vP.y);
    alb=mix(alb,vec3(.22,.25,.12)*(.6+.9*grain),smoothstep(.62,.9,norm.y+.6*(nz(vP.xz*3.1)-.5))*(.25+.6*low));
    // The foot stands in turf: dark, and as green as what grows around it.
    float foot=smoothstep(-.16,.16,vC.x+.10*(patch_-.5)),ao=mix(.34,1.,foot);
    alb=mix(vec3(.20,.235,.115),alb,.35+.65*foot);
    vec3 col=lit(alb,norm,shadeAt(vP,n)*mix(.55,1.,foot),ao);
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
 const stone=shader(stage.u,stoneF,stoneV)
 const rockTypes=data.stones.map(types=>types.map(geometry))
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
      const mesh=new T.InstancedMesh(rockTypes[type][j],stone,group.length)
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
      const s=mesh.boundingSphere
      if(coarse)mesh.layers.enable(1)
      mesh.matrixAutoUpdate=false
      stage.chunk(mesh,s.center,s.radius,[519,291,66][j])
      stage.scene.add(mesh)
    }
  })
 }
}

