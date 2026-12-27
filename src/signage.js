import {note,spent} from './world/wreck.js'
import {beam} from './joinery.js'
import * as T from 'three'
import {Batch,shader,vec,add,mult,rand,pos,box,obox} from './graphics.js'
import {clamp,smooth,mix,gadmenSigns} from './route.js'
import {crossings,hash} from './margin.js'
import {grainy} from './world/land.js'
import {grimeShader} from './road/grime.js'

const white='#fbfaf3',blue='#005699',red='#da231b',black='#14191b'
function atlas(){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 canvas.width=4096;canvas.height=2048
 let i=0
 const signs={}
 const rect=(x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 const circle=(r,col)=>{c.fillStyle=col;c.beginPath();c.arc(250,250,r,0,Math.PI*2);c.fill()}
 const fill=(d,col)=>{c.fillStyle=col;c.fill(new Path2D(d))}
 function text(word,x,y,size,color=white,width=454,weight=600){
   c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
   c.font=weight+' '+size+'px Helvetica Neue, Arial'
   c.fillText(word,x,y,width)
 }
 function tile(name,ratio,draw){
   const h=Math.round(500/ratio)
   signs[name]=[i%8*512+6,2048-(i>>3)*512-6-h,500,h,ratio]
   c.save();c.translate(i%8*512+6,(i>>3)*512+6)
   draw(h)
   c.restore();++i
 }
 const blueBoard=(h,color=blue)=>{
   rect(0,0,500,h,15,white);rect(6,6,488,h-12,11,color)
 }
 for(const name of ['Gadmen','Obermad','Steingletscher']){
   tile(name,name==='Steingletscher'?3.26:2.41,h=>{
    blueBoard(h);text(name,250,h*.522,h*.606)
   })
 }
 for(const [name,word] of [['Susten','Sustenpass'],['Wassen','Wassen'],['Innertkirchen','Innertkirchen']]){
   tile(name,3.59,h=>{
    blueBoard(h)
    rect(17,21,99,97,8,white);rect(23,27,87,85,6,blue)
    text('11',66,72,64,white,74)
    text(word,298,h*.522,h*.475,white,330)
   })
 }
 for(const [key,word] of [['Up','Sustenpass'],['Down','Gadmen']]){
   tile(key,2.4,h=>{
     blueBoard(h);text(word,250,h*.271,h*.37);text(key==='Up'?'Wassen':'Innertkirchen',250,h*.74,h*.322)
   })
 }
 tile('2224',1.494,h=>{
   blueBoard(h)
   text('Sustenpass',250,h*.39,h*.239,white,440)
   text('2224 m ü. M.',250,h*.683,h*.167,white,415)
   for(const y of [26,h-31])for(const x of [38,462])rect(x,y,5,5,2,'#b3c4d6')
 })
 for(const [idx,d] of ['Gadmen, Post','Obermad','Saageli','Feldmoos','Steingletscher','Susten Passhöhe'].entries()){
   tile('Post'+idx,1.35,h=>{
     rect(0,0,500,h,7,black);rect(5,5,490,h-10,6,white)
     rect(5,5,490,136,3,'#fec800')
     text('PostAuto',300,76,69,black,293,700)
     rect(28,66,74,20,1,red);rect(55,39,20,74,1,red)
     text(d,250,198,62,black,452)
     rect(25,249,450,4,0,'#2d3034')
     text('162',78,302,54,black,100,700)
     text('Meiringen   •   Wassen',299,302,33,black,306,500)
   })
 }
 for(const name of ['50','end']){
  tile(name,1,()=>{
    circle(250,'#454442');circle(247,white);circle(241,name==='end'?'#757672':red);circle(186,white)
    c.save();c.translate(250,250)
    const word='GENERELL'
    for(let i=0;i<word.length;i++){
     c.save();c.rotate((i-(word.length-1)/2)*.178)
     text(word[i],0,-211,46,white,39,700);c.restore()
    }
    c.restore()
    c.save();c.translate(250,257);c.scale(.81,1)
    text('50',0,8,257,black,373,650);c.restore()
    if(name==='end'){
     c.save();c.beginPath();c.arc(250,250,241,0,Math.PI*2);c.clip();c.translate(250,250);c.rotate(.793)
     for(let j=-3;j<=3;j++)rect(j*14,-255,7,510,0,black)
     c.restore()
    }
  })
 }
 for(let side of [-1,1]){
  tile('turn'+side,1,()=>{
   rect(0,0,500,500,5,'#c7cacf');rect(4,4,492,492,3,black)
   if(side<0){c.translate(500,0);c.scale(-1,1)}
   fill('M42 8H220L475 250 220 492H42L292 250Z',white)
  })
  tile('bend'+side,1.139,h=>{
   fill('M249 1Q259 1 270 20L495 407Q512 438 476 438H25Q-9 438 7 406L229 19Q240 1 249 1',red)
   fill('M250 85L432 396H68Z',white)
   if(side<0){c.translate(500,0);c.scale(-1,1)}
   fill('M163 374V303Q164 223 249 223H302V271H250Q210 271 210 315V374Z',black)
  })
 }
 tile('parking',1,()=>{blueBoard(500);text('P',250,265,448,white,321,700)})
 tile('bore',1,()=>{
   blueBoard(500)
   rect(38,37,424,426,2,white)
   fill('M62 390V252A188 188 0 0 1 438 252V390H394V256A144 144 0 0 0 106 256V390Z',black)
   fill('M126 390V256A124 124 0 0 1 374 256V390Z',black)
   fill('M143 389L250 253 185 389M358 389L250 253 315 389',white)
 })
 tile('Hospiz',3.65,h=>{
   blueBoard(h,'#7c4134');text('Sustenpass Hospiz',276,h*.53,64,white,390)
   fill('M60 38L17 69 60 101V78H81V60H60Z',white)
 })
 tile('open',2.62,h=>{
   blueBoard(h);text('Sustenpass',250,57,79,white,452)
   rect(11,104,478,h-115,3,white);text('offen',250,146,69,'#156938',387,700)
 })
 tile('crossing',1,()=>{
   blueBoard(500)
   fill('M250 31L477 449H23Z',white)
   c.fillStyle=black;c.beginPath();c.arc(276,156,22,0,Math.PI*2);c.fill()
   fill('M249 166L275 187 306 266 323 315 304 322 278 261 263 246 247 308 301 367 274 388 219 315 206 349 170 386 147 366 194 316 230 225 190 265 172 259Z',black)
   for(let j=0;j<6;j++)rect(76+j*60,396,47,19,1,black)
 })
 const map=new T.CanvasTexture(canvas);map.anisotropy=4
 return [signs,map]
}
// vC.xy is the place on the plate, -1 to 1; vC.z a number of its own.
const signF=grainy+grimeShader+`
 uniform sampler2D signs;
 void main(){
  vec4 tex=texture2D(signs,vUV);
  if(tex.a<.47)discard;
  vec3 n=normalize(vN);
  float away=distance(vP,cameraPosition),d=distance(vP,cameraPosition+lodShift);
  float vis=shadeAt(vP,n);
  vec2 uv=vec2(dot(vP.xz,vec2(.73,.65)),vP.y);
  vec2 at=vC.xy;
  float seed=vC.z,keep=1.-smoothstep(60.,160.,d);
  float tooth=fb(uv*36.);
  vec4 g=grime(vec2(uv.x*.61+seed*7.,-uv.y*.61+seed*3.)),fine=grime(vec2(uv.x,-uv.y)*2.3+seed);
  vec3 alb;
  // Rust under the screws and at chipped corners.
  float corner=smoothstep(.7,.95,abs(at.x))*smoothstep(.55,.92,abs(at.y));
  float chip=smoothstep(.93,1.06,fine.r*.75+.34*corner+.1*(g.r-.5))*keep;
  if(gl_FrontFacing){
    alb=tex.rgb;
    // Summers of mountain sun leave the film chalky, the reds first.
    float age=.4+.6*fract(seed*5.3);
    float red=sat((alb.r-max(alb.g,alb.b))*1.8),grey=dot(alb,vec3(.3,.59,.11));
    alb=mix(alb,vec3(grey),age*(.1+.32*red));
    alb=mix(alb,vec3(.74,.75,.72),age*(.09+.16*red+.08*(g.r-.5)));
    // Rain has drawn the dust down from the top edge; the road throws it
    // back up from below.
    float run=grime(vec2(uv.x*.93+seed*3.,-uv.y*.55+seed)).g*smoothstep(.1,1.,at.y+.5*(g.r-.5));
    alb=mix(alb,vec3(.6,.57,.49),smoothstep(.2,.85,run)*keep*.2);
    float film=.07+.5*(1.-smoothstep(-1.05,-.25,at.y+.55*(g.r-.5)));
    alb=mix(alb,SPRAY*(.9+.6*fine.a),film*smoothstep(.2,.95,fine.a+.25*(g.r-.5))*keep);
    alb=mix(alb,SPRAY*1.25,.1*age);
    alb=mix(alb,rustTone(fine.a)*.9,chip);
    // Lichen starts along the edge the water leaves last.
    float crust=smoothstep(.5,.85,fine.b)*smoothstep(.72,.98,max(abs(at.x),-at.y))*smoothstep(.55,.8,g.r);
    alb=mix(alb,vec3(.42,.45,.36),crust*keep*.6);
  }else{
    // Aluminium gone dull and mottled, marked by what ran down it, with the
    // maker's plate low on one side.
    alb=vec3(.54,.555,.55)*(.78+.34*g.r+.12*tooth+.14*(fine.r-.5));
    float run=grime(vec2(uv.x*.71+seed,-uv.y*.4)).g;
    alb*=1.-.22*smoothstep(.08,.6,run)*keep;
    alb=mix(alb,SPRAY,smoothstep(.55,.95,fine.a)*(.25+.4*(1.-smoothstep(-1.,.1,at.y)))*keep);
    vec2 tag=abs(at-vec2(.45,-.5))-vec2(.17,.1);
    if(max(tag.x,tag.y)<0.){
      float line_=step(.62,fract(at.y*17.))*step(.25,fine.b);
      alb=mix(vec3(.72,.71,.66),vec3(.14),line_)*(.85+.2*g.r);
    }
    alb=mix(alb,rustTone(fine.a),chip*.8);
  }
  vec3 col=lit(alb,n,vis,.97);
  if(gl_FrontFacing)col=mix(col,alb*(.873+.161*vis)*mix(skyTint,.5*(skyTint+sunTint),vis),.45);
  else{
    float rim=pow(1.-abs(dot(n,normalize(cameraPosition-vP))),3.);
    col=mix(col,alb*(.95+.19*vis+.2*rim)*mix(skyTint,.5*(skyTint+sunTint),vis),.6);
  }
  gl_FragColor=vec4(fogged(col,vP,away),1.);
 }`
const zinc=[.747,.783,.805],steel=[.376,.397,.418],wood=[.416,.335,.245],dark=[.217,.164,.109]
// Given the height of the ground, the uv of a galvanised post carries the
// height over it.
function pole(batch,base,top,r,b,col,segments=8,ground){
 const p=(a,point,r)=>add(point,[Math.sin(a),0,Math.cos(a)],r)
 for(let j=0;j<segments;j++){
   const first=Math.PI*2*j/segments,next=Math.PI*2*(j+1)/segments
   if(ground===undefined)batch.quad(p(first,base,r),p(next,base,r),p(next,top,b),p(first,top,b),col)
   else batch.quad(p(first,base,r),p(next,base,r),p(next,top,b),p(first,top,b),col,.1,top[1]-base[1],3.5,base[1]-ground)
 }
}
function signs(stage){
 const road=stage.road
 const [pieces,map]=atlas(),mat=shader({...stage.u,signs:{value:map}},signF)
 const cells=new Map()
 function get(s){
   const id=Math.floor(s/260)
   if(!cells.has(id))cells.set(id,[new Batch(),new Batch(),new Batch(),new Batch()])
   return cells.get(id)
 }
 function signal(...of){
   const [s,side,,,,,l=.88,,post=true]=of,p=road.at(s),at=pos(p,side*(p.width+l)),part=note(get(s),()=>plant(...of))
   if(post)Object.assign(stage.world.mark(at[0],at[2],.05,'sign',2.4),{part,s,y:at[1]})
 }
 function plant(s,side,dir,key,w,h,l=.88,turn=0,post=true){
   const p=road.at(s),[cards,metal,solid]=get(s)
   const depth=side*(p.width+l)
   const base=pos(p,depth)
   const high=Array.isArray(key)?h:key==='2224'?h+.11:h
   // Frost, ploughs and passing elbows leave no sign quite plumb.
   const post_=typeof key==='string'&&key.startsWith('Post'),chevron=typeof key==='string'&&key.startsWith('turn')
   const give=post_?.2:chevron?1.6:1,n1=hash(s*1.73+side*7+dir*3)-.5,n2=hash(s*3.11-side*5+dir)-.5
   const heading=p.h+turn+n1*n2*.3*give
   const f=[dir*Math.cos(heading),0,dir*Math.sin(heading)],r0=[-f[2],0,f[0]]
   const roll=(n1>0?1:-1)*(.008+.055*n1*n1*4*Math.abs(n1))*give,nod=n2*.045*give
   const up=[r0[0]*roll+f[0]*nod,1,r0[2]*roll+f[2]*nod],r=[r0[0],-roll,r0[2]]
   const seed=hash(s*.917+side*2.3+dir)
   const shapes=Array.isArray(key)?key:[[key,w,0]]
   let top=high
   for(const [id,width,offset] of shapes){
     const [a,b,c,d,ratio]=pieces[id]
     const ht=width/ratio
     const middle=high+offset
     top=Math.max(top,middle+ht*.422)
     const xy=(x,y)=>add(add(base,up,middle+y),r,x)
     const pt=(x,y)=>add(xy(x*width*.5,y*ht*.5),f,-.076)
     cards.quad(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),[1,1,1],c/4096,d/2048,a/4096,b/2048)
     cards.color.splice(-12,12,-1,-1,seed,1,-1,seed,1,1,seed,-1,1,seed)
     if(width>.59&&ht>.31){
       const label=(x,y,w,h,tone,d)=>obox(solid,add(xy(width*.223+x,-.118*ht+y),f,-.072+d),mult(r,w),mult(up,h),mult(f,.001),tone)
       label(0,0,.063,.029,[.91,.924,.928],0)
       label(-.045,0,.013,.024,[.148,.331,.465],.003)
       for(let j=0;j<3;j++)label(.009+.003*j,.014-.013*j,.031+.003*j,.002,dark,.003)
       if(s%3===0)label(-.018,.062,.025,.019,[.847,.429,.117],.003)
     }
     if(width>.57)for(const y of [-.272,.272]){
       const v=add(xy(0,y*ht),f,-.056)
       obox(metal,v,mult(r,width*.322),mult(up,.021),mult(f,.013),zinc)
       obox(solid,xy(0,y*ht),mult(r,.063),mult(up,.024),mult(f,.051),steel)
       for(const dx of [-.048,.048]){
         const lug=add(xy(dx,y*ht),f,.054)
         obox(metal,lug,mult(r,.012),mult(up,.013),mult(f,.007),zinc)
         obox(solid,add(lug,f,.009),mult(r,.005),mult(up,.005),mult(f,.005),dark)
       }
       obox(metal,add(xy(0,y*ht),f,.055),mult(r,.036),mult(up,.018),mult(f,.004),zinc)
     }
   }
   if(post){
     const r=key==='2224'?.048:.032
     pole(metal,add(base,up,-.96),add(base,up,top),r*1.042,r,zinc,8,base[1])
     if(l<1.6)box(solid,p,depth,-.089,0,.233,.292,.23,[.462,.455,.442])
   }
 }
 // The village, photographed speed signs and the route number on the main road.
 signal(gadmenSigns.up[0],1,1,[['Gadmen',1.461,0],['50',.792,.727]],0,1.62,1.366,-.043)
 signal(gadmenSigns.down[1],-1,-1,'end',.752,1.742,.865)
 signal(319,1,1,'Susten',1.444,2.06,1.19)
 signal(536,-1,-1,'Innertkirchen',1.637,2.14,1.216)
 signal(gadmenSigns.up[1],1,1,'end',.818,1.845,.871)
 signal(gadmenSigns.down[0],-1,-1,[['Gadmen',1.444,0],['50',.797,.725]],0,1.587,1.33)
 signal(1032,1,1,'open',1.965,1.86,1.615)
 signal(1075,-1,-1,'Obermad',1.269,1.891,1.3)
 signal(10844,1,1,'Steingletscher',1.747,1.82,1.381)
 signal(10872,1,1,'parking',.664,1.73,.86)
 signal(10943,1,1,'Susten',1.528,2.18,1.39)
 signal(11119,-1,-1,'Steingletscher',1.719,1.811,1.415)
 signal(15942,-1,-1,'2224',1.208,1.942,1.358)
 signal(15994,1,1,'parking',.71,1.78,1.151)
 signal(16023,-1,1,'Hospiz',2.118,2.04,1.87,.041)
 signal(16061,1,1,'2224',1.316,1.965,1.35)
 signal(16476,-1,-1,'2224',1.316,1.916,1.2)
 signal(16586,1,1,'Wassen',1.5,2.05,1.2)
 for(const [idx,s] of [414,1136,3708,7473,11028,15983].entries()){
   for(const dir of [-1,1]){
     const station=s+(dir>0?-6:6)
     const p=road.at(station),lat=dir*(p.width+.94)
     const steep=[3,4].includes(dir>0?p.right:p.left)
     if(steep)continue
     signal(station,dir,dir,'Post'+idx,.643,2.323,.94,.045*dir)
     const [,metal,solid]=get(station)
     box(metal,p,lat,1.362,0,.353,.557,.093,zinc)
     box(solid,p,lat,1.364,-dir*.052,.306,.505,.017,[.845,.83,.77])
     box(solid,p,lat,1.571,-dir*.064,.301,.067,.017,[.983,.694,.047])
     for(let j=0;j<8;j++)box(solid,p,lat,1.469-j*.042,-dir*.064,.236,.009,.012,[.331,.343,.337])
   }
 }
 for(const s of crossings){
  signal(s-1.6,1,1,'crossing',.63,2.088,.898)
  signal(s+1.6,-1,-1,'crossing',.63,2.077,.898)
 }
 for(const [a,b] of road.tunnels){
   if(b-a<70||a===11914)continue
   for(const dir of [1,-1]){
     const s=dir>0?a-14:b+14
     const p=road.at(s),side=dir>0?p.right:p.left
     if(p.tunnel||road.shelter(s)>-8)continue
     signal(s,dir,dir,'bore',.63,1.75,[3,4].includes(side)?.37:.8)
   }
 }
 // Flare the chevrons around the outside of the surveyed tight turns.
 for(const s of [2511,2817,3574,3639,3720,4034,4747,7426,11029,12217,14902,15437]){
   const p=road.at(s),turn=Math.sign(p.curve),outside=-turn
   const space=clamp(.613/Math.abs(p.curve),7.3,11.3)
   for(const dir of [1,-1]){
     const station=Math.round(s-dir*(s===11029?36:89))
     const p0=road.at(station),kind=dir>0?p0.right:p0.left
     if(road.shelter(station)<-14&&![5,7].includes(kind)&&s!==11029&&s!==3639)
       signal(station,dir,dir,'bend'+turn*dir,.829,1.78,[3,4].includes(kind)?.326:1.027)
     for(let i=0;i<3;i++){
       const z=Math.round(s+(i-1)*space+.33*dir)
       const t=road.at(z),side=outside<0?t.left:t.right
       const wall=[3,4].includes(side),snow=side===5
       const l=wall?.31:snow?.55:.927
       const elevation=snow?Math.max(1.385,(outside>0?t.rh:t.lh)+.344):1.47
       signal(z,outside,dir,'turn'+turn*dir,.555,elevation,l,-turn*dir*.683)
     }
   }
 }
 for(const [id,b] of cells){
   const grp=new T.Group(),p=road.at(id*260+130)
   b[0].mesh(mat,grp,false);b[1].mesh(stage.solids[6],grp);b[2].mesh(stage.solids[0],grp);spent(b)
   stage.chunk(grp,vec(p.x,p.y,p.z),152,545)
   stage.scene.add(grp)
 }
}

function boundaries(stage,rows){
 const rng=rand(432)
 const board=[.323,.245,.178],wire=[.428,.412,.391]
 for(const [garden,path] of rows){
   const b=new Batch(),base=new Batch(),metal=new Batch()
   let prev=null
   for(const p of path){
     const paint=mult(wood,.82+.39*rng())
     const tall=garden?1.165:.888+rng()*.23
     const foot=add(p,[0,-.413,0])
     const top=add(p,[.027*rng()-.013,tall,.043*rng()-.021])
     if(!garden)pole(b,foot,top,.061,.049,paint,6)
     else obox(b,add(p,[0,.423,0]),[.056,0,0],[0,.743,0],[0,0,.056],board)
     if(prev){const from=prev,part=note([b,base,metal],()=>{
        const d=add(p,prev,-1),len=Math.hypot(d[0],d[2]),right=[d[2]/len,0,-d[0]/len]
        const mid=add(prev,d,.5)
        if(garden){
           // Sink the footing below the cut bank and carry a stone coping
           // past both faces. Keep the masonry courses at a fixed scale.
           const ledge=(t,r)=>add(add(add(prev,d,t),right,r),[0,.195,0])
           const corners=[ledge(-.002,-.369),ledge(1.002,-.369),ledge(1.002,.369),ledge(-.002,.369)]
           const stone=[.582,.556,.509],foot=mult(stone,.24),drop=[0,-1.096,0]
           for(let k=0;k<4;k++){
             const a=corners[k],z=corners[(k+1)%4]
             const bottom=base.color.length
             base.quad(add(a,drop),add(z,drop),z,a,stone,(k%2?.738:len)*.52,1.48)
             base.color.splice(bottom,6,...foot,...foot)
           }
           base.quad(...corners,stone,len*.52,.38)
           const stones=Math.max(1,Math.round(len/.76))
           for(let j=0;j<stones;j++){
             const c=add(add(prev,d,(j+.5)/stones),[0,.219,0])
             obox(b,c,mult(d,.496/stones),[0,.031,0],mult(right,.389),[.374,.371,.36])
           }
           for(const y of [.374,.946])obox(b,add(mid,[0,y,0]),mult(d,.507),[0,.036,0],mult(right,.031),dark)
           const n=Math.max(2,Math.round(len/.143))
           for(let j=1;j<n;j++){
             const c=add(add(prev,d,j/n),right,.058)
             obox(b,add(c,[0,.683,0]),mult(d,.042/len),[0,.463,0],mult(right,.016),mult(wood,.78+.33*rng()))
           }
        }else{
           for(const y of [.463,.793]){
            const a=add(prev,[0,y,0]),z=add(p,[0,y,0]),m=add(mid,[0,y-.014-.041*rng(),0])
            for(const [from,to] of [[a,m],[m,z]]){
              metal.quad(from,to,add(to,[0,.011,0]),add(from,[0,.011,0]),wire)
            }
           }
        }
        }),group={},len=Math.hypot(p[0]-from[0],p[2]-from[2])
        // One panel breaks as one, wherever it is hit.
        for(let u=.35;u<len;u+=.7)Object.assign(stage.world.mark(from[0]+(p[0]-from[0])*u/len,from[2]+(p[2]-from[2])*u/len,.12,garden?'garden':'picket',tall),{part,group,y:from[1]})
     }
     prev=p
   }
   const grp=new T.Group()
   b.mesh(stage.solids[0],grp);metal.mesh(stage.solids[6],grp,false)
   const footing=base.mesh(stage.solids[1],grp)
   if(footing)stage.meadow.exclude(footing.geometry)
   spent([b,base,metal])
   const sphere=new T.Box3().setFromObject(grp).getBoundingSphere(new T.Sphere())
   stage.chunk(grp,sphere.center,sphere.radius,297)
   stage.scene.add(grp)
 }
}
// Analytic pixel coverage for the 13 mm village wires. Project a ribbon
// wide enough for one filter footprint, then integrate the real diameter
// across it. Adjacent spans share the same tangent at every join.
function villageWires(stage,paths){
 const g=new T.BufferGeometry(),positions=[],tangents=[],sides=[],indices=[]
 for(const path of paths){
  for(let i=0;i<path.length;i++){
   const k=sides.length,d=add(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)],-1)
   positions.push(...path[i],...path[i]);tangents.push(...d,...d);sides.push(-1,1)
   if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('axis',new T.Float32BufferAttribute(tangents,3))
 g.setAttribute('edge',new T.Float32BufferAttribute(sides,1))
 g.setIndex(indices)
 const height={value:1080}
 const mat=shader({...stage.u,bufferHeight:height},`
   varying float across;
   void main(){
    float pixel=max(1e-6,length(vec2(dFdx(across),dFdy(across))));
    float radius=.0065/pixel,offset=abs(across)/pixel;
    float cover=clamp(radius+.5-offset,0.,min(1.,2.*radius));
    vec3 light=daylight(vP);
    vec3 c=vec3(.088,.08,.079)*(.62+.38*light.g);
    gl_FragColor=vec4(fogged(c,vP,length(cameraPosition-vP)),cover);
   }`,`
   attribute vec3 axis;
   attribute float edge;
   varying float across;
   varying vec3 vP;
   uniform float bufferHeight;
   void main(){
    vP=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 t=mat3(modelViewMatrix)*axis;
    vec2 d=t.xy*(-p.z)+p.xy*t.z;
    vec2 n=vec2(-d.y,d.x)/max(.00001,length(d));
    across=edge*(.0065+2.*abs(p.z)/(bufferHeight*projectionMatrix[1][1]));
    p.xy+=n*across;
    gl_Position=projectionMatrix*p;
   }`,{transparent:true,depthWrite:false,forceSinglePass:true})
 const mesh=new T.Mesh(g,mat)
 mesh.name='village wires'
 mesh.onBeforeRender=r=>{height.value=r.getRenderTarget()?.height||r.domElement.height}
 return mesh
}
function village(stage){
 const metal=new Batch(),b=new Batch(),diff=new Batch(),road=stage.road
 for(const s of [276,315,351,387,423,459,495,530]){
   const p=road.at(s),side=s===351||s===387||s===423||s===530?1:-1
   const l=(p.width+(side<0||s===387||s===423?1.23:.826))*side
   const h=5.89
   pole(metal,pos(p,l,-1),pos(p,l,h),.078,.041,zinc,8);const at=pos(p,l);stage.world.mark(at[0],at[2],.09,'pole',h)
   pole(b,pos(p,l,-.28),pos(p,l,.42),.11,.106,steel,8)
   box(metal,p,l-side*.35,h-.037,0,.891,.088,.09,zinc)
   box(b,p,l-side*.647,h-.041,0,.633,.124,.24,[.263,.29,.315])
   box(diff,p,l-side*.65,h-.118,0,.577,.047,.212,[.788,.779,.696])
 }
 const wires=[]
 // Shallow cable sag between the street brackets, above the vehicle envelope.
 for(const [a,z,side] of [[276,315,-1],[351,387,1],[387,423,1],[459,495,-1]]){
   const point=s=>{const p=road.at(s);return pos(p,side*(p.width+(side<0||s===387||s===423?1.23:.826)),5.39)}
   const from=point(a),delta=add(point(z),from,-1)
   const path=[from];wires.push(path)
   for(let j=1;j<=16;j++){
     const v=j/16,next=add(from,delta,v)
     next[1]-=.43*4*v*(1-v)
     path.push(next)
   }
 }
 // Public hydrants across the footway from the village yards.
 for(const s of [294,365,466,546]){
   const p=road.at(s),l=p.width+.774
   pole(metal,pos(p,l,-.33),pos(p,l,.629),.082,.071,zinc);const at=pos(p,l);stage.world.mark(at[0],at[2],.12,'pole',.7)
   pole(b,pos(p,l,.492),pos(p,l,.619),.105,.084,[.721,.053,.027])
   box(b,p,l,.443,0,.266,.093,.074,steel)
 }
 const group=new T.Group(),p=road.at(407)
 group.add(villageWires(stage,wires))
 metal.mesh(stage.solids[6],group);b.mesh(stage.solids[0],group);diff.mesh(stage.solids[0],group)
 stage.scene.add(group)
 stage.chunk(group,vec(p.x,p.y,p.z),165,577)
}
const flagV=`
 attribute vec3 color;
 uniform float t;
 varying vec2 vUV;varying vec3 vC,vP,vN;
 void main(){
   float a=t*3.35-uv.x*9.31+position.x*.317+uv.y*.43;
   float b=t*5.45-uv.x*13.4+uv.y*1.35;
   float wave=.227*sin(a)+.11*sin(b);
   float lift=uv.x*(.112*sin(a)+.06*sin(b))-.226*uv.x;
   vec2 travel=normalize(color.xy);
   vec2 drift=vec2(-travel.y,travel.x);
   vec2 q=travel*uv.x*color.z+drift*wave*uv.x;
   vP=position+vec3(q.x,lift+uv.y*color.z,q.y);
   float slope=(wave-uv.x*(2.11*cos(a)+1.474*cos(b)))/color.z;
   vec2 nn=drift-travel*slope;
   vN=normalize(vec3(nn.x,.1*sin(b),nn.y));
   vC=color;vUV=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`
const flagF=`
 void main(){
   vec2 st=abs(vUV-.5);
   float d=max(max(st.x,st.y)-.308,min(st.x,st.y)-.094);
   float aa=fwidth(d)*.53+.0006;
   vec3 cloth=mix(vec3(.958,.039,.037),vec3(.959,.958,.93),1.-smoothstep(-aa,aa,d));
   float s=abs(dot(normalize(vN),sun));
   float light=shadeAt(vP,vec3(0.,1.,0.));
   vec3 col=cloth*(skyLight(vec3(.718,.743,.779))+sunLight(vec3(.502,.427,.387))*light*s);
   gl_FragColor=vec4(fogged(col,vP,length(cameraPosition-vP)),1.);
 }`
function flags(stage,locations){
 const material=shader(stage.u,flagF,flagV)
 const rng=rand(924)
 for(const [x,y,z,ht] of locations){
   const b=new Batch(),poleMesh=new Batch();stage.world.mark(x,z,.09,'pole',ht)
   const w=ht*(y>2100?.239:.202)
   pole(poleMesh,[x,y-.475,z],[x,y+ht,z],.074,.039,zinc,9)
   pole(poleMesh,[x,y+ht-.024,z],[x,y+ht+.068,z],.094,.04,[.862,.735,.431])
   for(const h of [.21,.67,1.48,ht-.23,ht-w-.121]){
     pole(poleMesh,[x,y+h,z],[x,y+h+.073,z],.085,.087,steel,10)
   }
   pole(poleMesh,[x,y-.38,z],[x,y+.251,z],.153,.111,steel)
   beam(poleMesh,[x+.087,y+1.426,z],[x+.105,y+ht-.059,z],.013,.013,[.771,.728,.649])
   beam(poleMesh,[x-.148,y+1.461,z],[x+.158,y+1.52,z],.031,.031,steel)
   beam(poleMesh,[x-.086,y+ht-.08,z],[x+.167,y+ht-.08,z],.029,.029,steel)
   if(y>2200&&z<140){
     const top=y+ht
     pole(poleMesh,[x,top,z],[x,top+1.66,z],.042,.022,steel)
     beam(poleMesh,[x-.53,top+.78,z],[x+.48,top+.78,z],.047,.042,zinc)
     for(const i of [-1,1]){
       const u=x+i*.46
       pole(poleMesh,[u,top+.76,z],[u,top+1.09,z],.025,.022,zinc)
       pole(poleMesh,[u,top+1.07,z],[u,top+1.21,z],.103,.072,steel,10)
     }
     beam(poleMesh,[x-.15,y+.77,z],[x-.15,y+1.29,z],.31,.245,zinc)
     beam(poleMesh,[x-.15,y+1.29,z],[x-.15,y+1.34,z],.35,.27,steel)
   }
   const o=[x,y+ht-w-.116,z]
   const orient=[.54+rng()*.64,(y>2100&&z>160?-.76:.677)+rng()*.21,w]
   for(let j=0;j<=8;j++)for(let i=0;i<=24;i++){
     const v=b.vertex(o,[0,0,1],i/24,j/8,orient)
     if(j&&i)b.join(v-26,25)
   }
   const grp=new T.Group()
   poleMesh.mesh(stage.solids[6],grp)
   const mesh=b.mesh(material,grp,false)
   mesh.geometry.boundingSphere.radius=4
   stage.scene.add(grp)
   stage.chunk(grp,vec(x,y+4,z),9,847)
 }
}
export function furniture(stage,data){
 signs(stage)
 boundaries(stage,data.furniture[0])
 flags(stage,data.furniture[1])
 village(stage)
}
