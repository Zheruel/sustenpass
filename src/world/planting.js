import * as T from 'three'

// The per-root map and the animated mesh evaluate identical coverage
// fields. An explicit mip level keeps the result independent of derivatives
// in the fragment pass and of distance in the vertex pass.
export const habitat=`
 float siteNoise(vec2 p){return textureLod(soil,vec3(p*.0078125+.0039,6.),0.).r;}
 float wetSite(vec2 p){
   return siteNoise(p*.54+9.)*.58+siteNoise(p*.16+34.)*.42;
 }
 float driftSite(vec2 p){
   return siteNoise(p*.115+vec2(49.,7.))*.58+siteNoise(p*.57+vec2(19.,34.))*.26+siteNoise(p*.035+75.)*.16;
 }
 float driftLimit(float rnd,float hill){return .558+.111*rnd-.072*hill;}
`

// Roots are contiguous in a patch. Split the draw ranges but retain one
// vertex buffer and one index buffer per species. Only the instance lists
// depend on what survives in this square of ground.
export function shootsOf(g){
 const r=g.attributes.root,i=g.index,parts=[]
 let first=0
 while(first<i.count){
  const k=i.getX(first),x=r.getX(k),z=r.getY(k)
  let end=first
  while(end<i.count&&r.getX(i.getX(end))===x&&r.getY(i.getX(end))===z)end+=3
  const mesh=new T.InstancedBufferGeometry()
  mesh.setIndex(i)
  for(const [name,attr] of Object.entries(g.attributes))mesh.setAttribute(name,attr)
  mesh.setDrawRange(first,end-first)
  parts.push({root:new T.Vector3(x,z,r.getZ(k)),g:mesh})
  first=end
 }
 if(parts.length>24)throw Error('More roots than bits per meadow cell')
 return parts
}

// The extra rows on the one-metre ground map record the candidate plants
// in every 4 m flower patch and 4.5 m sorrel patch. A bit fits one stalk.
// Regenerate only with the ground, never as the camera passes each stem.
export function planting(layers,side){
 const seeds=[],plots=layers.filter(x=>x.g.attributes.root)
 let cells=0
 for(const x of plots){
  const parts=x.parts=shootsOf(x.g)
  x.size=Math.ceil(side/x.l.size)+1
  x.start=cells
  x.first=seeds.length
  for(const part of parts)seeds.push(part.root)
  cells+=x.size*x.size
 }
 const choose=plots.map(x=>`
    if(cell>=${x.start}){
     slot=cell-${x.start};n=${x.size};scale=${x.l.size.toFixed(2)};
     begin=${x.first};count=${x.parts.length};tall=${x.l.willow?'true':'false'};
    }`).join('')
 const shader=`
 uniform vec3 seed[${seeds.length}];
 uniform mediump sampler2DArray soil;
 ${habitat}
 vec4 sites(int cell){
   if(cell>=${cells})return vec4(0.);
   int slot=0,n=1,begin=0,count=0;
   float scale=1.;
   bool tall=false;
   ${choose}
   ivec2 tile=ivec2(floor((origin.xz-${(side/2).toFixed(1)})/scale))+ivec2(slot%n,slot/n);
   // Matches the world-cell hash in meadow.update.
   uint hash=(uint(tile.x)*73856093u ^ uint(tile.y)*19349663u)*83492791u;
   float twist=float((hash>>8)&1023u)/1024.;
   uint live=0u;
   for(int i=0;i<count;i++){
    vec3 root=seed[begin+i];
    vec2 spread=root.xy-.5;
    if((hash&2u)!=0u)spread=-spread;
    if((hash&1u)!=0u)spread=vec2(-spread.y,spread.x);
    vec2 p=vec2(tile)*scale+(spread+.5)*scale;
    vec4 m;
    if(!plot(p,m))continue;
    // Keep a small margin around the original vertex shader thresholds.
    if(tall){
     float altitude=origin.y+m.r-.017;
     if(m.g<.12||altitude>2211.||dot(m.ba,m.ba)>.55)continue;
     float limit=driftLimit(fract(root.z+.91*twist),smoothstep(1340.,1940.,altitude));
     if(driftSite(p)<limit-.013)continue;
    }else{
     if(m.g<.09)continue;
     if(wetSite(p)<.435)continue;
    }
    live|=1u<<uint(i);
   }
   return vec4(float(live&255u),float((live>>8)&255u),float((live>>16)&255u),255.)/255.;
 }`
 return {rows:side+Math.ceil(cells/side),seeds,shader}
}

export function stems(layer,i,j,ground,side){
 if(!ground)return -1
 const s=layer.l.size
 const u=i-Math.floor(ground.x/s),v=j-Math.floor(ground.z/s)
 // A previous map can still be in use during readback. Its edges are
 // deliberately unplanted, so defer that decision to the GPU.
 if(u<1||v<1||u>=layer.size-2||v>=layer.size-2)return -1
 const k=(side*side+layer.start+v*layer.size+u)*4,a=ground.a
 return a[k]+(a[k+1]<<8)+(a[k+2]<<16)
}
