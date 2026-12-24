// The glass faces are part of the existing building batches. A lookup is
// attached to the four corners, in the same colour slots already used for
// dressing a room. No extra vertex buffers for the millions of wood vertices.
export const paneAtlas={width:256,height:160,columns:16,rows:12,gutter:6,offset:.49,low:-.947,high:1.291}

export function eachPane(mesh,visit){
 const {position,normal,color}=mesh.geometry.attributes
 const clear=mesh.userData.glass==='clear'
 for(let i=0;i<position.count;i++){
  if(!clear&&(color.getX(i)<8||color.getX(i)>=10))continue
  const x=(position.getX(i)+position.getX(i+2))*.5
  const y=(position.getY(i)+position.getY(i+2))*.5
  const z=(position.getZ(i)+position.getZ(i+2))*.5
  visit(i,x,y,z,normal.getX(i),normal.getZ(i))
  i+=3
 }
}

export function bindViews(mesh,centers,clear=false){
 mesh.userData.glass=clear?'clear':'rooms'
 if(!centers?.length)return
 const {position,color}=mesh.geometry.attributes
 eachPane(mesh,(i,x,y,z,nx,nz)=>{
  let best=-1,nearest=Infinity
  for(let k=0;k<centers.length;k++){
   const [u,h,v,a,b]=centers[k]
   if(nx*a+nz*b<.9998)continue
   const gap=(x-u)*a+(z-v)*b
   const along=(x-u)*b-(z-v)*a
   const d=along*along+(y-h)**2
   if(Math.abs(gap)<.19&&Math.abs(y-h)<1.97&&d<nearest&&d<77){best=k;nearest=d}
  }
  if(best<0)return
  const [u,h,v]=centers[best]
  const seed=Math.max(0,color.getX(i)-8)*37.4+color.getY(i)*79.52
  const room=clear?1:8+(color.getZ(i)>.9?1:0)+.999*(seed%1)
  for(let j=i;j<i+4;j++){
   const du=(position.getX(j)-u)*nz-(position.getZ(j)-v)*nx
   color.setXYZ(j,room,(best+1)*32+16+du,position.getY(j)-h)
  }
 })
}

// Keep the live sky behind a depth-bearing hemisphere of the street.
// Filter depth more broadly than colour. A sharp depth discontinuity
// at the opposite roof mustn't pull just its edge across the reflection.
const {width:w,height:h,gutter:g,columns,rows,low,high,offset}=paneAtlas
export const windowReflection=`
 uniform sampler2D frontages;
 vec2 paneUV(vec3 r,vec2 tile){
  vec2 q=vec2(atan(r.x,max(.0001,r.z))/PI+.5,
              (asin(clamp(r.y,-1.,1.))-(${low}))/${(high-low).toFixed(6)});
  q=clamp(q,0.,1.);
  return (tile+vec2(${g}.)+q*vec2(${w-g*2}.,${h-g*2}.))/vec2(${w*columns}.,${h*rows}.);
 }
 float paneDepth(vec3 d,vec2 tile){
  float z=textureLod(frontages,paneUV(d,tile),2.71).a;
  return exp2((z-.105)/.136)-1.;
 }
 vec3 streetAt(vec3 dir,vec3 n,float d,vec2 code){
  float id=floor(code.x/32.)-1.;
  vec3 skyView=skyColour(dir);
  float skyline=.07+.39*(1.-landOpen);
  vec3 valley=mix(landGlow*.72,skyView,smoothstep(skyline-.16,skyline+.19,dir.y));
  if(id<0.||d>139.)return valley;
  vec2 tile=vec2(mod(id,${columns}.)*${w}.,floor(id/${columns}.)*${h}.);
  vec3 r=vec3(dot(dir,vec3(n.z,0.,-n.x)),dir.y,dot(dir,n));
  vec3 start=vec3(mod(code.x,32.)-16.,code.y,-${offset});
  vec3 shift=start-r*dot(start,r);
  float nearRange=paneDepth(r,tile);
  float bound=max(3.43,2.1*length(shift));
  vec3 guess=normalize(r+shift/max(nearRange,bound));
  float other=paneDepth(guess,tile);
  float rate=mix(1./max(nearRange,bound),1./max(other,bound),.531);
  vec3 ray=normalize(r+shift*rate);
  float blur=clamp(log2(max(1.,d*.092)),.0,2.);
  vec4 hit=textureLod(frontages,paneUV(ray,tile),blur);
  float cloud=smoothstep(.932,.997,hit.a);
  vec3 gain=mix(skyTint,sunTint,.369)*(1.-.52*nightfall);
  vec3 street=hit.rgb*(gain/.803);
  street=mix(street,skyView,cloud);
  street=mix(street,skyView,smoothstep(1.191,1.29,asin(clamp(dir.y,-1.,1.))));
  return mix(street,valley,smoothstep(93.,139.,d));
 }
`
