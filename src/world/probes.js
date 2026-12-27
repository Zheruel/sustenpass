import * as T from 'three'
import {binary} from '../assets.js'

/** Path traced light beside the road (tools/light-probes.mjs).
 *
 * Tiles of 32 metres hold a grid of probes 2, 4 or 8 metres apart, whichever
 * is enough for the light in that place. An index says where in the atlas a
 * tile lies and how fine it is. Each probe is two texels, one grid above the
 * other: mean light of what is not sky and how open the sky is, then the
 * direction that light comes from, a weight and the height of the ground.
 * Like the light of the land it lives in the free corner of the cloud map,
 * so no material needs another texture unit. */
export const CELL=32,PW=1056,PH=512
export const RANGE=1
/** The same numbers for one place on the processor, for tests and tools. */
export function readProbes(raw){
 const h=new Int32Array(raw,0,8),[cols,rows,ox,oz,tiles,count,...inputs]=h
 const index=new Uint16Array(raw,32,cols*rows*3),at=32+index.byteLength+(index.byteLength&2)
 const ground=new Uint16Array(raw,at,count),weight=new Uint8Array(raw,at+count*2,count)
 const base=at+count*3,moods=[0,1].map(i=>new Uint8Array(raw,base+i*count*6,count*6))
 return {cols,rows,ox,oz,tiles,count,index,ground,weight,moods,inputs}
}
let shared
export const probeData=()=>shared||=binary('probes').then(readProbes).catch(e=>{shared=null;throw e})
export async function probeMap(name){
 const d=await probeData(),h=T.DataUtils.toHalfFloat,a=new Uint16Array(PW*PH*4),m=d.moods[name==='evening'?1:0]
 const root=new Uint16Array(256),open=new Uint16Array(256),turn=new Uint16Array(256)
 for(let i=0;i<256;i++){root[i]=h((i/255)**2*RANGE);open[i]=h(i/255);turn[i]=h((i-128)/127)}
 let p=0
 for(let k=0;k<d.cols*d.rows;k++){
  const [x,y,n]=d.index.subarray(k*3,k*3+3)
  const i=((k/d.cols|0)*PW+k%d.cols)*4
  if(!n)continue
  a[i]=h(x);a[i+1]=h(y);a[i+2]=h(n-1);a[i+3]=h(1)
  for(let v=0;v<n;v++)for(let u=0;u<n;u++,p++){
   const q=((y+v)*PW+x+u)*4,r=q+n*PW*4,s=p*6
   a[q]=root[m[s]];a[q+1]=root[m[s+1]];a[q+2]=root[m[s+2]];a[q+3]=open[m[s+3]]
   a[r]=turn[m[s+4]];a[r+1]=open[d.weight[p]];a[r+2]=turn[m[s+5]];a[r+3]=h(d.ground[p]/16)
  }
 }
 const t=new T.DataTexture(a,PW,PH,T.RGBAFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true
 t.userData={cols:d.cols,rows:d.rows,ox:d.ox,oz:d.oz};return t
}
/** x0,y0: where the atlas lies in the sky map. */
export const probeLight=(x0,y0,wide,tall)=>`
  // xy: corner of the probe field in metres, zw: tiles. z=0 when there is none.
  uniform vec4 probeField;
  vec3 landDir=vec3(0.);
  float probeWeight=0.;
  vec3 litPlace=vec3(1e9);
  // What was traced for this place, in landGlow and landOpen. probeWeight says
  // how far to trust it over the coarse light of the land.
  void probeAt(vec3 p,vec3 eye){
    probeWeight=0.;landDir=vec3(0.);
    float far=distance(p.xz,eye.xz);
    if(far>300.)return;
    vec2 q=(p.xz-probeField.xy)/${CELL}.,c=floor(q);
    if(min(c.x,c.y)<0.||c.x>=probeField.z||c.y>=probeField.w)return;
    vec4 tile=texelFetch(sky,ivec2(c)+ivec2(${x0},${y0}),0);
    if(tile.w<.5)return;
    float n=floor(tile.z+.5);
    vec2 uv=vec2(${x0}.,${y0}.)+floor(tile.xy+.5)+.5+(q-c)*n;
    const vec2 size=1./vec2(${wide}.,${tall}.);
    vec4 turn=textureLod(sky,(uv+vec2(0.,n+1.))*size,0.);
    // High in a crown or above a wall the ground's light no longer applies.
    float w=turn.y*(1.-smoothstep(5.,15.,abs(p.y-turn.w)))*(1.-smoothstep(200.,300.,far));
    if(w<=0.)return;
    vec4 light=textureLod(sky,uv*size,0.);
    landGlow=light.rgb*glowTint;landOpen=light.a;
    landDir=vec3(turn.x,0.,turn.z)*w;probeWeight=w;
  }
  // Share of the traced light that a surface facing n receives. A probe in
  // front of a sunlit wall sees mostly that wall, which cannot light itself,
  // so the side facing away never loses more than a third.
  float probeFacing(vec3 n){return clamp(1.+1.4*dot(n,landDir),.67,1.9);}
`
