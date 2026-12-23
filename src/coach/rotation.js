import * as T from 'three'
import {Kit,tau} from '../model.js'
import {common} from '../graphics.js'
import {cubic} from './curves.js'
import {clamp,smooth,mix} from '../route.js'

// A shutter integrates each of the ten branches across an angular interval.
// Using its exact polar limits avoids the strobing of a few duplicated rims,
// and keeps the stationary caliper and spinning hub at the correct depths.
const shutterVertex=`
  varying vec2 bounds;
  varying vec3 world,norm,point;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    world=p.xyz;
    point=position;
    norm=mat3(modelMatrix)*normal;
    bounds=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const shutterFragment=common+`
 varying vec2 bounds;
 varying vec3 world,norm,point;
 uniform float width,weight;
 uniform samplerCube panorama;
 const float period=2.*PI/5.;
 float cdf(float x,float w){return smoothstep(-w,w,x);}
 float coverage(float p,float w,float inner,float outer){
   return cdf(p-inner,w)-cdf(p-outer,w)+cdf(p+outer,w)-cdf(p+inner,w);
 }
 void main(){
    float phase=mod(atan(point.z,point.y)+.5*period,period)-.5*period;
    float w=min(1.37,max(.014,width*.83));
    vec3 n=normalize(norm);
    vec3 v=normalize(cameraPosition-world);
    if(dot(n,v)<0.)n=-n;
    float grazing=1.-sat(dot(v,n));
    float inner=max(0.,bounds.x-.076*grazing-.012);
    float outer=bounds.y+.076*grazing+.012;
    float mask=coverage(phase,w,inner,outer)+coverage(phase-period,w,inner,outer)+coverage(phase+period,w,inner,outer);
    float bright=coverage(phase,w,max(inner,outer-.023),outer)
                +coverage(phase-period,w,max(inner,outer-.023),outer)
                +coverage(phase+period,w,max(inner,outer-.023),outer);
    float alpha=sat(mask*1.12);
    float veil=smoothstep(.058,.54,width);
    alpha=mix(alpha,max(alpha,.52+.11*grazing),veil);
    if(alpha<.005)discard;
    vec3 refl=textureLod(panorama,reflect(-v,n),2.6).rgb;
    float direct=shadeAt(world,n)*(1.-shade);
    float light=max(0.,dot(n,sun));
    vec3 ink=vec3(.050,.051,.053)+vec3(.074,.071,.068)*direct*sqrt(light);
    vec3 col=ink+(.085+.09*grazing)*refl+bright*.073/max(alpha,.015);
    float gloss=pow(max(0.,dot(reflect(-v,n),sun)),10.);
    col+=.081*gloss*direct;
    gl_FragColor=vec4(col*(1.-.56*shade),alpha*weight);
 }
`
export function sweep(parent,material,s,w,r,cap){
 const bands=cubic([[42,0,30],[54,0,25.8],[64,0,21],[84,0,17.2],[104,0,18.1],[112.7,0,20.9],
    [118,1.96,22.2],[125,5.6,24.7],[145,15.4,32.2],[179,32,47.5],
    [207,45,60.9],[r-14,62+(r-254)*.45,77.4+(r-254)*.45],[r+1,69+(r-254)*.35,89+(r-254)*.35]])
 const surface=new Kit()
 const radius=v=>mix(52,r+1,v)
 const head=v=>{
   const f=clamp((radius(v)-44)/(r-44),0,1)
   return mix(cap-19,w-7.6,f*(1.85-.85*f))+7*Math.sin(Math.PI*f)
 }
 surface.patch(0,[0,0,0],64,25,(u,v)=>{
   const d=radius(v)*.001,a=u*tau
   return [s*head(v)*.001,d*Math.cos(a),d*Math.sin(a)]
 },(u,v)=>{
    const a=radius(v),[i,o]=bands(a)
    return [Math.asin(Math.max(0,i/a)),Math.asin(o/a)]
 })
 const geometry=surface.geom()
 geometry.deleteAttribute('kind');geometry.deleteAttribute('color')
 // Keep the forged mesh and rotor holes during the short-exposure part
 // of the transition. Share attributes and indices with the solid wheel.
 const source=parent.geometry,geo=new T.BufferGeometry()
 for(const [k,a] of Object.entries(source.attributes))geo.setAttribute(k,a)
 geo.setIndex(source.index)
 geo.setDrawRange(source.userData.continuous,Infinity)
 const weight={value:0},fade=new T.ShaderMaterial({
   uniforms:{...material.uniforms,weight},vertexShader:material.vertexShader,
   fragmentShader:'#define FORGING_FADE\n'+material.fragmentShader,
   side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
 })
 const spokes=new T.Mesh(geo,fade)
 spokes.name='forging transition';parent.add(spokes)
 const width={value:0}
 const mat=new T.ShaderMaterial({
   uniforms:{...material.uniforms,width,weight},vertexShader:shutterVertex,fragmentShader:shutterFragment,
   side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
 })
 const mesh=new T.Mesh(geometry,mat)
 mesh.name='spoke exposure'
 parent.add(mesh)
 return (rate,velocity)=>{
   width.value=rate
   weight.value=smooth(1.8,5.55,velocity)
   spokes.visible=velocity>1.8&&weight.value<1
   mesh.visible=weight.value>0
 }
}

