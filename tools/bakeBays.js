// Offline lighting for the stationary cars. This module runs in the actual
// game through the development server. Run node tools/bays.mjs after changing
// the parking list or nearby structures.
import * as T from 'three'

export async function bakeBays(game,places){
 const {stage,game:play}=game,{scene,renderer}=stage
 game.freeze=true
 stage.fit.hold=true
 stage.economy(0)
 Object.defineProperty(play.day,'auto',{get:()=>false,set(){},configurable:true})
 play.garage.light=play.moodNow='morning'
 await stage.mood('morning')
 const w=384,h=192,n=4,m=6
 const canvas=document.createElement('canvas'),out=canvas.getContext('2d')
 canvas.width=w*n
 canvas.height=h*m
 if(places.length>n*m)throw Error('Increase the parking atlas size')
 const cube=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType,depthTexture:new T.CubeDepthTexture(192)})
 const probe=new T.CubeCamera(.23,12800,cube)
 probe.layers.set(2)
 const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false})
 const sheet=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{image:{value:cube.texture},depth:{value:cube.depthTexture}},
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
    uniform samplerCube image;
    uniform highp samplerCube depth;
    void main(){
      // Gutters continue across the azimuth seam, including at the mip
      // levels used on satin trim. Keep the first row at negative elevation.
      vec2 angle=((gl_FragCoord.xy-8.)/vec2(368.,176.)-.5)*vec2(6.2831853,3.14159265);
      vec3 r=vec3(cos(angle.x)*cos(angle.y),sin(angle.y),sin(angle.x)*cos(angle.y));
      float z=textureLod(depth,r,0.).x;
      vec3 a=abs(r);
      float d=.23/max(1e-6,1.-z*(1.-.23/12800.))/max(a.x,max(a.y,a.z));
      float range=z>=1.?1.:min(.933,log2(d+1.)*.102+.14);
      gl_FragColor=vec4(textureCube(image,r).rgb*.777,range);
    }`
 }))
 const bytes=new Uint8Array(w*h*4)
 const camera=new T.Camera()
 sheet.frustumCulled=false
 for(const [i,[,s,,x,,z]] of places.entries()){
   game.jump(s,1,0)
   game.frame(.016)
   await stage.ortho.ready()
   for(let j=0;j<4;j++)game.frame(.016)
   const cars=scene.children.filter(m=>m.isMesh&&Math.abs(m.position.x-x)<.005&&Math.abs(m.position.z-z)<.005)
   if(cars.length!==2)throw Error('Expected two car LODs at '+s)
   const shown=cars.map(m=>m.visible)
   for(const c of cars)c.visible=false
   probe.position.copy(cars[0].position)
   probe.position.y+=1.09
   stage.u.airLocal.value=1
   probe.update(renderer,scene)
   stage.u.airLocal.value=0
   cars.forEach((c,j)=>c.visible=shown[j])
   renderer.setRenderTarget(target)
   renderer.render(sheet,camera)
   renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
   renderer.setRenderTarget(null)
   const image=new ImageData(new Uint8ClampedArray(bytes.buffer),w,h)
   out.putImageData(image,w*(i%n),h*Math.floor(i/n))
   if(!bytes.some((v,i)=>i%4===3&&v===255)||!bytes.some((v,i)=>i%4===3&&v>0&&v<130))
     throw Error('Missing sky or ground at '+s)
 }
 return canvas.toDataURL('image/webp',.94)
}
