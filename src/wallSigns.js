import * as T from 'three'
import {shader} from './graphics.js'

// Canvas artwork uses a top-left origin. The quad follows the plane of
// the plaster or timber so the lettering receives the same cast shadows.
export function wallSigns(stage,b,canvas){
 const map=new T.CanvasTexture(canvas)
 map.flipY=false;map.anisotropy=4
 const mat=shader({...stage.u,painted:{value:map}},`
   uniform sampler2D painted;
   void main(){
    vec4 ink=texture2D(painted,vUV,-.28);
    if(ink.a<max(.14,coverageCut))discard;
    vec3 n=normalize(vN);n*=dot(n,cameraPosition-vP)>0.?1.:-1.;
    vec3 rgb=lit(ink.rgb,n,shadeAt(vP,n),.87);
    gl_FragColor=vec4(fogged(rgb,vP,distance(cameraPosition,vP)),ink.a);
   }`,undefined,{alphaToCoverage:true})
 const m=b.mesh(mat,stage.scene,false)
 const bounds=m.geometry.boundingSphere
 stage.chunk(m,bounds.center,bounds.radius,378)
}
