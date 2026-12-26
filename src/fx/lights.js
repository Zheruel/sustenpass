import * as T from 'three'

/** Light on the road around a car: white in front, red behind. Lies in the
 * car's own frame, so it follows gradient and banking. */
let sheet
export function spill(stage,brake,backing){
 if(!sheet){
  const p=[],q=[],ix=[]
  for(const [z0,z1,w,kind] of [[-2.2,-24,3.3,0],[2.1,6.2,2.0,1]])for(let i=0;i<8;i++){
   const n=p.length/3
   for(const [x,f] of [[-1,i/8],[1,i/8],[-1,(i+1)/8],[1,(i+1)/8]]){p.push(x*w*(kind?1:.5+.75*f),.045+(kind?0:f*.05),z0+(z1-z0)*f);q.push(x,f+2*kind)}
   ix.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  sheet=new T.BufferGeometry();sheet.setAttribute('position',new T.Float32BufferAttribute(p,3));sheet.setAttribute('uv',new T.Float32BufferAttribute(q,2));sheet.setIndex(ix)
 }
 const mesh=new T.Mesh(sheet,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
  uniforms:{shade:stage.u.shade,brake,backing,front:{value:1}},
  vertexShader:`varying vec2 q;varying float far;void main(){q=uv;vec4 p=viewMatrix*modelMatrix*vec4(position,1.);far=length(p.xyz);gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float shade,brake,backing,front;varying vec2 q;varying float far;
  void main(){
   float dark=shade*.8;vec3 c;
   if(q.y>1.5){
    float f=q.y-2.,s=1.-q.x*q.x;
    float bounce=(1.-f)*(1.-f)*smoothstep(0.,.30,f)*s*s;
    float cones=exp(-7.*pow(abs(abs(q.x)-.27),2.));
    c=(vec3(.097,.004,.002)*brake*(1.-f)+vec3(.142,.153,.161)*backing*cones)*bounce;
   }
   else{float s=q.x*q.x;c=vec3(.17,.18,.20)*front*smoothstep(0.,.16,q.y)*pow(1.-q.y,1.4)*(1.-s)*(1.-s*.5);}
   gl_FragColor=vec4(c*dark*smoothstep(420.,200.,far),1.);
  }`}))
 mesh.renderOrder=1
 return mesh
}
