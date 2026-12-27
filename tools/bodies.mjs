// The people beside the road: one body with everything anybody might wear,
// in four sizes. What a person does not have, the shader folds away.
//   node tools/bodies.mjs   →   public/data/bodies.bin
import {writeFileSync} from 'node:fs'
import {S,clamp,mix,smooth,hyp,noise,bone,egg,ear,field,mesh,slope,store} from './lib/soft.mjs'
const SKIN=0,COAT=1,TROUSER=2,HAIR=3,SHOE=4,HAT=5,DARK=6,FLAG=7
// First channel: what it is made of. Second: 0 trunk, 1-4 arms, 5 legs, 6 what
// the right hand holds, 7 head, 11 bobble hat, 12 cap, 13 brim, 14 long hair,
// 15 bun, 16 sunglasses, 17 scarf, 18 backpack, 19 phone.
const parts=[],B=bone,E=egg
const part=(kind,limb,list,box,cell,share,o={})=>parts.push({kind,limb,f:Array.isArray(list)?field(list):list,lo:box[0],hi:box[1],cell,share,...o})
const wave=(x,y,z)=>noise(x*16+3,y*26,z*16)+.5*noise(x*37,y*61+9,z*37)-.75

// Head: skull, brow, cheeks, jaw, nose, lips, ears. Eyes sit at 1.6175.
const skull=[E([0,1.655,-.012],[.0755,.082,.096],.03),E([0,1.615,.020],[.066,.075,.068],.03),B([0,1.532,.048],[.030,1.552,.022],.020,.024,.022),B([.034,1.550,.020],[.060,1.592,-.018],.021,.019,.03)]
const face=[...skull,E([.036,1.592,.056],[.024,.020,.022],.018),B([.012,1.6405,.083],[.045,1.6395,.066],.0085,.0085,.012),
 B([0,1.628,.0835],[0,1.587,.0945],.0075,.0100,.012),E([.0105,1.5805,.0865],[.0078,.0066,.0095],.008),
 E([0,1.553,.046],[.036,.030,.0305],.04),E([.036,1.560,.030],[.026,.032,.036],.035),E([0,1.522,.051],[.021,.013,.019],.022),E([0,1.5512,.0755],[.0205,.0042,.0050],.006),E([0,1.5432,.0745],[.0170,.0046,.0052],.006),
 B([0,1.43,-.030],[0,1.56,-.012],.056,.052,.03),B([.030,1.47,.006],[.052,1.57,-.022],.016,.016,.02),
 {k:.004,f:(x,y,z)=>{const q=ear([.0745,1.594,-.010],[.0835,1.648,-.018],.0165,[.86,0,.5]).f(x,y,z);return q}}]
const head=field(face),socket=(x,y,z)=>.0058*Math.exp(-(((Math.abs(x)-.0315)/.0145)**2+((y-1.6195)/.0085)**2))*smooth(.03,.06,z),chinline=(x,y,z)=>.0025*Math.exp(-((x/.02)**2)-((y-1.5315)/.004)**2)*smooth(.05,.07,z)
part(SKIN,7,(x,y,z)=>head(x,y,z)+socket(x,y,z)+chinline(x,y,z),[[-.11,1.425,-.13],[.11,1.75,.125]],.0046,.25,{fine:true})
const bone_=field(skull),strand=(x,y,z)=>.0022*Math.sin(Math.atan2(x,z+.02)*46+y*60)+.004*(noise(x*60,y*24,z*60)-.5)
// Hair ends at the forehead, in front of the ears and in the neck.
const line=(x,y,z)=>Math.max(-.62*(y-1.692)+.785*(z-.074)+.10*Math.abs(x),1.548-y,(1.605-y)*.9+(z+.030)*.55-.004)
part(HAIR,7,(x,y,z)=>Math.max(bone_(x,y,z)-.0105-.006*smooth(1.66,1.74,y)-strand(x,y,z),line(x,y,z)),[[-.115,1.53,-.14],[.115,1.785,.12]],.0062,.11)
part(HAIR,14,(x,y,z)=>{const X=Math.abs(x),d=field([E([0,1.655,-.030],[.100,.112,.104],.03),B([.058,1.60,-.048],[.072,1.415,-.050],.044,.030,.04),B([0,1.60,-.070],[0,1.40,-.090],.050,.034,.05)])(x,y,z)-strand(x,y,z);return Math.max(d,-.62*(y-1.690)+.785*(z-.066)+.05*X,Math.min(z-.034,1.68-y))},[[-.13,1.35,-.17],[.13,1.79,.10]],.0085,.09)
part(HAIR,15,(x,y,z)=>field([E([0,1.728,-.118],[.040,.038,.036],.02),E([0,1.712,-.092],[.026,.024,.030],.02)])(x,y,z)-strand(x,y,z)*.8,[[-.06,1.67,-.17],[.06,1.78,-.05]],.0075,.02)
// Hats.
const cap=(x,y,z,d)=>bone_(x,y,z)-d
part(HAT,11,(x,y,z)=>{const rib=.0014*Math.cos(Math.atan2(x,z+.012)*44),d=cap(x,y,z,.0175+.006*smooth(1.70,1.76,y))-rib*(y<1.70?2:1),cuff=Math.max(cap(x,y,z,.0245)-rib*1.6,y-1.7025-.02*(z<0?z:0));return Math.min(Math.max(d,1.655+.16*z-y),Math.max(cuff,1.655+.16*z-y),hyp(x,y-1.792,z+.014)-.030-.005*(noise(x*140,y*140,z*140)-.5))},[[-.125,1.61,-.15],[.125,1.84,.13]],.0068,.13)
part(HAT,12,(x,y,z)=>{const X=Math.abs(x),d=Math.max(cap(x,y,z,.0165)-.0012*Math.cos(Math.atan2(x,z+.012)*6),1.668+.10*z-y),q=hyp(X/.079,(z-.075)/.105),b=Math.max(Math.abs(y-(1.684-.32*Math.max(0,z-.09)-2.6*x*x+.004))-.0032,(q-1)*.075,.060-z);return Math.min(d,b*.8)},[[-.125,1.61,-.15],[.125,1.80,.20]],.0062,.08)
part(HAT,13,(x,y,z)=>{const d=Math.max(cap(x,y,z,.0185),1.674-y),q=hyp(x/.165,(z+.010)/.180),b=Math.max(Math.abs(y-(1.683+.020*Math.max(0,q-.6)*Math.abs(x)/.165-.030*Math.max(0,q-.75)*Math.abs(z)/.18))-.0034,(q-1)*.165);return Math.min(d,b*.85)},[[-.185,1.63,-.21],[.185,1.80,.19]],.0070,.07)
// Sunglasses: two lenses in a frame that runs back to the ears.
part(DARK,16,(x,y,z)=>{const X=Math.abs(x),sh=.0905-2.6*(X-.004)**2-1.2*X*X*X*20,l=Math.max(Math.abs(z-sh)-.0022,(hyp((X-.0325)/.0265,(y-1.616)/.0195)**1.4-1)*.02),br=Math.max(Math.abs(z-sh-.001)-.0026,Math.abs(y-1.6225)-.0024,X-.012),t=Math.max(Math.abs(X-.0665-.013*smooth(.06,-.005,z))-.0022,Math.abs(y-1.6235)-.0032,z-.074,-.012-z);return Math.min(l,br,t)*.8},[[-.095,1.585,-.02],[.095,1.65,.105]],.0036,.03,{fine:true})
// Trunk: a jacket that is held at the shoulders and falls from the chest.
const trunk=field([E([0,.905,-.004],[.158,.10,.118],.05),E([0,1.06,.004],[.148,.16,.106],.06),E([0,1.27,.004],[.163,.17,.112],.06),B([.045,1.440,-.018],[.160,1.408,-.012],.052,.055,.05),E([.075,1.33,.055],[.075,.075,.050],.05),E([.075,1.36,-.055],[.080,.10,.055],.05),B([0,1.40,-.02],[0,1.485,-.022],.085,.070,.05)])
part(COAT,0,(x,y,z)=>{const X=Math.abs(x),sag=.0085*wave(x,y*1.1+X*.8,z)*smooth(1.46,1.30,y)*smooth(.84,.95,y)+.004*Math.sin(y*52+3*Math.sin(x*13+z*7))*smooth(1.10,.98,y)*smooth(.86,.92,y)
 const flare=.026*smooth(1.0,.87,y);return Math.max(trunk(x,y,z)-flare-sag,.842+.008*noise(x*20,1,z*20)-y,y-1.488)},[[-.235,.825,-.18],[.235,1.51,.17]],.0092,.20)
part(COAT,0,(x,y,z)=>{const q=hyp(x,(z+.018)*.98),r=.0665-.10*(y-1.49),roll=Math.abs(q-r)-.0085;return Math.max(roll,Math.abs(y-1.4925-.16*Math.max(0,-z-.02))-.026+.012*smooth(.02,.06,z)*smooth(.02,0,Math.abs(x)))},[[-.095,1.45,-.12],[.095,1.55,.08]],.0062,.05,{shade:.78})
// Sleeves, hands. Hanging down; 1 and 2 above the elbow, 3 and 4 below.
const sleeve=field([B([.158,1.408,-.010],[.196,1.355,-.006],.046,.0480,.03),B([.196,1.355,-.006],[.2205,1.14,-.004],.0480,.0430,.03),B([.2205,1.14,-.004],[.2325,.905,.010],.0455,.0375,.03)])
const crease=(y,a)=>.0052*Math.sin(y*92+2.6*Math.sin(a*2.+y*9))*(Math.exp(-(((y-1.135)/.075)**2))+.55*Math.exp(-(((y-.945)/.055)**2))+.22)
part(COAT,(x,y)=>(x<0?1:2)+(y<1.105?2:0),(x,y,z)=>{const X=Math.abs(x),a=Math.atan2(z,X-.22);return Math.max(sleeve(x,y,z)-crease(y,a)-.005*wave(X,y,z),.902-y)},[[-.30,.89,-.09],[.30,1.50,.08]],.0085,.17,{split:1.105})
const hand=[B([.2325,.93,.010],[.2335,.885,.012],.0245,.0235,.012),E([.2335,.845,.016],[.0155,.040,.034],.014),B([.226,.872,.036],[.216,.838,.058],.0130,.0110,.010),B([.216,.838,.058],[.213,.812,.064],.0108,.0085,.004)]
for(const [i,l] of [[0,.070],[1,.078],[2,.073],[3,.058]]){const z=.039-.0170*i,p=[.2335,.815,z],q=[.228,.815-l*.52,z+.001],r=[.217,.815-l*.93,z+.003];hand.push(B(p,q,.0092,.0086,.0035),B(q,r,.0086,.0070,.003))}
part(SKIN,x=>x<0?3:4,hand,[[-.27,.715,-.04],[.27,.96,.085]],.0050,.16,{fine:true})
// Trousers and shoes, each leg by itself so that a stride does not tear them.
const leg=field([E([.080,.885,-.012],[.088,.10,.108],.04),B([.084,.86,-.004],[.0925,.50,.010],.0805,.0600,.04),B([.0925,.50,.010],[.0985,.09,-.010],.0590,.0530,.04),E([.0925,.42,-.028],[.050,.10,.042],.04)])
part(TROUSER,5,(x,y,z)=>{const X=Math.abs(x),a=Math.atan2(z,X-.09),knee=Math.exp(-(((y-.49)/.075)**2)),ankle=smooth(.24,.10,y);return Math.max(leg(x,y,z)-.0055*Math.sin(y*84+2.4*Math.sin(a*2+y*7))*(knee*.8+ankle*1.3+.18)-.0055*wave(X,y,z)+.030*smooth(.80,.87,y),.052-y+.02*Math.max(0,z),.003-X,y-.965)},[[-.20,.035,-.15],[.20,.98,.14]],.0092,.20)
const shoe=field([B([.099,.050,-.050],[.105,.044,.095],.0385,.0365,.02),B([.105,.044,.095],[.108,.034,.150],.0370,.0270,.02),B([.099,.075,-.035],[.100,.105,-.018],.0400,.0420,.02)])
part(SHOE,5,(x,y,z)=>{const X=Math.abs(x),sole=y<.024?.0045:0;return Math.max(shoe(x,y,z)-sole-.0016*Math.max(0,Math.sin(z*210))*smooth(.05,.075,y)*smooth(.0,.03,z)*smooth(.115,.09,z),-y,y-.125)},[[-.16,-.006,-.11],[.16,.135,.20]],.0068,.10)
// Scarf, backpack.
part(HAT,17,(x,y,z)=>{const q=hyp(x,(z+.012)*.95),tube=hyp(q-.076,(y-1.495-.10*Math.max(0,-z))*.62)-.0235-.004*Math.sin(Math.atan2(x,z)*7+y*80),end=field([B([.030,1.47,.083],[.046,1.335,.128],.021,.024,.02)])(x<0?9:x,y,z);return Math.min(tube,end)*.85},[[-.115,1.30,-.12],[.115,1.55,.165]],.0078,.05)
part(HAT,18,(x,y,z)=>{const X=Math.abs(x),box=(c,r,k)=>{const q=[X-c[0],y-c[1],z-c[2]].map((v,i)=>Math.abs(v)-r[i]+k);return hyp(...q.map(v=>Math.max(0,v)))+Math.min(0,Math.max(...q))-k},body=box([0,1.215,-.185],[.128,.205,.072],.055),pocket=box([0,1.12,-.262],[.092,.085,.024],.022),lid=box([0,1.405,-.182],[.120,.034,.078],.030)
 const S_=Math.abs(X-.092)-.0165,band=Math.max(Math.abs(trunk(x,y,z)-.013)-.0045,S_,1.13-y,z<-.09?9:-1);return Math.min(body-.003*wave(x,y,z),pocket,lid,band*.8)},[[-.16,.98,-.30],[.16,1.52,.16]],.0088,.09,{shade:.8})

const bodies=[],{add,file}=store(),all=field([...face.slice(0,4),...[]]),solid=(x,y,z)=>Math.min(trunk(x,y,z),leg(x,y,z),sleeve(x,y,z),all(x,y,z),shoe(x,y,z)),lods=[]
const full=parts.map(p=>({...p,...mesh(p.f,p)})),flags=(()=>{
 // A paper flag on a stick, and a phone: plain sheets and boxes.
 const V=[],T=[],quad=(a,b,c,d,k,l,s)=>{const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])],m=hyp(...n),o=V.length;for(const p of [a,b,c,d])V.push([...p,...n.map(v=>v/m),k,l,s]);T.push(o,o+1,o+2,o,o+2,o+3)}
 for(let i=0;i<5;i++){const a=i*1.2566,b=a+1.2566,p=(t,y)=>[.236+.006*Math.cos(t),y,.02+.006*Math.sin(t)];quad(p(b,.38),p(a,.38),p(a,.94),p(b,.94),FLAG,6,.3)}
 for(let i=0;i<4;i++){const x=.24+.075*i,w=k=>.02+.012*Math.sin((k-.24)*21);quad([x,.38,w(x)],[x+.075,.38,w(x+.075)],[x+.075,.59,w(x+.075)],[x,.59,w(x)],FLAG,6,1)}
 const [a,b,c]=[.0375,.0045,.075],o=[.2,.815,.04];for(const [u,v,w] of [[0,1,2],[1,2,0],[2,0,1]])for(const e of [-1,1]){const r=[a,b,c],q=(i,j)=>{const p=[0,0,0];p[u]=i*r[u];p[v]=j*r[v];p[w]=e*r[w];return p.map((x,k)=>x+o[k])};e>0?quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),DARK,19,1):quad(q(1,-1),q(-1,-1),q(-1,1),q(1,1),DARK,19,1)}
 return {V,T}})()
for(const [level,count] of [9000,2200,620,150].entries()){
 const V=[],T=[]
 for(const p of full){
  const nor=new Float32Array(p.p.length);for(let i=0;i<p.p.length;i+=3)nor.set(slope(p.f,p.p[i],p.p[i+1],p.p[i+2],p.cell*.6),i)
  if(level===3&&(p.limb===16||p.shade===.78&&p.limb===0||p.kind===SKIN&&p.fine&&p.limb!==7))continue
  const w=level?.02:.05,[ids]=S.simplifyWithAttributes(p.i,p.p,3,nor,3,[w,w,w],null,Math.max(4,Math.round(count*p.share/1.62))*3,1,[]),map=new Map()
  for(let t=0;t<ids.length;t+=3){
   // One label for a whole triangle, or colours run into each other.
   const cx=(p.p[ids[t]*3]+p.p[ids[t+1]*3]+p.p[ids[t+2]*3])/3,cy=(p.p[ids[t]*3+1]+p.p[ids[t+1]*3+1]+p.p[ids[t+2]*3+1])/3,limb=typeof p.limb==='function'?p.limb(cx,cy):p.limb
   for(let e=0;e<3;e++){const id=ids[t+e],key=id*32+limb;let q=map.get(key)
    if(q===undefined){q=V.length;map.set(key,q);const [x,y,z]=p.p.subarray(id*3,id*3+3),n=slope(p.f,x,y,z,p.cell*(p.fine?.35:.5));let ao=0,s=0;for(const R of [.015,.04,.09]){const k=1/(1+R*12);ao+=k*clamp(solid(x+n[0]*R,y+n[1]*R,z+n[2]*R)/R);s+=k}
     V.push([x,y,z,...n,p.kind,limb,(p.shade||1)*mix(.72,1,ao/s)])}
    T.push(q)}
  }
 }
 const o=V.length;V.push(...flags.V);T.push(...flags.T.map(i=>i+o))
 const n=V.length,pos=new Int16Array(n*3),nor=new Int8Array(n*4),col=new Uint8Array(n*4)
 V.forEach((q,i)=>{for(let k=0;k<3;k++){pos[i*3+k]=Math.round(q[k]*16000);nor[i*4+k]=Math.round(q[3+k]*127)}col.set([q[6],q[7],Math.round(q[8]*200),0],i*4)})
 if(n>65535)throw Error('too many points');lods.push({n,i:T.length,pos:add(pos),nor:add(nor),col:add(col),idx:add(Uint16Array.from(T))})
}
bodies.push({name:'person',lods});const bin=file(bodies);writeFileSync('public/data/bodies.bin',bin)
console.log(lods.map(l=>`${l.n} points ${l.i/3} triangles`).join(', '),Math.round(bin.length/1024),'kB')
