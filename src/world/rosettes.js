import * as T from 'three'

// Dock and alpine sorrel in the foreground. Each leaf has a curved midrib,
// a raised edge and its own turn around the root. Keep the geometry in one
// repeatable patch. The meadow supplies wind, soil height and wheel tracks.
export function rosettes(random){
 const points=[],root=[],blade=[],indices=[]
 for(let i=0;i<16;i++){
  const x=(i%4+random())/4,z=(Math.floor(i/4)+random())/4
  const seed=random(),turn=random()*Math.PI*2
  const vertex=(a,r,y,w,u,v,color)=>{
   const dx=Math.cos(a),dz=Math.sin(a)
   points.push(dx*r-dz*w,y,dz*r+dx*w)
   root.push(x,z,seed,turn)
   blade.push(u,v,color,a)
   return points.length/3-1
  }
  const leaves=6+Math.floor(random()*4)
  for(let j=0;j<leaves;j++){
   const a=j*2.39996+.56*random(),reach=.21+.28*random()+.062*j
   const rise=1.06-.064*j+.29*random(),wide=.066+.084*random(),tint=.19+.78*random()
   const tilt=(random()-.5)*.8,twist=(random()-.5)*.88
   for(let k=0;k<=6;k++){
    const t=k/6,r=reach*(.33*t+.67*t*t)
    const span=wide*(.025+Math.sin(t*Math.PI)**.76)*(.85+.21*random())
    for(let side=-1;side<=1;side++){
     const edge=.34*Math.abs(side)+side*(tilt+twist*t+.24*Math.sin(13*t+a))
     const y=rise*t*(1.53-.61*t)-.049*j*t*t+span*edge
     const ix=vertex(a+twist*t*.31,r,y,side*span,side,t,tint)
     if(k&&side>-1)indices.push(ix-4,ix-1,ix,ix-4,ix,ix-3)
    }
   }
  }
  if(seed<.51)continue
  // The stalk carries many small, irregular whorls of ripening fruit.
  const height=1.43+.58*random()
  for(const a of [0,Math.PI*.5]){
   const k=vertex(a,0,.03,-.008,-1,0,1.2)
   vertex(a,0,.03,.008,1,0,1.2)
   vertex(a,0,height,.002,1,1,1.2)
   vertex(a,0,height,-.002,-1,1,1.2)
   indices.push(k,k+1,k+3,k+3,k+1,k+2)
  }
  for(let j=0;j<15;j++){
   const f=j/15,a=j*2.39996+random(),h=height*(.45+.49*f)
   const reach=(.063+.102*random())*(1.-f*.76),rise=Math.min(height-h,.162+.235*random())
   const head=1.7+.3*random()
   for(let k=0;k<6;k++){
    const t=k*.2,w=k===0?.004:k===5?.002:.007+.016*random()
    for(const side of [-1,1]){
     const ix=vertex(a,reach*t*(1.5-.5*t),h+t*rise,w*side,side,t,head)
     if(k&&side>0)indices.push(ix-3,ix-1,ix,ix-3,ix,ix-2)
    }
   }
  }
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('root',new T.Float32BufferAttribute(root,4))
 g.setAttribute('blade',new T.Float32BufferAttribute(blade,4))
 g.setIndex(indices)
 return g
}

export const leavesVertex=`
 attribute vec4 root,blade,offset;
 uniform vec4 ring;
 uniform vec3 form;
 uniform float grass;
 varying vec3 pigment;
 varying vec2 vein;
 void main(){
   vec2 spread=root.xy-.5;
   if(offset.z>1.5)spread=-spread;
   if(mod(offset.z,2.)>.5)spread=vec2(-spread.y,spread.x);
   vec2 p=offset.xy+(spread+.5)*form.x;
   gl_Position=vec4(3.,3.,3.,1.);
   vec4 m;
   if(!plot(p,m)||m.g<.092)return;
   vec3 base=vec3(p.x,m.r+origin.y-.025,p.y);
   float d=distance((cameraPosition+lodShift),base)*grass;
   float wet=wetSite(p);
   float ripe=fract(root.z*.934+offset.w);
   float size=clamp(m.g*1.05,.17,.48)*(.68+.49*ripe)*smoothstep(.445,.674,wet);
   size*=1.-smoothstep(ring.z,ring.w,d+root.z*2.);
   if(size<.08)return;
   size*=1.-.86*flattened(p);
   float a=root.w+offset.w*6.283;
   vec3 q=position*size;
   vec2 swing=breeze(p,t).xy+wake(p)*.8;
   q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz+swing*q.y*q.y*.46;
   vec3 at=base+q;
   gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
   float tip=blade.y;
   float az=a+blade.w;
   vec3 dir=vec3(cos(az),0.,sin(az));
   vec3 n=normalize(vec3(0.,1.,0.)-dir*(1.65-2.1*tip)+vec3(dir.z,0.,-dir.x)*blade.x*.64);
   float light=dapple(at,shadeAt(at,vec3(0.,1.,0.)));
   float sky=clamp(daylight(at).b,.3,1.);
   float through=max(0.,-dot(sun,normalize(cameraPosition-at)));
   vec3 albedo=mix(vec3(.106,.182,.056),vec3(.231,.311,.114),blade.z*.69+tip*.26);
   albedo*=mix(vec3(.85,.94,1.03),vec3(1.11,1.03,.82),ripe);
   if(blade.z>1.)albedo=blade.z>1.5?mix(vec3(.227,.097,.066),vec3(.348,.249,.109),.64*ripe+.35*tip):vec3(.242,.208,.106);
   float open=smoothstep(.04,1.02,position.y);
   vec3 direct=sunTone()*light*sqrt(max(.0,dot(n,sun))+.105+.36*through*through);
   pigment=fogged(albedo*sumLight(skyTone(n.y)*sky,direct)*(.43+.59*open),at,d);
   vein=blade.xy;
   if(blade.z>1.)vein.y=-1.-blade.y;
 }`
export const leavesFragment=`
 varying vec3 pigment;
 varying vec2 vein;
 void main(){
  float detail=1.-smoothstep(.13,.74,fwidth(vein.x));
  float edge=abs(vein.x);
  float rib=1.-smoothstep(.0,.069+fwidth(vein.x)*.5,edge);
  float veins=cos((vein.y-.127*edge+.034*edge*edge)*57.);
  float variation=.24*rib+.056*veins+.067*sin(vein.x*19.+vein.y*37.);
  if(vein.y<0.)variation=.24*sin(81.*vein.y+4.*vein.x)-.13*edge;
  gl_FragColor=vec4(pigment*(1.+detail*variation),1.);
 }`
