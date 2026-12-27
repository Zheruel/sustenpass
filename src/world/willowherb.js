import * as T from 'three'

// Willowherb by the pass road. A patch sends up a few tall stems and
// smaller neighbours. The first open flowers are below the unopened buds.
// All vertices belonging to a stalk use the same test for soil and wind.
export function willowherb(random){
 const points=[],roots=[],parts=[],indices=[]
 const pi=Math.PI
 for(let i=0;i<6;i++){
  const cx=(i%3+.25+.5*random())/3,cz=((i/3|0)+.2+.6*random())/2
  for(let j=0;j<3;j++){
   const x=cx+(random()-.5)*.148,z=cz+(random()-.5)*.16
   const seed=random(),turn=random()*pi*2,height=.77+.34*random()-.094*j
   const bow=.034+.146*random(),blooms=6+Math.floor(random()*6)
   // Coordinates in a radial frame on the bending main stem.
   const put=(a,r,y,w,kind,tint,tip=0)=>{
    const dx=Math.cos(a),dz=Math.sin(a)
    points.push(dx*r-dz*w+bow*y*y,y*height,dz*r+dx*w+.033*Math.sin(y*4)*y)
    roots.push(x,z,seed,turn)
    parts.push(kind,tint,a,tip)
    return points.length/3-1
   }
   for(let k=0;k<=11;k++){
    const t=k/11,r=.0047-.0027*t
    for(let n=0;n<3;n++){
     const a=n*2*pi/3,ix=put(a,r,t,0,0,t)
     if(k){
      const other=n===0?ix+2:ix-1
      indices.push(ix-3,other-3,ix,other-3,other,ix)
     }
    }
   }
   const count=21+Math.floor(6*random())
   for(let k=0;k<count;k++){
    const t=k/count,a=k*2.39996+.26*random(),y=.144+t*.554
    const l=(.094+.092*random())*(1.-.64*t*t),w=(.006+.012*random())*(1.-.46*t)
    const lift=(.24+.32*t)*l,rise=lift+.079*(random()-.51)
    const hue=.27+.46*random()
    const base=put(a,0,y,0,1,hue)
    put(a,l*.48,y+lift*.83,-w,1,hue,.45)
    put(a,l*.54,y+lift*.69,.88*w,1,hue,.56)
    put(a+.116,l,y+rise,0,1,hue,1)
    indices.push(base,base+1,base+2,base+2,base+1,base+3)
   }
   for(let k=0;k<blooms+8;k++){
    const f=k/(blooms+7),a=k*2.4+random()*.42
    const y=.654+.334*f,l=.014+.052*(1.-f)+.017*random()
    const head=y+.015+random()*.019
    // Both side and top faces of a flower stalk reach the calyx.
    // A single tapered triangle disappears in profile.
    const stem=put(a,0,y-.0019,-.0017,0,.74)
    put(a,0,y+.0019,-.0017,0,.78)
    put(a,l,head-.0016,-.0013,0,.82)
    put(a,l,head+.0016,-.0013,0,.76)
    put(a,0,y-.0019,.0017,0,.61)
    put(a,l,head-.0016,.0013,0,.78)
    indices.push(stem,stem+1,stem+2,stem+1,stem+2,stem+3,stem,stem+4,stem+2,stem+2,stem+4,stem+5)
    if(k>=blooms){
     const u=put(a,l-.004,head-.005,0,2,.48)
     put(a,l,head+.006,.005,2,.61)
     put(a,l+.005,head+.019,0,2,.7)
     put(a,l,head+.004,-.005,2,.42)
     indices.push(u,u+1,u+3,u+1,u+2,u+3)
     continue
    }
    const size=.013+.006*random(),phase=random()*pi*.49
    const center=put(a,l,head,0,3,.48,0)
    for(let n=0;n<4;n++){
     const hue=.63+.37*random(),angle=n*pi*.5+phase
     for(const offset of [-.59,-.34,0,.34,.59]){
      const dx=Math.cos(angle+offset),dy=Math.sin(angle+offset),r=size*(1.-.99*offset*offset)
      put(a,l+r*(.34-dy*.32+offset*.39),head+dy*r,dx*r,3,hue-.31*offset*offset,1)
     }
     const v=center+1+n*5
     for(let q=0;q<4;q++)indices.push(center,v+q,v+q+1)
    }
    const v=put(a,l+.007,head-.003,-.003,4,.79)
    put(a,l+.008,head+.004,0,4,.96)
    put(a,l+.007,head-.002,.004,4,.85)
    indices.push(v,v+1,v+2)
   }
  }
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('root',new T.Float32BufferAttribute(roots,4))
 g.setAttribute('organ',new T.Float32BufferAttribute(parts,4))
 g.setIndex(indices)
 return g
}

export const herbVertex=`
 attribute vec4 organ,root,offset;
 uniform vec4 ring;
 uniform vec3 form;
 uniform float grass;
 varying vec3 pigment;
 void main(){
  vec2 q=root.xy-.5;
  if(offset.z>1.5)q=-q;
  if(mod(offset.z,2.)>.5)q=vec2(-q.y,q.x);
  vec2 p=offset.xy+(q+.5)*form.x;
  vec4 m;
  gl_Position=vec4(3.,3.,3.,1.);
  if(!plot(p,m)||m.g<.123)return;
  vec3 base=vec3(p.x,origin.y+m.r-.017,p.y);
  float rnd=fract(root.z+.91*offset.w),d=distance(base,(cameraPosition+lodShift))*grass;
  if(d>=ring.w||base.y>2210.)return;
  float hill=smoothstep(1340.,1940.,base.y);
  // Colonies occupy rough ground in drifts, with bare lanes in between.
  float litter=driftSite(p),threshold=driftLimit(rnd,hill);
  if(litter<threshold||dot(m.ba,m.ba)>.53)return;
  float h=(.76+.41*rnd)*mix(.86,.74,hill)*smoothstep(.085,.317,m.g+.128*hill);
  h*=smoothstep(threshold-.04,threshold+.059,litter)*(1.-smoothstep(2050.,2210.,base.y));
  h*=1.-smoothstep(ring.z,ring.w,d+6.*rnd);
  if(h<.085)return;
  float trampled=flattened(p);
  vec3 v=position*h;
  float turn=root.w+offset.w*6.283185;
  mat2 rotate=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  v.xz=rotate*v.xz+((breeze(p,t).xy+wake(p)*1.3)*.24+vec2(m.b,m.a)*.17)*v.y*v.y;
  v.xz+=carFront.xz*v.y*trampled*.64;
  v.y*=1.-.92*trampled;
  vec3 at=base+v;
  gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
  if(max(abs(gl_Position.x),abs(gl_Position.y))>gl_Position.w*1.1+.4)return;
  float kind=organ.x,hue=organ.y,tip=organ.w;
  vec2 dir=rotate*vec2(cos(organ.z),sin(organ.z));
  vec3 n=normalize(vec3(dir.x,kind==1.?1.41:kind==3.?.52:.32,dir.y));
  vec3 c=mix(vec3(.156,.204,.071),vec3(.321,.129,.114),hue);
  float colour=fract(root.z*18.31+offset.w);
  if(kind==1.)c=mix(vec3(.087,.157,.051),vec3(.195,.307,.106),hue+.26*tip);
  if(kind==2.)c=mix(vec3(.273,.085,.139),vec3(.462,.177,.299),hue);
  if(kind==3.){
    vec3 petals=mix(vec3(.442,.072,.326),vec3(.632,.177,.432),colour);
    c=mix(vec3(.654,.294,.477),petals*(.73+.33*hue),tip);
  }
  if(kind==4.)c=vec3(.838,.686,.573);
  float exposed=smoothstep(.04,.68,position.y);
  float light=dapple(at,shadeAt(at,vec3(0.,1.,0.)));
  vec3 sky=skyTone(n.y)*clamp(daylight(at).b,.32,1.)*(.46+.47*exposed);
  float through=max(0.,-dot(sun,normalize(cameraPosition-at)));
  float warmth=kind>=2.?.31:.11;
  vec3 direct=sunTone()*light*sqrt(max(.0,dot(n,sun))*.61+warmth+.39*through*through);
  pigment=fogged(c*sumLight(sky,direct)*(.59+.44*exposed),at,d);
 }`
export const herbFragment=`
 varying vec3 pigment;
 void main(){gl_FragColor=vec4(pigment,1.);}`
