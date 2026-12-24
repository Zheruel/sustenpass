import {hash} from '../margin.js'
import {mix,smooth} from '../route.js'

// Entrances in the masonry cuts. The initial headings and widths follow
// paths.json. Run is along the road per metre into the bank. Flare the
// turn into the two wing walls before joining the undisturbed track.
export const approaches=[
 // road station, side, half-width, offset, run, grade
 [2020,-1,1.5,0,.61,.082],
 [2807,-1,1,-.04,-.11,.018],
 [5774,-1,1,.62,-1.03,-.23],
 [6912,1,1,.66,-.63,.196],
 [7442,-1,1,.01,.078,.062]
]

// Adjust the existing survey, shared by tyres, vegetation, mirrors and
// every terrain LOD. A decal over the old hump would leave it drivable.
export function fitApproaches(road,x,z,size,points,uv,normals,faces){
 if(size>768)return
 const p={}
 let changed=false
 for(const [s,side,width,shift,run,grade] of approaches){
   const centre=road.position(s,side*(road.val(s,7)+.5))
   if(centre.x<x-13||centre.x>x+size+13||centre.z<z-13||centre.z>z+size+13)continue
   const span=Math.hypot(1,run)
   for(let j=0,i=0;j<points.length;j+=3,i+=2){
     const u=points[j],v=points[j+2]
     if(Math.abs(u-centre.x)>13||Math.abs(v-centre.z)>13)continue
     road.locate(u,v,s,p)
     const e=side*p.lateral-p.width
     if(e<-.5||e>8.5)continue
     const lateral=(p.s-s-shift-e*run)/span
     const widthAt=width+.576*(1-smooth(.22,3.8,e))
     const distance=Math.abs(lateral)-widthAt
     const fade=smooth(2.34,-.03,distance)*smooth(7.7,3.7,e)
     const strength=smooth(2.6,.96,distance)*smooth(8.4,4.7,e)*smooth(-.29,.43,e)
     if(!strength)continue
     const top=p.y+p.bank*p.lateral-.048+grade*Math.max(0,e-.43)
     // Keep the new grade below the blacktop at the lip of the road.
     const y=top-.029*smooth(.0,.82,Math.abs(lateral))-.016*smooth(.71,1.44,Math.abs(lateral))
     points[j+1]=mix(points[j+1],y,strength)
     changed=true
     if(uv){
       uv[i]=-fade
       uv[i+1]=lateral/widthAt
     }
   }
 }
 if(!changed||!uv||!normals)return
 // Only recompute normals touched by grading. The distant surface keeps
 // the fine survey normals supplied with the tile.
 const sums=new Float32Array(points.length)
 for(let i=0;i<faces.length;i+=3){
   const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
   if(uv[faces[i]*2]>=0&&uv[faces[i+1]*2]>=0&&uv[faces[i+2]*2]>=0)continue
   const x1=points[b]-points[a],y1=points[b+1]-points[a+1],z1=points[b+2]-points[a+2]
   const x2=points[c]-points[a],y2=points[c+1]-points[a+1],z2=points[c+2]-points[a+2]
   const nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2
   for(const k of [a,b,c]){sums[k]+=nx;sums[k+1]+=ny;sums[k+2]+=nz}
 }
 for(let i=0,j=0;i<uv.length;i+=2,j+=3)if(uv[i]<0){
   const length=Math.hypot(sums[j],sums[j+1],sums[j+2])
   if(!length)continue
   const f=Math.sign(sums[j+1])*127/length
   for(let k=0;k<3;k++)normals[j+k]=Math.round(mix(normals[j+k],f*sums[j+k],-uv[i]))
 }
}

// Larger chips collect in small fans away from the two tyre paths.
// Sample the visible triangles at each corner so the downhill end of a
// chip cannot float on a steep approach.
export function looseGravel(batch,world,approach){
 const {road}=world
 const [s,side,width,shift,run]=approach,span=Math.hypot(run,1)
 let seed=s*17
 const next=()=>hash(seed+=33)
 const uv=[[0,6],[1,6],[.51,6.122]]
 for(let j=0;j<68;j++){
   const e=.334+5.73*next()**1.41
   const x=(next()>.54?.77+.53*next():.27*next())*(next()>.5?-1:1)
   const f=width+.576*(1-smooth(.22,3.8,e))
   const t=s+shift+e*run+x*f*span
   const p=road.position(t,side*(road.val(t,7)+e))
   for(let i=0;i<9;i++){
     const radius=.005+.044*next()**3
     const a=next()*6.283,r=next()**.7*.197
     const X=p.x+r*Math.cos(a),Z=p.z+r*Math.sin(a)
     const tone=.193+.266*next(),value=[tone,tone*.973,tone*(.838+.216*next())]
     const top=[X,world.height(X,Z)+radius*(.37+.66*next()),Z]
     const point=angle=>{
       const u=X+radius*Math.cos(angle)*1.21,v=Z+radius*Math.sin(angle)*.86
       return [u,world.height(u,v)-.003,v]
     }
     let b=point(a)
     for(let k=1;k<=5;k++){
       const c=point(a+2*Math.PI*k/5)
       batch.tri(b,c,top,value,uv);b=c
     }
   }
 }
}

export const trackSurface=`
 if(d<145.&&vUV.x<-.001){
   vec4 grit=soilH(GRAVEL,g*.68),chips=soilH(STONY,g*.285);
   float change=nz(g*.74)*.61+nz(g*3.1)*.39+.21*(grit.a-.48)+.22*(chips.a-.44);
   float crossfall=abs(vUV.y+.088*(change-.5));
   float inner=1.-smoothstep(.069,.281,abs(crossfall-.53));
   float border=crossfall+.19*(chips.a-.5)+.37*(change-.5);
   float strength=-vUV.x*(1.-smoothstep(.87,1.3,border))*(1.-smoothstep(66.,145.,d));
   vec3 gn=soilAt(GRAVELN,g*.68)*2.-1.;
   float clay=soilAt(EARTH,g*1.04).g;
   vec3 surface=mix(chips.rgb,grit.rgb,smoothstep(.22,.91,.26+.61*inner+.81*(change-.48)));
   surface=mix(surface,vec3(dot(surface,LUM)),.75);
   surface=clamp(.341+(surface-.364)*1.41+.218*(clay-.47),.076,.742);
   surface*=vec3(1.11,1.055,.964)*(.83+.237*change)*(1.-.154*inner);
   float moss=(1.-inner)*smoothstep(.46,.79,change+.21*border+.44*(clay-.5));
   surface=mix(surface,vec3(.203,.253,.107)*(.54+grit.g),.82*moss);
   base=mix(base,surface,strength);
   bump=normalize(mix(bump,n+vec3(gn.x,.0,-gn.y)*(1.43-.55*inner),strength));
 }
`
