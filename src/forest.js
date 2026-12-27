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
  attribute vec4 shelter;
  varying vec2 vUV,vHorizon;
  varying vec4 vPair;
  varying vec3 vColour,vP,vAcross,vTo;
  varying float height,depth,broad;
  void main(){
    vec2 delta=(cameraPosition+lodShift).xz-origin.xz;
    depth=length(delta);
    float h=origin.w,w=form.x,species=form.y,seed=mixins.x,plane=position.z;
    vec2 offset;broad=step(${BROAD-.5},species);vAcross=vTo=vec3(0.);vPair=vec4(0.);
    #if defined(NEARBY)
      w*=1.35;h*=broad>.5?1.156:1.035;
      float slice=mod(plane,3.)-1.;
      vec2 q=vec2(position.x,slice*.584);
      if(plane>2.5)q=vec2(-q.y,q.x);
      float az=form.z;
      offset=mat2(cos(az),sin(az),-sin(az),cos(az))*q*w;
      vUV=vec2((uv.x*.996+.002+plane)/6.,(uv.y*.997+.0015+species)/${KINDS}.);
      depth=28.;
    #else
      // Mirrors and paint omit the branch meshes. Keep a whole crown even
      // for trees right next to the car in these passes.
      if(mixins.y<0.||airLocal>.5)depth=max(depth,69.);
      if(depth<40.||depth>1300.){gl_Position=vec4(3.,3.,3.,1.);return;}
      w*=1.32;h*=1.03;
      // Far off a stand closes: trees grow a little wider together.
      w*=1.+smoothstep(110.,420.,depth)*(.04+.25*seed);
      vec2 to=length(delta)<.001?vec2(0.,1.):normalize(delta),right=vec2(to.y,-to.x);vAcross=vec3(right.x,0.,right.y);vTo=vec3(to.x,0.,to.y);
      offset=right*position.x*w;
      vHorizon=(sun.x>0.?shelter.xy:shelter.zw)*1.24-.12;
      float ca=cos(form.z),sa=sin(form.z),a=atan(ca*to.x+sa*to.y,ca*to.y-sa*to.x)/1.5707963+4.,k=floor(a),soft=mix(.2,.03,smoothstep(120.,260.,depth)),f=smoothstep(.5-soft,.5+soft,a-k);
      vUV=vec2((uv.x*.988+.006+species)/${KINDS}.,uv.y*.994+.003);
      vPair=vec4(mod(k,4.),mod(k+1.,4.),f,position.x);
    #endif
    height=position.y;
    vP=origin.xyz+vec3(offset.x,-abs(mixins.y)+position.y*(h+abs(mixins.y)),offset.y);
    vec3 air=breeze(origin.xz,t);
    vP.xz+=air.xy*(.11+.012*h)*position.y*position.y*(broad>.5?1.35:.8);
    vP.x+=form.x*.084*position.y*position.y*sin(dot(origin.xz,vec2(.53,.252)));
    vP.z+=h*position.y*form.w;
    if(broad<.5)vP.xz+=vec2(.11,-.052)*smoothstep(1370.,2010.,origin.y)*form.x*height*height;
    vColour=foliage(origin.xz,broad>.5?2.:float(species==6.||species==7.));
    // Alder and willow scrub is a darker, duller green than a maple.
    if(broad>.5)vColour*=origin.w<6.5?vec3(.74,.68,.86):vec3(.86,.81,.93);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`
const frag=`
  varying vec2 vUV,vHorizon;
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
      // Slightly different growth on each side of the tree. Anchor the
      // central trunk and keep all samples inside this atlas cell.
      if(broad<.5&&depth<360.){
        float arm=vPair.w,seed_=dot(vColour,vec3(53.,71.,19.));
        float bend=sin(height*31.+seed_+arm*2.6);
        float sweep=sin(height*17.+seed_*.41+arm*3.1);
        vec2 drift=vec2(arm*.067*bend/${KINDS}.,.0058*sweep*abs(arm));
        drift*=(1.-smoothstep(.76,.985,abs(arm)))*smoothstep(.01,.08,min(height,1.-height))*(1.-smoothstep(220.,360.,depth));
        ua+=drift;ub+=drift;
      }
      float f=vPair.z;vec3 colour=vec3(0.);vec2 weights=vec2(0.);
      if(f<.99){vec4 q=textureGrad(forest,ua,dx*.83,dy*.83);weights.x=q.a*(1.-f);colour+=q.rgb*weights.x;}
      if(f>.01){vec4 q=textureGrad(forest,ub,dx*.83,dy*.83);weights.y=q.a*f;colour+=q.rgb*weights.y;}
      float alpha=weights.x+weights.y;
      float lod=smoothstep(40.,66.,depth)*(1.-smoothstep(900.,1290.,depth));
      vec2 px=vUV*vec2(${KINDS*256}.,512.);float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));
      float a=alpha*(1.+.13*level)*lod;
      float solid=sat((a-.36)/max(fwidth(a),.16)+.5);
      if(a<.14||solid<max(.03,coverageCut))discard;
      // Only a visible needle has a normal. During a turn an empty part
      // of the second view must not change the light on the first one.
      vec3 m=vec3(0.);
      if(weights.x>0.)m+=textureGrad(forestN,ua,dx,dy).rgb*weights.x;
      if(weights.y>0.)m+=textureGrad(forestN,ub,dx,dy).rgb*weights.y;
      m/=alpha;
      vec3 base=colour/alpha*(1./1.8)*vColour,to=normalize(cameraPosition-vP);
      vec2 q=m.xy*2.-1.;vec3 n=normalize(vAcross*q.x+vec3(0.,1.,0.)*q.y+vTo*sqrt(max(.03,1.-dot(q,q))));
      vec3 field=daylight(vP);
      float sunny=field.g; // All trees are below the alpenglow.
      // Neighbours shade the lower part of a crown.
      // Rounded crowns read as volumes even when the last LOD is a card.
      float radial=clamp(vPair.w*(broad>.5?1.32:1.24+.81*height),-.94,.94);
      vec3 crownN=normalize(vAcross*radial+vTo*sqrt(1.-radial*radial)+vec3(0.,height-.32,0.));
      // Do not turn the entire canopy into the same smooth cone.
      float gaps=smoothstep(.22,.74,m.z);
      n=normalize(n+(.57-.28*gaps)*crownN);
      float open=m.z,foot=smoothstep(-.05,.75,height+.2*(open-.5)),distant=smoothstep(92.,431.,depth);
      // Two horizons measured across each tree, perpendicular to the
      // incoming light. On an open edge the sun reaches the bottom limbs.
      float across=dot(crownN.xz,normalize(vec2(-sun.z,sun.x)));
      float border=mix(vHorizon.x,vHorizon.y,sat(.5+.76*across));
      float exposed=smoothstep(-.115,.155,height-border+.15*(open-.5));
      float vis=sunny*mix(.66+.34*foot,.125+.875*exposed,distant);
      open*=mix(1.,.75+.25*foot,distant);
      // The shadow proxy intersects the flat crown. Its baked occlusion
      // already accounts for self-shadow, so let light through the leaves.
      if(depth<190.)vis*=mix(shadeFor(vP,vec3(0.,1.,0.),field.g)/max(.05,smoothstep(.04,.96,field.g)),1.,max(broad*.48,smoothstep(120.,190.,depth)));
      // What lies deep in the crown sees the sun only from its open side.
      float side=dot(normalize(vAcross*q.x+crownN*.72+vec3(0.,.32,0.)),sun);vis*=sat(open*(broad>.5?1.5:1.15)+.35*side-.04);
      float tips=smoothstep(.23,.82,open*.61+height*.39);
      base*=mix(vec3(.78,.848,.97),vec3(1.1,1.074,.985),tips);
      base*=mix(.73,1.11,gaps);
      // Older lower whorls receive cool ground light. Thin new
      // growth transmits a warmer green on the sun-facing side.
      vec3 growth=mix(vec3(.83,.94,1.035),vec3(1.09,1.07,.89),tips);
      base*=mix(growth,vec3(1.),.36*broad);
      if(broad<.5)base.r=min(base.r,base.g*.90);
      float nl=dot(n,sun),front=sat(nl*.82+.18),through=sat(-nl*.8+.28)*(broad>.5?.75:.34)*(.64+1.12*pow(max(0.,-dot(to,sun)),3.));
      vec3 col=base*sumLight(skyTone(n.y)*field.b*pow(open*mix(.5,1.,foot),.5),sunTone()*vis*sqrt(vec3(front)+foliage(to,through,1.-open)));
      gl_FragColor=vec4(fogged(col,vP,length(cameraPosition-vP)),leafCoverage(solid));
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
 if(!near)g.setAttribute('shelter',new T.InstancedBufferAttribute(new Uint8Array(data.shelter),4,true))
 g.instanceCount=data.o.length/4
 g.boundingSphere=data.sphere
 return g
}
// Every number here is a row of the mesh library in tools/trees.py.
export function treeKind(x,y,z,h,broad,seed){
 if(broad)return BROAD+(h<6.5?3:seed<.4?0:seed<.72?1:2)
 const patch=Math.sin(x*.041+z*.06)*.28+Math.cos(z*.092-x*.024)*.22
 const larch=Math.max(0,Math.min(1,(y-1430)/340))*(.21+.36*patch)
 if(seed<larch)return h>12?6:7
 const f=(seed-larch)/(1-larch)
 // Near the tree line what stays small is mountain pine (row 5 of the library).
 if(h<7)return y+90*patch>1650&&f<.72?5:f<.62?4:11
 // Full low crowns out in the meadow and taller competition in the wood.
 if(h<15&&f<.29)return 11
 if(h>19&&f<.29)return f<.21?8:3
 if(f<.36)return 10
 if(f<.51)return 9
 if(f<.7)return 2
 return f<.84?1:0
}

export function growForest(stage,data){
 // The surveyed trees, then the shrubby belt of tools/flora.mjs, which stands
 // in the open: it has no neighbours that hide the horizon.
 const surveyed=new Float32Array(data.forest),scrub=new Float32Array(data.krummholz)
 if(data.stand.byteLength*8!==data.forest.byteLength)throw Error('Missing tree horizons')
 const shelter=new Uint8Array((surveyed.length+scrub.length)/2);shelter.set(new Uint8Array(data.stand))
 const canopyMat=(near,shadow)=>new T.ShaderMaterial({
  uniforms:stage.u,
  defines:{...near?{NEARBY:1}:{},...shadow?{OCCLUSION:1}:{}},
  vertexShader:vert,fragmentShader:common+tone+frag,side:T.DoubleSide,alphaToCoverage:!shadow,colorWrite:!shadow
 })
 const rng=rand(933),trees=new Float32Array(surveyed.length+scrub.length),cells=new Map()
 trees.set(surveyed);trees.set(scrub,surveyed.length);delete data.krummholz
 const farMat=canopyMat(false,false),shadowMat=canopyMat(true,true)
 const trees3D=nursery(stage,data)
 const cellSize=144
 for(let i=0;i<trees.length;i+=8){
   const x=trees[i],y=trees[i+1],z=trees[i+2],h=trees[i+3],w=trees[i+4],broad=trees[i+5],dist=trees[i+6],grade=trees[i+7]
   const key=Math.floor(x/cellSize)*200+Math.floor(z/cellSize)
   let item=cells.get(key)
   if(!item){item={o:[],f:[],m:[],shelter:[],box:new T.Box3(),near:false};cells.set(key,item)}
   // The shrubby belt knows its species: what is not alder is mountain pine.
   const seed=rng(),k=i>=surveyed.length&&!broad?5:treeKind(x,y,z,h,broad,seed)
   const j=i/2
   item.shelter.push(shelter[j],shelter[j+1],shelter[j+2],shelter[j+3])
   item.o.push(x,y,z,h)
   // A tree in a field shows its trunk: taller than wide.
   const exposure=Math.max(0,Math.min(1,(y-1550)/410))
   const form=1+(broad?.082:.15)*Math.sin(x*12.3+z*2.7)-(broad?0:.125*exposure)
   // The road service cuts back what reaches over the lane.
   const width=Math.min(form*(broad&&k!==BROAD+3?Math.min(w*1.12,h*.41):w*(broad?1.12:1.02)),dist>4?Math.max(1.2,(dist-3.7)*.94):99)
   const az=rng()*Math.PI*2,tilt=(rng()-.5)*(.052+.042*exposure)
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
      // Bounds include the full crown and wind excursion. The depth
      // renderer can reject a stand behind a ridge in one query.
      stage.visibility?.add(m,cell.box.expandByScalar(32))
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

