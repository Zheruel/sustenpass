import {pos,box,mult,add} from './graphics.js'
import {hash} from './margin.js'

// The distances to bed and head joints are in metres. Shift the individual
// arrises with local stone grain instead of repeating one photographed bond.
export const graniteShader=`
  if(style==9.||style==10.){
    vec3 surface=normalize(cross(dFdx(vP),dFdy(vP)));
    if(dot(surface,cameraPosition-vP)<0.)surface=-surface;
    n=surface;
    vec3 w=abs(n);
    vec2 faceUV=w.y>.62?vP.xz:w.x>w.z?vP.zy:vP.xy;
    vec2 st=style==9.?faceUV:vUV;
    vec2 stone=mat2(.991,.134,-.134,.991)*faceUV;
    w*=w;
    vec2 east=vP.zy*.911,north=vP.xy*.889;
    vec3 texel=texture2D(rock,east).rgb*w.x+texture2D(rock,north).rgb*w.z+texture2D(rock,vP.xz).rgb*w.y;
    float rough=texture2D(concrete,stone*1.52).g;
    float fissure=fb(st*7.7);
    float weather=fb(st*.451);
    vec3 mineral=mix(vec3(texel.g),texel,.32)*1.02+vec3(rough)*.54-.055;
    vec3 bump=texture2D(rockN,stone*1.26).rgb*2.-1.;
    normal=normalize(n+vec3(-n.z*bump.x,bump.y,n.x*bump.x)*.59);
    float lichen=smoothstep(.706,1.016,weather+.232*(rough-.4)+.211*(fissure-.5));
    float bed=1.;
    if(style==10.){
      // A broken bond with a mixture of deep and shallow courses.
      float x=st.x,y=st.y;
      float warp=fb(vec2(x*.36,y*1.27));
      float drift=.12*(warp-.5)+.018*(fissure-.5)+.018*(texel.g-.36);
      float tier=(y+drift)*4.41+.096*sin(y*13.85+.22*x)+.118*sin(y*6.92-.33*x);
      float row=floor(tier);
      float scale=.306+.235*noise(vec2(row,7.));
      float stepX=(x+.015*fissure+.019*bump.x+.009*rough)/scale+noise(vec2(row,4.35));
      float cell=floor(stepX);
      float shift=.667*(noise(vec2(cell,row))-.5);
      float next=.667*(noise(vec2(cell+1.,row))-.5);
      float u=fract(stepX);
      if(u<shift){cell-=1.;u+=1.;next=shift;shift=.667*(noise(vec2(cell,row))-.5);}
      if(u>1.+next){cell+=1.;u-=1.;shift=next;next=.667*(noise(vec2(cell+1.,row))-.5);}
      float unit=noise(vec2(cell,row+12.));
      float a=min(u-shift,1.+next-u)*scale;
      float b=min(fract(tier),1.-fract(tier))*.226;
      float mortar=min(a,b)-.00086-.005*(rough-.46)-.013*(1.-smoothstep(.0,.032,max(a,b)));
      float aa=clamp(.53*length(fwidth(st)),.0009,.03);
      float edge=smoothstep(-aa,aa,mortar);
      bed=smoothstep(.0,.025,mortar);
      float bevel=(1.-smoothstep(.0,.013+aa,mortar))*edge;
      normal=normalize(normal+bevel*(a>b?vec3(0.,sign(fract(tier)-.5),0.):vec3(-n.z,0.,n.x)*sign(u-.5))*.86);
      float hue=noise(vec2(cell+31.,row+5.));
      mineral*=mix(vec3(.985,.995,1.),vec3(1.07,1.0,.90),hue*hue)*(.71+.55*unit)*(.74+.29*bed);
      mineral=mix(vec3(.327,.326,.322)*(.84+.38*rough),mineral,edge);
      float seep=fb(vec2(x*1.73,y*.236));
      // Moisture creeps up from the base and follows the mortar.
      float damp=(1.-smoothstep(.02,.58,y+.16*(fissure-.5)))*smoothstep(.42,.7,.6*seep+.55*fb(vec2(x*.17,4.)));
      mineral*=1.-.36*smoothstep(.55,.98,seep+.25*(1.-bed))-.32*damp;
      lichen+=.39*(1.-bed)*(1.-smoothstep(.07,.53,y))*smoothstep(.4,.7,fb(vec2(x*.17,4.)));
    }
    ao*=mix(.887,1.,bed);
    base=max(mineral,vec3(.025))*vC*(.84+.32*weather);
    if(style==9.){
      // Rain bleaches the crown but darkens the lower arris and the
      // vertical streaks on the old granite blocks.
      float rainwash=fb(st*vec2(8.7,1.38)+.21*rough);
      float foot=1.-smoothstep(.07,.41,vUV.y+.11*(weather-.5));
      if(vUV.x< -1.5){
        float stain=fb(vec2(st.x*14.,st.y*2.7)+.4*rough);
        float pit=smoothstep(.43,.75,fb(st*28.)+.13*(rough-.45));
        float patch_=fb(st*6.32+.19*rough);
        float bloom=smoothstep(.567,.89,.64*patch_+.28*stain+.19*pit+.34*rough-.07);
        vec2 bark=texture2D(rockN,faceUV*2.35).xy*2.-1.;
        float veins=texture2D(rock,faceUV*2.35).g;
        base*=.63+.54*stain+.37*(pit-.5)+.55*(texel.g-.33)+.88*(veins-.31);
        base=mix(base,vec3(.525,.54,.477)*(.79+.49*fissure),bloom*.63);
        normal=normalize(normal+.62*vec3(-n.z*bark.x,bark.y,n.x*bark.x));
        base*=1.-.276*foot;
        lichen+=.62*smoothstep(.54,.84,patch_+.17*stain+.28*foot);
      }
      lichen*=.42+.69*foot;
      base*=.93+.091*max(0.,surface.y)+.24*(rainwash-.4)-.29*foot;
    }
    base=mix(base,base*vec3(.739,.786,.573),sat(lichen)*.5);
  } else `

// Chipped, tapered granite capstones with a bevelled section.
const oct=[[-1,-.77],[-.77,-1],[.77,-1],[1,-.77],[1,.77],[.77,1],[-.77,1],[-1,.77]]
function dressed(batch,p,y,w,h,d,seed,tint,chip,fit){
 const start=batch.p.length/3
 for(let row=0;row<4;row++){
   const height=[0,.18,.932,1][row],size=[.957,1,.981,.936][row]
   oct.forEach(([x,z],i)=>{
     const jitter=chip*(hash(seed+row*13+i)-.5)
     const u=w*.5*x*size+jitter,v=d*.5*z*size+jitter*.5
     const level=y+height*h+chip*(hash(seed+row*19+i+220)-.5)
     const point=fit(u,v,level)
     const a=batch.vertex(point,[0,1,0],p.s+v,y+height*h,row===0?mult(tint,.79):tint)
     if(row){
       const b=i===7?a-7:a+1
       batch.indices.push(a-8,b-8,b,b,a,a-8)
     }
   })
 }
 for(let i=1;i<7;i++)batch.indices.push(start+24,start+24+i,start+25+i)
}
// Fit every corner to the surveyed rise, width and crossfall. The crown
// also follows the rapid drop at the ends of the wall and on a return.
export function coping(bs,p,q,a,b,side,h1,h2,length=1,sill=false){
 const count=sill&&hash(p.s-319)>.43?3:Math.max(1,Math.round(length*2))
 let start=0
 for(let i=0;i<count;i++){
   const seed=p.s*1971+side*71+i*109
   const end=i===count-1?1:(i+.79+.42*hash(seed))/count
   const middle=(start+end)*.5
   const tint=sill?.63+.347*hash(seed+81):.862+.218*hash(seed+81)
   const fit=(u,v,h)=>{
     const x=pos(p,a+side*.208+u,h1+h)
     const z=pos(q,b+side*.208+u,h2+h)
     return add(x,add(z,x,-1),middle+v/length)
   }
   dressed(bs[9],p,sill?-.286:-.106,.565,sill?.302:.132,(end-start)*length+.009,seed,[tint,tint,tint],sill?.024:.014,fit)
   start=end
 }
}
// The older stones are rounded around the back with a saddle on top.
// Higher up the pass each gneiss prism keeps the corners of the split.
export function marker(bs,p,side,linked=false){
 const seed=p.s*91+side*331,round=p.y<1630
 const h=linked?.701:round?.623+.123*hash(seed+17):.48+.109*hash(seed+17)
 const a=side*(p.width+.513),w=.165+.029*(hash(seed+19)-.5)
 const d=round?w:.11+.02*hash(seed+17)
 const lean=linked?0:(hash(seed+67)-.5)*.084
 const turn=linked?0:(hash(seed+13)-.5)*.33
 const c=Math.cos(turn),s=Math.sin(turn)
 const grey=.674+.327*hash(seed+1)
 const tint=[grey,grey*1.013,grey*1.041]
 const b=bs[9],start=b.p.length/3
 const section=round?Array.from({length:14},(_,j)=>{
   const a=j*2*Math.PI/14
   return [Math.max(-.87,Math.cos(a)),Math.sin(a)]
 }):[[-1,-.72],[-.81,-1],[.25,-1],[.78,-1],[1,-.73],[1,.02],[1,.81],[.77,1],[-.06,1],[-.819,1],[-1,.66],[-1,.01]]
 const m=section.length
 for(let k=0;k<5;k++)for(let j=0;j<m;j++){
   const [u,v]=section[j],id=seed+371*j+k*81
   const nick=hash(seed+143*j),wear=hash(id)
   const size=(round?[1.09,1,.902,.831,.776]:[1.012,1,1.012,.98,.897])[k]
   const split=round?.46:1
   const r=size+.11*(wear-.48)*split-(k>=3&&nick<.2?.137*split:0)
   const top=h+split*(.012*u+.017*v+.021*(nick-.5))
   const y=[-.306,-.014,.29+.154*(wear-.5),top-.016-(.013+.033*split)*hash(id+12),top][k]
   const x=w*r*u,z=d*r*v
   const point=pos(p,a+side*(x*c-z*s+lean*y),y,x*s+z*c)
   const ix=b.vertex(point,[0,1,0],-2-p.s,y,mult(tint,.894+.198*hash(id+537)))
   if(k){
     const n=j===m-1?ix+1-m:ix+1
     b.indices.push(ix-m,n-m,ix,ix,n-m,n)
   }
 }
 const centre=b.vertex(pos(p,a+side*lean*h,h+.004),[0,1,0],-2-p.s,h,tint)
 for(let j=0;j<m;j++)b.indices.push(centre,start+4*m+j,start+4*m+(j+1)%m)
 if(round){
   const x=a+side*lean*h,metal=[.398,.38,.35]
   // Short studs remain in some crowns after the linking tube is gone.
   if(linked||hash(seed+553)>.55){
     box(bs[6],p,x,h+.013,0,.137,.032,.096,metal)
     for(const u of [-.048,.048])box(bs[6],p,x+side*u,h+.046,0,.016,.067,.042,metal)
     if(linked)box(bs[6],p,x,h+.096,0,.116,.017,.041,metal)
   }
 }
 return h
}

const seat=[.208,.217,.221]

export function delineator(bs,p,x,side){
 // A bevelled hollow marker with a slanting cap and a recessed reflector.
 // Negative U selects the splash stain, V is height above ground.
 const dark=[.081,.087,.094],ivory=[.842,.848,.82],shell=bs[0]
 // Ploughs catch these: most are a little off, some are badly bent.
 const caught=hash(p.s*3+side*17)>.78
 const lean=side*(caught?.07+.1*hash(p.s+side*5):(hash(p.s*7+side)-.5)*.05),along=(hash(p.s*11-side)-.5)*(caught?.16:.04)
 const point=(i,h)=>{const [u,v]=oct[i%8];return pos(p,x+.06*u+lean*Math.max(0,h),h-.017*u*side,.052*v+along*Math.max(0,h))}
 for(const [low,high,tint] of [[-.26,.69,ivory],[.69,.912,dark],[.912,1.01,ivory]]){
   for(let i=0;i<8;i++)shell.quad(point(i,low),point(i+1,low),point(i+1,high),point(i,high),tint,0,high-low,-1,low)
 }
 for(let i=1;i<7;i++)shell.tri(point(0,1.01),point(i,1.01),point(i+1,1.01),ivory)
 box(shell,p,x+lean*.803,.803,along*.803,.083,.151,.117,seat)
 box(bs[7],p,x+lean*.803,.803,along*.803,.066,.119,.122,side>0?[1.,.96,.826]:[.94,.945,.94])
}
