import {runningWater} from './world/streams.js'
import * as T from 'three'
import {shader,vec,Batch,face,rand,add,mult} from './graphics.js'

export const coverMap=`
  uniform sampler2D details;
  // The upper-left cells of the atlas are its own page table. A two-metre
  // road or watercourse gets sub-metre edges without a huge valley texture.
  vec4 coverAt(vec2 xy,float d){
    if(d>1180.)return vec4(0.,0.,0.,1.);
    vec2 grid=xy/64.;
    ivec2 address=ivec2(floor(grid))+ivec2(80,32);
    if(any(lessThan(address,ivec2(0)))||any(greaterThanEqual(address,ivec2(160,64))))return vec4(0.,0.,0.,1.);
    vec3 pointer=texelFetch(details,address,0).rgb;
    if(pointer.b<.5)return vec4(0.,0.,0.,1.);
    vec2 uv=round(pointer.rg*255.)*144.+fract(grid)*128.+8.;
    return textureLod(details,uv/vec2(textureSize(details,0)),clamp(log2(max(.01,d*.008)),0.,2.74));
  }`
export const waterLight=`
  vec3 water(vec3 p,vec3 norm,float visibility,float edge,float lake){
    vec3 eye=normalize(cameraPosition-p);
    float d=distance(cameraPosition,p);
    float slope=1.-smoothstep(.59,1.,norm.y);
    vec2 dir=normalize(norm.xz+vec2(.021,-.013)+vec2(.44,.07)*lake);
    // Flow along the downhill tangent, then cross-fade two advected
    // phases so the changing normal cannot stretch the water over time.
    vec2 uv=p.xz+vec2(.27,-.45)*p.y;
    float velocity=mix(.86+slope*1.41,.148,lake);
    float clock=t*.742;
    float phase=fract(clock),other=fract(clock+.5);
    float fade=smoothstep(.04,.47,abs(phase-.5));
    vec2 shift=dir*velocity+vec2(-.106,-.073)*slope;
    vec2 a0=uv-shift*phase,b0=uv-shift*other;
    float a=mix(fb(a0*2.83),fb(b0*2.83),fade);
    float b=mix(fb(a0*6.86),fb(b0*6.86),fade);
    float c=mix(fb(a0*1.12),fb(b0*1.12),fade);
    float bubbles=fb(uv*.592);
    vec3 n=normalize(norm+vec3(a-.5,0.,b-.5)*mix(.33,.125,lake));
    vec3 refl=reflect(-eye,n);
    float mountain=smoothstep(.04,.44,refl.y+.136*bubbles);
    vec3 ridge=mix(vec3(.114,.162,.178),vec3(.474,.567,.644),bubbles);
    vec3 sky=mix(ridge,skyColour(refl),mountain);
    vec3 deep=mix(vec3(.119,.229,.24),vec3(.261,.49,.465),lake);
    float fresnel=.076+mix(.293,.733,lake)*pow(1.-clamp(dot(n,eye),0.,1.),4.);
    float bed=fb(uv*1.21)*.65+fb(uv*4.63)*.35;
    deep=mix(vec3(.092,.135,.118)+bed*.209,deep,lake+.25*(1.-lake));
    vec3 color=mix(deep*(.86+.25*c),sky,fresnel);
    color+=sunTint*min(.75,pow(max(dot(sun,refl),0.),128.))*visibility;
    float turbulence=(a*.61+b*.39)*.58+c*.26+bubbles*.16+slope*.087;
    float foam=smoothstep(.483,.706,turbulence+edge*(.024+.036*b));
    color=mix(color,vec3(.804,.844,.849)*(.882+.229*a),foam*(1.-lake));
    color*=mix(skyLight(vec3(.724,.761,.809)),.5*(sunTint+skyTint)*vec3(1.05,1.05,1.04),visibility);
    return color;
  }`
const lakeFragment=waterLight+`
  void main(){
    float d=length(vP-cameraPosition);
    float vis=shadeAt(vP,vec3(0,1,0));
    vec3 c=water(vP,vec3(0.,1.,0.),vis,0.,1.);
    gl_FragColor=vec4(fogged(c,vP,d),1.);
  }`
const foamFragment=`
  void main(){
    float d=distance(vP,cameraPosition);
    vec2 p=vec2(vUV.x*7.+vC.z,vUV.y*1.39-t*2.68+vC.z*.37);
    float a=fb(p),b=fb(p*2.712),c=fb(p*.561+vec2(0.,-.61*t));
    float rim=smoothstep(.38,1.,abs(vUV.x));
    float foam=smoothstep(.185,.72,a*.51+b*.27+c*.22-vUV.y*.025);
    float far=smoothstep(180.,680.,d);
    float coverage=mix(.127+.745*foam,.52,far)*(1.-rim)*(1.-smoothstep(720.,1170.,d));
    vec3 rgb=mix(vec3(.329,.384,.396),vec3(.98,.985,.99),foam);
    rgb*=.576*skyTint+.43*sunTint*shadeAt(vP,vec3(0.,1.,0.));
    gl_FragColor=vec4(fogged(rgb,vP,d),coverage*vC.x);
  }`
function cascades(stage,entries) {
  const tiles=new Map(),rng=rand(6247)
  const material=shader(stage.u,foamFragment,undefined,{transparent:true,depthWrite:false})
  for(const [x,y,z,endX,endY,endZ,width,s]of entries){
    const dx=endX-x,dz=endZ-z
    const l=Math.hypot(dx,dz)
    if(stage.world.streams.cover(x,z)>.42||l<.13||y-endY<.45||y-endY<.38*l)continue
    const distant=y-endY>1.8&&width>.48
    const tile=(Math.floor(x/110)*200+Math.floor(z/110))*2+Number(distant)
    if(!tiles.has(tile))tiles.set(tile,new Batch())
    const b=tiles.get(tile)
    const src=[x,y+.035,z],dst=[endX,endY-.028,endZ],right=[-dz/l,0,dx/l]
    const axis=face(src,dst,add(src,right))
    for(let i=0;i<5;i++){
      const delta=-.73+i*.346+rng()*.078
      const w=width*(.189+rng()*.296)
      const seed=rng()*98.,h=rng()*.25+.139
      for(let j=0;j<=4;j++){
        const f=j/4
        const base=add(add(mult(src,1-f),dst,f),[0,1,0],h*Math.sin(f*Math.PI)+f*(1-f)*(y-endY)*.45)
        for(const m of [-1,1]){
          const pt=add(base,right,width*delta+w*m)
          const ix=b.vertex(pt,axis,m,f*Math.hypot(l,endY-y),[.58+rng()*.34,0,seed])
          if(j&&m===1)b.join(ix-3)
        }
      }
    }
  }
  for(const [key,batch] of tiles){
    const mesh=batch.mesh(material,stage.scene,false)
    const bound=mesh.geometry.boundingSphere
    stage.chunk(mesh,bound.center,bound.radius,(key&1)?1170:330)
    mesh.renderOrder=5
  }
}
export function waterFeatures(stage,data) {
  const lakeMat=shader(stage.u,lakeFragment)
  for(const [h,ring]of data.lakes){
    const points=ring.map(p=>new T.Vector2(p[0],p[1]))
    const triangles=T.ShapeUtils.triangulateShape(points,[])
    const b=new Batch()
    for(const [x,z]of ring)b.vertex([x,h+.128,z])
    for(const tri of triangles)b.indices.push(...tri)
    const mesh=b.mesh(lakeMat,stage.scene,false)
    const sphere=mesh.geometry.boundingSphere
    stage.chunk(mesh,sphere.center,sphere.radius,3700)
  }
  runningWater(stage)
  cascades(stage,data.rapids)
  stage.road.water=new Uint8Array(data.soundings)
}

