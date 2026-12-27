// The animals of the pass: each one modelled as a single soft volume, meshed
// and thinned to three sizes, with colour, joints and fur worked out per point.
//   node tools/beasts.mjs   →   public/data/beasts.bin
import {writeFileSync} from 'node:fs'
import {S,clamp,mix,smooth,blend,hyp,noise,bone,egg,ear,field,mesh,slope,store} from './lib/soft.mjs'
function goat(ibex){
 const w=ibex?1.18:1,L=ibex?1.40:1.16,skin=[],fine=[],hard=[],B=(...x)=>skin.push(bone(...x)),E=(...x)=>skin.push(egg(...x))
 // Trunk: deep chest, tucked belly, round quarters.
 E([0,.592,.225],[.110*w,ibex?.205:.190,.190],.05);E([0,.590,.02],[.126*w,ibex?.185:.168,.28],.06);E([0,.618,-.245],[.116*w,.155,.18],.06);E([0,.655,-.36],[.078*w,.095,.085],.05)
 B([0,.722,.22],[0,.722,-.26],.045*w,.05*w,.06);E([.066*w,.575,.235],[.050*w,.150,.092],.045,-.18);E([.066*w,.545,-.285],[.056*w,.165,.118],.05,.22)
 // Neck and head.
 B([0,.655,.285],[0,.905,.475],ibex?.138:.102,ibex?.092:.062,.055);B([0,.60,.33],[0,.84,.485],ibex?.095:.066,ibex?.060:.042,.05)
 E([0,.957,.512],[.046,.050,.064],.03);B([0,.951,.535],[0,.900,.655],.040,.0225,.022);B([0,.918,.525],[0,.880,.638],.030,.0165,.02)
 E([.030,.925,.525],[.020,.032,.036],.02);E([0,.898,.664],[.019,.015,.013],.012);E([.034,.973,.548],[.015,.010,.020],.012)
 // Front leg, hind leg.
 const f=.073*w,h=.075*w
 B([f*.95,.56,.235],[f,.435,.215],.052*L,.036*L,.04);B([f,.435,.215],[f,.262,.238],.033*L,.0205*L,.02);E([f,.255,.242],[.021*L,.030*L,.022*L],.012);B([f,.25,.238],[f,.088,.228],.0150*L,.0125*L,.01);E([f,.080,.230],[.0165*L,.021*L,.018*L],.01);B([f,.078,.232],[f,.034,.252],.0135*L,.0155*L,.01)
 B([h*.9,.60,-.285],[h*1.05,.455,-.195],.080*L,.052*L,.05);B([h*1.05,.455,-.200],[h,.305,-.392],.044*L,.0185*L,.03);E([h,.297,-.398],[.0165*L,.030*L,.021*L],.012,.3);B([h,.292,-.394],[h,.088,-.352],.0148*L,.0125*L,.01);E([h,.080,-.350],[.0165*L,.021*L,.018*L],.01);B([h,.078,-.348],[h,.034,-.328],.0135*L,.0155*L,.01)
 for(const [x,z] of [[f,.262],[h,-.318]]){const e=egg([x,.016,z],[.0205*L,.030,.034],.006),cleft=z+.02;skin.push({k:.006,f:(X,Y,Z)=>Math.max(e.f(X,Y,Z),-Y,Z>z?.0035-Math.abs(X-x)-.0+Math.min(0,cleft-Z-.01)*.0:-1)})}
 B([0,.695,-.425],[0,.635,-.468],.024,.014,.02)
 if(ibex)B([0,.880,.610],[0,.835,.595],.014,.006,.014)
 const lobe=ear([.040,.980,.488],[.093,ibex?1.055:1.092,ibex?.462:.468],ibex?.021:.024,[.34,.10,.935])
 fine.push(lobe)
 // Horn: chamois a hook, ibex a long arc with knots on the front.
 const path=ibex?[[.027,.985,.522],[.043,1.105,.545],[.075,1.225,.535],[.108,1.325,.465],[.138,1.385,.360],[.160,1.400,.245],[.172,1.372,.140]]:[[.020,.985,.535],[.025,1.055,.550],[.032,1.120,.552],[.040,1.166,.533],[.045,1.176,.505],[.047,1.158,.487]]
 const curve=(t,o=[])=>{const n=path.length-1,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,P=j=>path[clamp(j,0,n)];for(let k=0;k<3;k++){const a=P(i-1)[k],b=P(i)[k],c=P(i+1)[k],d=P(i+2)[k];o[k]=.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u)}return o}
 const N=ibex?64:26,pts=Array.from({length:N+1},(_,i)=>curve(i/N))
 hard.push({f:(x,y,z)=>{let best=1e9,at=0;for(let i=0;i<=N;i++){const p=pts[i],d=(x-p[0])**2+(y-p[1])**2+(z-p[2])**2;if(d<best){best=d;at=i}}
  const i=clamp(at,0,N-1),a=pts[Math.max(0,at-1)],b=pts[Math.min(N,at+1)],e=b.map((v,k)=>v-a[k]),l=e.reduce((q,v)=>q+v*v,0),u=clamp(((x-a[0])*e[0]+(y-a[1])*e[1]+(z-a[2])*e[2])/l),q=a.map((v,k)=>v+e[k]*u),t=(Math.max(0,at-1)+u*(Math.min(N,at+1)-Math.max(0,at-1)))/N
  const front=ibex?smooth(-.01,.02,(z-q[2])*.8+(y-q[1])*.45):0,knot=ibex?.0062*front*Math.pow(Math.abs(Math.cos(t*Math.PI*13)),3)*(1-t*.75):.0008*Math.sin(t*150)*(1-t)
  return hyp(x-q[0],y-q[1],z-q[2])-(ibex?mix(.0255,.0065,Math.pow(t,1.1)):mix(.0118,.0032,Math.pow(t,1.3)))-knot}})
 const coat=ibex?[.265,.222,.178]:[.300,.222,.150],dark=ibex?[.115,.090,.070]:[.095,.066,.050],pale=ibex?[.43,.385,.325]:[.56,.475,.355]
 const colour=(x,y,z,n)=>{
  const X=Math.abs(x),g=noise(x*23,y*23,z*23)-.5;let c=[...coat]
  // Lighter below, darker along the spine and down the legs.
  c=blend(c,blend(coat,[.52,.40,.27],.45),.55*smooth(.1,-.7,n[1])*smooth(.36,.46,y));c=blend(c,pale,(ibex?.8:.35)*smooth(-.35,-.85,n[1])*smooth(.40,.46,y)*smooth(.42,.25,Math.abs(z)))
  c=blend(c,dark,(ibex?.45:.72)*smooth(.018,.006,X)*smooth(.66,.72,y)*smooth(.4,.3,z));c=blend(c,dark,.92*smooth(ibex?.44:.50,ibex?.30:.33,y+.05*g));
  if(ibex)c=blend(c,pale,.5*smooth(.30,.12,y)*smooth(.0,-.8,n[2]))
  c=blend(c,pale,(ibex?.7:.6)*smooth(-.375,-.42,z)*smooth(.52,.58,y)*smooth(.055,.03,X));c=blend(c,dark,smooth(-.425,-.445,z)*smooth(.60,.64,y))
  // Head.
  if(z>.42&&y>.80){
   const u=(z-.512)*.921-(y-.957)*.39,v=(z-.512)*.39+(y-.957)*.921 // along the face, and up from its axis
   if(!ibex){
    const white=[.70,.615,.49];c=blend(c,white,smooth(-.055,-.02,u-.25*X)*smooth(.115,.155,y-.80+.4*u)*1.)
    // The black bridle: from the ear through the eye to the corner of the mouth.
    const mid=mix(.026,-.004,clamp((u+.04)/.17)),wide=mix(.021,.010,clamp((u+.03)/.15));c=blend(c,dark,smooth(wide+.007,wide-.003,Math.abs(v-mid))*smooth(.013,.022,X)*smooth(.142,.118,u)*smooth(-.075,-.05,u))
    c=blend(c,dark,.85*smooth(.030,.045,v)*smooth(-.01,-.03,u))
   }else{c=blend(c,blend(coat,pale,.35),smooth(-.04,.02,u));c=blend(c,dark,.6*smooth(.012,.03,v)*smooth(.10,.0,u)*smooth(-.05,-.01,u))}
   c=blend(c,[.060,.048,.044],smooth(.163,.169,u));c=blend(c,[.06,.045,.04],.8*smooth(.0035,.0015,Math.abs(v+.032+.05*(u-.11)))*smooth(.085,.10,u))
  }
  if(lobe.f(X,y,z)<.004&&y>.985){const inside=smooth(0,.6,n[2]);c=blend(blend(coat,dark,.35),blend(pale,[.62,.52,.42],.5),inside*.85);c=blend(c,dark,smooth(1.075,1.09,y+(ibex?.04:0)))}
  if(y<.045)c=blend(c,[.045,.040,.038],smooth(.044,.036,y))
  return c.map(v=>v*(1+.16*g))
 }
 const fur=(x,y,z)=>{const X=Math.abs(x);if(y<.045)return 0;if(lobe.f(X,y,z)<.004&&y>.985)return .10;if(z>.40&&y>.80){const u=(z-.512)*.921-(y-.957)*.39;return mix(.42,.09,smooth(-.08,.03,u))*smooth(.170,.160,u)};return mix(.13,mix(.62,1,smooth(.66,.72,y)),smooth(.28,.50,y))*(z<-.43?1:1)}
 const comb=(x,y,z)=>z>.30&&y>.66?[0,-.8,-.6]:y<.45?[0,-1,-.1]:[0,-.42,-.9]
 const joint=(x,y,z)=>{
  const X=Math.abs(x);if(lobe.f(X,y,z)<.003&&y>1.0)return [7,smooth(.99,1.04,y)]
  if(y>.62&&z>.17){const s=((y-.655)*.796+(z-.285)*.605)/.314;if(s>-.35)return [1,s>.86?mix(.7,1,smooth(.86,1.10,s)):.7*smooth(-.35,.86,s)]}
  if(z<-.40&&y>.6)return [6,smooth(-.40,-.45,z)]
  if(y<.52)return [z>0?(x<0?2:3):(x<0?4:5),smooth(.52,.40,y)]
  return [0,0]
 }
 return {name:ibex?'ibex':'chamois',skin,hard,fine,cell:.0072,lo:[-.21,-.012,-.50],hi:[.21,ibex?1.44:1.20,.70],counts:[11000,2600,560],colour,fur,comb,joint,eyes:[ibex?[.0385,.950,.566]:[.0385,.9595,.555],.0115],horn:ibex?[.20,.170,.130]:[.075,.062,.055]}
}
function marmot(){
 const skin=[],B=(...x)=>skin.push(bone(...x)),E=(...x)=>skin.push(egg(...x))
 E([0,.112,-.100],[.098,.100,.125],.05);E([0,.112,.030],[.088,.088,.13],.05);E([0,.122,.115],[.072,.076,.085],.04);B([0,.135,.115],[0,.176,.205],.068,.052,.04)
 E([0,.190,.232],[.0435,.0400,.054],.02);B([0,.186,.250],[0,.172,.300],.0335,.0215,.018);E([.024,.170,.245],[.024,.026,.032],.02);E([0,.183,.316],[.0095,.0075,.0075],.008);E([.027,.208,.252],[.011,.008,.016],.01)
 E([.066,.085,-.095],[.043,.070,.074],.03);B([.074,.022,-.105],[.080,.013,-.040],.018,.013,.02);B([.052,.095,.105],[.060,.045,.110],.032,.018,.03);B([.060,.040,.112],[.061,.012,.132],.0155,.0115,.012)
 // Toes with claws.
 for(const [x,z,l] of [[.061,.138,.020],[.081,-.034,.022]])for(const e of [-1.3,-.45,.45,1.3])B([x+e*.0068,.010,z],[x+e*.0095,.006,z+l],.0062,.0030,.004)
 E([.0385,.2235,.206],[.0095,.0125,.0065],.006);B([0,.080,-.205],[0,.046,-.290],.027,.029,.03);B([0,.046,-.290],[0,.030,-.385],.029,.010,.02)
 const straw=[.40,.315,.205],rust=[.335,.215,.125],grey=[.215,.195,.170],dark=[.085,.070,.058],pale=[.345,.310,.260]
 const colour=(x,y,z,n)=>{
  const g=noise(x*70,y*70,z*70)-.5,h=noise(x*21+3,y*21,z*21)-.5;let c=blend(rust,straw,clamp(.35+h*1.4+.6*smooth(.2,-.5,n[1])))
  c=blend(c,blend(grey,rust,.35),.55*smooth(.1,.8,n[1])*smooth(-.16,-.02,z)*(.7+h));c=blend(c,grey,.85*smooth(.120,.175,z)*smooth(.10,.16,y));c=blend(c,[.42,.33,.22],smooth(.0,-.7,n[1])*.8)
  if(z>.17&&y>.13){c=blend(grey,dark,.75*smooth(.196,.216,y)*smooth(.29,.24,z));c=blend(c,pale,.85*smooth(.262,.292,z)*smooth(.200,.188,y+.12*(z-.28)));c=blend(c,straw,.6*smooth(.175,.155,y));c=blend(c,[.040,.035,.033],smooth(.3165,.3195,z));c=blend(c,dark,.8*smooth(.0022,.0008,Math.abs(y-.1655))*smooth(.29,.30,z))}
  c=blend(c,dark,smooth(-.27,-.345,z));if(y<.022&&z>-.2)c=blend(c,y<.0085?[.05,.045,.04]:blend(straw,dark,.45),smooth(.022,.012,y));return c.map(v=>v*(1+.30*g))
 }
 const fur=(x,y,z)=>y<.02&&z>-.2?.05:z>.315?0:z>.17?mix(.75,.16,smooth(.17,.255,z)):z<-.2?1:.85
 const comb=(x,y,z)=>z>.17?[0,-.2,-1]:y<.06?[0,-1,-.2]:[0,-.35,-1]
 const joint=(x,y,z)=>{if(z>.10&&y>.10){const s=smooth(.10,.215,z);return [1,s]}if(z<-.195&&y<.12)return [6,smooth(-.195,-.26,z)];if(y<.085&&Math.abs(x)>.028)return z>.05?[x<0?2:3,smooth(.085,.055,y)]:[x<0?4:5,smooth(.045,.025,y)];return [0,0]}
 return {name:'marmot',skin,hard:[],cell:.0036,lo:[-.13,-.004,-.41],hi:[.13,.25,.335],counts:[7000,1700,380],colour,fur,comb,joint,eyes:[[.0345,.2010,.2645],.0068]}
}

const head=[],{add,file}=store()
for(const beast of [marmot(),goat(false),goat(true)]){
 const skin=field(beast.skin),all=field([...beast.skin,...beast.hard]),full=[mesh(skin,beast)];if(beast.hard.length)full.push(mesh(field(beast.hard),{...beast,cell:beast.cell*.62}),mesh(field(beast.fine),{...beast,cell:.0034,lo:[-.12,.95,.43],hi:[.12,1.12,.53]}))
 const lods=[]
 for(const [level,count] of beast.counts.entries()){
  const V=[],T=[]
  for(const [part,m] of full.entries()){
   const horn=part===1,f=horn?field(beast.hard):part?field(beast.fine):skin,share=horn?(beast.name==='ibex'?.26:.09):part?.05:full.length>1?(beast.name==='ibex'?.69:.86):1
   const col=new Float32Array(m.p.length);if(!horn)for(let i=0;i<m.p.length;i+=3)col.set(beast.colour(m.p[i],m.p[i+1],m.p[i+2],slope(f,m.p[i],m.p[i+1],m.p[i+2],.004)),i)
   const [ids]=S.simplifyWithAttributes(m.i,m.p,3,col,3,level?[.06,.06,.06]:[.16,.16,.16],null,Math.round(count*share)*3,1,[]),map=new Map()
   for(const id of ids){let q=map.get(id);if(q===undefined){
     q=V.length;map.set(id,q);const [x,y,z]=m.p.subarray(id*3,id*3+3),n=slope(f,x,y,z,beast.cell*(part?.3:.5)),c=horn?beast.horn.map(v=>v*(.75+.5*noise(x*90,y*90,z*90))):beast.colour(x,y,z,n)
     const j=horn?[1,1]:beast.joint(x,y,z),fur=horn?0:beast.fur(x,y,z);let d=beast.comb(x,y,z);const k=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];d=d.map((v,i)=>v-n[i]*k);const l=hyp(...d)||1
     // How much sky a point sees between legs, belly and ground.
     let ao=0,w=0;for(const r of [.02,.05,.11,.2]){const R=r*(beast.name==='marmot'?.5:1),s=1/(1+r*9);ao+=s*clamp(all(x+n[0]*R,y+n[1]*R,z+n[2]*R)/R);w+=s}
     V.push([x,y,z,...n,...c,j[0],j[1],fur,ao/w,...d.map(v=>v/l)])}
    T.push(q)}
  }
  // Eyes: wet, dark, a little proud of the lids.
  if(level<2){const [[ex,ey,ez],r]=beast.eyes,a=level?5:9,b=level?4:7;for(const s of [-1,1]){const o=V.length;for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){const u=i/a*2*Math.PI,v=j/b*Math.PI,n=[Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)];V.push([s*ex+n[0]*r,ey+n[1]*r,ez+n[2]*r,...n,.030,.021,.016,1,1,0,1,0,-1,0])}
   for(let j=0;j<b;j++)for(let i=0;i<a;i++){const q=o+j*(a+1)+i;T.push(q,q+1,q+a+1,q+1,q+a+2,q+a+1)}}}
  const n=V.length,pos=new Int16Array(n*3),nor=new Int8Array(n*4),col=new Uint8Array(n*4),rig=new Uint8Array(n*4),com=new Int8Array(n*4)
  V.forEach((q,i)=>{for(let k=0;k<3;k++){pos[i*3+k]=Math.round(q[k]*20000);nor[i*4+k]=Math.round(q[3+k]*127);col[i*4+k]=Math.round(clamp(q[6+k])*255);com[i*4+k]=Math.round(q[13+k]*127)}rig.set([q[9],Math.round(q[10]*255),Math.round(q[11]*255),Math.round(q[12]*255)],i*4)})
  lods.push({n,i:T.length,pos:add(pos),nor:add(nor),col:add(col),rig:add(rig),com:add(com),idx:add(Uint16Array.from(T))});if(n>65535)throw Error('too many points')
 }
 head.push({name:beast.name,lods});console.log(beast.name,lods.map(l=>`${l.n} points ${l.i/3} triangles`).join(', '))
}
const all=file(head);writeFileSync('public/data/beasts.bin',all);console.log('beasts.bin',Math.round(all.length/1024),'kB')
