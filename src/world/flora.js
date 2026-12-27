import * as T from 'three'
import {common,rand} from '../graphics.js'
import {grainy} from './land.js'
import {wind} from './wind.js'
import {tone} from './tone.js'
import {field} from './meadow.js'
import {heath} from './heath.js'
import {patches} from './patches.js'

// The flowers of the pass, each with its own shape, standing in drifts where
// they grow in the Alps: meadow flowers in the valley, globeflower and
// monkshood higher up and by water, arnica, gentian and cotton grass above the
// trees. Colours are square roots of reflectance, like the whole scene.
const PATCH=3,REACH=26
// Cells of the painted atlas, see tools/flora_atlas.py.
export const CELL={daisy:0,buttercup:1,cranesbill:2,gentian:3,arnica:4,campion:5,clover:6,globe:7,lance:8,palmate:9,round:10,umbel:11,threads:12,hood:13,cotton:14,florets:15,rose:16,bell:17,juniper:18,white:19,rosette:20,tuft:21,truss:22}
const STEM=[.23,.33,.13],WHITE=[1,1,1],UP=[0,1,0]

/** Curved, textured plant parts. Every vertex knows its plant's root. */
export function builder(){
 const p=[],n=[],c=[],r=[],low=[],uv=[],thin=[],index=[],n_=n
 let root=[0,0,0],flat=0
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)}
 const b={
  plant(x,z,seed,isLow){root=[x,z,seed];flat=isLow?1:0},
  /** u, v: place in the cell, 0 to 1. */
  vertex(q,normal,colour,cell,u,v,see=1){
   p.push(...q);n.push(...normal);c.push(...colour);r.push(...root);low.push(flat);thin.push(see)
   uv.push((cell%5+.006+.988*u)/5,((cell/5|0)+.006+.988*v)/5)
   return p.length/3-1
  },
  /** A grid of rows by columns of points, textured with a whole cell. */
  sheet(points,cell,colour,see=1,flip){
   const rows=points.length,cols=points[0].length,base=p.length/3
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const du=sub(points[j][Math.min(cols-1,i+1)],points[j][Math.max(0,i-1)]),dv=sub(points[Math.min(rows-1,j+1)][i],points[Math.max(0,j-1)][i])
    let m=unit(cross(dv,du));if(flip)m=m.map(x=>-x)
    b.vertex(points[j][i],m,colour,cell,i/(cols-1),j/(rows-1),see)
   }
   for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){const k=base+j*cols+i;index.push(k,k+cols,k+1,k+1,k+cols,k+cols+1)}
  },
  /** A petal or leaf from `at`, running towards `angle`. rise: how steeply it
   * starts, curl: how much more it bends up (down if negative) towards the
   * tip, cup: edges raised, in widths. cols 3 gives it a midrib. */
  blade(at,angle,length,width,{rise=0,curl=0,cup=0,cell,colour=WHITE,cols=2,rows=3,see=1}={}){
   const cx=Math.cos(angle),cz=Math.sin(angle),points=[]
   for(let j=0;j<rows;j++){
    const t=j/(rows-1),el=rise+curl*t,o=length*t*Math.cos((rise+el)/2),h=length*t*Math.sin((rise+el)/2)
    points.push([...Array(cols)].map((_,i)=>{const s=i/(cols-1)*2-1,w=s*width/2,lift=cup*width*s*s*(.3+.7*Math.sin(Math.PI*Math.min(1,t*.8+.2)))
     return [at[0]+cx*o-cz*w,at[1]+h+lift,at[2]+cz*o+cx*w]}))
   }
   b.sheet(points,cell,colour,see)
  },
  /** Petals round a centre. */
  ring(at,count,length,width,options,turn=0,jitter=.12){
   for(let i=0;i<count;i++)b.blade(at,turn+i/count*6.283+(i*7%3-1)*jitter,length*(1-.08*(i*5%3-1)),width,{...options,rise:(options.rise||0)+(i*3%4-1.5)*.05})
  },
  /** A flat card lying open to the sky: a head or a whole leaf, centred. */
  disc(at,size,cell,{colour=WHITE,turn=0,tilt=0,dome=0,see=1}={}){
   const cs=Math.cos(turn),sn=Math.sin(turn),points=[]
   const rows=dome?3:2,cols=dome?3:2
   for(let j=0;j<rows;j++)points.push([...Array(cols)].map((_,i)=>{
    const u=i/(cols-1)-.5,v=j/(rows-1)-.5,x=u*size,z=v*size
    return [at[0]+cs*x-sn*z,at[1]+z*tilt+dome*size*(.5-(u*u+v*v)*2),at[2]+sn*x+cs*z]
   }))
   b.sheet(points,cell,colour,see)
  },
  /** A card that hangs or stands, facing `angle`; the image top is up. */
  stand(at,width,height,angle,cell,{colour=WHITE,lean=0,see=1}={}){
   const sx=-Math.sin(angle)*width/2,sz=Math.cos(angle)*width/2,ox=Math.cos(angle)*lean,oz=Math.sin(angle)*lean
   b.sheet([
    [[at[0]-sx-ox/2,at[1]+height/2,at[2]-sz-oz/2],[at[0]+sx-ox/2,at[1]+height/2,at[2]+sz-oz/2]],
    [[at[0]-sx+ox/2,at[1]-height/2,at[2]-sz+oz/2],[at[0]+sx+ox/2,at[1]-height/2,at[2]+sz+oz/2]]],cell,colour,see)
  },
  /** A card turned to look along `normal`, centred on `at`; dome bulges it. */
  face(at,size,cell,normal,{colour=WHITE,spin=0,dome=0,see=1}={}){
   const m=unit(normal),a=unit(cross(m,Math.abs(m[1])<.9?UP:[1,0,0])),c=cross(a,m),cs=Math.cos(spin),sn=Math.sin(spin)
   const x=a.map((v,i)=>v*cs+c[i]*sn),y=c.map((v,i)=>v*cs-a[i]*sn),n=dome?3:2
   b.sheet([...Array(n)].map((_,j)=>[...Array(n)].map((_,i)=>{const u=i/(n-1)-.5,v=j/(n-1)-.5
    return at.map((q,k)=>q+(x[k]*u+y[k]*v)*size+m[k]*dome*size*(.5-2*(u*u+v*v)))})),cell,colour,see,true)
   // Its normals follow the way it was meant to face.
   for(let i=n*n;i>0;i--){const k=n_.length-i*3;if(n_[k]*m[0]+n_[k+1]*m[1]+n_[k+2]*m[2]<0)for(let q=0;q<3;q++)n_[k+q]*=-1}
  },
  /** A tapering stem of three sides. */
  limb(a,d,r0,r1,colour){
   const axis=unit(sub(d,a)),x=unit(cross(axis,Math.abs(axis[1])<.9?UP:[1,0,0])),y=cross(axis,x),base=p.length/3
   for(const [at,r] of [[a,r0],[d,r1]])for(let i=0;i<3;i++){const t=i*2.094,m=x.map((v,k)=>v*Math.cos(t)+y[k]*Math.sin(t));b.vertex(at.map((v,k)=>v+m[k]*r),m,colour,19,0,0,0)}
   for(let i=0;i<3;i++){const j=(i+1)%3;index.push(base+i,base+j,base+3+i,base+3+i,base+j,base+3+j)}
  },
  stem(a,d,w,colour=STEM){
   const m=unit([0,.45,1]),k=b.vertex([a[0]-w,a[1],a[2]],m,colour,19,0,0,0)
   b.vertex([a[0]+w,a[1],a[2]],m,colour,19,1,0,0);b.vertex([d[0]+w*.6,d[1],d[2]],m,colour,19,1,1,0);b.vertex([d[0]-w*.6,d[1],d[2]],m,colour,19,0,1,0)
   index.push(k,k+1,k+2,k,k+2,k+3)
  },
  tri(a,d,e,colour,normal,see=0){
   const m=normal?unit(normal):unit(cross(sub(d,a),sub(e,a)))
   index.push(b.vertex(a,m,colour,19,0,0,see),b.vertex(d,m,colour,19,1,0,see),b.vertex(e,m,colour,19,.5,1,see))
  },
  geometry(){
   const g=new T.BufferGeometry()
   for(const [name,a,size] of [['position',p,3],['normal',n,3],['color',c,3],['root',r,3],['low',low,1],['uv',uv,2],['thin',thin,1]])g.setAttribute(name,new T.Float32BufferAttribute(a,size))
   if(p.length/3>65535)throw Error('Plant patch too dense')
   g.setIndex(index)
   return g
  }
 }
 return b
}

const lean=(rnd,h)=>[(rnd()-.5)*h*.22,h,(rnd()-.5)*h*.22]
const along=(top,f)=>[top[0]*f,top[1]*f,top[2]*f]
const lift=(q,y)=>[q[0],q[1]+y,q[2]]
// Every plant: (builder, random). Sizes in metres.
const SPECIES={
 daisy(b,rnd){ // ox-eye daisy
  for(let i=0,n=1+(rnd()<.45);i<n;i++){
   const top=lean(rnd,.36+rnd()*.16)
   b.stem([i*.04,0,0],top,.0022)
   b.ring(top,13,.03,.0112,{cell:CELL.daisy,rise:.14,curl:-.45},rnd()*6,.05)
   b.disc(lift(top,.004),.021,CELL.florets,{dome:.22,see:0})
   b.blade(along(top,.35),rnd()*6,.05,.012,{cell:CELL.lance,cols:2,rise:.7,curl:-.5})
  }
  for(let i=0;i<2;i++)b.blade([0,.01,0],rnd()*6,.085,.028,{cell:CELL.lance,cols:3,rise:.5,curl:-.6,cup:.2})
 },
 buttercup(b,rnd){ // meadow buttercup: a branched stem with glossy cups
  const fork=[(rnd()-.5)*.05,.2+rnd()*.08,(rnd()-.5)*.05]
  b.stem([0,0,0],fork,.0022)
  for(let i=0;i<3;i++){
   const top=[fork[0]+(rnd()-.5)*.16,fork[1]+.07+rnd()*.14,fork[2]+(rnd()-.5)*.16]
   b.stem(fork,top,.0016)
   b.ring(top,5,.0215,.023,{cell:CELL.buttercup,rise:.55,curl:.25,cup:.22},rnd()*6,.04)
   b.disc(lift(top,.006),.009,CELL.florets,{colour:[.8,1,.7],see:0})
  }
  for(let i=0;i<2;i++)b.disc([(rnd()-.5)*.09,.05+i*.06,(rnd()-.5)*.09],.085,CELL.palmate,{turn:rnd()*6,tilt:(rnd()-.5)*.5})
 },
 clover(b,rnd){ // red clover: round heads over three-part leaves
  for(let i=0;i<2;i++){
   const top=lean(rnd,.13+rnd()*.11);top[0]+=(i-.5)*.08
   b.stem([0,0,0],top,.0022)
   for(let k=0;k<2;k++)b.stand(lift(top,.012),.038,.046,k*1.57+i,CELL.clover)
   b.disc(lift(top,.02),.028,CELL.threads,{colour:[1.05,.82,.9],dome:.35,turn:i*2})
  }
  for(let j=0;j<2;j++){
   const at=[(rnd()-.5)*.08,.06+rnd()*.07,(rnd()-.5)*.08],a=rnd()*6
   b.stem([0,0,0],at,.0014)
   b.ring(at,3,.027,.02,{cell:CELL.rose,colour:[1.3,1.3,1.2],rise:.2,curl:-.3,cup:.2},a,0)
  }
 },
 cranesbill(b,rnd){ // wood cranesbill: violet-blue, open and flat
  const fork=[(rnd()-.5)*.06,.24+rnd()*.1,(rnd()-.5)*.06]
  b.stem([0,0,0],fork,.0025)
  for(let i=0;i<4;i++){
   const top=[fork[0]+(rnd()-.5)*.2,fork[1]+.06+rnd()*.13,fork[2]+(rnd()-.5)*.2]
   b.stem(fork,top,.0015)
   b.ring(top,5,.023,.0215,{cell:CELL.cranesbill,rise:.34,curl:-.2,cup:.14},rnd()*6,.03)
   b.disc(lift(top,.004),.006,CELL.florets,{colour:[.55,.45,.7],see:0})
  }
  for(let i=0;i<3;i++)b.disc([(rnd()-.5)*.14,.07+i*.06,(rnd()-.5)*.14],.11,CELL.palmate,{turn:rnd()*6,tilt:(rnd()-.5)*.4})
 },
 hogweed(b,rnd){ // tall white umbels
  const h=.50+rnd()*.24,top=lean(rnd,h),fork=along(top,.78)
  b.stem([0,0,0],fork,.0058,[.3,.38,.19])
  for(let i=0;i<8;i++){
   const a=i*2.4+rnd(),o=i?.035+.052*Math.sqrt(rnd()):0
   const head=[top[0]+Math.cos(a)*o,h-o*o*4+(rnd()-.5)*.015,top[2]+Math.sin(a)*o]
   b.stem(fork,head,.0017,[.34,.42,.22])
   b.disc(head,.044,CELL.umbel,{turn:rnd()*6,tilt:(rnd()-.5)*.25,dome:.1,see:.4})
  }
  for(let i=0;i<3;i++){
   const a=i*2.3+rnd(),at=[Math.cos(a)*.1,.1+i*.14,Math.sin(a)*.1]
   b.stem([0,.06+i*.1,0],at,.0028)
   b.disc(at,.2-.035*i,CELL.palmate,{turn:a+1.57,tilt:.15})
  }
 },
 globeflower(b,rnd){
  for(let i=0,n=1+(rnd()<.6);i<n;i++){
   const top=lean(rnd,.3+rnd()*.18);top[0]+=i*.07
   b.stem([i*.02,0,0],top,.0028)
   const turn=rnd()*6
   b.ring(top,6,.037,.031,{cell:CELL.globe,rise:.35,curl:1.95,cup:.3},turn,.04)
   b.ring(lift(top,.003),5,.03,.027,{cell:CELL.globe,colour:[1.06,1.05,1],rise:.95,curl:1.1,cup:.3},turn+.6,.04)
  }
  for(let i=0;i<3;i++)b.disc([(rnd()-.5)*.1,.05+i*.07,(rnd()-.5)*.1],.12,CELL.palmate,{turn:rnd()*6,tilt:(rnd()-.5)*.5})
 },
 adenostyles(b,rnd){ // Alpine butterbur-leaf: broad round leaves, mauve flat heads
  const h=.55+rnd()*.25,top=lean(rnd,h),fork=along(top,.8)
  b.stem([0,0,0],fork,.0048,[.34,.28,.2])
  for(let i=0;i<5;i++){
   const a=i*2.4,o=i?.07:0,head=[top[0]+Math.cos(a)*o,h-(i?.025:0),top[2]+Math.sin(a)*o]
   b.stem(fork,head,.0018,[.34,.28,.2])
   b.disc(head,.07,CELL.threads,{turn:rnd()*6,dome:.25,see:.6})
  }
  // Kidney leaves on long stalks: each rises to its blade, folds along the
  // midrib and hangs at the tip, so that no two show the same outline.
  for(let i=0;i<7;i++){
   const a=i*2.4+rnd(),size=(.15-i*.01)*(.85+.3*rnd()),o=.06+rnd()*.07,out=[Math.cos(a),Math.sin(a)]
   const at=[out[0]*o,.08+i*.048+rnd()*.05,out[1]*o]
   b.stem([0,.03+i*.035,0],at,.0042,[.3,.36,.18])
   b.blade([at[0]-out[0]*size*.14,at[1]-size*.08,at[2]-out[1]*size*.14],a,size,size*1.12,{cell:CELL.round,
    colour:[.82+rnd()*.3,.88+rnd()*.2,.85+rnd()*.2],rise:.55+rnd()*.5,curl:-1.3-rnd()*.6,cup:.2,cols:3,rows:4})
  }
 },
 monkshood(b,rnd){ // tall deep-blue spikes of hooded flowers
  const h=.65+rnd()*.35,top=lean(rnd,h)
  b.stem([0,0,0],top,.0034)
  for(let i=0;i<10;i++){
   const f=.66+.34*i/10,a=i*2.4,at=along(top,f),o=.022*(1.3-i/10),size=.042*(1-.35*i/10)
   b.stand([at[0]+Math.cos(a)*o,at[1],at[2]+Math.sin(a)*o],size*.85,size,a,CELL.hood,{see:.6})
   b.stand([at[0]+Math.cos(a)*o*.8,at[1]-.002,at[2]+Math.sin(a)*o*.8],size*.8,size*.9,a+1.57,CELL.hood,{colour:[.82,.82,.86],see:.6})
  }
  for(let i=0;i<4;i++)b.disc(lift(along(top,.14+i*.12),0),.1,CELL.palmate,{turn:rnd()*6,tilt:(rnd()-.5)*.6,colour:[.85,.88,.9]})
 },
 arnica(b,rnd){
  const top=lean(rnd,.22+rnd()*.14)
  b.stem([0,0,0],top,.0034,[.32,.36,.15])
  b.ring(top,13,.036,.012,{cell:CELL.arnica,rise:.12,curl:-.55},rnd()*6,.14)
  b.disc(lift(top,.006),.026,CELL.florets,{colour:[1,.85,.6],dome:.3,see:0})
  b.ring([0,.008,0],4,.085,.036,{cell:CELL.lance,colour:[1.18,1.15,1.1],rise:.3,curl:-.45,cup:.2,cols:3},rnd()*6,.2)
 },
 gentian(b,rnd){ // trumpet gentian: one deep blue trumpet on a rosette
  for(let i=0,n=1+(rnd()<.5)+(rnd()<.25);i<n;i++){
   const x=(rnd()-.5)*.09,z=(rnd()-.5)*.09,y=.022+rnd()*.022,turn=rnd()*6
   b.stem([x,0,z],[x,y,z],.0032)
   b.ring([x,y,z],5,.062,.024,{cell:CELL.gentian,rise:1.42,curl:-.75,cup:.34,rows:4},turn,0)
  }
  b.ring([0,.006,0],6,.045,.019,{cell:CELL.rose,colour:[1.35,1.4,1.2],rise:.18,curl:-.2},rnd()*6,.15)
 },
 cotton(b,rnd){ // cotton grass: white tufts over thin stems
  for(let i=0;i<3;i++){
   const x=(rnd()-.5)*.09,z=(rnd()-.5)*.09,h=.22+rnd()*.17,top=[x*2.2,h,z*2.2],a=rnd()*6
   b.stem([x,0,z],top,.0016,[.33,.37,.17])
   for(let k=0;k<2;k++)b.stand(lift(top,-.012),.052,.064,a+k*1.57,CELL.cotton,{lean:.012,see:.8})
   b.blade([x,0,z],a+2,.16,.005,{cell:CELL.lance,rise:1.2,curl:-.7})
  }
 },
 campion(b,rnd){ // moss campion: a tight cushion set with small pink flowers
  const radius=.08+rnd()*.09,high=radius*.4,rim=a=>[Math.cos(a)*radius,-.012,Math.sin(a)*radius]
  for(let i=0;i<9;i++){
   const a=i/9*6.283,d=(i+1)/9*6.283
   b.tri([0,high,0],rim(d),rim(a),[.17,.27,.1],[Math.cos((a+d)/2)*.6,.8,Math.sin((a+d)/2)*.6])
  }
  for(let i=0;i<24;i++){
   const a=i*2.4,o=radius*.94*Math.sqrt((i+.5)/24),at=[Math.cos(a)*o,high*(1-o/radius)+.009,Math.sin(a)*o]
   b.disc(at,.023,CELL.campion,{turn:rnd()*6,tilt:(rnd()-.5)*.4,colour:rnd()<.2?[1.1,1.35,1.2]:WHITE,see:.3})
  }
 }
}
const LOW=new Set(['gentian','campion'])
// What grows together: [species, how many in nine square metres, clumping].
const MIXES=[
 [['daisy',11],['buttercup',14],['clover',11]],     // 0 valley meadow
 [['cranesbill',9],['hogweed',2],['daisy',5]],      // 1 rich valley meadow
 [['globeflower',9],['cranesbill',7],['buttercup',7],['daisy',5]], // 2 montane
 [['adenostyles',5],['monkshood',6],['globeflower',4]], // 3 by water
 [['arnica',11],['gentian',14]],                    // 4 alpine sward
 [['cotton',24]],                                   // 5 wet flats
 [['campion',7],['gentian',7]]                      // 6 stony heights
]
function mix(list,seed){
 const rnd=rand(seed),b=builder()
 for(const [name,count] of list){
  // Plants of a kind stand together, in two or three groups per patch.
  const centres=[0,1,2].map(()=>[rnd(),rnd()])
  for(let i=0;i<count;i++){
   const [cx,cz]=centres[i%3],s=name==='cotton'?.34:.46
   b.plant(Math.min(1,Math.max(0,cx+(rnd()-.5)*s)),Math.min(1,Math.max(0,cz+(rnd()-.5)*s)),rnd(),LOW.has(name))
   SPECIES[name](b,rnd)
  }
 }
 return b.geometry()
}

export const plantVertex=common+tone+wind+grainy+field+`
 uniform float reach;uniform vec4 ring;
 attribute vec3 color,root;
 attribute float low,thin;
 attribute vec4 offset;
 varying vec3 vLight,vAt;
 varying vec2 vUV;
 void main(){
  vec2 q=root.xy-.5;float turns=offset.z;
  if(turns>.5)q=vec2(-q.y,q.x);if(turns>1.5)q=vec2(-q.y,q.x);if(turns>2.5)q=vec2(-q.y,q.x);
  float seed=fract(root.z*7.31+offset.w*3.17),seed2=fract(root.z*13.7+offset.w*5.71);
  vec2 p=offset.xy+(q+.5)*PATCH+(vec2(seed,seed2)-.5)*.3;
  vec4 m;gl_Position=vec4(3.,3.,3.,1.);vLight=vAt=vec3(0.);vUV=uv;
  if(!plot(p,m))return;
  vec3 base=vec3(p.x,m.r+origin.y-.012,p.y);
  float d=distance((cameraPosition+lodShift),base);
  #ifdef HEATH
  float k=smoothstep(ring.x,ring.y,d+seed2*4.)*(1.-smoothstep(ring.z,ring.w,d+seed2*6.));
  if(k<.03||m.g<.03)return;
  // Shrubs keep to soil the photograph shows green and dark, and well off
  // the paving.
  vec4 seen=dyeAt(p);
  if(dot(seen.rgb,vec3(.3,.55,.15))>.4+.07*seed2)return;
  for(int i=0;i<4;i++){vec4 e;vec2 o=vec2(i<2?1.:0.,i<2?0.:1.)*(i==0||i==2?1.:-1.);if(!plot(p+o,e)||e.g<.02||abs(e.r-m.r)>1.1)return;}
  float wood=textureLod(canopy,(p+vec2(4608.,2304.))/vec2(7680.,3072.),0.).g;
  if(wood>.22+.2*seed2)return;
  float grow=(.7+.6*seed2)*(.35+.65*k);
  #else
  // No flowers on paving, rock or snow, nor in the dark of the wood.
  if(m.g<mix(.035,.006,low))return;
  float k=1.-smoothstep(reach*.6,reach,d+seed2*5.);
  if(k<.03||seed>.93)return;
  float wood=textureLod(canopy,(p+vec2(4608.,2304.))/vec2(7680.,3072.),0.).g;
  if(wood>.12+.14*seed2)return;
  // In tall grass they reach up to the light.
  float grow=(.78+.42*seed2)*mix(clamp(.5+3.*m.g,.9,1.65),1.,low)*(.35+.65*k);
  #endif
  float a=seed*6.283+offset.w*11.,cs=cos(a),sn=sin(a);
  mat2 spin=mat2(cs,sn,-sn,cs);
  vec3 v=position*grow;v.xz=spin*v.xz;
  vec3 n=normal;n.xz=spin*n.xz;
  float flat0=flattened(p);
  vec3 air=breeze(p,t);vec2 push=air.xy+wake(p)*1.1;
  float up=max(0.,v.y);
  #ifdef HEATH
  // Wood hardly gives; the shoots at the top tremble, each at its own time.
  float shoot=dot(position.xz,vec2(31.,47.))+seed*40.;
  v.xz+=push*up*up*.09+vec2(sin(t*6.1+shoot),cos(t*5.3+shoot*1.7))*up*up*.035*(.2+air.z);
  v.y+=sin(t*7.7+shoot*2.3)*up*.006*air.z;
  v.y*=1.-.5*flat0;
  #else
  // Stems bend as beams: little at the foot, most at the head, which also nods.
  v.xz+=push*up*up*(.2+.34*up)/max(.25,.5+up)+vec2(sin(t*4.3+seed*40.+up*3.),cos(t*3.7+seed2*31.))*up*.012*(.25+air.z);
  v.y-=dot(push,push)*up*up*.03;
  v.y*=1.-.86*flat0;
  #endif
  vec3 n0=vec3(m.b,sqrt(max(.05,1.-dot(m.ba,m.ba))),m.a);
  v.y-=dot(n0.xz,v.xz)/max(.45,n0.y);
  vec3 at=base+v;vAt=at;
  gl_Position=projectionMatrix*(viewMatrix*vec4(at,1.));
  if(max(abs(gl_Position.x),abs(gl_Position.y))>1.3*gl_Position.w+.6)return;
  vec3 to=normalize(cameraPosition-at);if(dot(n,to)<0.)n=-n;
  vec3 light=daylight(base);
  float vis=dapple(base,shadeFor(base+vec3(0.,up+.04,0.),n0,light.g));
  // Deep in the sward the light is dimmer. Thin petals let the sun through:
  // most when it stands behind them or beyond them.
  #ifdef HEATH
  float ao=mix(.5,1.,smoothstep(.02,.3,position.y));
  #else
  float ao=mix(.6,1.,max(low,smoothstep(0.,.22,position.y)));
  #endif
  float nl=max(0.,dot(n,sun)),behind=max(0.,-dot(n,sun)),into=pow(max(0.,-dot(to,sun)),3.);
  float through=thin*(.5*behind+.4*into);
  vec3 tint=mix(vec3(.9,.93,.88),vec3(1.08,1.05,1.07),fract(seed*5.7+color.g));
  vLight=color*tint*sumLight(skyTone(n.y)*ao*clamp(light.b,.4,1.),sunTone()*vis*(sqrt(nl)*.78*ao+.14+through*(.6+.4*ao)));
  // The edge of the wood shades them like the grass around.
  vLight*=(1.+.14*(air.z-.4)*up*3.)*(1.-1.6*wood);
 }`
export const plantFragment=common+tone+`
 uniform sampler2D flora;
 varying vec3 vLight,vAt;
 varying vec2 vUV;
 void main(){
  vec4 c=texture2D(flora,vUV,-.35);
  vec2 px=vUV*1280.;
  float level=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.3);
  // Mipmaps thin out what is fine: give it back.
  if(c.a*(1.+.3*level)<max(.45,coverageCut))discard;
  gl_FragColor=vec4(fogged(c.rgb*vLight,vAt,distance(cameraPosition,vAt)),leafCoverage(1.));
 }`

// Value noise for the drifts.
const cell=(i,j)=>(Math.imul(i*73856093^j*19349663,83492791)>>>0)/4294967296
function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g)
 return (cell(i,j)*(1-u)+cell(i+1,j)*u)*(1-v)+(cell(i,j+1)*(1-u)+cell(i+1,j+1)*u)*v
}

/** Wildflowers in regional populations, by height and wet ground. */
export function wildflowers(stage){
 const geology=stage.geology,road=stage.road
 const material=new T.ShaderMaterial({uniforms:{...stage.u,reach:{value:REACH}},vertexShader:plantVertex,
  fragmentShader:plantFragment,defines:{PATCH:PATCH.toFixed(1)},side:T.DoubleSide})
 const shapes=MIXES.map((list,i)=>({geometry:mix(list,9100+i*37),material}))
 const survey=(x,z,layer,c)=>{
  if(!geology)return 0
  const i=Math.max(0,Math.min(1023,(x+10000)/20000*1024|0)),j=Math.max(0,Math.min(1023,(z+7000)/16000*1024|0))
  return geology[(layer*1048576+j*1024+i)*4+c]/255
 }
 function pick(x,z,y,r){
  // Ice, lying snow and the steepest faces bear nothing.
  if(y>2560||survey(x,z,0,2)>.05||survey(x,z,1,0)>.55&&y>2200||survey(x,z,1,2)>.72)return -1
  // Drifts: patches of flowers some tens of metres across, gaps between them.
  const drift=.68*noise(x/19,z/19)+.32*noise(x/6.3+40,z/6.3)+(r-.5)*.16
  const h=y+150*(noise(x/130+7,z/130+3)-.5),kind=noise(x/34+11,z/34+29)
  const wet=survey(x,z,0,3),flat=survey(x,z,1,2)<.22
  if(wet>.2&&h>1300&&h<2050&&drift>.4)return h>1900&&flat?5:3
  if(h>1780&&flat&&noise(x/27+90,z/27+17)+wet*.6>.7)return drift>.34?5:-1
  if(drift<.47)return -1
  if(h>2200)return r<.45?6:drift>.62?4:-1
  if(h>1820)return h>2050&&r<.25?6:4
  if(h>1420)return r<(h-1700)/240?4:kind>.6?0:2
  return kind>.55?1:kind>.2?0:2
 }
 patches(stage,{size:PATCH,reach:REACH,shapes,pick,cap:700})
 heath(stage,survey,noise)
}
