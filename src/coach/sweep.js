// The glass is developed onto its centre chord. Positions in this drawing
// are (transverse, up the glass) in mm. The axes below are the projected
// centres of rotation, not the splined spindles under the bonnet.
export const blades=[
 {pin:[-551,74],centre:[-193,69],start:-.125,travel:1.518,length:525,spindle:-.853},
 {pin:[-108,-68],centre:[362,122],start:.253,travel:1.52,length:575,spindle:-.184}
]
export const tilt=.431,run=Math.sqrt(1-tilt*tilt)
export function bladeLine({pin:[x,y],centre:[a,b],start,travel},position){
 const angle=travel*position,c=Math.cos(angle),s=Math.sin(angle)
 return [x+c*(a-x)-s*(b-y),y+s*(a-x)+c*(b-y),Math.cos(angle+start),Math.sin(angle+start)]
}

// Let the motor finish its return stroke under cover. Use simulation time
// throughout, including in paused photos and when film plays backwards.
export function motor(){
 let last=NaN,phase=0,wet=0
 return function turn(state,time,rain,shelter){
   const dt=time-last,fall=shelter>1?0:rain
   last=time
   const driving=fall>.095
   if(!(Math.abs(dt)<.32)){
     phase=driving?time/1.26%1:0
     wet=fall
   }else{
     if(driving||phase>0){
       phase+=dt/1.26
       if(phase<0||phase>=1)phase=driving?phase-Math.floor(phase):0
     }
     wet+=(fall-wet)*(1-Math.exp(-Math.abs(dt)*(fall>wet?3.3:1.04)))
   }
   state.set(.5-.5*Math.cos(2*Math.PI*phase),phase,wet,time)
 }
}

// The blade slides along a circle for each point on its rubber. Resolve
// the radius onto the line at rest and find both crossings per cycle.
// One source of dimensions drives clearance, animation and the wet mask.
function sweptBy({pin:[x,y],centre:[a,b],length,travel,start}){
 const c=Math.cos(start),s=Math.sin(start)
 const mid=(c*(a-x)+s*(b-y))*.001,offset=(c*(b-y)-s*(a-x))*.001
 const args=[x*.001,y*.001,c,s,mid,offset,length*.000494,travel].map(x=>x.toFixed(7))
 return 'sweepAge(p,vec2('+args.slice(0,2)+'),vec2('+args.slice(2,4)+'),'+args.slice(4)+')'
}
export const sweptArea=`
uniform vec4 wiper;
const vec2 slope=vec2(${tilt},${run.toFixed(8)});
vec3 glassPoint(vec3 p){
  p.yz-=vec2(.882,-.965);
  return vec3(p.x,dot(p.yz,slope),dot(p.yz,vec2(slope.y,-slope.x)));
}
float sweepAge(vec2 p,vec2 origin,vec2 axis,float centre,float offset,float span,float travel){
  vec2 rel=p-origin;
  float axial=sqrt(max(0.,dot(rel,rel)-offset*offset));
  float reach=span-abs(axial-centre);
  if(reach<-.003)return 2.;
  vec2 from=axis*axial+vec2(-axis.y,axis.x)*offset;
  float angle=atan(dot(rel,vec2(-from.y,from.x)),dot(rel,from));
  float end_=min(angle,travel-angle);
  if(end_<-.009)return 2.;
  float crossing=acos(clamp(1.-2.*angle/travel,-1.,1.))*.15915494;
  float age=min(fract(wiper.y-crossing),fract(wiper.y+crossing));
  return mix(2.,age,smoothstep(-.003,.002,min(reach,end_*axial)));
}
float sinceSweep(vec2 p){
  return min(${blades.map(sweptBy).join(',\n             ')});
}
`
