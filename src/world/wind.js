/** One wind for grass, leaves, flowers, flags, spray and smoke. Gusts travel
 * down the valley, and it blows harder the higher the road climbs (gale,
 * 0 in the valley to about .9 on the pass). gustAt() is the same field for
 * code that runs on the processor. */
export const wind=`
 #ifndef WIND
 #define WIND
 uniform float gale;
 // x and y: push, z: strength from 0 to 1.
 vec3 breeze(vec2 p,float t){
  vec2 d=vec2(.86,.51);
  float a=fb((p-d*t*7.2)*.021),b=fb((p-d*t*10.5)*.083+a*2.);
  float g=smoothstep(.22,.86,a*.68+b*.42);
  // Inside a gust, fronts roll down the wind a dozen metres apart: the waves
  // seen crossing a meadow. Noise bends and breaks their crests.
  float r=sin(dot(p,d)*.52-t*4.3+a*11.+b*3.),crest=smoothstep(.1,1.,r);
  return vec3((d*(g*(.55+.8*crest)+.09*r)+vec2(-d.y,d.x)*(b-.5)*.36)*(1.+gale),g);
 }
 #endif`

/** What the passing car does to whatever grows beside it: the nose pushes
 * aside, the wake behind draws after the car, then each stem springs back,
 * swings over and settles. Each plant feels it when the car has gone by. */
export const wake=`
 #ifndef WAKE
 #define WAKE
 uniform float velocity;
 #ifndef CAR_UNIFORMS
 uniform vec3 carPos,carFront;
 #endif
 vec2 wake(vec2 p){
  if(velocity<3.)return vec2(0.);
  vec2 v=p-carPos.xz;
  if(dot(v,v)>2500.)return vec2(0.);
  vec2 f=normalize(carFront.xz+vec2(1e-5,0.)),s=vec2(-f.y,f.x);
  float back=-dot(v,f),lat=dot(v,s),side=sign(lat),off=abs(lat);
  if(back<-7.||off>11.)return vec2(0.);
  float power=smoothstep(4.,38.,velocity);
  // The bow wave runs just outside the body.
  float bow=exp(-pow((back+1.3)/2.1,2.)-pow((off-1.7)/1.25,2.));
  // Seconds since the tail went past; the wake widens as it ages.
  float since=max(0.,back-2.2)/max(velocity,5.);
  float reach=exp(-pow(max(0.,off-1.2-.07*max(back,0.))/1.9,2.));
  float gust=reach*smoothstep(-.5,3.5,back)*exp(-since*1.8);
  // Air, not a broom: after the first draught it breaks into small eddies, so
  // neighbours flutter each their own way and settle at their own time.
  vec2 eddy=vec2(sin(p.x*2.9+p.y*1.3+since*21.),sin(p.y*3.7-p.x*1.1-since*17.))*(.65+.35*sin(dot(p,vec2(.8,1.9))+since*7.));
  float broken=smoothstep(0.,.25,since);
  return power*(s*side*bow*.7+gust*(f*.75*cos(since*9.)*exp(-since*1.2)-s*side*.5*sin(since*9.+.55)*exp(-since)+eddy*(.2+.45*broken)));
 }
 #endif`

const fract=v=>v-Math.floor(v)
function noise(x,y){
 const f=Math.fround;let a=fract(f(x*.1031)),b=fract(f(y*.1031)),c=a
 const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fract((a+b)*c)
}
function fb(x,y){
 const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g)
 return (noise(i,j)*(1-f)+noise(i+1,j)*f)*(1-g)+(noise(i,j+1)*(1-f)+noise(i+1,j+1)*f)*g
}
/** Strength of the gust at a place, 0 to 1. */
export function gustAt(x,z,t){
 const a=fb((x-.86*t*7.2)*.021,(z-.51*t*7.2)*.021),b=fb((x-.86*t*10.5)*.083+a*2,(z-.51*t*10.5)*.083+a*2)
 const q=Math.max(0,Math.min(1,(a*.68+b*.42-.22)/.64))
 return q*q*(3-2*q)
}
