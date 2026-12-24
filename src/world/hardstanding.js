import {clamp,smooth} from '../route.js'

// Quarter-metre coverage on two small survey sheets. These fit in the
// three free channels of the value-noise layer in the terrain texture.
// A narrow wheel track can now have gravel physics far from the main road.
const side=1024,metres=256,scale=side/metres
const hotel=[2456,-96],summit=[3904,64]
// The gravel widens on the inside of a 7.25 m radius bend.
export const dairyTurn=[
 [2553.92,62.66],[2549.14,72.1],[2548.63,73.41],[2548.38,74.79],
 [2548.4,76.19],[2548.7,77.56],[2549.25,78.86],[2550.04,80.02],[2551.04,81],
 [2552.21,81.78],[2553.51,82.31],[2554.88,82.59],[2556.31,82.73]
]
export const dairyLane=[
 [2556.31,82.73],[2557.72,83.04],[2562.17,82.82],[2565.44,82.83],[2569.15,84.32],
 [2572.81,85.93],[2575.4,87.5],[2578.31,90.84],[2581.63,93.25],[2583.31,94.47],[2591.14,99.81]
]
const byte=x=>Math.round(x*255)

function stroke(sheet,corner,points,width){
 const px=([x,z])=>[(x-corner[0])*scale-.5,(z-corner[1])*scale-.5]
 const r=width*scale
 for(let j=1;j<points.length;j++){
  const [a,b]=px(points[j-1]),[c,d]=px(points[j]),u=c-a,v=d-b
  const x0=Math.max(0,Math.floor(Math.min(a,c)-r-2)),x1=Math.min(side-1,Math.ceil(Math.max(a,c)+r+2))
  const z0=Math.max(0,Math.floor(Math.min(b,d)-r-2)),z1=Math.min(side-1,Math.ceil(Math.max(b,d)+r+2))
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   const k=clamp(((x-a)*u+(z-b)*v)/Math.max(.0001,u*u+v*v),0,1)
   const dx=x-a-u*k,dz=z-b-v*k
   const value=byte(smooth(r+1.6,r-1.6,Math.sqrt(dx*dx+dz*dz)))
   const i=z*side+x
   if(value>sheet[i])sheet[i]=value
  }
 }
}

function apron(sheet,corner,road,start,end,sign,outer){
 const p={}
 for(let s=start;s<=end;s+=.125){
  road.at(s,p)
  const width=typeof outer==='function'?outer(s):outer
  const w=p.width-.574
  if(width<w)continue
  const x=(p.x-corner[0])*scale-.5,z=(p.z-corner[1])*scale-.5
  const m=width*scale
  const x0=Math.max(0,Math.floor(Math.min(x,x-sign*p.sn*m))-2)
  const x1=Math.min(side-1,Math.ceil(Math.max(x,x-sign*p.sn*m))+2)
  const y0=Math.max(0,Math.floor(Math.min(z,z+sign*p.c*m))-2)
  const y1=Math.min(side-1,Math.ceil(Math.max(z,z+sign*p.c*m))+2)
  // Project each narrow strip, including its half-texel overlap with
  // the neighbouring sample on the outside of a hairpin.
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const dx=i-x,dz=j-z
   if(Math.abs(dx*p.c+dz*p.sn)>.701)continue
   const across=sign*(dz*p.c-dx*p.sn)
   const weight=byte(smooth(m+1.44,m-1.44,across)*smooth(w*scale-1,w*scale+1,across))
   const k=j*side+i
   if(weight>sheet[k])sheet[k]=weight
  }
 }
}

function sample(sheet,corner,x,z){
 const u=(x-corner[0])*scale-.5,v=(z-corner[1])*scale-.5
 if(u<0||v<0||u>=side-1||v>=side-1)return 0
 const i=Math.floor(u),j=Math.floor(v),t=j*side+i
 const a=sheet[t]+(sheet[t+1]-sheet[t])*(u-i)
 const b=sheet[t+side]+(sheet[t+side+1]-sheet[t+side])*(u-i)
 return a+(b-a)*(v-j)
}

export function hardstanding(road){
 const paved=new Uint8Array(side*side),gravel=new Uint8Array(side*side),high=new Uint8Array(side*side)
 // Laybys in the two hotel bends. Taper the ends into the shoulder.
 for(const [a,b,w] of [[10954,10998,13.8],[10978,11033,18],[11018,11043,14.4]])
  apron(paved,hotel,road,a-3,b+3,1,s=>2.79+smooth(a-3,a+9,s)*smooth(b+3,b-10,s)*(w-2.79))
 // Access from the hairpin between the storehouse and the lodge.
 stroke(paved,hotel,[[2565.84,5.67],[2572.39,10.19],[2571.86,21.616],[2572.74,33.411],[2575.16,40.31],[2581.45,46.6],[2589.63,50.7]],3.264)
 stroke(paved,hotel,[[2588.73,50.6],[2600.77,53.79],[2610.4,55.88],[2630.64,55.34],[2652.74,52.51],[2668.57,51.25]],2.04)
 stroke(paved,hotel,[[2571.16,10.43],[2577.65,7.11],[2584.52,3.54]],3.146)
 // Both banks of the Steinwasser. Stop at the abutments so the stream
 // itself is left entirely alone. The bridge has its own concrete mesh.
 stroke(gravel,hotel,[[2572.2,29.4],[2569.4,32.53],[2566.89,37.18]],1.732)
 stroke(gravel,hotel,dairyTurn,1.719)
 stroke(gravel,hotel,dairyTurn.slice(2),2.213)
 // Bend away from the raised shop terrace, leaving a lane past its steps.
 stroke(gravel,hotel,dairyLane,1.63)
 stroke(gravel,hotel,[[2549.03,79.07],[2549.114,82.81],[2551.529,84.588],[2555.83,87.6]],1.77)
 stroke(gravel,hotel,[[2562.66,88.62],[2577.98,95.936]],2.542)
 // Passing and turning on the forecourt to the west of the tunnel.
 for(const dir of [-1,1])apron(high,summit,road,15916,16054,dir,s=>{
  const t=s-15900,full=dir>0?11.76-2.27*smooth(81,108,t):10.4
  const ramp=smooth(dir>0?46:68,dir>0?55:77,t)*smooth(151,143,t)
  return 3.12+ramp*(full-3.12)+(dir<0&&t<68?8.3*smooth(18,26,t)*smooth(63,55,t):0)
 })
 function surface(x,z){
  if(x>=hotel[0]&&x<hotel[0]+metres&&z>=hotel[1]&&z<hotel[1]+metres){
   if(sample(paved,hotel,x,z)>127.5)return 'road'
   if(sample(gravel,hotel,x,z)>127.5)return 'gravel'
  }else if(x>=summit[0]&&x<summit[0]+metres&&z>=summit[1]&&z<summit[1]+metres&&sample(high,summit,x,z)>127.5)return 'road'
  return null
 }
 function pack(data,offset){
  for(let i=0;i<side*side;i++){
   const k=offset+i*4
   data[k+1]=paved[i];data[k+2]=gravel[i];data[k+3]=high[i]
  }
 }
 return {surface,pack}
}

export const hardstandingGLSL=`
 vec2 apronCover(vec2 p,float d){
  if(d>840.)return vec2(0.);
  vec2 low=(p-vec2(${hotel.join('.0,')}.0))/256.;
  vec2 high=(p-vec2(${summit.join('.0,')}.0))/256.;
  float lod=clamp(log2(max(.01,d*.008)),0.,2.);
  if(max(abs(low.x-.5),abs(low.y-.5))<.5)return textureLod(soil,vec3(low,6.),lod).gb;
  if(max(abs(high.x-.5),abs(high.y-.5))<.5)return vec2(textureLod(soil,vec3(high,6.),lod).a,0.);
  return vec2(0.);
 }`

// Use the very same grains on the buried ends of the deck and the track.
export const trackGLSL=`
 vec3 shingle(vec2 p,float weather,out vec3 cut){
  vec3 g=texture(soil,vec3(p*.68,8.)).rgb;
  vec3 grey=mix(g,vec3(dot(g,vec3(.27,.63,.1))),.77);
  cut=texture(soil,vec3(p*.68,3.)).rgb*2.-1.;
  return grey*vec3(.918,.898,.861)*(.73+.483*weather);
 }`
