import {pos,box,obox,mult} from './graphics.js'
import {bridgePipes,hash,run,boundary} from './margin.js'

const steel=[.761,.775,.784],zinc=[.81,.819,.826],iron=[.565,.586,.608]
const seat=[.145,.153,.168]
const ring=n=>Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)])
const circle=ring(10),bolt=ring(12),nut=ring(6)
function normal(p,l,h,f=0){
 const k=1/Math.hypot(l,h,f)
 return [(f*p.c-p.sn*l)*k,k*h,(p.c*l+p.sn*f)*k]
}

function bridge(batch,start,n,closed=true){
 for(let i=0;i<(closed?n:n-1);i++){
   const j=start+i,k=start+(i+1)%n
   batch.indices.push(j,k,k+n,k+n,j+n,j)
 }
}

// Round carriage heads over a thin oxide ring. The screws on a pipe
// clamp have a smaller hexagonal head.
function stud(batch,p,x,y,z,side,r=.018,hex=false){
 const path=hex?nut:bolt,start=batch.p.length/3
 for(const [w,d,c] of [[1.09,0,seat],[.94,.165,iron]])for(const [a,b] of path){
    batch.vertex(pos(p,x-side*r*d,y+a*r*w,z+b*r*w),normal(p,-side,.86*a,.86*b),6,0,c)
 }
 bridge(batch,start,path.length)
 const head=batch.vertex(pos(p,x-side*r*.59,y,z),normal(p,-side,0),6,0,zinc)
 for(let i=0;i<path.length;i++)batch.indices.push(head,start+path.length+i,start+path.length+(i+1)%path.length)
}

export function reflector(bs,p,l,y,side){
 // Two recessed prismatic lenses on a wedge angled into the lane. The
 // steel tongue attaches to the post or the trough behind the reflector.
 box(bs[6],p,l+.046*side,y,0,.09,.062,.032,iron)
 const body=bs[6],lens=bs[7]
 const at=(u,v,dir,d=0)=>pos(p,l+side*u,y+v,dir*(.033+.48*u+d))
 for(let i=0;i<8;i++){
   const [u,v]=corners[i],[a,b]=corners[(i+1)%8]
   const start=s=>at(u*.034,v*.056,s),end=s=>at(a*.034,b*.056,s)
   body.quad(start(-1),start(1),end(1),end(-1),seat)
 }
 for(const dir of [-1,1]){
   const tint=dir===-side?[1.,.892,.668]:[.907,.921,.94]
   const centre=lens.vertex(at(0,0,dir,.004),normal(p,-side*.48,0,dir),3.5,.5,tint)
   for(let i=0;i<8;i++){
     const [u,v]=corners[i],[a,b]=corners[(i+1)%8]
     const point=at(u*.026,v*.047,dir,.004)
     body.quad(at(u*.034,v*.056,dir),at(a*.034,b*.056,dir),at(a*.026,b*.047,dir,.004),point,seat)
     lens.vertex(point,normal(p,-side*.48,0,dir),3.5+.5*u,.5+.5*v,tint)
     lens.indices.push(centre,centre+i+1,centre+(i+1)%8+1)
   }
 }
}

// Cross section in metres from the verge. The bends have their own
// shoulders so the long sky reflections roll off the two flat crests.
const folds=[
 [.455,.033,.52],[.441,.034,.66],[.432,.027,.79],[.431,.016,.9],
 [.474,-.055,.94],[.481,-.064,.99],[.489,-.069,1],[.496,-.069,1],
 [.521,-.069,1],[.529,-.068,.97],[.537,-.062,.92],[.569,-.018,.78],
 [.582,-.007,.67],[.592,-.003,.65],[.602,-.007,.72],[.612,-.017,.80],
 [.651,-.061,.95],[.660,-.067,.99],[.668,-.069,1],[.693,-.069,1],
 [.702,-.068,1],[.710,-.063,1],[.718,-.053,1],[.756,.014,1],
 [.758,.025,.97],[.751,.034,.85],[.734,.034,.64]
].map(([y,x,ao],i,rows)=>{
 const [lo,a]=rows[Math.max(0,i-1)],[hi,b]=rows[Math.min(rows.length-1,i+1)]
 return {x,y,ao,l:lo-hi,h:b-a}
})

// A box whose uv carries the height over the road, for rust and spray at the
// foot. It may lean: [sideways,along] metres for each metre of height.
function steelPost(batch,p,l,y,f,w,h,length,col,lean=[0,0]){
 const r=[-p.sn*w/2,p.bank*w/2,p.c*w/2],along=[p.c*length/2,p.grade*length/2,p.sn*length/2]
 const up=[(-p.sn*lean[0]+p.c*lean[1])*h/2,h/2,(p.c*lean[0]+p.sn*lean[1])*h/2]
 const from=batch.uv.length
 obox(batch,pos(p,l+lean[0]*Math.max(0,y),y,f+lean[1]*Math.max(0,y)),r,up,along,col,true)
 for(let i=from;i<batch.uv.length;i+=2){
   // The fifth face is the top: all of it is high.
   const u=batch.uv[i],v=i>=from+32?1:batch.uv[i+1]
   batch.uv[i]=3.5+u*.5;batch.uv[i+1]=y+(v-.5)*h
 }
}
// Where a plough blade or a bumper has caught the rail: 0 to 1.
function struck(s,side){
 const k=Math.floor(s/29)
 if(hash(k*7.31+side*3.7)>.5)return 0
 const reach=Math.abs(s-(k*29+4+Math.floor(hash(k*1.93+side*5)*21)))
 return reach>2?0:(.5+.5*Math.cos(Math.PI*reach/2.6))*(.35+.65*hash(k*3.11+side*11))
}

export function barrier(bs,p,q,road,side){
 const s=p.s,a=run(road,s,side,1,4),b=boundary(road,q.s,side)===1?run(road,q.s,side,1,4):0
 const joint=s%4===0&&a===1
 const batch=bs[6],detail=bs[12]
 const colour=mult(steel,.91+.119*hash(Math.floor(s/4)+side*19))
 function press(r,amount,extra=0,under=false){
   const start=batch.p.length/3,dent=struck(r.s,side)
   for(const {x,y,ao,l,h} of folds){
     // A blow creases the ribs unevenly and rubs the zinc brown.
     const bent=dent*(.055+.27*(y-.6))*(1+.18*Math.sin(y*47+r.s))
     const u=side*(r.width+.47+x+.303*(1-amount)-extra+bent)
     const n=normal(r,side*l-r.bank*h,h,-r.grade*h)
     const c=mult(colour,under?.32:ao)
     batch.vertex(pos(r,u,y-.882*(1-amount)-.028*dent),n,8+r.s,y,[c[0]*(1+.13*dent),c[1],c[2]*(1-.13*dent)])
   }
   return start
 }
 if(joint){
   // The next length laps the previous one. Turn its exposed cut edge
   // back to the old skin so it has thickness even from a low camera.
   const lip=road.at(s-.205),level=run(road,lip.s,side,1,4)
   const root=press(lip,level,-.001,true)
   const front=press(lip,level,.005)
   bridge(batch,root,folds.length,false)
   bridge(batch,front,folds.length,false)
 }
 const start=press(p,a,joint?.004:0)
 press(q,b)
 bridge(batch,start,folds.length,false)
 if(a<.41||s%2)return
 const dent=struck(s,side),h=.71-.882*(1-a)
 // No post stands quite plumb, and a struck one is pushed back.
 const lean=[side*(dent*.09+(hash(s*5.13+side)-.4)*.035),(hash(s*2.77-side)-.5)*(.03+.12*dent)]
 const foot=(p.width+.583+.303*(1-a))*side,x=foot+lean[0]*(h-.118)
 const tint=[1+.11*dent,1,1-.11*dent]
 const shade=c=>[c[0]*tint[0],c[1],c[2]*tint[2]]
 // I-section post with a folded stand-off seated behind the trough.
 steelPost(batch,p,foot,h*.5-.135,0,.12,h+.27,.018,shade(iron),lean)
 for(const d of [-.055,.055])steelPost(batch,p,foot,h*.5-.135,d,.126,h+.27,.011,shade(steel),lean)
 box(batch,p,x-side*.083,h-.118,0,.064,.175,.1,iron)
 box(detail,p,x-side*.102,h-.118,0,.014,.042,.127,steel)
 stud(detail,p,x-side*.118,h-.118,0,side,.015,true)
 if(joint){
   for(const shift of [-.16,-.058]){
     const r=road.at(s+shift)
     for(const y of [.508,.681])stud(detail,r,(r.width+.395)*side,y-.882*(1-run(road,r.s,side,1,4)),0,side)
   }
 }
 if(s%12===0)reflector(bs,p,x-.204*side,h-.118,side)
}

// Constant radial normals across spans keep both pipes round on bends.
// Negative longitudinal UV distinguishes the pipe from pressed sheet.
export function cylinder(batch,p,q,l,r,y,radius,colour){
 const start=batch.p.length/3
 for(const [at,x] of [[p,l],[q,r]])for(const [a,b] of circle){
    batch.vertex(pos(at,x+radius*a,y+radius*b),normal(at,a,b,-at.grade*b),-8-at.s,y+radius*b,colour)
 }
 bridge(batch,start,circle.length)
}

// The steel bridge parapet is welded to a creased upright on an anchor
// plate. Keep the four pipes, their fittings and their post together if
// a car tears away a length of the rail.
export function bridgeRail(bs,p,q,side,start,end){
 const x=r=>side*(r.width+.481)
 const metal=[.562,.589,.586]
 const upright=(r,cap)=>{
   const a=x(r)+side*.069
   box(bs[6],r,a,.091,0,.191,.031,.211,iron)
   box(bs[6],r,a,.528,0,.067,.853,.077,metal)
   box(bs[6],r,a+side*.026,.525,0,.021,.854,.103,iron)
   box(bs[12],r,a,.964,0,.076,.027,.101,zinc)
   for(const y of bridgePipes){
     box(bs[12],r,a-side*.033,y,0,.043,.081,.082,iron)
     stud(bs[12],r,a-side*.051,y,.018,side,.009,true)
   }
   for(const d of [-.076,.076])for(const u of [-.066,.066])
     box(bs[12],r,a+u,.114,d,.023,.02,.023,zinc)
   if(r.s%12===0||cap)reflector(bs,r,a-side*.082,.618,side)
 }
 for(const y of bridgePipes)cylinder(bs[6],p,q,x(p),x(q),y,y>.8?.033:.022,metal)
 if(start||p.s%2===0)upright(p,start)
 if(end)upright(q,true)
 for(const [active,r,dir] of [[start,p,-1],[end,q,1]])if(active){
   const axis=x(r)
   box(bs[6],r,axis,.614,dir*.015,.066,.72,.036,iron)
 }
}

const corners=[[-1,-.825],[-.834,-1],[.836,-1],[1,-.821],[1,.845],[.831,1],[-.84,1],[-1,.81]]
function timber(batch,p,x,side){
 const seed=p.s+274+27*side
 const wood=mult([.467,.37,.277],.84+.28*hash(seed))
 const top=.861+.028*(hash(seed+1)-.5)
 const point=(i,y,scale=1)=>{
   const [u,v]=corners[i%8]
   return pos(p,x+.065*u*scale,y-.008*v-.006*side*u,.068*v*scale)
 }
 // Chamfer the end grain and continue the texture across the corner.
 let offset=-11-Math.floor(hash(seed+2)*47)
 for(let i=0;i<8;i++){
   const w=i%2?.114:.016
   batch.quad(point(i,-.23),point(i+1,-.23),point(i+1,top),point(i,top),wood,w,top+.23,offset,-.23)
   batch.quad(point(i,top),point(i+1,top),point(i+1,top+.007,.88),point(i,top+.007,.88),mult(wood,1.14),w,.007,offset,top)
   offset+=w
 }
 for(let i=1;i<7;i++)batch.tri(point(0,top+.007,.88),point(i,top+.007,.88),point(i+1,top+.007,.88),mult(wood,1.24))
}

function clip(batch,p,x,y,side){
 // A saddle wraps the outside of the pipe. Two flat tabs bolt into the post.
 const start=batch.p.length/3
 const path=[[-.023,-.061],[-.023,-.034],[-.016,-.029],[.006,-.028],[.022,-.019],
  [.029,0],[.022,.019],[.006,.028],[-.016,.029],[-.023,.034],[-.023,.061]]
 for(const z of [-.025,.025])for(let i=0;i<path.length;i++){
    const [a,b]=path[i],[l,h]=path[Math.max(0,i-1)],[r,k]=path[Math.min(path.length-1,i+1)]
    batch.vertex(pos(p,x-side*a,y+b,z),normal(p,side*(h-k),l-r),0,0,zinc)
 }
 bridge(batch,start,path.length,false)
 for(const dir of [-1,1])stud(batch,p,x+side*.022,y+dir*.046,0,side,.009,true)
}

function post(bs,p,l,side){
 const x=l+.09*side
 timber(bs[0],p,x,side)
 box(bs[6],p,x,.022,0,.142,.197,.149,iron)
 box(bs[12],p,x,.12,0,.15,.014,.154,steel)
 for(const y of [.48,.75])clip(bs[12],p,l,y,side)
 if(p.s%12===0)reflector(bs,p,l-.012*side,.61,side)
}

// Keep all the hardware in the same three-metre breakaway span as the
// post, including the posts at either end of the run.
export function pipeRail(bs,p,q,a,b,side,end,start){
 for(const y of [.48,.75])cylinder(bs[6],p,q,a,b,y,.024,steel)
 if(p.s%3===0||start)post(bs,p,a,side)
 if(end)post(bs,q,b,side)
}

// Longitudinal UVs follow the bent sheet and the pipes, including after
// a crash. Keep fine crystalline grain out of the distant highlights.
export const galvanized=`
    bool sheet=vUV.x>7.,pipe=vUV.x< -7.;
    vec2 st=(sheet||pipe)?vec2(abs(vUV.x),vUV.y):vec2(dot(vP.xz,vec2(.81,.47)),vP.y);
    float near=1.-smoothstep(8.,45.,d);
    vec3 e=normalize(cameraPosition-vP);
    float patina=nz(st*vec2(2.17,4.35));
    float flow=nz(st*vec2(39.,8.52)+4.);
    float grit=0.,shadow=1.,wear=0.;
    if(near>.001){
      // Crystallised zinc, pitting and narrow streaks of rain wash.
      vec2 uv=st*.512;
      vec3 grain=texture2D(rockN,uv*5.61).rgb*2.-1.;
      float freckles=texture2D(rock,uv*6.37).g;
      grit=(grain.g*.36+freckles-.29)*near;
      vec3 t=normalize(vec3(-n.z,.0007,n.x));
      normal=normalize(n+(t*grain.r+cross(n,t)*grain.g)*near*.118);
      if(sheet){
        float splice=mod(st.x+2.205,4.)-2.;
        float width=clamp(fwidth(st.x),.001,.17);
        float hem=(1.-smoothstep(.0,.004+width,abs(splice)))*.004/(.004+width);
        float stain=nz(st*vec2(157.,13.14)+grit*1.41);
        float low=1.-smoothstep(.466,.73,st.y);
        float joint=1.-smoothstep(.01,.14,abs(splice));
        float splash=low*smoothstep(.19,.85,stain+.32*(patina-.5));
        wear=(splash*.24+joint*(.14+.24*patina)+.15*flow+.13*patina)*near;
        // A faint halo around each fastening, with an oxide trail below.
        vec2 head=vec2(min(abs(splice-.045),abs(splice-.147)),min(abs(st.y-.508),abs(st.y-.681)));
        float seat=1.-smoothstep(.016,.039+width,length(head));
        float saddle=1.-smoothstep(.58,.597,st.y)+smoothstep(.6,.65,st.y);
        shadow-=near*(hem*.45+seat*.21*(1.-smoothstep(.015,.055,width))+.062*(1.-saddle)*flow);
        wear+=near*seat*.29;
      }else if(pipe){
        float strap=1.-smoothstep(.022,.106,abs(mod(st.x-6.5,3.)-1.5));
        shadow-=strap*near*.42;
        wear=near*(.12+strap*.47);
      }
    }
    vec3 r=reflect(-e,normal);
    float grazing=pow(1.-sat(dot(n,e)),3.1);
    float streak=nz(vec2(st.x*.69,st.y*87.));
    float age=.853+.165*patina+.061*flow+.34*grit+.076*streak;
    vec3 alloy=base*age*mix(vec3(1.),vec3(.78,.716,.628),smoothstep(.35,.894,wear+grit*.54));
    vec3 earth=skyLight(vec3(.316,.314,.311))+.071*sunTone()*vis;
    vec3 up=mix(skyLight(vec3(.71,.77,.838)),skyColour(r),.17);
    vec3 horizon=mix(earth,up,smoothstep(-.19,.47,r.y));
    float reflectivity=.49+.24*grazing;
    vec3 scatter=lit(alloy*.668,normal,vis,.94);
    scatter=mix(scatter,vec3(dot(scatter,vec3(.29,.55,.16))),.44*(1.-sat(normal.y)));
    col=mix(scatter,horizon*alloy*(.68+.46*vis),reflectivity);
    col+=sunTone()*vis*(.227*pow(sat(dot(r,sun)),23.)+.318*pow(sat(dot(r,sun)),181.));
    col+=skyLight(vec3(.064,.07,.077))*grazing*(.5+.5*vis);
    float salt=smoothstep(.29,.82,nz(vP.xz*.19+.08*flow));
    float oxide=smoothstep(.48,.9,wear+.19*flow+.19*grit)*(.12+.46*salt);
    col*=mix(vec3(1.),vec3(.894,.738,.592),oxide*near);
    // Fine scrapes across the ribs run along the rolled steel.
    float scrape=smoothstep(.79,.96,streak+.13*patina)*near;
    col+=sunTone()*vis*scrape*(.04+.17*grazing);
    col*=shadow*(1.-.15*wear);
    // What a dozen winters of salt, ploughs and wheels leave on the zinc.
    float keep=1.-smoothstep(70.,170.,d);
    if(keep>0.){
      bool post=vUV.x>2.5&&vUV.x<5.5,bolt=vUV.x>5.5&&vUV.x<7.;
      vec2 at=sheet||pipe?st:vec2(vP.x+vP.z,vP.y);
      vec4 g=grime(vec2(at.x,-at.y)*.83),fine=grime(vec2(at.x,-at.y)*3.1+.37);
      float where=nz(at*vec2(.31,1.7)+31.);
      // The vertex colour turns warm where something struck.
      float hit=smoothstep(.015,.17,base.r-base.b);
      float turned=0.,spray=0.;
      if(sheet){
        float splice=mod(st.x+2.205,4.)-2.;
        // Weeping under the splice bolts, and along the lap of the sheets.
        float side_=min(abs(splice-.045),abs(splice-.147))+.014*(fine.r-.5);
        float fall=(st.y<.595?.508:.681)-st.y;
        float weep=(1.-smoothstep(.006,.016+.11*sat(fall),side_))*smoothstep(-.022,.004,fall)*(1.-smoothstep(.03,.17+.1*where,fall));
        float lap=1.-smoothstep(.0,.012+.05*g.g,abs(splice+.006));
        turned=max(weep*smoothstep(.12,.6,fine.r+.6*(where-.5))*.85,lap*smoothstep(.42,.8,g.r));
        // Stone chips, and the lower lip where salt water hangs.
        turned=max(turned,smoothstep(.95,1.02,fine.r*.65+g.r*.35+.3*(where-.6))*.8);
        turned=max(turned,(1.-smoothstep(.0,.03,st.y-.44))*smoothstep(.62,.9,g.r+.3*(where-.5))*.8);
        spray=1.-smoothstep(.46,.68,st.y+.16*(where-.5));
      }else if(post){
        float foot=1.-smoothstep(.0,.2,vUV.y+.16*(fine.r-.5));
        turned=max(smoothstep(.95-.5*foot,1.13-.42*foot,fine.r*.65+g.r*.35),smoothstep(.2,.7,g.g)*smoothstep(.55,.75,where)*.45);
        spray=1.-smoothstep(.04,.55,vUV.y+.2*(where-.5));
      }else if(bolt){
        turned=smoothstep(.2,.7,fine.r);
      }else if(pipe){
        float strap=1.-smoothstep(.02,.16,abs(mod(st.x-6.5,3.)-1.5));
        turned=smoothstep(.9-.45*strap,1.02-.3*strap,fine.r*.7+where*.3);
        spray=(1.-smoothstep(.4,.6,st.y))*.6;
      }else{
        turned=smoothstep(.9,1.,fine.r*.7+g.r*.3)*.7;
      }
      turned=max(turned,hit*smoothstep(.3,.75,fine.r*.6+g.r*.4));
      vec3 dirt=lit(SPRAY*(.75+.55*fine.a),normal,vis,.92);
      col=mix(col,dirt,spray*keep*(.3+.6*smoothstep(.45,.92,fine.a)));
      vec3 oxidised=lit(rustTone(fine.a*.5+fine.r*.5)*(.8+.4*g.r),normal,vis,.92);
      col=mix(col,oxidised,sat(turned)*keep*.82);
      // Scraped through to bright metal and gouged dark.
      float gouge=hit*smoothstep(.3,.75,nz(vec2(at.x*1.4,at.y*96.)));
      col=mix(col,col*.45+sunTone()*vis*.11,gouge*keep);
    }
`

export const timberPost=`
    float h=vUV.y,seed=floor(vUV.x),u=fract(vUV.x);
    float knot=length(vec2((u-.189)*2.8,h-.521));
    float split=nz(vec2(vUV.x*174.,h*3.63));
    vec2 cut=vec2(.2*mod(seed,5.)+.022+u*.285+.009*(split-.5),seed*.237+h*.58);
    cut.x+=.005*sin(knot*83.)*(1.-smoothstep(.01,.092,knot));
    vec3 stock=texture2D(wood,cut).rgb;
    float fibre=nz(vec2(527.*vUV.x,h*17.));
    float streak=texture2D(wood,cut*vec2(1.47,1.3)+.21).g;
    float grey=smoothstep(.19,.83,nz(vec2(seed*3.1,h*.7))+.22*(fibre-.5));
    float wet=1.-smoothstep(.09,.383,h+.21*(split-.5));
    float clampShade=1.-smoothstep(.025,.092,min(abs(h-.48),abs(h-.75)));
    base=mix(base,vec3(.375,.366,.346),.21+.65*grey);
    base*=.265+1.96*stock+.507*streak+.14*fibre;
    base*=1.-.43*wet-.31*clampShade-.22*smoothstep(.68,.87,split);
    ao*=.68+.32*smoothstep(.12,.25,h);
    normal=normalize(n+vec3(-n.z,0.,n.x)*.25*(split+fibre-1.));
`
