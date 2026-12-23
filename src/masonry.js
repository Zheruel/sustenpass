import {pos,box,mult} from './graphics.js'
import {hash,run,boundary} from './margin.js'

// The distances to bed and head joints are in metres. Shift the individual
// arrises with local stone grain instead of repeating one photographed bond.
export const graniteShader=`
  if(style==9.||style==10.){
    vec3 surface=normalize(cross(dFdx(vP),dFdy(vP)));
    if(dot(surface,cameraPosition-vP)<0.)surface=-surface;
    n=surface;
    vec2 st=style==9.?vec2(vP.x+vP.z,vP.y):vUV;
    vec2 stone=vec2(dot(vP.xz,vec2(.82,.514)),vP.y+vP.z*.21);
    vec3 w=abs(n);
    w*=w;
    vec2 east=vP.zy*.911,north=vP.xy*.889;
    vec3 texel=texture2D(rock,east).rgb*w.x+texture2D(rock,north).rgb*w.z+texture2D(rock,vP.xz).rgb*w.y;
    float rough=texture2D(concrete,stone*1.52).g;
    float fissure=fb(st*7.7);
    float weather=fb(st*.451);
    vec3 mineral=mix(vec3(texel.g),texel,.18)*.733+vec3(rough)*.423+.107;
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
      mineral*=mix(vec3(.985,.995,1.),vec3(1.07,1.0,.90),hue*hue)*(.90+.42*unit)*(.84+.23*bed);
      mineral=mix(vec3(.327,.326,.322)*(.84+.38*rough),mineral,edge);
      float seep=fb(vec2(x*1.73,y*.236));
      float weep=length(vec2(mod(x+.6,5.)-2.5,y-.322));
      float drain=(1.-smoothstep(.026,.039,weep))*step(.8,vC.z);
      mineral*=1.-.25*smoothstep(.55,.98,seep+.25*(1.-bed))-.85*drain;
      lichen+=.39*(1.-bed)*(1.-smoothstep(.07,.53,y));
    }
    ao*=mix(.887,1.,bed);
    base=mineral*vC*(.911+.226*weather);
    if(style==9.){lichen*=.209;base*=1.13;}
    base=mix(base,base*vec3(.739,.786,.573),sat(lichen)*.5);
  } else `

// Chipped, tapered granite posts and capstones share one bevelled section.
const oct=[[-1,-.77],[-.77,-1],[.77,-1],[1,-.77],[1,.77],[.77,1],[-.77,1],[-1,.77]]
function dressed(batch,p,l,y,w,h,d,seed,tint,chip){
 const start=batch.p.length/3
 for(let row=0;row<4;row++){
   const height=[0,.18,.89,1][row],size=[.944,1,.97,.845][row]
   oct.forEach(([x,z],i)=>{
     const jitter=chip*(hash(seed+row*13+i)-.5)
     const u=w*.5*x*size+jitter,v=d*.5*z*size+jitter*.5
     const point=pos(p,l+u,y+height*h+chip*(hash(seed+row*19+i+220)-.5),v)
     const a=batch.vertex(point,[0,1,0],p.s+v,y+height*h,row===0?mult(tint,.79):tint)
     if(row){
       const b=i===7?a-7:a+1
       batch.indices.push(a-8,b-8,b,b,a,a-8)
     }
   })
 }
 for(let i=1;i<7;i++)batch.indices.push(start+24,start+24+i,start+25+i)
}
export function coping(bs,p,q,a,b,side,h1,h2,road){
 const cut=.378+.212*hash(p.s)
 for(const [start,end] of [[0,cut],[cut,1]]){
   const f=(start+end)*.5
   const c=road.at(p.s+f)
   const top=h1*(1-f)+h2*f
   const tint=.891+.189*hash(2*p.s+Math.round(start+.21))
   dressed(bs[9],c,a*(1-f)+b*f+.219*side,top-.097,.502,.123,end-start+.017,p.s*49+Math.round(start*30),[tint,tint,tint],.013)
 }
}
export function marker(bs,p,side){
 const seed=p.s*91
 const h=.63+.065*hash(seed+17)
 const a=side*(p.width+.513)
 const value=.998+.19*hash(seed+1)
 dressed(bs[9],p,a,-.285,.342+.046*hash(seed),h+.285,.334+.076*hash(seed+8),seed,[value,value*1.023,value*1.035],.034)
 if(p.s%15===0){
   box(bs[0],p,a,h-.121,0,.097,.109,.409,[.218,.211,.20])
   box(bs[7],p,a,h-.121,0,.072,.077,.412,[.857,.813,.671])
 }
}

const section=[[.415,.047],[.435,-.016],[.495,-.068],[.541,-.068],[.598,-.008],[.646,-.068],[.712,-.068],[.765,.045],[.738,.067]]
export function barrier(bs,p,q,road,side){
 const s=p.s
 const a=run(road,s,side,1,4),b=boundary(road,q.s,side)===1?run(road,q.s,side,1,4):0
 const overlap=s%4===0
 const joint=overlap?.008:0
 function pt(r,amount,i,over=0){
   const [height,offset]=section[i]
   return pos(r,side*(r.width+.47+offset+.303*(1-amount)-over),height-.882*(1-amount))
 }
 for(let i=1;i<section.length;i++){
   const col=mult([.832,.875,.91],i===4||i===8?.77:.99)
   bs[6].quad(pt(p,a,i-1,joint),pt(q,b,i-1),pt(q,b,i),pt(p,a,i,joint),col)
   if(overlap){
     const u=road.at(s-.165)
     bs[6].quad(pt(u,run(road,u.s,side,1,4),i-1,joint),pt(p,a,i-1,joint),pt(p,a,i,joint),pt(u,run(road,u.s,side,1,4),i,joint),col)
   }
 }
 if(a>.41&&s%2===0){
   const x=(p.width+.582+.303*(1-a))*side
   const h=.71-.882*(1-a)
   box(bs[6],p,x,h*.5-.135,0,.132,h+.27,.042,[.722,.777,.824])
   for(const d of [-.061,.061])box(bs[6],p,x,h*.5-.135,d,.14,h+.27,.016,[.854,.883,.908])
   box(bs[6],p,x-side*.096,h-.116,0,.112,.187,.113,[.67,.708,.723])
   for(const z of overlap?[-.041,.033]:[0]){
     for(const y of [.516,.685]){
       box(bs[6],p,x-side*.196,h+y-.71,z,.039,.039,.042,[.514,.554,.611])
       box(bs[6],p,x-side*.219,h+y-.71,z,.014,.026,.028,[.939,.96,.976])
     }
   }
   if(s%12===0)box(bs[7],p,x-.204*side,h-.058,0,.042,.085,.081,[.89,.792,.663])
 }
}

