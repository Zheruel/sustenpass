import * as T from 'three'

// The skin of the cabin, drawn once at the start on the graphics chip: four
// tiles that repeat without a seam. Red and green are the slope of the surface,
// blue its height, alpha what else the material needs. Distances in tiles.
const SIZE=512
/** Centimetres that a tile covers: leather, suede, knit, carpet. */
export const TILE=[5.2,7,1.6,4]
const fragment=`
precision highp float;
uniform int layer;
varying vec2 at;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float value(vec2 p,vec2 n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(mod(i,n)),hash(mod(i+vec2(1,0),n)),f.x),mix(hash(mod(i+vec2(0,1),n)),hash(mod(i+1.,n)),f.x),f.y);}
float clouds(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*value(p*n+float(i)*7.,vec2(n));n*=2.;a*=.5;}return s/.9375;}
// Distance to the border between cells, and a number for the cell.
vec3 cells(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,n);vec2 r=g+.12+.76*vec2(hash(c),hash(c+57.))-f;float d=dot(r,r);
  if(d<a){b=a;a=d;id=hash(c+13.);}else if(d<b)b=d;}
 return vec3(sqrt(b)-sqrt(a),id,sqrt(a));}
float height(vec2 p){
 if(layer==0){
  // Pebbles of a millimetre and a half, smaller ones between, long creases.
  vec2 q=p+.012*vec2(clouds(p,5.),clouds(p+.5,5.));
  vec3 big=cells(q,31.),small=cells(q+.31,67.),fold=cells(p+.05*vec2(clouds(p,3.),clouds(p+.37,3.)),5.);
  float h=smoothstep(.0,.34,big.x)*(.72+.28*big.y)*.70+smoothstep(0.,.5,small.x)*.16;
  float crease=1.-smoothstep(.0,.075,fold.x);
  return h*(1.-.22*crease)-.07*crease+.30*clouds(p,7.);
 }
 if(layer==1){
  // Tufts of microfibre that lie together, and single fibres.
  vec2 lean=vec2(clouds(p,4.),clouds(p+.43,4.))-.5;
  return .46*clouds(p+lean*.10,17.)+.32*clouds(p+lean*.05+.3,41.)+.32*value(p*vec2(128.,150.)+lean*9.,vec2(128.,150.));
 }
 if(layer==2){
  // Interlocking loops, sixteen to a tile.
  vec2 q=p*vec2(16.,20.);q.x+=.5*step(1.,mod(q.y,2.));vec2 f=fract(q)-.5;
  float loop_=1.-smoothstep(.16,.52,length(f*vec2(1.,.82)+vec2(0.,.16*cos(f.x*6.28))));
  return loop_+.18*value(p*vec2(128.,128.),vec2(128.));
 }
 vec3 tuft=cells(p,26.);return (1.-smoothstep(.1,.75,tuft.z))*(.6+.4*tuft.y)+.35*value(p*150.,vec2(150.));
}
void main(){
 vec2 p=at;float e=1./${SIZE}.,h=height(p);
 vec2 slope=vec2(height(p+vec2(e,0.))-h,height(p+vec2(0.,e))-h)*(layer==0?7.:layer==1?5.:layer==2?2.6:3.);
 float more=layer==0?cells(p,67.).y:layer==1?clouds(p,6.):layer==2?hash(floor(p*vec2(16.,20.))):cells(p,26.).y;
 gl_FragColor=vec4(.5-.5*clamp(slope,-1.,1.),clamp(h,0.,1.),more);
}`
export function grainMap(renderer){
 const target=new T.WebGLArrayRenderTarget(SIZE,SIZE,TILE.length,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:4})
 const material=new T.ShaderMaterial({uniforms:{layer:{value:0}},vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment,depthTest:false,depthWrite:false})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material),camera=new T.Camera(),before=renderer.getRenderTarget()
 plane.frustumCulled=false
 for(let i=0;i<TILE.length;i++){material.uniforms.layer.value=i;target.texture.generateMipmaps=i===TILE.length-1;renderer.setRenderTarget(target,i);renderer.render(plane,camera)}
 renderer.setRenderTarget(before);material.dispose();plane.geometry.dispose()
 return target.texture
}
