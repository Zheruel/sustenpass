import {Uint16BufferAttribute} from 'three'
import {pos} from './graphics.js'
import {boundary,hash,ridge} from './margin.js'
import {clamp,mix} from './route.js'

// The wall leans into the hill. The mortar is set behind the individual
// faces, which stand out further at the split crown of each stone.
export const batter=h=>.064+.134*h

// A wing turns into the bank for three metres. Interpolate the offset
// along the road so the two faces share every point of the corner, but
// light the return with its own horizontal normal.
function wingProfile(road,s,side,dir,height,start){
 const a=road.at(s+Math.min(0,dir)*2.35),b=road.at(s+Math.max(0,dir)*2.35)
 if(dir<0)a.width+=2.08
 else b.width+=2.08
 const A=pos(a,side*(a.width+.47)),B=pos(b,side*(b.width+.47))
 const length=Math.hypot(B[0]-A[0],B[2]-A[2])
 const nx=side*(B[2]-A[2])/length,nz=side*(A[0]-B[0])/length
 const low=.34*height
 return {start,side,length,
   at(u,r={}){
     const t=(u-start)/3
     r.s=u;r.nx=nx;r.nz=nz
     for(const key of ['x','y','z','bank','grade','c','sn','width'])r[key]=mix(a[key],b[key],t)
     r.height=mix(height,low,dir>0?t:1-t)
     return r
   }
 }
}
const wingKey=(s,side,dir)=>side*(2*s+1+(dir>0?1:0))
export function wingStones(shell,base,wing){
 const {start,side}=wing
 for(let i=0;i<3;i++){
   const p=wing.at(start+i),q=wing.at(start+i+1)
   if(base)mortar(base,p,q,side,p.height,q.height)
   fieldstone(shell,wing,p,q,side,p.height,q.height)
 }
}

// Pack eight-metre sections of the surveyed wall with half a metre of
// neighbour on either side. The same layout is used by tools/stoneRelief.mjs.
export function stoneCharts(road){
 const scale=16,stride=scale*8+16,columns=16
 const height=Array(columns).fill(0),table=new Map(),wings=new Map()
 const key=(s,side)=>side*(1+Math.floor(s/8))
 const tile=(s,side,high,returns=[])=>{
   const x=height.indexOf(Math.min(...height)),h=Math.ceil((high+1.6)*scale/4)*4
   table.set(key(s,side),{s,x:x*stride+8,y:height[x]+scale,h,side,returns})
   height[x]+=h
 }
 for(const side of [-1,1]){
   const kind=side<0?'left':'right',kh=side<0?'lh':'rh'
   const first=Math.ceil(road.end/8)*8,ends=[]
   for(let s=0;s<road.end;s+=8){
     let high=0
     for(let j=0;j<8&&s+j<road.end;j++){
       const p=road.at(s+j)
       if(p[kind]!==3)continue
       const q=road.at(s+j+1),end=boundary(road,q.s,side)!==3
       high=Math.max(high,p[kh],end?0:q[kh])
       if(p.tunnel||q.tunnel||boundary(road,p.s,side)!==3)continue
       for(const dir of [-1,1]){
         if(dir>0?!end:p.s>0&&boundary(road,p.s-1,side)===3)continue
         const origin=dir>0?q.s:p.s
         const wing=wingProfile(road,origin,side,dir,p[kh],first+4*ends.length)
         wings.set(wingKey(origin,side,dir),wing)
         ends.push(wing)
       }
     }
     if(high)tile(s,side,high)
   }
   for(let i=0;i<ends.length;i+=2){
     const pair=ends.slice(i,i+2)
     const high=Math.max(...pair.flatMap(w=>[w.at(w.start).height,w.at(w.start+3).height]))
     tile(first+i*4,side,high,pair)
   }
 }
 const w=columns*stride,h=Math.max(...height)
 return {w,h,scale,stride,tiles:table.values(),at:(s,side)=>table.get(key(s,side)),
   wing:(s,side,dir)=>wings.get(wingKey(s,side,dir))}
}

// At the join, sample the same texel on the standing stones and the mortar.
// Keep the chart of the stone centre even when its lip crosses a tile border.
export function projectStones(mesh,sections,charts){
 const {geometry}=mesh,uv=geometry.attributes.uv.array
 const st=new Uint16Array(uv.length),{w,h,scale}=charts
 for(const {s,side,first,last} of sections){
   const tile=charts.at(s,side)
   for(let i=first*2;i<last*2;i+=2){
     st[i]=Math.round(65535*(tile.x+(uv[i]-tile.s)*scale)/w)
     st[i+1]=Math.round(65535*(tile.y+uv[i+1]*scale)/h)
   }
 }
 geometry.setAttribute('stoneUV',new Uint16BufferAttribute(st,2,true))
}

export function mortar(batch,p,q,side,h1,h2){
 const base=batch.p.length/3
 const foot=p.nx===undefined?-.37:-.79
 for(const [r,h] of [[p,foot],[q,foot],[q,h2],[p,h1]]){
   const l=side*(r.width+.47+batter(h))
   batch.vertex(pos(r,l,h),[r.nx??side*r.sn,0,r.nz??-side*r.c],r.s,h,[-1,0,side])
 }
 ;(batch.sections||=[]).push({s:p.s,side,first:base,last:base+4})
 batch.indices.push(base,base+1,base+2,base,base+2,base+3)
}

// Intersect a convex stone with a half plane, in local wall coordinates.
function cut(poly,u,v,d){
 const out=[]
 let p=poly[poly.length-1],s=p[0]*u+p[1]*v-d
 for(const q of poly){
   const t=q[0]*u+q[1]*v-d
   if((s>0)!==(t>0)){
     const f=s/(s-t)
     out.push([mix(p[0],q[0],f),mix(p[1],q[1],f)])
   }
   if(t<=0)out.push(q)
   p=q;s=t
 }
 return out
}
const neighbours=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1],[2,0],[-2,0],[0,2],[0,-2]]
const seedAt=(i,j,side)=>i*5611+j*164013+side*12371
const xAt=(i,seed)=>i+.105+hash(seed)*.79
const yAt=(j,seed)=>j+.108+hash(seed+11)*.784

// A perturbed lattice keeps the blocks close in size without producing a
// horizontal brick bond. Neighbouring stones share an edge before dressing.
function block(i,j,side){
 const seed=seedAt(i,j,side),x=xAt(i,seed),y=yAt(j,seed)
 let poly=[[-1,-1],[1,-1],[1,1],[-1,1]]
 for(const [a,b] of neighbours){
   const id=seedAt(i+a,j+b,side)
   const dx=xAt(i+a,id)-x,dy=yAt(j+b,id)-y
   poly=cut(poly,dx,dy,(dx*dx+dy*dy)*.5)
 }
 return poly.map(([u,v])=>{
   const s=(x+u)*.5,h=(y+v)*.457
   return [s+.222*(ridge(h*2.7+s*.58)-.5)+.076*(ridge(h*9.41-s*3.47)-.5),
           h+.198*(ridge(s*1.93+h*.73)-.5)+.064*(ridge(h*5.31+s*7.3)-.5)]
 })
}

// Drill through the face fan, leaving a broken rim, a shaded throat and
// a dark end behind it. The outer facets still meet their bevels exactly.
function drain(idx,point,x,y,depth,tone,seed,centre,rays){
 const radius=.027+.011*hash(seed+47)
 const lip=depth+.008
 const at=(a,r,d,h,pigment)=>point(x+r*Math.cos(a),y+r*Math.sin(a),d,h,pigment)
 let previous,first
 for(let i=0;i<rays.length;i++){
   const [start,a]=rays[i],[end,b]=rays[(i+1)%rays.length]
   const angle=(end-start+Math.PI*2)%(Math.PI*2)
   const count=Math.max(1,Math.ceil(angle/.335))
   for(let j=0;j<=count;j++){
     const t=start+angle*j/count
     let edge
     if(!j&&previous!==undefined)edge=previous
     else if(j===count&&i===rays.length-1)edge=first
     else{
       const r=radius+.0017*(hash(seed+145*i+j)-.5)
       edge=at(t,r+.003+.006*hash(seed+311*i-j),lip,.946,tone*.83)
       at(t,r,lip-.006,.781,tone*.59)
       at(t,r*.946,.012,.27,.059)
       if(first===undefined)first=edge
     }
     if(j){
       const p=previous,q=edge
       idx.push(a,p,q,p,q,p+1,q,q+1,p+1,p+1,q+1,p+2,q+1,q+2,p+2,centre,p+2,q+2)
       if(j===count)idx.push(a,q,b)
     }
     previous=edge
   }
 }
}

export function fieldstone(batch,road,p,q,side,high,highQ){
 const startIndex=batch.indices.length,first=batch.p.length/3
 const key=road.start?'height':side<0?'lh':'rh'
 let lo=p.s-1,hi=q.s+1
 const wall=s=>road.start?s>=road.start&&s<road.start+3:boundary(road,s,side)===3&&!road.at(s).tunnel
 if(!wall(p.s-1))lo=p.s
 if(!wall(q.s))hi=q.s
 const left=lo===p.s?high:road.at(lo)[key]
 const right=hi===q.s||(!road.start&&!wall(hi))?highQ:road.at(hi)[key]
 const rise=Math.max(left,high,highQ,right)
 const top=s=>s<p.s?mix(left,high,s-lo):s>q.s?mix(highQ,right,s-q.s):mix(high,highQ,s-p.s)
 const ceiling=s=>Math.max(.038,top(s)-.067)
 const r={}
 for(let i=p.s*2-(lo===p.s?1:0);i<p.s*2+2+(hi===q.s?1:0);i++){
   for(let j=road.start?-2:-1;j<Math.ceil(rise/.457)+1;j++){
     let poly=block(i,j,side)
     if(road.start)poly=cut(poly,0,-1,.804)
     if(poly.length<3)continue
     if(lo===p.s)poly=cut(poly,-1,0,-lo)
     if(poly.length<3)continue
     if(hi===q.s)poly=cut(poly,1,0,hi)
     if(poly.length<3)continue
     // Clip to the actual profile of the coping rather than shrinking
     // a complete stone to a sliver where the height changes.
     const a=i/2,b=a+.5,m=(ceiling(b)-ceiling(a))*2
     poly=cut(poly,-m,1,ceiling(a)-a*m)
     if(poly.length<3)continue
     const seed=seedAt(i,j,side)
     let x=0,y=0
     for(const [u,v] of poly){x+=u;y+=v}
     x/=poly.length;y/=poly.length
     const outline=poly.filter(([u,v],k)=>{
       const [p,q]=poly[(k+1)%poly.length]
       return Math.abs(p-u)+Math.abs(q-v)>.037
     })
     if(outline.length<3||y<(road.start?-.79:-.34))continue
     // Break the tips and split the longer edges once more by hand.
     // Each flank is dressed separately so the mortar changes in width.
     const ring=[]
     for(let k=0;k<outline.length;k++){
       const [u,v]=outline[k],[a,b]=outline[(k+1)%outline.length]
       const len=Math.hypot(u-a,v-b),id=seed+39*k
       const f=Math.min(.29,(.012+.035*hash(id+41))/len)
       ring.push([mix(u,a,f),mix(v,b,f)])
       if(len>.163){
         const t=1.-Math.min(.4,(.024+.067*hash(id+57))/len)
         ring.push([mix(u,a,t),mix(v,b,t)])
       }
     }
     const depth=.049+.046*hash(seed+7)
     const tone=.797+.288*hash(seed+19),hue=hash(seed+23)
     // A bore needs a full stone with room for its lip. Reject concave
     // or skinny fans, and keep the last stones of a return unperforated.
     const drainSlot=2+Math.floor(hash(Math.floor(i/8)*57+side*490)*4)
     const bore=!road.start&&j===0&&i%8===drainSlot&&y>.144&&y<.39
       &&ring.every(([u,v],k)=>{
         const [a,b]=ring[(k+1)%ring.length]
         return (u-x)*(b-y)-(a-x)*(v-y)>.119*Math.hypot(u-a,v-b)
       })
     const point=(u,v,d,h,pigment=tone)=>{
       road.at(u,r)
       v=Math.min(v,ceiling(u))
       d=Math.min(d,.083+.096*Math.max(v,0))
       const l=side*(r.width+.47+batter(v)-d)
       return batch.vertex(pos(r,l,v),[r.nx??side*r.sn,d,r.nz??-side*r.c],u,v,[pigment,h,side*(1+hue)])
     }
     const start=bore?point(x,y,.012,.18,.021):point(x,y,depth+.019*hash(seed+61),1.054)
     const rays=bore?[]:null
     const n=ring.length
     for(let k=0;k<n;k++){
       const [u,v]=ring[k],id=seed+47*k
       const l=Math.max(.035,Math.hypot(u-x,v-y))
       const joint=clamp((.003+.009*hash(id+34))/l,.009,.25)
       const chip=clamp(joint+(.012+.048*hash(id+27))/l,.065,.51)
       // Bury the base ring in the mortar. The second ring bevels all
       // the visible edges and undulates independently from its neighbours.
       point(mix(u,x,joint),mix(v,y,joint),-.009,.513)
       const stain=bore&&v<y?.241*Math.max(0,1-Math.abs(u-x)*5.5):0
       point(mix(u,x,chip),mix(v,y,chip),depth*(.31+.64*hash(id+638)),.854+.168*hash(id+53),tone-stain)
       const a=start+1+k*2,b=start+1+(k+1)%n*2
       batch.indices.push(a,b,b+1,b+1,a+1,a)
       if(bore)rays.push([Math.atan2(v-y,u-x),a+1])
       else batch.indices.push(start,a+1,b+1)
     }
     if(bore)drain(batch.indices,point,x,y,depth,tone,seed,start,rays)
   }
 }
 const [x,y,z]=pos(p,side*(p.width+.47),high*.5)
 ;(batch.sections||=[]).push({s:p.s,side,first,last:batch.p.length/3,x,y,z,start:startIndex,end:batch.indices.length})
}

// A long face may cross the whole view. Draw only the relief close
// enough to see the individual joints, using the existing metre ranges.
export function nearStones(stage,mesh,rows){
 const {center,radius}=mesh.geometry.boundingSphere
 stage.chunk(mesh,center,radius,26)
 stage.alive.push(()=>{
   if(!mesh.visible)return
   const {x,y,z}=stage.camera.position
   let start=-1,end=0
   for(const a of rows){
     if((a.x-x)**2+(a.y-y)**2+(a.z-z)**2>24*24)continue
     if(start<0)start=a.start
     end=a.end
   }
   if(start<0)mesh.visible=false
   else mesh.geometry.setDrawRange(start,end-start)
 })
}

// Lower the relief into the mortar as the corresponding stone normals
// come into view. Only the backing goes into reflection probes.
export const stoneVertex=`
  attribute vec3 color;
  attribute vec2 stoneUV;
  uniform vec3 wallEye;
  varying vec2 vUV,vStone;
  varying vec3 vC,vP,vN;
  void main(){
    vP=position;
    vN=normal;
    vUV=uv;
    vStone=stoneUV;
    vC=color;
    float d=distance(wallEye,position);
    if(color.x>0.){
      float drop=smoothstep(12.,22.,d);
      vP.xz-=normal.xz*(normal.y+.026)*drop;
    }
    gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
  }
`

export const stoneShader=`
uniform sampler2D rock,rockN,earth,concrete,concreteN,facing;
uniform vec3 wallEye;
varying vec2 vStone;
void main(){
    bool joint=vC.x<0.;
    float d=distance(cameraPosition,vP);
    float detail=distance(wallEye,vP);
    vec3 n=normalize(vec3(vN.x,.134,vN.z));
    vec2 axis=vN.xz;
    float ao=1.,soak=0.;
    vec3 normal=n,base;
    vec2 st=vUV;
    vec2 macro=vec2(nz(st*.27),nz(st*vec2(.65,.142)+15.));
    float transition=airLocal>.5?1.:smoothstep(8.,17.,detail);
    float warmth=joint?.15:abs(vC.b)-1.;
    vec2 uv=st*.97+vec2(warmth*2.7,warmth*1.927);
    float rough=texture2D(rock,uv).g;
    float grit=texture2D(earth,uv*1.53).g;
    if(!joint&&transition>0.){
      // Blend between two fixed pieces of grain. Sliding the coordinates
      // would make the rock move when the car goes past.
      vec2 bed=st*.97+vec2(.405,.28905);
      rough=mix(rough,texture2D(rock,bed).g,transition);
      grit=mix(grit,texture2D(earth,bed*1.53).g,transition);
    }
    float seep=nz(st*vec2(1.59,.281))*.71+.29*macro.y;
    float tide=1.-smoothstep(.016,.54,st.y+.23*(macro.x-.5)+.22*(grit-.469));
    float run=smoothstep(.53,.87,seep+.149*(rough-.33)+.11*(grit-.43));
    float damp=.47*tide+.63*run+.58*rain*(1.-shade);
    float moss=smoothstep(.651,.941,.57*seep+.35*tide+.27*macro.x+.183*(grit-.42));
    if(joint||transition>=1.){
      // A recessed, trowelled bed runs continuously behind the stone.
      base=vec3(.99,.99,.976)*(.411+.36*(rough-.304)+.17*(grit-.42));
      ao=.78;
    }else{
      vec3 surface=normalize(cross(dFdx(vP),dFdy(vP)));
      if(dot(surface,n)<0.)surface=-surface;
      surface=normalize(mix(n,surface,.823-.226*smoothstep(.831,1.029,vC.g)));
      float flake=texture2D(rock,uv*2.35).g;
      vec2 split=mat2(.8,-.6,.6,.8)*st*1.22;
      float grain=texture2D(concrete,split).g;
      vec2 slope=texture2D(rockN,uv).rg*2.-1.;
      vec2 pit=texture2D(concreteN,split).rg*2.-1.;
      float quartz=.439+.432*(rough-.287)+.54*(grit-.42)+.21*(grain-.49)+.451*(flake-.319);
      float hue=smoothstep(.734,1.216,warmth+.28*(macro.y-.5)+.74*(rough-.295));
      vec3 tint=mix(vec3(.99,1.,1.014),vec3(1.158,.978,.796),hue);
      base=max(.139,quartz)*vC.r*tint;
      float edge=vC.g+.43*(rough-.339)+.29*(grit-.45);
      ao=clamp(.24+edge*.831,.582,1.05);
      float mortar=(1.-smoothstep(.543,.63,edge))*smoothstep(.43,.69,vC.r);
      base=mix(base,vec3(.484,.476,.446)*(.545+.72*grain+.38*grit),mortar);
      float veins=abs(.66*nz(uv*vec2(4.3,1.42))+.26*flake+.26*grit-.48);
      base+=vec3(.095,.091,.083)*(1.-smoothstep(.004,.033,veins))*(1.-smoothstep(8.,21.,d))*vC.r;
      vec2 tooth=slope*.84+pit*.78;
      tooth+=(texture2D(rockN,uv*2.35).rg*2.-1.)*(.92*(1.-smoothstep(9.,22.,d)));
      normal=normalize(surface+vec3(-axis.y*tooth.x,tooth.y,axis.x*tooth.x));
    }
    if(transition>0.){
      vec4 field=texture2D(facing,vStone);
      vec2 grad=(field.rg-.5)*vec2(sign(vC.b),1.);
      vec3 plane=normalize(n+vec3(-axis.y*grad.x,grad.y,axis.x*grad.x)*2.65);
      float bed=.435+.413*(rough-.304)+.293*(grit-.42);
      base=mix(base,vec3(1.,.994,.979)*bed*field.b*1.367,transition);
      ao=mix(ao,.853+.237*field.a,transition);
      normal=normalize(mix(normal,plane,transition));
    }
    base*=.86+.234*macro.x+.127*(macro.y-.42);
    base=mix(base,base*vec3(.772,.841,.538),moss*.71);
    base*=1.-min(.47,damp*.394);
    soak=clamp(rain*(.49+.42*seep)+run*.28,0.,1.);
    float vis=shadeAt(vP,n);
    vec3 col=lit(base,normal,vis,ao);
    if(soak>.02&&d<80.){
      vec3 e=(cameraPosition-vP)/d,r=reflect(-e,normal);
      float gloss=soak*(1.-smoothstep(32.,80.,d));
      col+=gloss*skyColour(vec3(r.x,abs(r.y),r.z))*(.043+.132*pow(1.-sat(dot(e,n)),4.));
      col+=gloss*sunTone()*vis*pow(max(0.,dot(r,sun)),24.)*.37;
    }
    gl_FragColor=vec4(fogged(col,vP,d),1.);
}`
