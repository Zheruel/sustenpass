import * as T from 'three'

/** What drifts in the summer air: pollen and the down of willowherb over the
 * meadows, midges that dance in the sun below the trees, dust and seeds in
 * the wind of the pass. One box of air goes with the eye. Every speck has its
 * own place in the world and comes back on the other side when it leaves. */
const N=1500,BOX=[26,11,26]
export class Motes{
 constructor(stage,common,wind){
  this.stage=stage;const g=new T.InstancedBufferGeometry(),seed=new Float32Array(N*4);let s=77
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
  for(let i=0;i<seed.length;i++)seed[i]=rnd()
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=N
  this.u={drift:{value:new T.Vector3()},travel:{value:new T.Vector3()},most:{value:1}};this.was=new T.Vector3(1e6,0,0)
  const m=this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...stage.u,...this.u},transparent:true,depthWrite:false,
   vertexShader:`attribute vec4 seed;uniform vec3 drift,travel;uniform float most;varying vec2 q;varying vec4 tint;varying float down;
   `+common+`
   void main(){
    float kind=seed.w<.62?0.:seed.w<.80?1.:2.,h=cameraPosition.y;
    // 0 pollen, 1 down with a seed on it, 2 midges.
    const vec3 box=vec3(${BOX});
    vec3 p=seed.xyz*box+drift*(kind<.5?1.:kind<1.5?1.5:.15);
    p+=kind>1.5?.34*vec3(sin(t*3.1+seed.x*50.),sin(t*4.3+seed.y*70.),cos(t*3.7+seed.z*60.)):vec3(.5*sin(t*.31+seed.y*30.),.22*sin(t*.53+seed.x*40.),.5*cos(t*.27+seed.z*20.));
    p=cameraPosition+mod(p-cameraPosition,box)-.5*box;
    vec3 v=p-cameraPosition;float d=length(v);v/=d;
    vec3 e=abs(p-cameraPosition)/box*2.;float rim=1.-smoothstep(.78,1.,max(e.x,max(e.y,e.z)));
    // Meadow air below, thin and clean on top.
    float live=kind<.5?mix(1.,.42,smoothstep(1500.,2200.,h)):kind<1.5?.9:1.-smoothstep(1500.,1900.,h);
    live*=step(fract(seed.x*91.7+seed.y*37.),live)*rim*smoothstep(1.1,3.2,d)*(1.-shade)*most;
    float size=kind<.5?.0062:kind<1.5?.0115:.0050;
    live*=.12+.88*smoothstep(.25,.85,dot(v,sun));
    float mu=max(0.,dot(v,sun)),glow=.20+1.9*pow(mu,7.)+2.6*pow(mu,60.);
    vec3 light=vec3(0.);float a=0.;
    if(live>0.){
     float vis=shadeAt(p,vec3(0.,1.,0.));
     vec3 base=kind<.5?vec3(1.,.93,.70):kind<1.5?vec3(1.,.99,.95):vec3(.42,.38,.31);
     light=2.*base*sqrt(sunTone()*sunTone()*vis*(kind>1.5?.25+glow*.7:glow)+skyTone(1.)*skyTone(1.)*.30);
     a=live*(kind>1.5?.85:kind>.5?.62:.75)*(.35+.65*vis);
    }
    // Never thinner than a pixel: fade instead. Moving air draws a line.
    float least=d*.00115,k=min(1.,size/least);a*=k*k*(kind<.5?1.7:1.);size=max(size,least);
    vec3 streak=travel-v*dot(travel,v);float len=length(streak);
    vec3 side=len>1e-4?streak/len:normalize(cross(v,vec3(0.,1.,0.))),up=normalize(cross(side,v));
    float long_=min(len*.5,.16);a*=size/(size+long_*.55);
    p+=side*position.x*(size+long_)+up*position.y*size;
    q=position.xy;down=kind>.5&&kind<1.5?seed.y*6.+1.:0.;tint=vec4(light*exposure,min(a,.95));
    gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`varying vec2 q;varying vec4 tint;varying float down;void main(){float r=dot(q,q);if(r>1.)discard;float a=1.-r;
    // Willowherb: a tuft of silk around a seed.
    if(down>.5)a=max(a*a*(.25+.55*pow(abs(cos(atan(q.y,q.x)*4.5+down)),3.)),1.-smoothstep(.015,.05,r));
    gl_FragColor=vec4(tint.rgb,tint.a*a);}`}))
  m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=12;stage.scene.add(m);this.wind=wind
 }
 update(c,dt){
  const {u,stage,was}=this,p=stage.camera.position,t=u.travel.value
  const {x,y,z}=this.wind.value;u.drift.value.addScaledVector(this.wind.value,dt*.9)
  for(const [k,n] of [['x',0],['y',1],['z',2]])u.drift.value[k]%=BOX[n]*100
  // What the shutter sees of it: the way of the eye while it is open.
  t.copy(p).sub(was);if(t.lengthSq()>9||!(dt>0))t.set(0,0,0);else t.multiplyScalar(-Math.min(1,.0045/dt));was.copy(p)
  u.most.value=Math.max(0,1-Math.abs(c.u||0)/17);this.mesh.visible=stage.u.shade.value<.95&&u.most.value>.02&&stage.thrift<2
 }
}
