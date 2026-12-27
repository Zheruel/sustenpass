import * as T from 'three'

// The covers of the instruments. Coated glass throws back about one per cent,
// but the dials behind it are dark, so what it mirrors decides how it looks:
// the side windows, the rear window past the driver's shoulder, the screen.
// The ray is followed to the openings of the cabin; elsewhere it is dark.
const vertexShader=`
 varying vec2 coord;varying vec3 vP,vN;
 void main(){coord=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
const fragmentShader=`
 varying vec2 coord;varying vec3 vP,vN;
 uniform vec3 carPos,carFront,roadUp,sun,sunTint;uniform float shade,dome,touch;uniform samplerCube panorama;
 float sat(float x){return clamp(x,0.,1.);}
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float value(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float slot(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
 void main(){
  vec3 right=normalize(cross(carFront,roadUp)),up=normalize(roadUp),back=-carFront,C=vP-carPos;
  mat3 car=mat3(right,up,back);
  vec3 P=C*car,V=normalize(cameraPosition-vP),face=normalize(vN);
  // Domed over the dials: the edge looks further out than the middle.
  vec2 q=coord*2.-1.;vec3 h=normalize(cross(up,face)),w=cross(face,h);
  vec3 N=normalize(face+dome*(h*q.x+w*q.y));
  float c=sat(dot(V,N));vec3 r=reflect(-V,N),R=r*car;
  float t=(.67-P.x*sign(R.x))/max(.02,abs(R.x)),blur=.02;vec3 H=P+R*t;
  float open=slot(H.y,.925,1.13,blur)*slot(H.z,-.50,.44,.05)*step(t,2.5);
  if(R.z>.05){t=(.98-P.z)/R.z;H=P+R*t;
   // Head and seat stand in the light from behind.
   float back_=slot(H.y,.99,1.145,.018)*slot(H.x,-.47,.47,.03);
   vec3 S=P+R*((.22-P.z)/R.z);back_*=smoothstep(.13,.17,length((S.xy-vec2(-.343,1.02))*vec2(1.,.75)));
   open=max(open,back_);}
  else if(R.z<-.05){t=(-.70-P.z)/R.z;H=P+R*t;open=max(open,slot(H.y,.93,1.14,.02)*slot(H.x,-.60,.60,.03)*step(0.,t));}
  vec3 E=textureLod(panorama,r,2.6).rgb;E=E*E*open*(1.-.55*shade)+vec3(.010,.011,.013)*(.4+.6*sat(R.y))*(1.-.8*shade);
  float edge=pow(1.-c,5.);
  // The coating cancels green best: what is left is violet, and blue-green
  // when seen at an angle.
  vec3 coat=mix(vec3(.011,.006,.015),vec3(.02,.028,.032),smoothstep(.75,.35,c))+.92*edge;
  // Sun through the screen or a side window onto the cover.
  vec3 S=sun*car;vec3 A=P+S*max(0.,1.205-P.y)/max(.1,S.y),B=P+S*(.66-P.x*sign(S.x))/max(.06,abs(S.x));
  float sunny=max(slot(-A.z,.43,2.,.02)*slot(A.x,-.6,.6,.02)*step(.05,S.y),slot(B.y,.92,1.17,.02)*slot(B.z,-.46,.46,.02))*sat(dot(N,sun)*3.)*(1.-shade);
  vec3 key=sunTint*sunTint;
  // Fingertips and dust show only where light falls on them.
  vec2 at=coord*vec2(26.,8.);vec2 id=floor(at),f=fract(at)-.5-.35*(vec2(hash(id+3.),hash(id+9.))-.5);
  float tip=touch*step(.80,hash(id))*smoothstep(.42,.20,length(f*vec2(1.,.8)))*(.55+.45*sin(38.*length(f+.2)));
  float wipe=touch*.5*smoothstep(.42,.8,value(coord*vec2(5.,2.)+value(coord*9.)));
  float grit=step(.9965,hash(floor(coord*vec2(700.,230.))));
  vec3 L=E*coat*2.2*(1.+1.4*tip)+E*.006*(tip+wipe)+key*sunny*(.0016+.010*tip+.005*wipe+.05*grit);
  vec3 half_=normalize(V+sun);L+=key*sunny*coat*60.*pow(sat(dot(N,half_)),900.);
  vec3 s=sqrt(max(L,0.));
  gl_FragColor=vec4(s,min(.8,max(s.r,max(s.g,s.b))));
 }`
/** A cover over a display: same outline, a few millimetres in front. */
export function cover(face,stage,car,{lift,dome=0,touch=0}){
 const {carPos,carFront,sun,sunTint,shade}=stage.u
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
  uniforms:{carPos,carFront,sun,sunTint,shade,roadUp:car.roadUp,panorama:stage.reflections.panorama,dome:{value:dome},touch:{value:touch}},
  // The picture's alpha says whose movement a pixel follows: keep it.
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 const mesh=new T.Mesh(face.geometry,material);mesh.name='instrument glass';mesh.position.z=lift*.001;mesh.renderOrder=4
 face.add(mesh);return mesh
}
