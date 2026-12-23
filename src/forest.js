import {nursery,coat,KINDS,BROAD} from './boughs.js'
import * as T from 'three'
import {common,rand,vec} from './graphics.js'
import {wind} from './world/wind.js'
import {tone} from './world/tone.js'

// Trees further away are pictures of the same trees, taken from four sides
// with their normals and how open every spot is. Two pictures blend, so
// nothing jumps when the car goes round a tree; far off, where nothing turns fast,
// one picture does nearly everywhere.
const vert=common+wind+coat+`
  attribute vec4 origin;
  attribute vec4 form;
  attribute vec2 mixins;
  varying vec2 vUV;
  varying vec4 vPair;
  varying vec3 vColour,vP,vAcross,vTo;
  varying float height,depth,broad;
  void main(){
    vec2 delta=cameraPosition.xz-origin.xz;
    depth=length(delta);
    float h=origin.w,w=form.x,species=form.y,seed=mixins.x,plane=position.z;
    vec2 offset;broad=step(${BROAD-.5},species);vAcross=vTo=vec3(0.);vPair=vec4(0.);
    #if defined(NEARBY)
      w*=1.35;h*=broad>.5?1.156:1.035;
      float slice=mod(plane,3.)-1.;
      vec2 q=vec2(position.x,slice*.584);
      if(plane>2.5)q=vec2(q.y,-q.x);
      float az=form.z;
      offset=mat2(cos(az),sin(az),-sin(az),cos(az))*q*w;
      vUV=vec2((uv.x*.996+.002+plane)/6.,(uv.y*.997+.0015+species)/${KINDS}.);
      depth=28.;
    #else
      if(mixins.y<0.)depth=max(depth,69.);
      if(depth<40.||depth>1300.){gl_Position=vec4(3.,3.,3.,1.);return;}
      w*=1.32;h*=1.03;
      // Far off a stand closes: trees grow a little wider together.
      w*=1.+smoothstep(110.,420.,depth)*(.1+.24*seed);
      vec2 to=delta/length(delta),right=vec2(to.y,-to.x);vAcross=vec3(right.x,0.,right.y);vTo=vec3(to.x,0.,to.y);
      offset=right*position.x*w;
      float ca=cos(form.z),sa=sin(form.z),a=atan(ca*to.x+sa*to.y,ca*to.y-sa*to.x)/1.5707963+4.,k=floor(a),soft=mix(.2,.03,smoothstep(120.,260.,depth)),f=smoothstep(.5-soft,.5+soft,a-k);
      vUV=vec2((uv.x*.988+.006+species)/${KINDS}.,uv.y*.994+.003);
      vPair=vec4(mod(k,4.),mod(k+1.,4.),f,0.);
    #endif
    height=position.y;
    vP=origin.xyz+vec3(offset.x,-abs(mixins.y)+position.y*(h+abs(mixins.y)),offset.y);
    vec3 air=breeze(origin.xz,t);
    vP.xz+=air.xy*(.11+.012*h)*position.y*position.y*(broad>.5?1.35:.8);
    vP.z+=h*position.y*form.w;
    float phase=dot(origin.xz,vec2(.53,.252));
    vColour=coat(fract(phase*.37),fract(phase*1.91),broad>.5?2.:step(5.5,species));
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`
const frag=`
  varying vec2 vUV;
  varying vec4 vPair;
  varying vec3 vColour,vP,vAcross,vTo;
  varying float height,depth,broad;
  uniform sampler2D crown,forest,forestN;
  void main(){
    #ifdef OCCLUSION
      if(texture2D(crown,vUV).a<.34)discard;
      gl_FragColor=vec4(1.);
    #else
      vec2 ua=vec2(vUV.x,(vUV.y+vPair.x)*.25),ub=vec2(vUV.x,(vUV.y+vPair.y)*.25),dx=dFdx(vUV)*vec2(1.,.25),dy=dFdy(vUV)*vec2(1.,.25);
      float f=vPair.z;vec4 c=vec4(0.);vec3 m=vec3(0.);
      if(f<.99){vec4 q=textureGrad(forest,ua,dx*.7,dy*.7);c+=vec4(q.rgb*q.a,q.a)*(1.-f);m+=textureGrad(forestN,ua,dx,dy).rgb*(1.-f);}
      if(f>.01){vec4 q=textureGrad(forest,ub,dx*.7,dy*.7);c+=vec4(q.rgb*q.a,q.a)*f;m+=textureGrad(forestN,ub,dx,dy).rgb*f;}
      float lod=smoothstep(40.,66.,depth)*(1.-smoothstep(900.,1290.,depth));
      vec2 px=vUV*vec2(3072.,512.);float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));
      float a=c.a*(1.+.16*level)*lod;
      if(a<.14)discard;
      float solid=sat((a-.36)/max(fwidth(a),.16)+.5);if(solid<.03)discard;
      vec3 base=c.rgb/max(c.a,.01)*(1./1.8)*vColour,to=normalize(cameraPosition-vP);
      vec2 q=m.xy*2.-1.;vec3 n=normalize(vAcross*q.x+vec3(0.,1.,0.)*q.y+vTo*sqrt(max(.03,1.-dot(q,q))));
      vec3 field=daylight(vP);
      float sunny=max(field.g,texture2D(relief,(vP.xz+vec2(10000.,7000.))/vec2(20000.,16000.)).g*(peakLight(vP.y)-1.)*step(.3,nightfall));
      // Neighbours shade the lower part of a crown.
      float open=m.z,foot=smoothstep(-.05,.75,height+.2*(open-.5)),distant=smoothstep(92.,431.,depth);
      float vis=sunny*mix(1.,mix(.22,1.,foot),.5+.5*distant);
      if(depth<190.)vis*=mix(shadeAt(vP,vec3(0.,1.,0.))/max(.05,smoothstep(.04,.96,field.g)),1.,smoothstep(120.,190.,depth));
      // What lies deep in the crown sees the sun only from its open side.
      float side=dot(normalize(vAcross*q.x+vTo*.35+vec3(0.,.5,0.)),sun);vis*=sat(open*(broad>.5?1.5:1.15)+.35*side-.04);
      float nl=dot(n,sun),front=sat(nl*.82+.18),through=sat(-nl*.8+.28)*(broad>.5?.7:.25)*(.7+.9*pow(max(0.,-dot(to,sun)),3.));
      vec3 col=base*sumLight(skyTone(n.y)*field.b*pow(open*mix(.5,1.,foot),.5),sunTone()*vis*sqrt(vec3(front)+vec3(1.02,1.06,.42)*through));
      gl_FragColor=vec4(fogged(col,vP,length(cameraPosition-vP)),solid);
    #endif
  }`
function treeGeometry(data,near){
 const i=[],v=[],uv=[]
 const n=near?6:1
 for(let k=0;k<n;k++){
   let x=k*4
   v.push(-1,0,k,1,0,k,-1,1,k,1,1,k)
   uv.push(0,1,1,1,0,0,1,0)
   i.push(x,x+1,x+2,x+2,x+1,x+3)
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(i)
 g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(data.o),4))
 g.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(data.f),4))
 g.setAttribute('mixins',new T.InstancedBufferAttribute(new Float32Array(data.m),2))
 g.instanceCount=data.o.length/4
 g.boundingSphere=data.sphere
 return g
}
export function growForest(stage,data){
 const canopyMat=(near,shadow)=>new T.ShaderMaterial({
  uniforms:stage.u,
  defines:{...near?{NEARBY:1}:{},...shadow?{OCCLUSION:1}:{}},
  vertexShader:vert,fragmentShader:common+tone+frag,side:T.DoubleSide,alphaToCoverage:!shadow,colorWrite:!shadow
 })
 const rng=rand(933),trees=new Float32Array(data.forest),cells=new Map()
 const farMat=canopyMat(false,false),shadowMat=canopyMat(true,true)
 const trees3D=nursery(stage,data)
 const cellSize=144
 for(let i=0;i<trees.length;i+=8){
   const x=trees[i],y=trees[i+1],z=trees[i+2],h=trees[i+3],w=trees[i+4],broad=trees[i+5],dist=trees[i+6],grade=trees[i+7]
   const key=Math.floor(x/cellSize)*200+Math.floor(z/cellSize)
   let item=cells.get(key)
   if(!item){item={o:[],f:[],m:[],box:new T.Box3(),near:false};cells.set(key,item)}
   const seed=rng(),tall=h>7
   // Old and full, dense, slim, half bare; young ones where they are small;
   // larches near the tree line. Broadleaves: maple, ash, birch, alder bush.
   const k=broad?(h<6.5?11:seed<.4?8:seed<.72?9:10):y>1480&&seed<.2?(h>12?6:7):!tall?(seed<.6?4:5):seed<.46?0:seed<.68?1:seed<.9-.12*(y>1600)?2:3
   item.o.push(x,y,z,h)
   // A tree in a field shows its trunk: taller than wide.
   const width=k>7&&k<11?Math.min(w*1.12,h*.41):w*(broad?1.12:1.02),az=rng()*Math.PI*2,tilt=(rng()-.5)*.052
   const root=Math.min(2.3,.118+grade*.39+dist*.0017)
   item.f.push(width,k,az,tilt)
   item.m.push(rng(),dist<105?root:-root)
   if(dist<105)trees3D.add(x,y,z,h,width,k,az,tilt)
   item.near ||=dist<147
   item.box.expandByPoint(vec(x,y+h*.5,z))
 }
 trees3D.finish()
 for(const cell of cells.values()){
   cell.sphere=cell.box.getBoundingSphere(new T.Sphere())
   cell.sphere.radius+=24
   for(const near of cell.near?[true,false]:[false]){
    const g=treeGeometry(cell,near)
    if(!near){
      const m=new T.Mesh(g,farMat)
      m.renderOrder=4
      stage.scene.add(m)
      stage.chunk(m,cell.sphere.center,cell.sphere.radius,1310)
    }
    if(near){
      const shadow=new T.Mesh(g,shadowMat)
      shadow.layers.set(1)
      stage.cutouts.add(shadow)
    }
   }
 }
}

