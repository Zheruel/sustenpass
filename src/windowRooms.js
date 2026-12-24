// The reveal, curtain, furniture and the walls behind it sit at different
// depths. Reproject the eye ray at each depth in the basis of the opening.
export const roomLight=`
 float rectangle(vec2 p,vec2 extent,float blur){
  vec2 q=abs(p)-extent;
  return 1.-smoothstep(-blur,blur,max(q.x,q.y));
 }
 vec3 roomAt(vec2 uv,vec2 ray,float seed,vec3 lamp){
  vec2 o=uv-.5;
  float variant=fract(seed*41.51);
  float length_=2.14+seed*1.25,width=1.38+variant*.791;
  vec2 extent=vec2(width,1.048);
  vec2 hit=(extent+o*sign(ray))/max(vec2(.0001),abs(ray));
  float t=min(min(hit.x,hit.y),length_);
  vec2 p=o-ray*t;
  float aa=clamp(.4*fwidth(t)+.36*(fwidth(p.x)+fwidth(p.y)),.005,.047);
  float along=min(t,length_-t);
  float level=smoothstep(.011,.281,along);
  float wall=smoothstep(.015,.321,extent.x-abs(p.x));
  float height=smoothstep(.033,.272,extent.y-abs(p.y));
  vec3 colour=mix(vec3(.091,.083,.073),vec3(.143,.121,.09),variant);
  float bounce=1.;
  float hot=0.;
  if(t==hit.y){
   // Floorboards, ceiling joists and light falling off into the corners.
   float rib=abs(fract(t*1.163+.15)-.5);
   float band=1.-smoothstep(.064,.064+aa,rib);
   colour*=p.y>0.?1.39-.79*band:.41;
   bounce*=.62+.38*level*wall;
  }else{
   float onSide=t==hit.x?1.:0.;
   vec2 panel=vec2(mix(p.x,t-length_*.52,onSide),p.y);
   float plaster=smoothstep(-.445,-.391,panel.y);
   colour*=.54+.46*plaster;
   bounce*=.471+.529*height*mix(wall,level,onSide);
   // A narrow timber frame and a picture on the return wall.
   vec2 frame=panel-vec2(.51-variant*.93,.24);
   float edge=rectangle(frame,vec2(.309,.245),aa);
   float image=rectangle(frame,vec2(.276,.211),aa);
   colour=mix(colour,vec3(.067,.041,.018),edge);
   float hill=fb(vec2(frame.x*7.82,seed*33.))*.31-.162;
   colour=mix(colour,mix(vec3(.071,.083,.054),vec3(.151,.169,.18),smoothstep(hill-aa,hill+aa,frame.y)),image);
   bounce*=1.-edge*.59;
   // A few rooms have a second casement opposite the road. Deep jambs
   // limit the angle at which daylight reaches the near window.
   if(onSide<.5&&seed>.76){
    vec2 g=panel-vec2(mix(-.83,.77,variant),.079);
    float open=rectangle(g,vec2(.329,.397),aa);
    float crossbar=smoothstep(.009,.021+aa,min(abs(g.x),abs(g.y-.047)));
    float haze=smoothstep(-.33,.293,g.y+.193*fb(g*4.57));
    vec3 outside=mix(vec3(.125,.158,.138),vec3(.308,.348,.365),haze);
    colour=mix(colour,vec3(.048,.038,.023),rectangle(g,vec2(.396,.442),aa));
    colour=mix(colour,outside,open*crossbar);
    hot=-open*crossbar*.62;
   }
  }
  colour*=bounce;
  vec2 c=o-ray*(length_-.421)-vec2(.743-1.42*seed,-.692);
  if(t>length_-.421){
   float cabinet=rectangle(c,vec2(.799,.384),aa);
   float wood=.52+.17*step(.347,c.y)+.24*smoothstep(.003,.019,abs(fract(c.x*2.5+.5)-.5));
   colour=mix(colour,vec3(.113,.079,.049)*wood,cabinet);
   bounce*=1.-.737*cabinet;
  }
  // Shade on a short cord. Its position follows the ceiling rather
  // than the curtains, and its glow is only visible after sunset.
  vec2 lampPos=o-ray*(length_*.432)-vec2(variant*.755-.419,.577);
  float shade=rectangle(lampPos,vec2(.153-.416*lampPos.y,.094),aa);
  float cord=rectangle(lampPos-vec2(0.,.327),vec2(.006,.238),aa);
  if(t>length_*.432){
   colour=mix(colour,vec3(.11,.088,.059),cord);
   colour=mix(colour,vec3(.19,.168,.126),shade);
   hot+=1.13*shade+.29*exp(-length(lampPos)*4.12);
  }
  return colour+lamp*max(0.,.572*bounce+hot);
 }
`
