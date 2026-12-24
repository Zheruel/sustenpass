import {sweptArea} from '../coach/sweep.js'

// The driver focuses down the road. Refract that completed exposure through
// the water on the glass, after motion blur, so the water stays with the car.
// Directions are relative to the eye, even at the far end of the valley.
export const droplets=`
vec3 beadSeed(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.xxy+a.yxx)*a.zyx);
}
// A new impact displaces the previous bead. It flattens, clings for a
// while, then stretches in the surface flow. Seed in metres on the pane.
vec3 surfaceBeads(vec2 p,float age,float scale,float rate,vec2 flow,vec2 storm){
  vec2 grid=p*scale+vec2(.72,.76)*sin(p.yx*vec2(17.,21.)+scale);
  grid.x+=floor(grid.y)*.376;
  vec2 id=floor(grid);
  vec3 hash=beadSeed(id);
  float t=storm.y*rate+hash.x;
  vec3 q=beadSeed(id+floor(t)*.674+15.2);
  float elapsed=fract(t)/rate;
  float impact=smoothstep(.0,.049,elapsed);
  float live=(1.-smoothstep(-.012,.003,elapsed-age*1.26))*impact*
             (1.-smoothstep(.85,1.,fract(t)));
  vec2 centre=vec2(.285,.31)+q.xy*vec2(.43,.34);
  vec2 drift=flow*hash.z*min(.32,elapsed*elapsed*.28);
  vec2 d=fract(grid)-centre-drift;
  d.x-=d.y*(.25*q.x-.15+.14*p.x);
  d.y*=.77+.13*hash.y-.28*length(drift);
  float radius=(.061+.165*q.z*q.z+.03*impact)*(.78+.22*storm.x);
  vec2 uv=d/radius;
  float r2=dot(uv,uv);
  float edge=min(.7,.00046*scale/radius);
  float coverage=1.-smoothstep(1.-edge,1.+edge,r2);
  return vec3(uv,live*coverage);
}
`
export const rainOnGlass=sweptArea+droplets+`
vec3 beads(vec2 p,float age,float scale,float rate,vec2 flow){
  return surfaceBeads(p,age,scale,rate,flow,wiper.zw);
}
`
export const windscreen=rainOnGlass+`
uniform mat4 eyeToBody;
uniform vec2 tanHalf;
float frontPane(vec3 o,vec3 r){
  if(r.z<.09)return -1.;
  // Intersect the bowed glass in the section plane. This fit to the
  // canopy spline differs by under a millimetre RMS at the centre.
  float z=clamp(-o.z/r.z,.13,1.52);
  for(int i=0;i<3;i++){
    vec3 b=o+r*z;
    float x=clamp(b.x,-.74,.74),x2=x*x,h=clamp(b.y,0.,.82);
    float k=-.19437+h*(-.13804+.27058*h);
    float l=-.08459-.19463*h;
    float surface=-.00091+h*(-.008+.07368*h-.07929*h*h)+x2*(k+x2*l);
    float ds=2.*x*(k+2.*x2*l);
    z+=(surface-b.z)/max(.10,r.z-r.x*ds);
  }
  vec2 p=o.xy+r.xy*z;
  if(z<.13||z>1.8||p.y<.024||p.y>.788)return -1.;
  float x2=p.x*p.x;
  float v=-.00589+p.y*(.98843+.40115*p.y)+x2*(-.33024+.31907*p.y-.39581*x2);
  return v<.053||v>.928||abs(p.x)>(.717-.168*v)*.932?-1.:z;
}
// The door glass tilts in towards the roof and bows out between the seals.
// Use symmetry about the transmission tunnel, plus the same depth test as
// the front pane to keep droplets off the A pillar and the door card.
float sideGlass(vec3 eye,vec3 dir){
  if(abs(dir.x)<.17)return -1.;
  float s=sign(dir.x);
  float den=max(.12,abs(dir.x)+.35*dir.y+.031*dir.z);
  float z=(.6867-.35*(eye.y-1.)-.031*eye.z-s*eye.x)/den;
  for(int i=0;i<2;i++){
    vec3 b=eye+dir*z;
    float q=clamp(b.z,-.6,.6),h=clamp(b.y-1.,-.16,.19);
    float x=.68673+h*(-.34842-.62059*h+.36888*h*h)
           +q*(-.03085-.07691*q+.06783*q*q)+q*h*(.06317-.14715*h-.40484*q);
    z+=(x-b.x*s)/den;
  }
  vec3 b=eye+dir*z;
  float q=b.z;
  if(q<-.56||q>.57||b.y<.877+.032*q||b.y>min(1.181-.35*(q-.14)*(q-.14),1.2+.60*q))return -1.;
  return z;
}
vec3 glassView(vec3 light,vec2 at,float logDepth){
  vec3 dir=mat3(eyeToBody)*vec3((at*2.-1.)*tanHalf,-1.);
  vec3 eye=eyeToBody[3].xyz;
  vec3 o=glassPoint(eye),r=glassPoint(eye+dir)-o;
  float z=frontPane(o,r);
  bool side=z<0.;
  if(side)z=sideGlass(eye,dir);
  if(z<.13||logDepth<log2(z+.018))return light;
  vec2 p=side?(eye+dir*z).zy:o.xy+r.xy*z;
  float age=side?2.:sinceSweep(p);
  vec2 flow=side?vec2(.53*rush,-.65):vec2(.19*p.x,.85*rush-.32);
  vec3 large=beads(p,age,side?78.:55.,.58,flow);
  vec3 tiny=beads(p+1.293,age,side?158.:119.,1.04,flow*.39);
  vec3 drop=large.z>tiny.z?large:tiny;
  float amount=drop.z*wiper.z;
  if(amount<.005)return light;
  // Curvature inverts the bright sky in the foot of a droplet. Retain
  // the wider, out-of-focus view around it, especially on the fine mist.
  vec2 n=drop.xy;
  float thick=clamp(dot(n,n),0.,1.);
  vec2 bent=at-n*vec2(.047*pixel.x/pixel.y,.043)*(.65+.45*thick);
  vec3 sample_=texture2D(image,bent).rgb;
  float sparkle=pow(max(0.,dot(n,vec2(.16,-.98))),3.);
  vec3 wet=sample_*(.95-.52*thick)+(.035+.36*sparkle)*vec3(.92,.97,1.);
  return mix(light,wet,amount*(side?.53:1.)*(large.z>tiny.z?.76:.47));
}
`
