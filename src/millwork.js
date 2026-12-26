// Recover the actual dimensions of each cut timber from its screen
// derivatives. This keeps the small round-over a few millimetres wide
// on a long lintel, a shutter stile or a glazing bar.
export const woodFinish=`
 vec3 millwork(vec3 colour,vec2 uv,float d,bool painted,inout vec3 n){
  vec3 dx=dFdx(vP),dy=dFdy(vP);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  float det=du.x*dv.y-du.y*dv.x;
  vec3 U=(dx*dv.y-dy*du.y)*sign(det),V=(dy*du.x-dx*dv.x)*sign(det);
  vec2 size=vec2(length(U),length(V))/max(1e-10,abs(det));
  float near=1.-smoothstep(8.,29.,d);
  bool along=size.x>size.y;
  vec2 board=along?uv.yx:uv;
  vec3 axis=normalize((along?U:V)+vec3(1e-14));
  float run=abs(axis.y)>.701?vP.y:vP.x+vP.z;
  float section=floor(fract(dot(colour,vec3(41.8,27.7,81.4)))*6.);
  vec2 q=vec2(section/6.+.015+.137*board.x,run*.569+.17*section);
  vec3 tree=texture2D(wood,q).rgb;
  float stain=fb(vec2(vP.x+vP.z,vP.y)*vec2(7.31,1.81));
  vec2 dist=min(uv,1.-uv)*size;
  vec2 bevel=(1.-smoothstep(vec2(.0),vec2(painted?.0031:.0073),dist))*near;
  if(near>.0){
   vec3 roundEdge=normalize(U+vec3(1e-14))*bevel.x*sign(uv.x-.5)
                 +normalize(V+vec3(1e-14))*bevel.y*sign(uv.y-.5);
   n=normalize(n+roundEdge*.79);
  }
  // A pair of recessed fasteners in each broad balcony board.
  if(near>.01&&min(size.x,size.y)>.074){
   vec2 stud=(abs(uv-.5)-.5)*size+vec2(.028,.035);
   float aa=max(.0005,fwidth(length(stud)));
   float metal=1.-smoothstep(.002,.004+aa,length(stud));
   colour=mix(colour,vec3(.209,.182,.146),metal*near*(1.-smoothstep(.003,.018,aa)));
  }
  float ash=smoothstep(.367,.711,stain);
  if(painted){
   float worn=max(bevel.x,bevel.y)*.57+.26*ash;
   worn*=smoothstep(.206,.539,tree.g);
   colour=mix(colour,vec3(.512,.381,.269),worn);
   return colour*(.873+.383*tree.g+.034*ash);
  }
  colour=mix(colour,vec3(dot(colour,vec3(.3,.55,.15)))*vec3(1.05,1.,.93),.23+.28*ash);
  return colour*(.471+1.726*tree+.119*stain);
 }
`
