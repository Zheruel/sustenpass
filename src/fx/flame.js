import * as T from 'three'

const R=Math.random,list=v=>v.isVector3?v.toArray():[...v]
// Mouths of the two pipes in the car's own space: right, up, back.
const PIPES=[-1,1].map(k=>({position:[k*.062,.271,2.19],direction:[0,0,1],radius:.05}))

/** Unburnt fuel that lights up in the pipes: a small cloud of burning gas,
 * blue in the pipe and orange outside, there for two to four pictures, no two
 * alike. With it goes what else
 * leaves an exhaust: a breath of smoke, vapour in the cold, hot air. */
export class Flame{
 constructor(stage,uniforms){
  this.stage=stage;this.shift=-1;this.level=this.held=this.rest=this.hot=this.due=0;this.queue=[];this.awake=false
  this.u={level:{value:0},seed:{value:0},life:{value:0},dark:{value:0},floor_:{value:new T.Matrix4()},exposure:stage.u.exposure}
  this.mesh=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-40,
   vertexShader:`attribute vec3 mouth,axis;attribute vec3 part;uniform mat4 floor_;varying vec2 q;varying vec3 at,eye;flat varying vec3 M,A;flat varying float kind,pipe,wide;
    void main(){q=uv;kind=part.x;pipe=part.y;wide=part.z;M=mouth;A=axis;at=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*(part.x>1.5?floor_:modelMatrix)*vec4(position,1.);}`,
   fragmentShader:`varying vec2 q;varying vec3 at,eye;flat varying vec3 M,A;flat varying float kind,pipe,wide;uniform float level,seed,life,dark;
   float h(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
   float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
   void main(){
    // Light it throws on the diffuser and on the road, for that moment.
    if(kind>.5){float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(vec3(1.,.42,.13)*level*(kind>1.5?.03+.045*dark:.09+.09*dark)*(1.-r)*(1.-r),1.);return;}
    // A cloud of burning gas, walked through from the eye: round from every
    // side. Along the pipe z, 0 at its mouth; all lengths in pipe radii.
    vec3 d=normalize(at-eye),o=(at-M)/wide;
    float oz=dot(o,A),dz=dot(d,A);vec3 op=o-A*oz,dp=d-A*dz;
    float s=seed+pipe*17.3,own=level*(.45+.55*h(vec3(s,3.7,1.3))),reach=2.+4.6*own;
    // Leave where the ray leaves the widest cylinder, or deep in the pipe.
    float a=max(dot(dp,dp),1e-5),b=dot(op,dp),c=dot(op,op)-4.4,t1=(-b+sqrt(max(0.,b*b-a*c)))/a;
    if(dz<0.){
     // Into the pipe one sees only through its mouth.
     float tm=-oz/dz;vec3 m=op+dp*tm;
     t1=min(t1,dot(m,m)<.86?tm-3.2/dz:tm);
    }else t1=min(t1,(7.-oz)/max(dz,1e-4));
    if(t1<=0.)discard;
    float w=t1/16.,jitter=h(vec3(gl_FragCoord.xy,s));vec3 sum=vec3(0.);
    // It is lit inside, comes out, and lets go of the pipe as it dies.
    float tail=mix(-3.,.9,life*life),head=reach*mix(.62,1.,sqrt(life));
    for(int i=0;i<16;i++){
     vec3 p=o+d*w*(float(i)+jitter);float z=dot(p,A);vec3 r=p-A*z;
     float y=clamp((z-tail)/(head-tail),0.,1.);
     vec3 k=vec3(r.xy+r.z*.37,z);
     float big=n(k*.62+vec3(s,s*1.7,-life*1.6)),fine=n(k*1.65+vec3(s*2.3,s,-life*4.));
     r+=(vec3(big,n(k.zxy*.62+s),fine)-.5)*1.1*smoothstep(-.4,2.5,z);
     float broad=mix(.72,1.12,smoothstep(-.2,2.,z))*mix(1.,.55,y),f=1.-length(r)/broad;
     f+=(big-.5)*1.5*smoothstep(-.6,1.6,z)+(fine-.5)*.75;
     f=smoothstep(.0,.75,f)*smoothstep(0.,.14,y)*smoothstep(1.,.45,y+(big-.5)*.5);
     // Blue where it still has air and fuel, then yellow, red where it cools.
     float heat=f*(1.-.55*y);
     vec3 c=mix(vec3(1.5,.34,.045),vec3(2.5,1.25,.36),smoothstep(.12,.7,heat));
     c=mix(vec3(.10,.24,.95),c,smoothstep(-.5,1.1,z+(big-.5)*1.6));
     sum+=c*f*w;
    }
    // What is seen is its square root, as everywhere in the scene.
    gl_FragColor=vec4(sqrt(sum*own*(1.-.5*life))*1.05,1.);
   }`}))
  this.build(PIPES)
  this.mesh.matrixAutoUpdate=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=22
  this.mesh.matrixWorldAutoUpdate=false
 }
 /** The car may say where its pipes end: car.pipes. */
 build(pipes){
  this.from=pipes;const p=[],q=[],o=[],x=[],m=[],ix=[],mid=[0,0,0],V=(...v)=>new T.Vector3(...v)
  this.mouths=pipes.map(e=>({at:V(...list(e.position)),to:V(...list(e.direction)).normalize(),r:e.radius||.05}))
  const sheet=(at,a,b,n,to,kind,k,r)=>{const i=p.length/3
   for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){p.push(at.x+a.x*u+b.x*v,at.y+a.y*u+b.y*v,at.z+a.z*u+b.z*v);q.push(u,v);o.push(n.x,n.y,n.z);x.push(to.x,to.y,to.z);m.push(kind,k,r)}
   ix.push(i,i+1,i+2,i+2,i+1,i+3)}
  this.mouths.forEach(({at,to,r},k)=>{
   const side=V(0,1,0).cross(to).normalize().multiplyScalar(r*2.1),up=V().crossVectors(to,side),deep=to.clone().multiplyScalar(r*3.5),c=at.clone().add(deep)
   mid[0]+=at.x/pipes.length;mid[1]+=at.y/pipes.length;mid[2]+=at.z/pipes.length
   // Five sides of a box behind the mouth. The shader fills it.
   sheet(c.clone().add(deep),side,up,at,to,0,k,r)
   for(const f of [1,-1]){sheet(c.clone().addScaledVector(side,f),deep,up.clone().multiplyScalar(f),at,to,0,k,r);sheet(c.clone().addScaledVector(up,f),side.clone().multiplyScalar(f),deep,at,to,0,k,r)}
  })
  const zero=V()
  sheet(V(mid[0],mid[1]-.03,mid[2]+.03),V(.42,0,0),V(0,.17,0),zero,zero,1,0,1)
  sheet(V(mid[0],.075,mid[2]+.55),V(.95,0,0),V(0,0,1.05),zero,zero,2,0,1)
  this.middle=mid
  const g=this.mesh.geometry
  for(const [k,v,n] of [['position',p,3],['mouth',o,3],['axis',x,3],['uv',q,2],['part',m,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
  g.setIndex(ix)
 }
 /** One bang: one to three flashes, each its own size. */
 fire(size,most){let at=0;this.queue.length=0;for(let i=1+R()*most|0;i--;){const long=.034+.034*R();this.queue.push([at,at+long,size*(.55+.45*R()),R()*90]);at+=long+.03+.08*R()}this.age=0}
 update(c,dt,fx){
  const pipes=this.stage.car?.pipes;if(pipes?.length&&pipes!==this.from)this.build(pipes)
  // A flame means something: a gear down, or the foot off at high revs. What
  // cracks besides is only heard. A gear up at the red line: a tiny flash.
  const gas=c.throttle||0,s=c.shift,serial=s?.serial??c.shiftSerial??0,u=Math.abs(c.u)
  this.rest-=dt;let bang=0
  if(serial!==this.shift){
   const first=this.shift<0||serial<this.shift;this.shift=serial
   if(!first&&s){
    if(s.down&&s.rpmTo>4300){this.fire(bang=1,3);this.rest=1.2}
    else if(!s.down&&s.rpmFrom>8300)this.fire(.3,1)
   }
  }
  if(gas>.7)this.held+=dt
  else if(gas<.25){if(this.held>.8&&c.rpm>7400&&this.rest<=0){this.fire(bang=.85,3);this.rest=2.5}this.held=0}
  // Pipes take a quarter of a minute of hard driving to get hot, and to cool.
  this.hot+=((gas*Math.min(1,c.rpm/8000))-this.hot)*(1-Math.exp(-dt/(gas>.5?7:14)))
  this.age=(this.age||0)+dt;const now=this.queue.find(q=>this.age>=q[0]&&this.age-dt<q[1])
  this.level=dt>0?now?now[2]:0:this.level
  if(now){this.u.seed.value=now[3];this.u.life.value=Math.max(0,Math.min(1,(this.age-now[0])/(now[1]-now[0])))}
  if(dt>0&&this.mouths){
   const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),[r,h,b]=this.middle,vx=cs*c.u-sn*c.v,vz=sn*c.u+cs*c.v
   const puff=(alpha,size,life,push,tint,age=0)=>{const k=this.mouths[R()*this.mouths.length|0].at
    fx.smoke(c.x-cs*k.z-sn*k.x-vx*age,c.y+k.y-k.z*(c.grade||0),c.z-sn*k.z+cs*k.x-vz*age,vx*.5-cs*push,.12+.2*R(),vz*.5-sn*push,size,alpha,life,tint,age)}
   if(bang){
    const x=c.x-cs*b-sn*r,z=c.z-sn*b+cs*r,y=c.y+h-b*(c.grade||0)
    for(let i=0;i<1+3*bang*R();i++)fx.bit('spark',x,y,z,vx-cs*(3+7*R())+(R()-.5)*1.6,(R()-.3)*1.5,vz-sn*(3+7*R())+(R()-.5)*1.6,.0018,.005,3,.2,[1,.7,.45],c.y)
    for(let i=0;i<3;i++)puff(.16*bang,.45,.9,1.6,[.62,.62,.65])
   }
   // The engine has just caught.
   if(!this.awake&&!c.playback&&u<3&&c.rpm>400){this.awake=true;for(let i=0;i<9;i++)puff(.22,.6,1.6,.8+1.2*R(),[.78,.79,.82],-.05*i)}
   // Breath in cold air: up at the pass and after sunset, standing or creeping.
   const cold=Math.max(Math.min(1,Math.max(0,(c.y-1750)/350)),this.stage.u.nightfall.value*.8)*(1-Math.min(1,u/5))*Math.max(0,1-c.rpm/3600)
   this.due+=cold*11*dt;for(;this.due>1;this.due--)puff(.20+.08*R(),.46,1.7,.7+.5*R(),[.92,.94,.98],R()*dt)
  }
  const on=this.level>.03
  this.mesh.visible=on
  if(on&&this.stage.body){this.mesh.matrixWorld.copy(this.stage.body.matrixWorld);this.u.floor_.value.copy(this.stage.vehicle.matrixWorld)}
  this.u.level.value=this.level;this.u.dark.value=Math.max(this.stage.u.nightfall.value,this.stage.u.shade.value)
 }
}
