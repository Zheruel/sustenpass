import * as T from 'three'
import {Kit,tau} from '../model.js'
import {common} from '../graphics.js'
import {spokeProfile,spokeDepth} from './forging.js'
import {smooth} from '../route.js'

// A shutter integrates each of the ten branches across an angular interval.
// Using its exact polar limits avoids the strobing of a few duplicated rims,
// and keeps the stationary caliper and spinning hub at the correct depths.
const shutterVertex=`
  varying vec2 bounds;
  varying vec3 world,norm,point;
  varying float thickness;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    world=p.xyz;
    point=position;
    norm=mat3(modelMatrix)*normal;
    vec3 eye=(cameraPosition-world)*mat3(modelMatrix);
    vec2 tangent=normalize(vec2(-position.z,position.y));
    // The projected depth of a branch varies around the circle in a
    // three-quarter view. It is smallest along a sightline through the hub.
    thickness=.013*abs(dot(tangent,eye.yz))/(max(.15,abs(eye.x))*length(position.yz));
    bounds=uv;
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
  }
`
const shutterFragment=common+`
 varying vec2 bounds;
 varying vec3 world,norm,point;
 varying float thickness;
 uniform float width,weight,exposureSeconds;
 uniform vec3 rim;
 uniform samplerCube panorama;
 const float period=2.*PI/5.;
 // Signed angular area from the centre of one pair of spokes. Count
 // complete pitches before evaluating the two edges of the last pair.
 float area(float a,float i,float o){
   float count=floor(a/period+.5);
   float phase=a-count*period;
   return 2.*count*(o-i)+sign(phase)*clamp(abs(phase)-i,0.,o-i);
 }
 float swept(float a,float w,float i,float o){
   return (area(a+w,i,o)-area(a-w,i,o))/(2.*w);
 }
 void main(){
    float phase=atan(point.z,point.y);
    // Differentiate the local position to avoid a seam at +/- pi.
    vec2 tangent=vec2(-point.z,point.y)/dot(point.yz,point.yz);
    float footprint=length(vec2(dot(tangent,dFdx(point.yz)),dot(tangent,dFdy(point.yz))));
    float w=max(.5*width*exposureSeconds,max(.002,.5*footprint));
    vec3 n=normalize(norm);
    vec3 v=normalize(cameraPosition-world);
    if(dot(n,v)<0.)n=-n;
    float grazing=1.-sat(dot(v,n));
    float inner=max(0.,bounds.x-thickness-.004);
    float outer=min(.5*period,bounds.y+thickness+.004);
    float alpha=swept(phase,w,inner,outer);
    if(alpha<.005)discard;
    float chamfer=min(.0022/length(point.yz),outer-inner);
    float bright=swept(phase,w,outer-chamfer,outer);
    vec3 ray=reflect(-v,n);
    vec3 refl=textureLod(panorama,ray,3.2).rgb;
    refl=mix(vec3(dot(refl,vec3(.3,.6,.1))),refl,.35);
    float direct=shadeAt(world+n*.024,n)*(1.-shade);
    float light=sqrt(max(0.,dot(n,sun)));
    vec3 tint=sqrt(rim);
    vec3 ambient=skyLight(vec3(.44,.48,.52))*(.8+.28*n.y);
    vec3 diffuse=sumLight(ambient,sunTint*vec3(1.,.898,.704)*light*direct);
    vec3 col=tint*(.32*diffuse+.176+refl*(.43+.19*grazing));
    col+=refl*(.065+.066*grazing)+skyLight(vec3(.038))*bright/max(alpha,.015);
    col+=.126*pow(max(0.,dot(ray,sun)),24.)*direct;
    gl_FragColor=vec4(col*(1.-.56*shade)*mix(1.,exposure,.61),sat(alpha)*weight);
 }
`
export function sweep(parent,material,s,w,r,cap){
 const bands=spokeProfile(r).filter(([a],i)=>a>=50&&(a>=118||i%3===0))
 const surface=new Kit(),steps=bands.length-1
 surface.patch(0,[0,0,0],64,steps,(u,v)=>{
   const [radius]=bands[Math.round(v*steps)],d=radius*.001,a=u*tau
   return [s*spokeDepth(radius,r,w,cap)*.001,d*Math.cos(a),d*Math.sin(a)]
 },(u,v)=>{
    const [a,i,o]=bands[Math.round(v*steps)]
    return [Math.asin(i/a),Math.asin(o/a)]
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

