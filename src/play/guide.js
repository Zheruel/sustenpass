import * as T from 'three'
import {clamp,smooth} from '../route.js'

const STEP=1.5
const vertexShader=`
attribute float station,edge,speed,need;
uniform float here,dir;
varying float vS,vS0,vE,vV,vN;
void main(){
  vS=(station-here)*dir;vS0=station;vE=edge;vV=speed;vN=need;
  vec4 p=viewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;
}`
const fragmentShader=`
uniform float u,alpha,exposure,reach;
varying float vS,vS0,vE,vV,vN;
void main(){
  float d=vS;
  float near=smoothstep(5.,11.,d),far=1.-smoothstep(reach*.62,reach,d);
  // The colour answers one question: at the speed you have now, is this
  // metre already too late to start braking?
  float over=u/max(vV,1.);
  float brake=smoothstep(.985,1.06,over),hard=smoothstep(1.1,1.24,over);
  float dash=smoothstep(.0,.03,abs(fract(vS0/5.)-.5)-.17);
  vec3 calm=vec3(.80,.93,1.02),amber=vec3(1.35,.66,.12),red=vec3(1.45,.30,.13);
  vec3 c=mix(mix(calm,amber,brake),red,hard);
  float soft=1.-smoothstep(.45,1.,abs(vE));
  float a=soft*near*far*vN*alpha*mix(.5*dash,.92,brake);
  if(a<.004)discard;
  gl_FragColor=vec4(c*exposure,a);
}`
/** One thin line on the tarmac, only through bends the player does not know. */
export class Guide{
  constructor(stage,road,line,plans){
    this.road=road;this.dir=0
    const n=Math.floor((road.end-4)/STEP),count=n*2
    const position=new Float32Array(count*3),station=new Float32Array(count),edge=new Float32Array(count)
    this.need=new Float32Array(count);this.speeds={1:new Float32Array(count),[-1]:new Float32Array(count)}
    const index=new Uint32Array((n-1)*6),p={},half=.2
    for(let i=0;i<n;i++){
      const s=2+i*STEP,l=line[Math.round(s)]
      for(let k=0;k<2;k++){
        const j=i*2+k,x=l+(k?half:-half)
        road.position(s,x,0,p)
        position.set([p.x,p.y+.016,p.z],j*3)
        station[j]=s;edge[j]=k?1:-1
        for(const d of [1,-1])this.speeds[d][j]=plans[d].speed[Math.round(s)]
      }
      if(i<n-1)index.set([i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2],i*6)
    }
    const g=new T.BufferGeometry(),a=(k,v,m)=>g.setAttribute(k,new T.BufferAttribute(v,m))
    a('position',position,3);a('station',station,1);a('edge',edge,1);a('need',this.need,1);a('speed',new Float32Array(count),1)
    g.setIndex(new T.BufferAttribute(index,1))
    this.uniforms={here:{value:0},dir:{value:1},u:{value:0},alpha:{value:0},reach:{value:90},exposure:stage.u.exposure}
    const material=new T.ShaderMaterial({uniforms:this.uniforms,vertexShader,
      fragmentShader,
      transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-6})
    const mesh=this.mesh=new T.Mesh(g,material)
    mesh.renderOrder=3;mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false
    stage.scene.add(mesh)
  }
  /** weight(bend): one for a stranger, zero once known. */
  plan(dir,bends,weight){
    this.dir=dir;this.need.fill(0)
    for(const b of bends){
      const w=weight(b);if(w<=0)continue
      const a=b.brake-dir*22,z=b.exit+dir*4
      for(let i=Math.max(0,Math.floor((Math.min(a,z)-2)/STEP));i<=Math.ceil((Math.max(a,z)-2)/STEP);i++){
        const s=2+i*STEP,k=w*smooth(0,14,(s-a)*dir)*smooth(0,18,(z-s)*dir)
        for(const j of [i*2,i*2+1])if(j<this.need.length)this.need[j]=Math.max(this.need[j],k)
      }
    }
    const g=this.mesh.geometry
    g.attributes.need.needsUpdate=true
    g.attributes.speed.array.set(this.speeds[dir]);g.attributes.speed.needsUpdate=true
    this.uniforms.dir.value=dir
  }
  update(c,dt,strength){
    const u=this.uniforms
    u.here.value=c.s;u.u.value=Math.max(0,c.u)
    u.reach.value=clamp(38+Math.abs(c.u)*3.4,55,170)
    u.alpha.value+=(strength*smooth(2,9,Math.abs(c.u))-u.alpha.value)*(1-Math.exp(-dt*3))
    this.mesh.visible=u.alpha.value>.01
    // Only the stretch ahead is drawn.
    const i=Math.max(0,Math.floor((c.s-2)/STEP)),span=Math.ceil(u.reach.value/STEP)+4
    const from=clamp(c.direction>0?i:i-span,0,this.need.length/2-2)
    this.mesh.geometry.setDrawRange(from*6,Math.min(span,this.need.length/2-1-from)*6)
  }
}
