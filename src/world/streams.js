import * as T from 'three'
import {rand,shader} from '../graphics.js'

// u is across the channel, v follows the current. Flow, aeration, depth
// and elevation are the result of the same solve (tools/channels.mjs).
const vertex=`
 uniform vec3 lodShift;
 uniform float t;
 attribute vec3 color;
 attribute vec4 section;
 varying vec2 vUV;
 varying vec3 vC,vP,vN;
 varying vec4 vSection;
 void main(){
   vP=position;vC=color;vUV=uv;vN=normal;vSection=section;
   float crest=sin(uv.y*13.4+uv.x*6.32-t*14.71)+.64*sin(uv.y*8.15-uv.x*9.38-t*8.03);
   vP.y+=crest*(.006+.017*color.z)*smoothstep(.0,.089,section.x)*(1.-smoothstep(27.,67.,distance(position,(cameraPosition+lodShift))));
   gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
 }`
const fragment=`
 varying vec4 vSection;
 uniform mediump sampler2DArray soil;
 float field(vec2 p){return texture(soil,vec3((p+.5)/128.,6.)).r;}
 // Break up a crest at three scales. Transport two overlapping patches
 // for part of a second each, so a standing eddy never stretches its foam.
 vec4 current(vec2 p){
   vec2 q=vec2(p.x*1.17,p.y*.86);
   float a=field(q*2.39),b=field(q*4.77+13.8);
   vec2 v=mat2(.826,.563,-.563,.826)*vec2(p.x,p.y*.59)+vec2(a,b)*.24;
   float c=field(v*11.74),d=field(v*24.6);
   return vec4(a,b,c,d);
 }
 void main(){
   float d=distance(vP,cameraPosition);
   vec3 eye=(cameraPosition-vP)/max(.01,d);
   vec2 uv=vUV,flow=vC.xy;float air=vC.z,depth=vSection.x;
   float strength=vSection.y*(1.-smoothstep(102.,158.,d));
   if(strength<.001||depth<.002)discard;
   float speed=length(flow);
   vec2 eddy=vec2(field(uv*1.492),field(uv*.763-8.))-.5;
   vec2 st=uv+eddy*(.113+.17*air);
   float phase=fract(t*1.824),other=fract(phase+.5);
   vec2 shift=flow*.334;
   vec4 ripples=mix(current(st-shift*phase),current(st-shift*other),smoothstep(.014,.486,abs(phase-.5)));
   vec4 q=ripples-.5;
   float billow=dot(q,vec4(.35,.34,.23,.08));
   float froth=air+.96*billow+.27*eddy.y+.17*q.w+.047*speed;
   vec2 streak=vec2(.71*q.y+.76*q.z+.39*q.w,q.x+.41*q.w-.72*q.z);
   // Capillary waves move across the standing waves. At their crests a
   // film of air breaks into thin filaments, then isolated white flecks.
   float lace=0.,bits=0.;
   if(d<48.){
     float close=1.-smoothstep(19.,48.,d);
     vec2 micro=vec2(uv.x*1.35,uv.y*.88)+streak*.028+eddy*.091;
     vec2 wind=vec2(.087,-.337)*t;
     float f=field((micro+wind)*16.86)-.5;
     float h=field((micro.yx+wind.yx*.742)*31.93+4.2*f)-.5;
     bits=field(uv.yx*72.17-.67*t+f*vec2(1.37,2.77))-.5;
     lace=(1.-smoothstep(.016,.131,abs(h*.71+f*.42+bits*.23)))*close;
     streak+=close*vec2(.62*f+.37*bits,.71*h-.51*f);
     froth+=close*(.373*f+.373*h+.339*bits)+lace*.077;
   }
   float foam=smoothstep(.47,1.067,froth);
   foam+=.47*(1.-foam)*lace*smoothstep(.09,.69,froth);
   foam=max(foam,.65*smoothstep(.258,.419,bits+q.w*.18)*smoothstep(.294,.68,froth));
   vec3 n=normalize(vN);
   vec3 across=normalize(vec3(-vSection.w,0.,vSection.z));
   vec3 down=normalize(cross(n,across));
   across=normalize(cross(down,n));
   n=normalize(n+(streak.x*across+streak.y*down)*(.211+.076*speed+.234*foam));
   vec3 reflected=reflect(-eye,n);
   float vis=shadeAt(vP,n);
   float high=smoothstep(.0,.37,reflected.y+.18*eddy.x);
   vec3 ridge=mix(vec3(.087,.114,.112),vec3(.236,.265,.236),field(uv*.81))*skyTint;
   vec3 sky=mix(ridge,skyColour(reflected),high);
   float fresnel=.034+.736*pow(1.-sat(dot(n,eye)),4.);
   float deep=smoothstep(.026,.476,depth);
   vec3 sediment=mix(vec3(.205,.287,.265),vec3(.239,.386,.397),smoothstep(1360.,1870.,vP.y));
   vec3 body=sediment*(.91+.287*q.x+.184*eddy.y+.26*deep);
   vec3 scatter=sumLight(skyTone(.87),sunTone()*(.391+.497*sat(n.y))*vis);
   vec3 colour=mix(body*scatter,sky,fresnel);
   float sunward=max(0.,dot(sun,reflected));
   colour+=sunTint*vis*(.58*pow(sunward,139.)+.72*pow(sunward,785.));
   vec3 bubbles=vec3(.788,.824,.831)*(.813+.197*q.y+.18*q.w+.19*billow+.163*bits+.149*lace);
   colour=mix(colour,bubbles*scatter,foam);
   float alpha=smoothstep(.002,.056,depth)*(.38+.58*max(deep,foam));
   alpha=mix(alpha,1.,smoothstep(.06,.27,depth)*fresnel);
   gl_FragColor=vec4(fogged(colour,vP,d),alpha*strength);
 }`

// Adjacent cross sections share vertices. Leave the dry cells out of
// the index and let the measured bank emerge through the shallow edges.
export function streamMesh(course){
 const {points,water,cols,step,rows}=course
 const n=rows*cols,xyz=new Float32Array(n*3),uv=new Float32Array(n*2)
 const current=new Float32Array(n*3),section=new Float32Array(n*4),faces=[]
 const half=(cols-1)/2
 for(let i=0,k=0;i<rows;i++){
   const p=points[i]
   for(let j=0;j<cols;j++,k++){
     const x=(j-half)*step,b=6*k
     xyz[3*k]=p.x-p.s*x
     xyz[3*k+1]=p.y+water.getInt16(b,true)*.001
     xyz[3*k+2]=p.z+p.c*x
     current[k*3]=(water.getUint8(b+3)-128)/22
     current[k*3+1]=(water.getUint8(b+4)-128)/22
     current[k*3+2]=water.getUint8(b+5)/255
     uv[2*k]=x;uv[2*k+1]=i*step
     section[k*4]=water.getUint8(b+2)/353
     section[k*4+1]=p.fade
     section[k*4+2]=p.c;section[k*4+3]=p.s
     if(!i||!j)continue
     const a=k-1-cols
     if(section[4*a]+section[4*(a+1)]+section[4*(k-1)]+section[4*k]>.002)
       faces.push(a,a+1,k-1,k-1,a+1,k)
   }
 }
 const shape=new T.BufferGeometry()
 for(const [name,v,size] of [['position',xyz,3],['uv',uv,2],['section',section,4],['color',current,3]])
   shape.setAttribute(name,new T.BufferAttribute(v,size))
 shape.setIndex(faces);shape.computeVertexNormals()
 return shape
}

// Fine spray leaves the water only at aerated, fast-moving crests.
// Launch from the flow field. The short arcs are ballistic, and fade
// before they can expose a repeated trajectory from the same source.
const sprayVertex=`
  uniform float t;
  attribute vec4 jet;
  varying vec3 vP,vC;
  void main(){
    float life=.048+jet.y*.217;
    float phase=fract(jet.w+t/life);
    float elapsed=phase*life;
    vP=position+jet.xyz*elapsed;
    vP.y-=4.905*elapsed*elapsed;
    vec4 q=viewMatrix*vec4(vP,1.);
    float d=distance(cameraPosition,vP);
    float envelope=smoothstep(.0,.114,phase)*(1.-smoothstep(.41,.977,phase));
    float size=projectionMatrix[1][1]*(3.84+10.*fract(jet.w*72.))/max(1.,-q.z);
    vC=vec3(envelope*(1.-smoothstep(8.,29.,d))*min(1.,size),d,jet.w);
    gl_PointSize=clamp(size,1.,14.);
    gl_Position=projectionMatrix*q;
  }`
const sprayFragment=`
 void main(){
   float alpha=vC.x*(1.-smoothstep(.06,.497,length(gl_PointCoord-.5)))*.728;
   if(alpha<.013)discard;
   vec3 tint=skyTone(1.)+sunTone()*shadeAt(vP,vec3(0.,1.,0.))*.921;
   gl_FragColor=vec4(fogged(tint*(.94+.34*vC.z),vP,vC.y),alpha);
 }`
function spindrift(stage,material,shape,random){
 const {position:p,section:s,color:c}=shape.attributes
 const pts=[],jets=[]
 for(let i=0;i<p.count;i++){
   if(c.getZ(i)<.72||s.getX(i)<.04||s.getY(i)<.85)continue
   const u=c.getX(i),v=c.getY(i),speed=Math.hypot(u,v)
   if(speed<.96||random()>.47)continue
   const dx=v*s.getZ(i)-u*s.getW(i),dz=v*s.getW(i)+u*s.getZ(i)
   const size=Math.min(5,Math.ceil(speed*.87))
   for(let j=0;j<size;j++){
     const gain=.41+.28*random()
     pts.push(p.getX(i)+.079*(random()-.5),p.getY(i),p.getZ(i)+.079*(random()-.5))
     jets.push(dx*gain+.913*(random()-.5),.44+(.57+.143*speed)*random(),dz*gain+.947*(random()-.5),random())
   }
 }
 if(!pts.length)return
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('jet',new T.Float32BufferAttribute(jets,4))
 g.computeBoundingSphere()
 const {center,radius}=g.boundingSphere
 const mist=new T.Points(g,material)
 stage.chunk(mist,center,radius,32)
 mist.matrixAutoUpdate=false;mist.renderOrder=5
 stage.scene.add(mist)
}

export function runningWater(stage){
 const spray=shader(stage.u,sprayFragment,sprayVertex,{transparent:true,depthWrite:false}),random=rand(7613)
 const material=shader(stage.u,fragment,vertex,{transparent:true,side:T.FrontSide,depthWrite:false})
 for(const course of stage.world.streams.courses){
   const shape=streamMesh(course)
   spindrift(stage,spray,shape,random)
   const m=new T.Mesh(shape,material)
   shape.computeBoundingSphere()
   const {center,radius}=shape.boundingSphere
   stage.chunk(m,center,radius,163)
   m.matrixAutoUpdate=false;m.renderOrder=4
   stage.scene.add(m)
 }
}
