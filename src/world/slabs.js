/** Blocks of a rock that splits along its layers. Cells of a 3D Voronoi
 * diagram stand in the axes of the bedding, so a corner, a boulder and the
 * two sides of a road cut the same slabs. `rim` is the exact distance in
 * metres to the nearest joint, `over` points across it, `step_` tells how much
 * further the neighbour stands out, `clean` whether it follows
 * the layers and cuts the face squarely. Eight cells suffice for this much jitter. */
export const slabShader=`
 uvec3 stir(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
 }
 void slabs(vec3 p,mat3 beds,vec3 size,vec3 n,out vec3 id,out vec3 over,out float rim,out float step_,out float clean){
  vec3 a=(p*beds)/size,c=floor(a-.5),r1=vec3(0.),r2=vec3(0.),id2=vec3(0.);float d1=99.,d2=99.;id=vec3(0.);
  for(int i=0;i<8;i++){
   vec3 o=c+vec3(i&1,(i>>1)&1,i>>2),h=vec3(stir(uvec3(ivec3(o)+32768))>>8u)/16777216.;
   vec3 r=o+.5+(h-.5)*.86-a;float k=dot(r,r);
   if(k<d1){d2=d1;r2=r1;id2=id;d1=k;r1=r;id=h;}else if(k<d2){d2=k;r2=r;id2=h;}
  }
  vec3 across=r2-r1;float far_=max(.05,length(across));
  vec3 g=across/far_/size;float full=length(g);clean=abs(g.z)/full;g=beds*g;g-=n*dot(g,n);
  float k=max(.12/size.x,length(g));over=g/k;clean*=smoothstep(.12,.6,length(g)/full);rim=(d2-d1)/(2.*far_)/k;step_=id2.x-id.x;
  // Two of five joints are healed: a hairline at most.
  clean*=mix(.12,1.,smoothstep(.34,.52,fract(id.y*3.7+id2.y*3.7+id.z+id2.z)));
 }
`
