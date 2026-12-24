import * as T from 'three'
import {clamp,smooth} from './route.js'

// Find the contact patches of the actual tyres. Not all the scanned cars
// have symmetric tracks, a centred wheelbase or the same resting height.
const tracks=new WeakMap()
function footprint(geometry){
 if(tracks.has(geometry))return tracks.get(geometry)
 const a=geometry.attributes.position
 const corners=Array.from({length:4},()=>({bottom:Infinity,band:[]}))
 for(let i=0;i<a.count;i++){
   const y=a.getY(i)
   if(y>.115)continue
   const x=a.getX(i),z=a.getZ(i),c=corners[(x>0?1:0)+(z>0?2:0)]
   c.band.push(new T.Vector3(x,y,z))
   c.bottom=Math.min(c.bottom,y)
 }
 for(const c of corners){
   c.band=c.band.filter(p=>p.y<c.bottom+.019)
   c.centre=c.band.reduce((a,p)=>a.add(p),new T.Vector3()).divideScalar(c.band.length)
 }
 tracks.set(geometry,corners)
 return corners
}

// Solve heave, pitch and roll, leaving just the twist between the axles
// for the suspension. A tyre sits slightly into the paving under load.
export function park(geometry,ground,x,y,z,yaw,grade,bank){
 const wheels=footprint(geometry),v=new T.Vector3()
 const rot=new T.Euler(Math.atan(grade),-Math.PI/2-yaw,Math.atan(bank),'YXZ')
 function settle(c){
   let lift=-Infinity
   for(const p of c.band){
     v.copy(p).applyEuler(rot)
     lift=Math.max(lift,ground(x+v.x,z+v.z)-v.y-y)
   }
   return lift-.006
 }
 const span=(k,i,j)=>wheels[i].centre[k]-wheels[j].centre[k]
 for(let i=0;i<3;i++){
   const [a,b,c,d]=wheels.map(settle)
   rot.z+=((b-a)/span('x',1,0)+(d-c)/span('x',3,2))*.5
   rot.x-=((c-a)/span('z',2,0)+(d-b)/span('z',3,1))*.5
   y+=(a+b+c+d)*.25
 }
 const travel=wheels.map(settle)
 const front=(wheels[0].centre.z+wheels[1].centre.z)/2
 const rear=(wheels[2].centre.z+wheels[3].centre.z)/2
 const track=wheels.reduce((v,p)=>v+Math.abs(p.centre.x),0)/4
 const adapt=g=>{
   if(travel.every(n=>Math.abs(n)<.004))return g
   // Leave the body and shared model untouched. Move the wheel assemblies
   // in their arches, feathering the transition behind the tyre.
   const copy=new T.BufferGeometry(),a=g.attributes.position.clone()
   copy.setIndex(g.index)
   for(const [k,v] of Object.entries(g.attributes))copy.setAttribute(k,k==='position'?a:v)
   const radius=clamp(track*.433,.295,.408)
   for(let i=0;i<a.count;i++){
     const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     if(y>radius*2.15||Math.abs(x)<.41)continue
     const k=(x>0?1:0)+(z>0?2:0)
     const r=Math.hypot(y-radius,z-wheels[k].centre.z)
     const tyre=1-smooth(radius*.94,radius*1.14,r)
     const amount=Math.max(tyre,1-smooth(.097,.254,y))*smooth(.41,.6,Math.abs(x))
     a.setY(i,y+travel[k]*amount)
   }
   copy.computeBoundingSphere()
   return copy
 }
 return {y,rot,adapt,front,rear,track}
}

// A plane cuts through the hillside at the pass. Subdivide the shadow
// and lay each corner on the same triangles that support the tyres.
export function underbody(batch,fit,ground,x,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const n=14,m=26
 const tint=[fit.front,fit.rear,fit.track]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=(i/n-.5)*3.35,v=(j/m-.5)*6.12
   const X=x-u*s-v*c,Z=z+u*c-v*s
   const k=batch.vertex([X,ground(X,Z)+.007,Z],[0,1,0],u,v,tint)
   if(i&&j)batch.indices.push(k-n-2,k,k-n-1,k-n-2,k-1,k)
 }
}
// Static cars can reuse a local probe. The alpha channel encodes distance,
// leaving sky pixels free for the live clouds and changing time of day.
export const bayLight=`
 #ifdef PARKED
 uniform sampler2D bays;
 uniform vec2 tile;
 uniform vec3 bayOrigin;
 vec2 bayUV(vec3 d){
   vec2 p=vec2(atan(d.z,d.x)*(.5/PI),asin(clamp(d.y,-1.,1.))/PI)+.5;
   return (tile+vec2(8.)+p*vec2(368.,176.))/vec2(1536.,1152.);
 }
 vec3 parkingLight(vec3 r,float gloss){
   vec3 p=vP-bayOrigin;
   float z=textureLod(bays,bayUV(r),.85).a;
   float dist=exp2((z-.14)/.102)-1.;
   vec3 hit=p+r*max(.31,dist-dot(r,p));
   float close=(1.-smoothstep(8.,50.,dist))*smoothstep(.72,2.4,dist);
   // The ground is a more reliable intersection for low panels than a
   // sphere through the first depth sample.
   vec3 travel=normalize(mix(r,normalize(hit),.9*close));
   if(r.y<-.075){
     vec3 ground=p+r*max(.043,p.y+1.09)/-r.y;
     travel=normalize(mix(travel,normalize(ground),smoothstep(.08,.38,-r.y)));
   }
   vec4 env=textureLod(bays,bayUV(travel),gloss);
   vec3 light=mix(skyTint,sunTint,.39)*vec3(.992,.982,.981);
   light*=1.-nightfall*.46;
   vec3 scene=env.rgb*light/.777;
   float cloud=smoothstep(.934,1.,env.a);
   return mix(scene,skyColour(travel),cloud);
 }
 #endif
`

export const contactShade=`
 void main(){
   float side=abs(vUV.x);
   float axle=min(abs(vUV.y-vC.x),abs(vUV.y-vC.y));
   float end=max(vC.x-vUV.y,vUV.y-vC.y);
   float body=length(max(vec2(side-vC.z+.237,end-.43),vec2(0.)));
   float wheel=length(vec2((side-vC.z)*1.32,axle*.83));
   float tyre=max(abs(side-vC.z)-.087,axle-.071);
   float dark=.714*(1.-smoothstep(.0,.96,body))+.32*(1.-smoothstep(.0,.42,wheel));
   dark+=.217*(1.-smoothstep(.001,.12,tyre));
   gl_FragColor=vec4(.008,.010,.014,min(.963,dark)*(1.-smoothstep(66.,150.,distance(cameraPosition,vP))));
 }`
