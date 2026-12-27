import * as T from 'three'
import {common,vec,Batch,shader} from './graphics.js'
import {grainy} from './world/land.js'
import {wake} from './world/wind.js'

/** Points are sorted into local tiles against the quantized terrain mesh.
 * Positions have 1/256 m resolution and one extra word for scale and species. */
export function groups(buf,fn){
 const d=new DataView(buf)
 for(let cursor=0;cursor<buf.byteLength;){
   const count=d.getUint32(cursor,true),x=d.getFloat32(cursor+4,true),y=d.getFloat32(cursor+8,true),z=d.getFloat32(cursor+12,true)
   const points=new Uint16Array(buf,cursor+16,count*4)
   fn(points,x,y,z)
   cursor+=16+count*8
 }
}
export function cluster(stage,m,points,x,y,z,range,padding=2.5,parent=stage.scene){
 const g=m.geometry
 g.setAttribute('location',new T.InstancedBufferAttribute(points,4))
 g.instanceCount=points.length/4
 let x1=0,y1=0,z1=0
 for(let j=0;j<points.length;j+=4){
   x1=Math.max(x1,points[j]);y1=Math.max(y1,points[j+1]);z1=Math.max(z1,points[j+2])
 }
 const mid=vec(x1/512,y1/512,z1/512)
 const radius=mid.length()+padding
 g.boundingSphere=new T.Sphere(mid,radius)
 m.position.set(x,y,z)
 m.updateMatrix()
 m.matrixAutoUpdate=false
 parent.add(m)
 stage.chunk(m,vec().copy(mid).add(m.position),radius,range)
}

const herbVertex=wake+`
 uniform vec3 lodShift;
  attribute vec4 location;
  uniform float t,grass;
  varying vec2 tex;
  varying vec3 vP;
  varying vec4 pigment;
  varying vec3 fade;
  float hash(vec2 p){
    vec3 n=fract(vec3(p.xyx)*.1031);
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  void main(){
    vec3 centre=modelMatrix[3].xyz+location.xyz*(1./256.);
    vec3 view=cameraPosition-centre;
    float dist=length(view+lodShift)*grass;
    float plant=floor(location.w*(1./256.));
    float size=mod(location.w,256.);
    float k=hash(location.xy);
    float r=hash(location.xz);
    float pass=position.z;
    #ifdef BUSH
      float life=1.-smoothstep(68.,143.,dist);
      float h=size*.0125;
      float radius=h*(.583+.363*k);
      float depth=.147;
    #else
      float life=1.-smoothstep(19.+k*8.,54.+k*27.,dist);
      float h=size*.005;
      #ifdef SWARD
      float radius=max(.33,h*(1.047+.278*k));
      life=1.-smoothstep(27.+k*13.,65.+k*21.,dist);
      #else
      float radius=h*(plant>11.5?.638:.645+.22*k);
      if(plant<7.5)h*=.84;
      #endif
      float depth=.058;
      if(pass>.5)life*=1.-smoothstep(10.,23.,dist);
    #endif
    if(life<.001){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    vec2 side=normalize(vec2(view.z,-view.x));
    float az=(k-.5)*1.41+1.702*pass;
    #ifdef BUSH
      az=r*6.28+2.094*pass;
      side=vec2(1.,0.);
    #endif
    vec2 axis=mat2(cos(az),sin(az),-sin(az),cos(az))*side;
    float top=position.y;
    float phase=.71*centre.x+.38*centre.z;
    float sway=sin(t*1.35+phase+r*.61)+.37*sin(phase*3.1-t*2.35);
    vec2 impulse=wake(centre.xz)*.34;
    float scale=.43+.57*life;
    vec2 local=position.x*axis*radius*scale;
    #ifdef SWARD
    // A short, splayed understorey stays visible from above.
    local+=vec2(-axis.y,axis.x)*top*h*(.25+.57*k)*(pass>.5?-1.:1.);
    #endif
    local+=top*top*(vec2(.077,.021)*sway+impulse)*h;
    float y=(top*h*scale)-depth*min(1.0,2.*h)-h*.06;
    vP=centre+vec3(local.x,y,local.y);
    vec2 row=vec2(mod(plant,4.),floor(plant*.25));
    tex=(row+vec2(.5+position.x*(k>.5?.495:-.495),.993-top*.986))*.25;
    #ifdef SWARD
    tex.y*=1.33333333;
    #endif
    vec3 tint=mix(vec3(.705,.884,.939),vec3(1.055,1.145,1.045),r);
    tint*=mix(vec3(1.),vec3(1.062,.951,.874),smoothstep(1480.,2043.,centre.y));
    if(plant>11.5)tint=mix(vec3(.95,1.04,.917),vec3(1.33,1.284,1.18),r);
    #ifdef SWARD
    tint=mix(vec3(.712,.782,.718),vec3(.939,1.036,.955),r);
    if(plant>3.5)tint=vec3(1.19,1.13,1.09);
    #endif
    #ifdef BUSH
    // The scans are of dry bushes; here they are alder, willow and alpenrose.
    tint=mix(vec3(.62,.98,.62),vec3(.80,1.12,.66),r);
    #endif
    pigment=vec4(tint,top);
    fade=vec3(life,dist,k);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`
const herbFragment=grainy+`
 uniform sampler2D herbs,hay;
 varying vec2 tex;
 varying vec3 vP;
 varying vec4 pigment;
 varying vec3 fade;
 void main(){
   #ifdef SWARD
   vec4 leaf=texture2D(hay,tex,-.12);
   #else
   vec4 leaf=texture2D(herbs,tex,-.31);
   #endif
   float cutoff=mix(.244,.085,smoothstep(3.,33.,fade.y));
   float visibility=smoothstep(cutoff*.42,cutoff*1.72,leaf.a*fade.x);
   if(visibility<max(.025,coverageCut))discard;
   float light=dapple(vP,shadeAt(vP,vec3(0.,1.,0.)));
   vec3 tint=mix(skyLight(vec3(.45,.563,.68)),sunLight(vec3(1.055,.938,.91)),light);
   float glow=pow(max(0.,dot(normalize(vP-cameraPosition),sun)),3.6);
   float ao=mix(.53,1.035,smoothstep(.03,.812,pigment.a));
   vec3 base=leaf.rgb*pigment.rgb;base=mix(vec3(dot(base,vec3(.3,.55,.15))),base,.72)*vec3(.80,.80,.84);
   float scatter=smoothstep(14.,55.,fade.y);
   vec3 tintMeadow=mix(vec3(.28,.35,.19),vec3(.36,.35,.225),smoothstep(1425.,1920.,vP.y));
   base=mix(base,tintMeadow,scatter*.37);
   base+=vec3(.02,.03,.014)*(.298+.702*pigment.a);
   vec3 rgb=base*ao*tint;
   // Under closed crowns little sky is left: a fern is as dark as its bank.
   float wood=textureLod(canopy,(vP.xz+vec2(4608.,2304.))/vec2(7680.,3072.),0.).g;
   rgb*=mix(1.,.50,smoothstep(.08,.5,wood)*(1.-.55*light));
   rgb=mix(rgb,vec3(rgb.g)*vec3(.873,.933,.561),.138);
   rgb+=sunLight(vec3(.076,.097,.043))*light*glow*pigment.a;
   gl_FragColor=vec4(fogged(rgb,vP,fade.y),visibility);
 }`
function patch(count) {
 const base=new T.InstancedBufferGeometry()
 let points=[],indices=[]
 for(let i=0;i<count;i++){
   points.push(-1,0,i,1,0,i,-1,1,i,1,1,i)
   indices.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)
 }
 base.setAttribute('position',new T.Float32BufferAttribute(points,3))
 base.setIndex(indices)
 return base
}
function copyGeometry(base){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',base.getAttribute('position'))
 g.setIndex(base.index)
 return g
}
// Short grass under the opening camera. Sample triangles directly so small
// changes in the verge height never leave a gap under the roots.
function openingGrass(stage,material,base){
 const pts=[],road=stage.road,origin=road.at(228),p={}
 const x0=-3456,y0=1160,z0=-704
 let seed=3187
 function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 stage.scene.traverse(mesh=>{
   if(!mesh.userData.land||!(mesh.layers.mask&1))return
   const geom=mesh.geometry,{center,radius}=geom.boundingSphere
   if(Math.hypot(center.x-origin.x,center.z-origin.z)>radius+59)return
   const v=geom.attributes.position.array,k=geom.index.array
   for(let i=0;i<k.length;i+=3){
     const a=3*k[i],b=3*k[i+1],c=3*k[i+2]
     if(Math.abs(v[a]-origin.x)>57||Math.abs(v[a+2]-origin.z)>47)continue
     const dx=v[b]-v[a],dz=v[b+2]-v[a+2],ex=v[c]-v[a],ez=v[c+2]-v[a+2]
     const area=.5*Math.abs(dx*ez-dz*ex)
     if(area>42)continue
     const count=Math.floor(area*23+random())
     for(let j=0;j<count;j++){
       let u=random(),w=random()
       if(w+u>1){u=1-u;w=1-w}
       const x=v[a]+u*dx+w*ex,z=v[a+2]+u*dz+w*ez
       road.locate(x,z,228,p)
       const edge=-p.lateral-p.width
       if(p.s<183||p.s>277||edge<.59+random()*.23||edge>6.8+random()*2)continue
       const y=v[a+1]+u*(v[b+1]-v[a+1])+w*(v[c+1]-v[a+1])
       pts.push((x-x0)*256,(y-y0)*256,(z-z0)*256,256*Math.floor(random()*4)+48+random()*32)
     }
   }
 })
 const mesh=new T.Mesh(copyGeometry(base),material)
 mesh.renderOrder=6
 cluster(stage,mesh,new Uint16Array(pts),x0,y0,z0,85)
}
// A small cupped flower on a tapered stem. The survey point supplies
// species and height. Distant colour remains in the meadow strips.
function alpineFlowers(stage){
 const b=new Batch()
 b.tri([-.009,-.04,0],[.009,-.04,0],[0,.27,0],[0,0,0])
 b.tri([0,-.04,-.009],[0,-.04,.009],[0,.27,0],[0,0,0])
 const rim=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r]
 for(let j=0;j<6;j++){
  const a=j*Math.PI/3
  b.quad(rim(a-.5,.007,.27),rim(a-.385,.033,.284),rim(a+.385,.033,.284),rim(a+.5,.007,.27),[1,0,0])
  b.tri(rim(a-.53,.008,.27),rim(a+.53,.008,.27),[0,.275,0],[2,0,0])
 }
 const base=b.geom()
 const mat=new T.ShaderMaterial({uniforms:stage.u,side:T.DoubleSide,vertexShader:`
 uniform vec3 lodShift;
  attribute vec4 location;
  attribute vec3 color;
  uniform float t;
  varying vec3 petal,point;
  void main(){
   vec3 root=modelMatrix[3].xyz+location.xyz/256.;
   float k=mod(floor(location.w/256.),3.);
   float scale=(.65+mod(location.w,256.)*.004)*(1.-smoothstep(17.,31.,length((cameraPosition+lodShift)-root)));
   vec3 p=position;
   if(k<.5){p.y+=max(0.,p.y-.27)*1.3;p.xz*=.73;}
   p.x+=p.y*p.y*sin(t*2.1+dot(root.xz,vec2(.65,.39)))*.29;
   point=root+p*scale;
   vec3 c=k<.5?vec3(.11,.18,.74):k<1.5?vec3(.92,.87,.79):vec3(.71,.102,.189);
   petal=color.x<.5?vec3(.094,.16,.024):color.x>1.5?vec3(.94,.48,.034):c;
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`,fragmentShader:common+`
   varying vec3 petal,point;
   void main(){
    vec3 n=vec3(0.,1.,0.);
    gl_FragColor=vec4(fogged(lit(petal,n,shadeAt(point,n),.82),point,length(cameraPosition-point)),1.);
   }`})
 return (points,x,y,z)=>{
  const flowers=[]
  for(let i=0;i<points.length;i+=4)if(points[i+3]>>8>8)flowers.push(points[i],points[i+1],points[i+2],points[i+3])
  if(!flowers.length)return
  const g=copyGeometry(base)
  g.setAttribute('color',base.attributes.color)
  const m=new T.Mesh(g,mat)
  m.renderOrder=6;m.userData.meadow=true
  cluster(stage,m,new Uint16Array(flowers),x,y,z,31,.6)
 }
}
export function groundCover(stage,data){
 const flowers=alpineFlowers(stage)
 deadfall(stage,data.deadfall)
 const pads=[]
 for(const [kind,s,l,x,h,z,yaw] of data.yards[1]){
  if(s>800)continue
  const dim={car:[2.78,1.537],fountain:[5.31,2.52],bench:[1.27,.64],trailer:[2.887,1.52],garden:[2.21,1.526],logs:[1.67,.66]}[kind]
  if(dim)pads.push([x,z,Math.cos(yaw),Math.sin(yaw),...dim])
 }
 // Bushes stand in world/meadow.js too, where the photo of the ground shows them.
 for(const kind of ['herb']){
  const bush=kind==='bush',grass=kind==='sward'
  const mat=new T.ShaderMaterial({uniforms:stage.u,vertexShader:herbVertex,fragmentShader:common+herbFragment,side:T.DoubleSide,
    alphaToCoverage:true,defines:bush?{BUSH:1}:grass?{SWARD:1}:{}})
  const base=patch(bush?3:2)
  if(grass)openingGrass(stage,mat,base)
  groups(bush?data.brush:grass?data.sward:data.flowers,(points,x,y,z)=>{
    if(kind==='herb')flowers(points,x,y,z)
    // Keep ferns for the larger crossed patches.
    if(!bush){let n=0;for(let i=0;i<points.length;i+=4){
     if(points[i+3]>>8!==8)continue
     if(i!==n)points.copyWithin(n,i,i+4);n+=4}points=points.subarray(0,n);if(!n)return}
    if(x< -2910&&x> -3520){
      const sites=pads.filter(([a,b])=>Math.abs(x-a)<75&&Math.abs(z-b)<75)
      let n=0
      for(let i=0;i<points.length;i+=4){
        const px=x+points[i]/256,pz=z+points[i+2]/256
        if(sites.some(([a,b,c,h,d,w])=>Math.abs((px-a)*c+(pz-b)*h)<d&&Math.abs((pz-b)*c-(px-a)*h)<w))continue
        if(i!==n)points.copyWithin(n,i,i+4)
        n+=4
      }
      points=points.subarray(0,n)
      if(!n)return
    }
    const m=new T.Mesh(copyGeometry(base),mat)
    m.renderOrder=bush?5:6
    cluster(stage,m,points,x,y,z,bush?144:88,bush?4:1.75)
  })
 }
}


function deadfall(stage,buffer){
 const wood=new Float32Array(buffer),groups=new Map()
 const mat=shader(stage.u,`
 uniform sampler2D bark,needles;
 void main(){
   vec3 N=normalize(vN);
   vec3 fibre=textureGrad(bark,.503+fract(vUV)*.492,dFdx(vUV)*.492,dFdy(vUV)*.492).rgb*.846;
   vec3 moss=texture2D(needles,vP.xz*.87).rgb;
   vec3 col=mix(fibre,moss*vec3(.91,1.14,.584),smoothstep(.41,.84,moss.g*.69+fb(vP.xz*3.)*.63)*max(0.,N.y));
   if(vC.x>.5){
     float r=length(vUV);
     float ring=cos(68.*r+.7*fibre.r);
     col=vec3(.61,.502,.338)*(.74+.096*ring+.13*moss.g);
   }
   gl_FragColor=vec4(fogged(lit(col,N,shadeAt(vP,N),.73),vP,length(cameraPosition-vP)),1.);
 }`)
 for(let j=0;j<wood.length;j+=7){
  const a=vec(...wood.subarray(j,j+3)),b=vec(...wood.subarray(j+3,j+6)),r=wood[j+6]
  const key=Math.floor(a.x/72)*1000+Math.floor(a.z/72)
  if(!groups.has(key))groups.set(key,new Batch())
  const group=groups.get(key),stump=a.distanceTo(b)<.01
  if(stump){a.y-=.285;b.y+=.14+1.24*r}
  else {a.y+=.53*r;b.y+=.39*r}
  const axis=b.clone().sub(a).normalize()
  const x=vec().crossVectors(axis,vec(.15,.359,.87)).normalize(),z=vec().crossVectors(axis,x)
  // Broken branch stubs protrude from the decaying trunk.
  if(!stump&&r>.055){
   for(let j=0;j<3;j++){
    const angle=j*2.39+a.x
    const branch=x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(z,Math.sin(angle))
    if(branch.y<-.18)continue
    const start=a.clone().lerp(b,.2+j*.29)
    const tip=start.clone().addScaledVector(branch,r*(2.2+j)).addScaledVector(axis,r*.8)
    const across=vec().crossVectors(branch,axis)
    for(let k=0;k<=5;k++){
     const n=axis.clone().multiplyScalar(Math.cos(k*1.257)).addScaledVector(across,Math.sin(k*1.257))
     const p=group.vertex(start.clone().addScaledVector(n,r*.33).toArray(),n.toArray(),k/5,0,[0,0,0])
     group.vertex(tip.clone().addScaledVector(n,r*.14).toArray(),n.toArray(),k/5,.62,[0,0,0])
     if(k)group.join(p-2)
    }
   }
  }
  const n=9
  for(let k=0;k<=n;k++){
   const angle=6.283185*k/n,c=Math.cos(angle),s=Math.sin(angle)
   const normal=x.clone().multiplyScalar(c).addScaledVector(z,s)
   const A=a.clone().addScaledVector(normal,r),B=b.clone().addScaledVector(normal,r*.81)
   if(stump)B.y+=.027*Math.sin(angle*5)
   const start=group.vertex(A.toArray(),normal.toArray(),k/n,0,[0,0,0])
   group.vertex(B.toArray(),normal.toArray(),k/n,b.distanceTo(a)*.5,[0,0,0])
   group.vertex(B.toArray(),axis.toArray(),c,s,[1,0,0])
   if(k)group.join(start-3,3)
   if(k>1)group.indices.push(start+2-k*3,start-1,start+2)
  }
 }
 for(const group of groups.values()){
  const m=group.mesh(mat,stage.scene)
  const sphere=m.geometry.boundingSphere
  m.renderOrder=6
  stage.chunk(m,sphere.center,sphere.radius,87)
 }
}

