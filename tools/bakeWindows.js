// Bake against the actual game scene. Sky pixels and the depth of solid
// objects are kept separate so the weather and the viewpoint can change.
import * as T from 'three'
import {paneAtlas,eachPane} from '../src/windowViews.js'

export function frontages(stage){
 const {scene,road}=stage
 const roadSamples=[]
 for(let s=0;s<road.end;s+=6)roadSamples.push(road.at(s))
 let panes=0
 const groups=[]
 for(const m of scene.children){
  if(!m.userData.glass)continue
  const clear=m.userData.glass==='clear'
  eachPane(m,(_,x,y,z,nx,nz)=>{
   panes++
   let cost=Infinity,at=0
   for(const p of roadSamples){
    const dx=p.x-x,dz=p.z-z
    const d=dx*dx+dz*dz+(p.y+1.47-y)**2
    const dot=dx*nx+dz*nz
    const distance=Math.sqrt(d)/(dot<=0?.217:.45+.55*dot/Math.sqrt(d))
    if(distance<cost){at=p.s;cost=distance}
   }
   // The hotel terrace and the dairy are reached on secondary roads.
   // Their ground-floor openings merit the same detail as the main village.
   if(x>2480&&x<2660&&z>-76&&z<156)cost=Math.min(cost,clear?4:12)
   if(x>-2553&&x<-2520&&z>-810&&z<-783)cost=Math.min(cost,12)
   if(x>3860&&x<4160&&z>32&&z<334)cost=Math.min(cost,17)
   let found=null,dist=Infinity
   for(const g of groups){
    if(nx*g.nx+nz*g.nz<.99996)continue
    const across=(x-g.x)*nz-(z-g.z)*nx
    const forward=(x-g.x)*nx+(z-g.z)*nz
    const d=across*across+4*(y-g.y)**2
    if(Math.abs(forward)<.141&&Math.abs(across)<6.13&&Math.abs(y-g.y)<1.827&&d<dist){found=g;dist=d}
   }
   if(!found){
    found={x,y,z,nx,nz,n:0,at,cost,sills:[]}
    groups.push(found)
   }
   if(cost<found.cost){found.cost=cost;found.at=at}
   found.sills.push(y)
   const t=1/(++found.n)
   found.x+=(x-found.x)*t;found.y+=(y-found.y)*t;found.z+=(z-found.z)*t
  })
 }
 // Set the lens on a real row of panes. Averaging over floors can
 // place a capture directly inside a balcony slab or a projecting roof.
 for(const g of groups)g.y=g.sills.sort((a,b)=>a-b)[g.n>>1]
 const score=g=>g.cost/(1+Math.min(11,g.n)*.057)
 groups.sort((a,b)=>score(a)-score(b))
 const places=groups.slice(0,paneAtlas.columns*paneAtlas.rows)
 const coverage={panes,groups:groups.length,tiles:places.length,near:places.reduce((n,g)=>n+g.n,0)}
 places.sort((a,b)=>a.at-b.at)
 return {places,coverage}
}

export async function bakeWindows(game){
 const {stage,game:play}=game,{scene,renderer}=stage
 const {places,coverage}=frontages(stage)
 game.freeze=true
 stage.fit.hold=true
 stage.economy(0)
 Object.defineProperty(play.day,'auto',{get:()=>false,set(){},configurable:true})
 play.garage.light=play.moodNow='morning'
 await stage.mood('morning')
 const {width:w,height:h,columns:n,rows:m,gutter,offset,low,high}=paneAtlas
 const canvas=document.createElement('canvas'),out=canvas.getContext('2d')
 canvas.width=w*n
 canvas.height=h*m
 const cube=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType,depthTexture:new T.CubeDepthTexture(192)})
 const probe=new T.CubeCamera(.11,12800,cube)
 probe.layers.set(2)
 const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false})
 const pole=new T.Vector2()
 const sheet=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{image:{value:cube.texture},depth:{value:cube.depthTexture},pole:{value:pole}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform samplerCube image;
   uniform highp samplerCube depth;
   uniform vec2 pole;
   void main(){
    vec2 uv=(gl_FragCoord.xy-${gutter}.)/vec2(${w-gutter*2}.,${h-gutter*2}.);
    float a=3.14159265*(uv.x-.5),h=mix(${low},${high},uv.y);
    vec2 f=pole*cos(a)+vec2(pole.y,-pole.x)*sin(a);
    vec3 r=vec3(f.x*cos(h),sin(h),f.y*cos(h));
    float z=textureLod(depth,r,0.).x;
    vec3 axis=abs(r);
    float d=.11/max(1e-6,1.-z*(1.-.11/12800.))/max(axis.x,max(axis.y,axis.z));
    float range=z>=1.?1.:min(.933,log2(d+1.)*.136+.105);
    gl_FragColor=vec4(textureCube(image,r).rgb*.803,range);
   }`
 }))
 const bytes=new Uint8Array(w*h*4)
 const camera=new T.Camera()
 sheet.frustumCulled=false
 let last=-1000
 for(const [i,{at,x,y,z,nx,nz}] of places.entries()){
  if(Math.abs(at-last)>16){
   game.jump(at,1,0);game.frame(.016)
   await stage.ortho.ready()
   for(let j=0;j<5;j++)game.frame(.016)
   last=at
  }
  pole.set(nx,nz)
  probe.position.set(x+nx*offset,y,z+nz*offset)
  stage.u.airLocal.value=1
  probe.update(renderer,scene)
  stage.u.airLocal.value=0
  renderer.setRenderTarget(target);renderer.render(sheet,camera)
  renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
  renderer.setRenderTarget(null)
  const image=new ImageData(new Uint8ClampedArray(bytes.buffer),w,h)
  out.putImageData(image,w*(i%n),h*Math.floor(i/n))
  if(!bytes.some((v,i)=>i%4===3&&v>0&&v<249))throw Error('Missing reflection at '+at)
 }
 const centers=places.map(({x,y,z,nx,nz})=>[x,y,z,nx,nz].map(x=>+x.toFixed(5)))
 return {coverage,centers,image:canvas.toDataURL('image/webp',.925),error:renderer.getContext().getError()}
}
