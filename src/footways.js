import {pos,add} from './graphics.js'
import {mix} from './route.js'
import {hash} from './margin.js'

// The exposed front and crown are cut from the same stone. Keep the
// pavement edge 100 mm outside the lane, including at a dropped crossing.
const profile=[
 [0,-.37,-.39],[0,-.035,-.035],[.004,-.017,-.017],[.012,-.006,-.006],
 [.026,0,.01],[.159,0,.143],[.172,-.008,.158],[.174,-.017,.17]
]
const between=(a,b,t)=>add(a,add(b,a,-1),t)
export function footway(batch,p,q,side,top,next){
 const a=side*(p.width+.1),b=side*(q.width+.1),seed=71*p.s+599*side
 const point=(t,x,y)=>{
   const A=pos(p,a+side*x,top+y),B=pos(q,b+side*x,next+y)
   return between(A,B,t)
 }
 // Chamfer the butt joints into a shallow notch. The lower edge follows
 // the grade without a crack between two adjacent roadway sections.
 const cut=hash(seed)>.71?.33+.34*hash(seed+84):1
 for(const [lo,hi] of cut<1?[[0,cut],[cut,1]]:[[0,1]]){
   const tone=.748+.264*hash(seed+(lo?9:5))
   const rise=(hash(seed+(lo?23:51))-.5)*.0068
   const scar=hash(seed+101)>.6
   const centre=mix(lo,hi,.18+.64*hash(seed+290)),span=.021+hash(seed+87)*.034
   const row=(t,end)=>profile.map(([x,h],i)=>{
     // Plough scars break small wedges out of the top arris.
     const notch=scar?Math.max(0,1-Math.abs(t-centre)/span):0
     const chip=notch*(.006+.012*hash(5707*seed+i*317))
     const inset=(end?.003:chip)*Math.max(0,1-x/.044)
     const bevel=(end?.003:chip)*Math.max(0,1+h/.049)
     return point(t,x+inset,h+(end?0:rise)-bevel)
   })
   const at=[lo,lo+.006,...(scar?[centre-span,centre,centre+span]:[]),hi-.006,hi]
   const sections=at.map((s,i)=>row(s,i===0||i===at.length-1))
   for(let j=1;j<at.length;j++){
     const tint=tone*(j===1||j===at.length-1?.799:1)
     const color=[tint,1.008*tint,1.019*tint]
     for(let i=1;i<profile.length;i++){
       const A=sections[j-1],B=sections[j],x=profile[i-1][2],h=profile[i][2]-x
       batch.quad(A[i-1],B[i-1],B[i],A[i],color,at[j]-at[j-1],h,p.s+at[j-1],x)
     }
   }
 }
 // The paving runs down between driveway entrances and rises again.
 const block=side>0||p.s<357||p.s>421&&p.s<481
 const tint=block?[.979,1.,1.02]:[.86,.89,.92]
 const across=(x,y)=>[point(0,x,y),point(1,x,y)]
 const [u,v]=across(.174,-.015),[w,z]=across(1.38,-.015)
 batch.quad(u,v,z,w,tint,1,1.206,p.s,1)
 batch.quad(w,z,point(1,1.38,-.45),point(0,1.38,-.45),tint,1,.435,p.s,2.206)
 if((p.s+side*6.5-4.5)%26===0)inlet(batch,p,q,side)
 else if(hash(seed+52)>.42&&top>.066)silt(batch,p,q,side,seed)
}

// Gravel, fallen leaves and occasional grass in cracks. Nest the broad
// end of each tuft between stones, on the sloping shoulder of the road.
export function silt(batch,p,q,side,seed,lip=.1){
 const pick=()=>hash(seed+=413)
 const at=(s,l,h)=>{
   const y=h-.048*Math.max(0,lip-l)/.44
   return between(pos(p,side*(p.width+lip-l),y),pos(q,side*(q.width+lip-l),y),s)
 }
 const uv=[[0,6],[1,6],[.5,6.1]],mid=.136+.73*pick()
 for(let i=0;i<14;i++){
   const t=mid+.22*(pick()-.5),l=.006+.12*pick()**3
   const leaf=pick()>.89,r=leaf?.014+.021*pick():.003+.008*pick()
   const colour=leaf?[.42,.293,.123]:[.176,.153,.127].map(a=>a+.116*pick())
   const a=at(t-r,l,.003),b=at(t+r*.86,l+.24*r,.001)
   const tip=at(t+.31*r,l,.35*r+.002)
   for(const k of [-1,1]){
     const c=at(t-r*.26,l+k*.58*r,.002)
     batch.tri(a,tip,c,colour,uv);batch.tri(c,tip,b,colour,uv)
   }
 }
 if(pick()<.57)return
 for(let n=0;n<11;n++){
   const t=mid-.023+.046*pick(),r=.001+.0025*pick()
   const across=.023*pick(),lean=(pick()-.39)*.126,h=.021+pick()**2*.084
   const a=at(t-r,.001,0),b=at(t+r,.001,0),c=at(t+lean,across*1.6,h*.79)
   const u=at(t+lean*.34-r,across,h*.584),v=at(t+lean*.34+r,across,h*.584)
   const green=[.099+.13*pick(),.231+.121*pick(),.04+.04*pick()]
   batch.quad(a,b,v,u,green,1,.07,0,6)
   batch.tri(u,v,c,green,uv)
 }
}

// The two halves of the iron grating lie on different faces of the road
// deck. Interpolate each bar across the bank instead of projecting a decal.
function inlet(batch,p,q,side){
 const point=(s,x,y)=>{
   const z=y+Math.min(0,x)*(.048/.44)
   return between(pos(p,side*(p.width-x),z),pos(q,side*(q.width-x),z),s+.5)
 }
 function flat(l,r,x,y,h,c){
   const t=[c,.967*c,.932*c]
   const a=point(l,x,h),b=point(r,x,h),d=point(l,y,h),e=point(r,y,h)
   batch.quad(a,b,e,d,t,r-l,y-x,p.s+.5+l,4+x)
   for(const [k,v,w] of [[l,a,d],[r,b,e]])batch.quad(v,w,point(k,y,.001),point(k,x,.001),t,y-x,h,k,5)
 }
 for(const [a,b] of [[-.071,.0],[.0,.257]]){
   flat(-.294,-.26,a,b,.0067,1.28);flat(.26,.294,a,b,.0067,1.28)
 }
 for(const [x,y] of [[-.071,-.046],[.080,.104],[.232,.257]])flat(-.26,.26,x,y,.0067,1.16)
 for(let i=-5;i<=5;i++){
    const c=.047*i,r=.0105
    for(const [x,y] of [[-.046,0],[0,.080],[.104,.232]])flat(c-r,c+r,x,y,.005,1.)
 }
}

// UVs in metres. Below .5 is the granite profile, 1..2.206 is the
// walking surface measured from the inner joint, and 3.9+ is cast iron.
export const footwayShade=`
  vec2 st=vUV,dd=fwidth(st);
  float aa=clamp(.48*max(dd.x,dd.y),.0004,.044);
  float wear=nz(st*1.03),mottle=nz(st*vec2(.237,.86)+25.);
  vec3 chip=texture(soil,vec3(st*.94,8.)).rgb;
  vec3 grain=texture2D(concrete,st*.83).rgb;
  vec2 pores=texture2D(concreteN,st*.83).rg*2.-1.;
  float grit=dot(chip,vec3(.27,.58,.15));
  float salt=texture2D(rock,st*1.11).g;
  vec3 up_=abs(n.y)>.54?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 tangent=normalize(cross(n,up_)),across=cross(tangent,n);
  float stain=clamp(.38*wear+.48*mottle+.46*salt,0.,1.);
  vec2 relief=pores*.49;
  if(st.y>8.){
    vec2 grid=vec2(st.x,st.y-9.)/vec2(.3678,.265);
    grid.x+=mod(floor(grid.y),2.)*.5;
    vec2 f=fract(grid)-.5,gap=(.5-abs(f))*vec2(.3678,.265);
    float joint=min(gap.x,gap.y)+.004*(grit-.42);
    float block=noise(floor(grid));
    float bed=1.-smoothstep(.001-aa,.0037+aa,joint);
    float bevel=(1.-smoothstep(.002,.009+aa,joint))*(1.-bed);
    float tone=.884+.192*block+.21*(wear-.46);
    float stone=tone*(.213+.246*grain.g+.156*grit+.178*(salt-.32));
    float moss=smoothstep(.57,.817,stain*.67+wear*.38);
    base*=mix(vec3(stone),vec3(.11,.103,.091),bed*.79)+.047*bevel;
    base*=mix(vec3(1.),vec3(.655,.766,.47),moss*(.29+bed*.47));
    base*=mix(vec3(1.),vec3(1.09,1.,.877),block*.56);
    relief+=sign(f)*(gap.x<gap.y?vec2(1.,0.):vec2(0.,1.))*bevel*.52;
    ao*=1.-.33*bed;
  }else if(st.y>6.9){
    // Concrete cast in place, its grain, runs and lichen taken from where it is.
    vec2 q=vec2(dot(vP,tangent),dot(vP,across));
    vec3 cast_=texture2D(concrete,q*.55).rgb;
    float run=nz(vec2(q.x*5.3,q.y*.7)),blot=nz(q*1.9+7.),lichen=smoothstep(.6,.8,nz(q*8.)*.6+.5*blot);
    base*=(.3+.75*cast_.g)*(1.-.34*smoothstep(.42,.8,run)*(1.-abs(n.y)))*(.84+.3*blot);
    base=mix(base,base*vec3(.78,.86,.6),smoothstep(.45,.75,blot)*.6);
    base=mix(base,vec3(.42,.42,.33),lichen*.35);
    relief=(texture2D(concreteN,q*.55).rg*2.-1.)*.5;
  }else if(st.y>5.9){
    // Loose stones: broken rock, its grain taken from where it lies.
    vec2 lies=(vP.xz+vP.y*vec2(.73,.91))*3.7;
    base*=(.74+1.9*(st.y-6.))*(.62+1.2*texture2D(rock,lies).g);
    relief=(texture2D(concreteN,lies*.9).rg*2.-1.)*.5;
  }else if(st.y<.5){
    float band=fract(st.x);
    float seam=min(band,1.-band);
    // White inclusions, exposed chips and darker stone in the splash zone.
    float pitting=texture(soil,vec3(st*1.77,8.)).r;
    float quartz=.33+.22*grit+.18*salt+.075*grain.r+.23*(pitting-.42);
    float scuff=smoothstep(.57,.74,wear*.52+grit*.43+.16*salt);
    float toe=1.-smoothstep(-.158,-.013,st.y+.058*(wear-.46));
    float crack=1.-smoothstep(.001,.006+aa,seam+.008*(grit-.48));
    float lip=(1.-smoothstep(.004,.032,abs(st.y)))*scuff;
    float pits=smoothstep(.56,.78,nz(st*15.)*.64+.66*pitting);
    float weather=.7*nz(st*vec2(4.,2.))+.3*nz(st*vec2(14.,5.));
    quartz*=.835+.25*mottle+.31*(grain.g-.4)-.23*toe+.18*lip;
    quartz*=.946+.246*(weather-.46)-.187*pits+.33*(salt-.4);
    base*=quartz*(1.-.44*crack);
    base=mix(base,base*vec3(.68,.711,.556),toe*stain*(.24+.77*weather));
    ao*=.97-.31*toe-.22*crack;
    relief+=vec2(chip.r-.45,pitting-.41)*.38;
  }else if(st.y>3.){
    float scale=.124+.156*grit+.048*mottle;
    float rust=smoothstep(.555,.778,.54*nz(st*8.)+.31*grit+.24*stain);
    base*=scale*mix(vec3(1.),vec3(1.05,.82,.64),rust);
    if(st.y>4.9)base*=.32;
    relief*=.2;
  }else{
    vec2 p=st-vec2(0.,1.);
    float edge=min(p.y,abs(1.206-p.y));
    float border=1.-smoothstep(.002,.124,edge+.042*(grit-.48));
    float bitumen=.226+.158*grit+.14*(grain.g-.42)+.075*(wear-.5);
    float seam=1.-smoothstep(.002,.011+aa,edge);
    if(vC.b>1.){
      // Three to two running bond with worn, independently tinted pavers.
      vec2 size=vec2(.3015,.201);
      vec2 u=p/size;
      u.x+=.5*mod(floor(u.y),2.);
      vec2 f=fract(u)-.5;
      vec2 gap=(.5-abs(f))*size;
      float joint=min(gap.x,gap.y)+.004*(grit-.457);
      float block=noise(floor(u));
      float trench=1.-smoothstep(.001-aa,.003+aa,joint);
      float bevel=(1.-smoothstep(.002,.007+aa,joint))*(1.-trench);
      float tone=.785+.212*block+.198*(wear-.45);
      float stone=tone*(.244+.212*grain.g+.132*grit+.15*(salt-.32));
      base*=mix(vec3(stone),vec3(.154,.15,.142),trench*.79)+.048*bevel;
      base*=mix(vec3(1.),vec3(1.09,1.,.877),block*block*.56);
      relief+=sign(f)*(gap.x<gap.y?vec2(1.,0.):vec2(0.,1.))*bevel*.53;
      ao*=1.-.29*trench;
    }else{
      base*=bitumen*(.907+.224*mottle);
    }
    ao*=1.-.23*border-.34*seam;
    float patina=nz(p*2.9)*.35+stain*.65+.16*(grit-.42);
    base*=1.-.145*smoothstep(.52,.77,patina)-.29*seam;
    base=mix(base,base*vec3(.67,.768,.493),border*smoothstep(.42,.91,stain));
  }
  normal=normalize(n+tangent*relief.x+across*relief.y);
  soak=0.;
`
