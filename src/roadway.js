import {graniteShader,marker,coping,barrier} from './masonry.js'
import {Wreck,note,spent} from './world/wreck.js'
import {escarpment,against,quarry} from './fracture.js'
import {grainy} from './world/land.js'
import {cutShader} from './cuttings.js'
import {bore} from './tunnel.js'
import * as T from 'three'
import {shader,basicVertex,vec,Batch,face,pos,box,add,mult} from './graphics.js'
import {mix,clamp,smooth} from './route.js'

const pavement=grainy+`
uniform sampler2D asphalt,asphaltN,cracks,earth,earthN;
varying vec4 vEdge;
float stripe(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
void main(){
  float l=vUV.x,s=vUV.y,w=vC.x;
  vec3 eye=cameraPosition-vP;
  float d=length(eye);
  eye/=max(.001,d);
  float aa=min(.185,fwidth(l)*.55+.002);
  vec2 ground=vP.xz;
  vec2 coord=mat2(.414,-.27,.27,.414)*ground;
  vec3 tex=texture2D(asphalt,coord).rgb;
  vec3 a=texture2D(asphaltN,coord).xyz*2.-1.;
  // Close by the photo of old asphalt lies at its true size; the same photo
  // enlarged only gives the mottling, so its stones are blurred away there.
  float closeG=1.-smoothstep(9.,42.,d);
  vec3 b=texture2D(cracks,vec2(l*.135,s*.102),2.6*closeG).rgb;
  vec3 c=texture2D(cracks,mat2(.072,.062,-.062,.072)*ground,2.6*closeG).rgb;
  float chip=0.;if(closeG>0.)chip=(texture2D(cracks,vec2(l+3.4*nz(vec2(s*.021,51.)),s)*.53,-.6).g-.345)*closeG;
  float macro=nz(ground*.216)*.58+nz(ground*.064)*.42;
  float grain=tex.g+max(chip,-.06)*.4;
  vec3 n=normalize(vN);
  float edge=w-abs(l);
  float lane=abs(abs(l)-w*.5-.07*sin(s*.0505)+vEdge.x*.169*sign(l));
  float bend=abs(vEdge.x);
  float vergeWidth=.126+.351*nz(vec2(s*.357,sign(l)*29.))+.165*macro;
  float drain=vEdge.y;
  float slush=vEdge.z;
  float lot=vEdge.w;
  float snowLine=smoothstep(2080.,2210.,vP.y);
  float dark=1.-smoothstep(.064,.41,abs(lane-.825));
  float rubber=1.-smoothstep(.12,.79,abs(lane-.78));
  float mottled=.05*(b.g-.32)+.07*(c.g-.32)+.030*(macro-.5);
  float tyre=(.016*dark+.029*rubber)*(1.+bend*1.14);
  float base=.338+(tex.g-.228)*mix(.42,.30,1.-closeG)+max(chip,-.03)*.10+mottled-tyre*.8;
  base+=.012*(nz(vec2(l*3.,s*.055))-.5)+.008*(nz(vec2(l*9.,s*.28))-.5);
  // Wheels polish the stones; beside their tracks and at the edges the binder
  // has gone, stones stand out, and in the oldest stretches it is cracked.
  float aged=smoothstep(.47,.68,nz(vec2(s*.043,l*.23+9.))*.72+.34*(1.-smoothstep(.15,1.2,edge))-.1*dark);
  float split=smoothstep(.56,.66,nz(vec2(s*.029,77.))+.12*(aged-.5));
  base+=max(chip,-.04)*.16*aged*(1.-.45*dark)+min(0.,chip+.055)*.40*split*aged-.012*aged*closeG;
  float joint=stripe(l-.24-.036*sin(s*.68)-.024*sin(s*1.42),.012,aa);
  base-=.05*joint*(.2+.8*smoothstep(.40,.62,macro));
  float patched=step(.73,nz(vec2(floor(l*.56),floor(s*.093))));
  base+=patched*(.39-macro)*.045;
  float fissure=.068*(nz(vec2(s*1.71,2.4))-.5)+.119*(nz(vec2(s*.46,6.1))-.5);
  float path=l+.66+fissure+.39*(nz(vec2(.157*s,4.))-.5);
  float crack=stripe(path,.014,aa)*smoothstep(.38,.57,nz(vec2(s*.111,112.)));
  float band=nz(vec2(s*.098,7.36));
  float fix=stripe(l-1.153+fissure*.21,.418,aa)*smoothstep(.651,.68,band);
  base-=crack*.085*step(.62,nz(vec2(s*.013,55.)))+fix*(.010+.016*macro);
  float skid=abs(abs(l-.25*vEdge.x-.265*sin(s*.059))-.81-w*.5);
  base-=.046*smoothstep(.35,.76,bend)*(1.-smoothstep(.078,.213,skid))*(.56+.86*grain);

  // Fifty winters of repairs: rectangles of newer asphalt, sealed with tar.
  float tar=0.,fresh=0.,near=1.-smoothstep(70.,190.,d);
  if(near>.0){
    for(int i=0;i<2;i++){
      float len=i==0?31.:13.,k=floor(s/len+float(i)*.37),h=noise(vec2(k,7.+float(i)*31.)),h2=noise(vec2(k,19.+float(i)*13.));
      if(h>(i==0?.80:.86)){
        float half_=len*(.16+.26*h2),mid=(k+.5-float(i)*.37)*len+(k<11.&&k>7.&&i==0||i==1&&k<25.&&k>21.?1e4:0.),wide=i==0?w*.47:.45+.5*h2,at_=i==0?sign(h2-.5)*w*.5:(h-.8)*w*3.2;
        vec2 q=abs(vec2(s-mid+.05*nz(vec2(l*3.,k)),l-at_+.03*nz(vec2(s*2.,k))))-vec2(half_,wide);
        float o=max(q.x,q.y),bw=max(aa,fwidth(s)*.4);
        float in_=1.-smoothstep(-bw,bw,o);
        fresh=max(fresh,in_*(i==0?.75:1.));
        tar=max(tar,(1.-smoothstep(.028,.034+bw,abs(o+.01*nz(vec2(s*5.,l*5.)))))*.034/(.034+bw*.6));
      }
    }
    // Cracks poured shut: black, smooth snakes.
    float snake=stripe(l-w*.42*sin(s*.071)-.5*fissure*6.,.014,aa)*smoothstep(.70,.74,nz(vec2(s*.043,31.)));
    float rung=stripe(mod(s+.35*nz(vec2(l*1.3,floor(s/17.))),17.)-8.5,.02,max(.01,fwidth(s)*.5))*step(.86,noise(vec2(floor(s/17.),3.)));
    tar=max(tar,max(snake,rung)*.6)*near;fresh*=near;
    base=mix(base,base*.87,fresh);
    base=mix(base,.20+.05*grain,tar*.75);
  }
  // Hot rubber where the bends are tight: pairs of arcs that start, tear and end.
  float tight=smoothstep(.22,.6,bend);
  if(tight>.01){
    float arcs=0.;
    for(int i=0;i<3;i++){
      float f=float(i),k=floor(s/19.+f*.33),h=noise(vec2(k,41.+f*9.)),u=fract(s/19.+f*.33),x=l-(h-.5)*w*1.3-(u-.5)*(noise(vec2(k,77.+f))-.5)*3.6;
      float pair=min(abs(x-.78),abs(x+.78)+.02);
      arcs=max(arcs,(1.-smoothstep(.085,.15+aa,pair))*smoothstep(0.,.18,u)*smoothstep(1.,.62,u)*step(.3,h));
    }
    base=mix(base,base*.5+.02,arcs*tight*(.5+.5*smoothstep(.12,.3,grain))*(1.-.5*slush));
  }

  vec3 road=vec3(1.004,.996,.992)*base;
  float paint=smoothstep(.10,.36,b.g)*.36+.64;
  float dash=mod(s+1.5,9.);
  float dashAA=min(1.,fwidth(s)*.5);
  float center=max(vC.z,1.-smoothstep(1.5-dashAA,1.5+dashAA,abs(dash-4.5)));
  float centerLine=stripe(l,.065,aa)*center;
  float sideLine=stripe(edge-.225,.065,aa)*mix(.25,1.,smoothstep(680.,910.,s));
  float stripeVal=max(sideLine,centerLine)*(1.-smoothstep(160.,480.,d));
  float loss=nz(vec2(l*19.,s*1.93));
  float chips=.867+.14*smoothstep(.16,.33,grain);
  chips*=1.-.52*smoothstep(.119,.263,.30-grain)*(.53+.47*macro);
  stripeVal*=1.-lot*.825;
  chips*=1.-.39*smoothstep(.64,.83,loss+.33*(macro-.5))*(1.-smoothstep(18.,54.,d));
  road+=vec3(.029,.023,.012)*(loss-.5)*(1.-smoothstep(6.,24.,d));
  road=mix(road,vec3(.86,.855,.815)*chips,paint*stripeVal);
  float crossing=1.-smoothstep(1.71,1.77,min(abs(s-384.),abs(s-491.)));
  float bands=1.-smoothstep(.16-aa,.173+aa,abs(fract(l*1.1+.5)-.5));
  road=mix(road,vec3(.993,.72,.126)*paint,bands*crossing*(1.-smoothstep(.15,.26,abs(l)-w+.54)));
  vec4 stones=texture(soil,vec3(ground/1.35,8.));vec3 gravel=stones.rgb;
  float brk=nz(vP.xz*4.85)-.5;
  float chipEdge=.123*brk+.213*(gravel.g-.43)+.167*(macro-.5);
  float off=(1.-smoothstep(-.058,.061,edge+chipEdge))*(1.-lot);
  vec3 aggregate=gravel*(.84+.3*stones.a);
  vec3 grass=texture(soil,vec3(ground/2.9,7.)).rgb;
  float encroach=smoothstep(-.084,.119,-edge-vergeWidth+chipEdge*1.7+(grass.g-.38)*.279);
  encroach*=1.-smoothstep(1780.,2074.,vP.y);
  aggregate=mix(aggregate,mix(aggregate,grass,.55)*.97,encroach*(1.-drain));
  // Rain carries the verge onto the road in tongues; cars sweep them thin.
  float tongue=smoothstep(.56,.8,nz(vec2(s*.061+sign(l)*17.,3.))+.22*(macro-.5))*(1.-lot)*(1.-smoothstep(40.,130.,d));
  if(tongue>.01){
    float reachIn=tongue*(1.15+.7*nz(vec2(s*.7,sign(l)*5.))),lies=1.-smoothstep(.0,reachIn,edge);
    float bits=smoothstep(.62-.5*lies,.8-.36*lies,texture2D(earth,ground*1.7).g*.75+.42*brk+.18*(1.-dark));
    off=max(off,bits*lies*.92);
    road=mix(road,road*.9+vec3(.055,.05,.04),lies*.5);
  }
  road=mix(road,aggregate,off);
  road*=1.-.14*smoothstep(.03,.52,-edge);
  float gutter=drain*(1.-smoothstep(.092,.114,abs(edge+.096)));
  float slots=step(.44,fract(s*14.))*stripe(s-26.*floor(s/26.)-5.,.226,dashAA);
  road=mix(road,vec3(.417,.429,.435)*(.814+.37*grain-.494*slots),gutter);
  road*=1.-gutter*.16*stripe(mod(s,1.3)-.65,.018,dashAA);
  float damp=nz(vec2(s*.153,4.*sign(l)))+.18*brk+.208*(grain-.28);
  float rivulet=1.-smoothstep(.017,.068,abs(edge+.049+.132*brk));
  float reach=slush;
  float runoff=max(.56*drain,reach)*smoothstep(.213,.58,damp);
  float puddle=nz(vec2(l*.72,s*.357)+macro*.3)*.51+macro*.32+damp*.17;
  float boundary=.493+.095*edge-.154*slush+.107*brk+.139*(grain-.214);
  float shine=smoothstep(boundary,boundary+.09,puddle)*reach*(1.-smoothstep(.0,.118,-edge));
  float wet=runoff*(1.-smoothstep(-.084,.179+slush*.379,edge+.14*brk));
  wet=max(shine,max(wet,rivulet*max(slush,drain*.41)*.763));
  // Below the snowfields the melt runs straight across, and ripples as it goes.
  float melt=0.;vec2 ripple=vec2(0.);
  if(vP.y>1480.&&vC.y<.5&&d<260.){
    float k=floor(s/74.),h=noise(vec2(k,5.));
    if(h>mix(.93,.80,smoothstep(1500.,2050.,vP.y))){
      float at_=(k+.3+.4*noise(vec2(k,9.)))*74.+l*(h-.5)*1.6+.55*(nz(vec2(l*.8,k))-.5)*2.,wide=.32+.9*noise(vec2(k,13.))*(1.+.25*sin(l*1.1+k));
      float o=abs(s-at_)/wide+.55*brk+.5*(grain-.25);
      melt=1.-smoothstep(.75,1.05,o);
      wet=max(wet,(1.-smoothstep(1.2,2.8,o))*.8);wet=max(wet,melt);
      float dir=-sign(vEdge.x+.001);
      ripple=(vec2(nz(vec2(s*5.,l*2.3+dir*t*2.6)),nz(vec2(s*9.+4.,l*3.7+dir*t*3.9)))-.5)*melt*(1.-smoothstep(25.,90.,d));
    }
  }
  // Where the sun hardly comes and before a tunnel the road dries last.
  vec3 fieldD=daylight(vP);
  float mouth=smoothstep(.02,.3,vC.y)*(1.-smoothstep(.5,.98,vC.y));
  float dank=smoothstep(.50,.56,nz(vec2(s*.055,l*.21+3.))*.62+nz(vec2(s*.21,l*.55))*.2+macro*.16+.10*brk+.12*(grain-.25))*max((1.-smoothstep(.10,.55,fieldD.g))*(1.-.75*smoothstep(.3,1.,nightfall)),mouth);
  dank*=1.-smoothstep(120.,300.,d);wet=max(wet,dank*.28);
  wet*=1.-lot*(.463+.537*smoothstep(-.043,.219,-edge));
  if(s>220.&&s<655.&&abs(l)<2.){
    vec2 iron=vec2(mod(s+8.,63.)-31.5,l-.96);
    float rad=length(iron);
    float ring=stripe(rad-.305,.014,aa);
    vec2 grid=fract(mat2(1.,1.,-1.,1.)*iron*13.)-.5;
    float stud=(1.-smoothstep(.15,.32,length(grid)))*(1.-smoothstep(.012,.036,aa));
    vec3 lid=vec3(.245,.234,.226)*(.67+.43*grain+.31*stud-.59*ring+.34*stripe(rad-.265,.008,aa));
    road=mix(road,lid,1.-smoothstep(.35-aa,.35+aa,rad));
  }
  // Rain: a film of water everywhere, puddles in the ruts and where the road
  // sags, rings where the drops fall.
  float soaked=rain*(1.-vC.y),lake=0.;
  if(soaked>.01){
    lake=smoothstep(.52,.66,.55*dark+.45*nz(vec2(s*.19,l*.9))+.30*nz(vec2(s*.031,l*.3+7.))-.16*smoothstep(.2,1.4,edge)+.1*(1.-smoothstep(.0,.5,edge)))*(1.-.7*off);
    if(d<26.){
      for(int i=0;i<2;i++){
        vec2 q=ground*(i==0?4.2:6.1)+float(i)*13.7,id=floor(q),f=fract(q)-.5;float h=noise(id+31.),k=fract(t*(1.1+.7*h)+h*7.),r=length(f-(vec2(h,noise(id+7.))-.5)*.5);
        float ring=(1.-smoothstep(.0,.075,abs(r-k*.42)))*(1.-k)*step(.35,h)*(1.-smoothstep(12.,26.,d));
        ripple+=normalize(f+.001)*ring*(.35+.9*lake)*soaked;
      }
    }
    wet=max(wet,soaked*(.55+.45*lake));
  }
  road*=1.-max(.459*wet,.52*dank);road*=1.-.20*soaked;
  vec3 stone=texture2D(earthN,ground*.51).xyz*2.-1.;
  vec3 N=normalize(n+vec3(a.x,0.,a.y)*.65*(1.-.8*max(tar,melt))+vec3(ripple.x,0.,ripple.y)*.5+vec3(stone.x,0.,stone.y)*off*.54);
  float vis=shadeAt(vP,n);
  float tunnel=vC.y;
  vec3 color=lit(road,N,vis,fieldD.b);
  color=mix(color,vec3(dot(color,vec3(.26,.64,.1)))*vec3(.996,1.,1.014),.84);
  float grazing=pow(1.-abs(dot(eye,n)),5.);
  float gloss=pow(max(0.,dot(N,normalize(eye+sun))),16.);
  color+=skyLight(vec3(.087,.094,.1))*grazing*(.25+vis*.75)*(.74+dark*.23);
  color+=sunLight(vec3(.161,.157,.15))*gloss*vis*(1.+1.6*tar+1.1*dark*(1.-aged)-.4*aged);
  color+=tar*grazing*skyLight(vec3(.12,.13,.14));
  vec3 reflection=reflect(-eye,normalize(mix(n,N,.093-.058*shine+.16*melt)));
  float poolMask=max(shine*smoothstep(.706,.819,puddle+.067*(macro-.5)),max(melt*.75,dank*(.42+.4*smoothstep(.42,.6,puddle))));
  vec3 sky=skyTint*mix(vec3(.175,.192,.208),vec3(.512,.605,.713),smoothstep(.043,.393,reflection.y+.086*stone.x));
  vec3 glimmer=mix(sky,skyColour(reflection),poolMask*.49);
  color+=wet*(.095+.255*grazing+.221*poolMask)*glimmer*(.47+.461*vis)*(.82+.21*stone.y);
  color+=sunTint*wet*pow(max(0.,dot(reflection,sun)),63.+123.*poolMask)*vis*(.19+.44*poolMask);
  vec3 under=road*vec3(.18,.182,.208);
  float beam=lamp(vP);
  float spill=pool(s,l);
  under+=road*(beam*vec3(.637,.754,.933)+spill*vec3(.432,.423,.412));
  under+=vec3(.103,.101,.098)*spill*spill*grazing;
  under+=vec3(.269,.383,.592)*road*entrance(s);
  color=mix(color,mix(under,vec3(dot(under,vec3(.28,.62,.1)))*vec3(1.015,1.,.984),.85),tunnel);
  gl_FragColor=vec4(fogged(color,vP,d),soaked>.01?2.+soaked*(.25+.75*lake)*(1.-.6*off):1.);
}`

const objectShader=grainy+`
uniform sampler2D wall,wallN,concrete,concreteN,rock,rockN,crag,cragT,earth;
uniform float style;
void main(){
  vec3 n=normalize(vN);
  if(dot(n,cameraPosition-vP)<0.)n=-n;
  vec3 normal=n;
  float d=length(cameraPosition-vP);
  float ao=1.;
  vec3 base=vC;
  vec3 tex;
  float soak=0.;
  ${graniteShader} if(style==1.){
    vec3 nB=texture2D(wallN,vUV).rgb*2.-1.;
    vec3 b=texture2D(wall,vUV).rgb;
    normal=normalize(n+vec3(-n.z*nB.x,nB.y,n.x*nB.x)*.91);
    tex=mix(b,vec3(b.g),.48);ao*=.47+.53*smoothstep(.04,.43,b.g);
    vec2 uv=vec2(dot(vP.xz,vec2(.73,.67)),vP.y);
    float damp=smoothstep(.36,.79,fb(uv*vec2(.59,.19))+.08*fb(uv*6.));
    float speck=texture2D(rock,vP.xz*.45+uv*.69).g;
    base*=tex*(.74+.28*fb(vP.xz*.78+vP.y*.32)+.33*speck);
    base*=mix(vec3(1.),vec3(.71,.783,.706),damp);
  } else if(style==2.||style==5.){
    vec3 b=texture2D(concrete,vUV).rgb;
    vec3 nB=texture2D(concreteN,vUV).xyz*2.-1.;
    normal=normalize(n+vec3(-n.z*nB.x,nB.y,n.x*nB.x)*.77);
    base*=b*(1.14+.15*fb(vP.xz*.62));
  } else if(style==11.){
    vec2 slab=vUV*vec2(3.,4.85);
    vec2 joint=abs(fract(slab+.5)-.5);
    float seam=min(joint.x,joint.y);
    float a=clamp(.42*fwidth(seam),.001,.06);
    float worn=fb(vP.xz*1.2);
    float grit=texture2D(concrete,vP.xz*.58).g;
    base*=.59+.47*grit+.18*worn+.071*noise(floor(slab));
    base*=.74+.26*smoothstep(.005-a,.009+a,seam);
    base+=.042*(1.-smoothstep(.006,.021+a,abs(seam-.018)));
    normal=normalize(n+vec3(.081,0.,.081)*(texture2D(concreteN,vP.xz*.63).xyz-.5));
  } else if(style==0.&&base.r>base.b*1.3&&base.b>base.r*.38){
    vec2 q=vec2(vP.x+vP.z,vP.y);float g=fb(q*vec2(43.,5.))*.6+fb(q*vec2(11.,1.3)+9.)*.4;
    // Pickets and posts: grey where the rain gets at them.
    base=mix(base,vec3(dot(base,vec3(.3,.55,.15)))*vec3(1.04,1.,.94),.30+.45*g)*(.66+.62*g);
  } else ${cutShader}
  float vis=shadeAt(vP,n);
  vec3 col=lit(base,normal,vis,ao);
  if(style==8.||style==3.){
    if(soak>.02){
      // Water runs over the face. Its glints travel down.
      vec3 e=(cameraPosition-vP)/d,r=reflect(-e,normal);float run=fb(vec2(vUV.x*7.,vP.y*1.1+t*1.5))*fb(vec2(vUV.x*23.,vP.y*2.7+t*2.9));
      col+=soak*skyColour(vec3(r.x,abs(r.y),r.z))*(.05+.3*pow(1.-max(0.,dot(e,n)),4.))*(.6+run*1.4);
      col+=soak*sunTone()*vis*pow(max(0.,dot(r,sun)),24.)*(.35+run*2.2);
    }
  }
  if(style==4.){
    // Snow lets light in: soft edges, blue where it is thick.
    float into=sat(dot(normal,sun)*.84+.16);vec3 e=(cameraPosition-vP)/d;
    vec3 air=skyTone(normal.y);air=mix(air,vec3(dot(air,vec3(.3,.59,.11))),.34);
    col=base*ao*sumLight(air*vec3(1.42,1.44,1.46)*(.72+.2*normal.y),snowSun()*into*vis*.92);
    col+=base*vec3(.012,.034,.06)*skyTint*(1.-vis*into);
    vec3 r=reflect(-e,normal);col+=soak*(skyColour(vec3(r.x,abs(r.y),r.z))*.12+sunTone()*vis*pow(max(0.,dot(r,sun)),30.)*.5);
    col+=vis*sunTone()*(.12*pow(max(0.,dot(normal,normalize(sun+e))),96.)/(1.+d*.075)+5.*sparkle(vP,normal,e,d));
  }else if(style==5.) {
    float lampWave=.5+.5*cos(vUV.x*PI*.50);
    float sideLit=.5+.5*cos(vUV.x*PI*.25);
    float patchY=1.-smoothstep(.0,2.4,abs(vUV.y-1.11));
    float patchY2=1.-smoothstep(.0,2.4,abs(vUV.y-4.27));
    float hot=mix(patchY2,patchY,sideLit);
    float illum=.021+.96*hot*pow(max(.0001,lampWave),5.8)+.108*lampWave;
    base*=.784+.276*fb(vUV*.69)+.127*fb(vUV*3.4);
    vec3 hidden=base*(vec3(.096,.119,.155)+vec3(.89,.67,.47)*illum+lamp(vP)*vec3(.71,.81,1.));
    hidden+=base*vec3(.373,.532,.805)*entrance(vUV.x*3.);
    col=mix(col,hidden,.98);
  } else if(style==6.) {
    vec3 refl=reflect(normalize(vP-cameraPosition),n);
    col=base*mix(skyLight(vec3(.425,.437,.445)),mix(skyColour(refl),skyLight(vec3(.652,.67,.691)),.71)*1.22,smoothstep(-.32,.42,refl.y))*(.56+.47*vis);
    col+=sunTint*pow(max(0.,dot(refl,sun)),24.)*vis*.28;
    vec2 zinc=vec2(dot(vP.xz,vec2(.81,.47)),vP.y);
    float patina=texture2D(concrete,zinc*2.7).g;
    float wash=fb(zinc*vec2(4.7,.54));
    col*=.831+.24*patina+.104*wash;
    col-=vec3(.025,.034,.049)*smoothstep(.59,.79,wash);
  } else if(style==7.)col=vC*mix(1.04,2.7,max(shade,.6*nightfall));
  gl_FragColor=vec4(fogged(col,vP,d),1.);
}`
export function objectMaterials(stage){
  return Array.from({length:12},(_,style)=>shader({...stage.u,style:{value:style}},objectShader))
}
function sweep(batch,p,q,l1,l2,h1,h2,h3,h4,c,w=3,v=0,wt=1){
  const a=pos(p,l1,h1), b=pos(q,l2,h2), d=pos(p,l1,h3), e=pos(q,l2,h4)
  const n=face(a,b,d)
  const i=batch.vertex(a,n,p.s/w,v+h1/w,mult(c,wt))
  batch.vertex(b,n,q.s/w,v+h2/w,mult(c,wt))
  batch.vertex(e,n,q.s/w,v+h4/w,c);batch.vertex(d,n,p.s/w,v+h3/w,c)
  batch.indices.push(i,i+1,i+2,i,i+2,i+3)
}
function cap(batch,p,q,l1,l2,h1,h2,width,col){
  batch.quad(pos(p,l1,h1),pos(q,l2,h2),pos(q,l2+width,h2),pos(p,l1+width,h1),col,(q.s-p.s)/3,width/3,p.s/3)
}
const rockTint=[.998,1.02,1.04],gray=[.9,.94,.948]
function roadSide(bs,side,p,q,road,stage){
  const key=side<0?'left':'right',kh=side<0?'lh':'rh'
  const kind=p[key]
  let a=(p.width+.47)*side,b=(q.width+.47)*side
  const next=q[key]
  const end=kind!==next
  const s=p.s,keep=run=>{
    const parts=note(bs,run),what={2:'parapet'}[kind]||'rail';if(parts.length){for(const q of parts)q.what=what;stage.fixtures[side].set(s,parts)}
  }
  // Single things that can be run over.
  const stand=(kind,l,r,h,run)=>{const part=note(bs,run),at=pos(p,l);Object.assign(stage.world.mark(at[0],at[2],r,kind,h),{part,s,y:at[1]})}
  if(p.tunnel||q.tunnel)return
  if(kind!==7&&road.openings[side>0?1:0][p.s]>.24)return
  if(kind===1||kind===6)keep(()=>{
    if(kind===1){
      barrier(bs,p,q,road,side)
    }else{
      for(const h of [.46,.73])sweep(bs[6],p,q,a,b,h,h,h+.045,h+.045,gray)
    }
    if(kind===6&&(s%3===0||end)){
      box(bs[0],p,a+.05*side,.31,0,.115,.99,.127,[.49,.4,.32])
      if(s%12===0)box(bs[7],p,a-.085*side,.68,0,.032,.088,.092,[.87,.76,.55])
    }
  })
  else if(kind===2||kind===3||kind===7)keep(()=>{
    const apron=road.openings[side>0?1:0]
    const high=kind===3?p[kh]:kind===7?.13-.116*apron[p.s]:.71,highQ=kind===3?q[kh]:kind===7?.13-.116*apron[q.s]:high
    const width=kind===3?.46:kind===7?1.38:.44
    const wall=kind===7?bs[11]:bs[10]
    if(kind===7){a-=side*.37;b-=side*.37}
    sweep(wall,p,q,a,b,-.37,-.37,high,highQ,kind===7?[.384,.385,.391]:rockTint,1,0,.72)
    if(kind===2)sweep(wall,p,q,a+side*width,b+side*width,-1.02,-1.02,high,highQ,rockTint,1,0,.6)
    if(kind===7){
      const curb=[.527,.532,.541],stone=[.445,.451,.466]
      cap(bs[11],p,q,a,b,high,highQ,side*.174,curb)
      sweep(bs[11],p,q,a+.174*side,b+.174*side,high-.017,highQ-.017,high,highQ,curb,1)
      cap(bs[11],p,q,a+.174*side,b+.174*side,high-.017,highQ-.017,side*(width-.174),stone)
      sweep(bs[11],p,q,a+side*width,b+side*width,-.37,-.37,high-.017,highQ-.017,stone,1)
    }else cap(bs[2],p,q,a,b,high,highQ,side*width,gray)
    if(kind!==7)coping(bs,p,q,a,b,side,high,highQ,road)
    for(const direction of [-1,1]){
      if(direction===1?!end:road.at(s-1)[key]===kind)continue
      const rock=direction>0?q:p,lat=direction>0?b:a,height=direction>0?highQ:high
      box(bs[9],rock,lat+side*width*.5,height*.5-.19,0,width,height+.38,.038,gray)
      if(kind===3){
        const back=road.at(rock.s+direction*2.35)
        sweep(bs[10],rock,back,lat,lat+side*2.08,-.32,-.84,height,height*.34,rockTint,1,0,.66)
        cap(bs[9],rock,back,lat,lat+side*2.08,height,height*.34,side*.463,gray)
      }
    }
    if(kind===2&&s%8===0)box(bs[7],p,a-.022*side,.55,0,.047,.093,.125,[.97,.91,.74])
  })
  else if(kind===4||kind===5){
    if(kind===5)escarpment(bs,side,p,q,road,false,true)
    escarpment(bs,side,p,q,road,kind===5)
  }else if(kind===8){
    // The guide stones stand on a low continuous granite sill.
    sweep(bs[9],p,q,a-.21*side,b-.21*side,-.23,-.23,.118,.118,gray,1)
    cap(bs[9],p,q,a-.21*side,b-.21*side,.118,.118,.491*side,gray)
    if(s%5===0||end)stand('stone',side*(p.width+.57),.13,.66,()=>marker(bs,p,side))
  }
  if(p.y>1840&&s%26===0&&kind!==4&&kind!==3){
    const l=a+side*(kind===5?.26:.27)
    const high=kind===5?Math.max(1.82,p[kh]+.41):1.81
    stand('snow',l,.03,high,()=>{
    box(bs[0],p,l,high*.5-.24,0,.047,high+.48,.047,[.802,.192,.088])
    box(bs[0],p,l,high-.219,0,.051,.157,.051,[.961,.838,.462])
    box(bs[7],p,l,high-.03,0,.054,.072,.054,[.975,.473,.167])
    })
  }else if((kind===0||kind===1||kind===6)&&s%34===0&&(s<228||s>550)){
    const l=a+side*(kind===0?.09:.22)
    stand('post',l,.06,1,()=>{
    box(bs[0],p,l,.36,0,.12,1.35,.105,[.895,.903,.865])
    box(bs[0],p,l,.804,0,.124,.246,.109,[.095,.115,.11])
    box(bs[7],p,l,.806,0,.08,.113,.118,side>0?[1.,.91,.73]:[.94,.945,.94])
    })
  }
}
export function roadway(stage,data){
  const pavementVS='attribute vec4 margin; varying vec4 vEdge;\n'+basicVertex.replace('vP=position;','vEdge=margin; vP=position;')
  against(stage.world);quarry(data.crag);stage.fixtures={[-1]:new Map(),1:new Map()}
  const road=stage.road,asphalt=shader(stage.u,pavement,pavementVS)
  const materials=stage.solids=objectMaterials(stage),cuts=[]
  ;(stage.alive||=[]).push(()=>{const p=stage.camera.position;for(const [near,far,c,r] of cuts)far.visible=!(near.visible=p.distanceToSquared(c)<r*r)})
  for(let start=0;start<road.end;start+=160){
    const stop=Math.min(road.end,start+160),extra=[],lane=new Batch(),bs=materials.map(()=>new Batch())
    const b=new T.Group()
    const mid=road.at((start+stop)/2)
    stage.scene.add(b)
    stage.chunk(b,vec(mid.x,mid.y,mid.z),95,1450)
    let p=road.at(start)
    for(let s=start;s<=stop;s++){
      const q=road.at(s)
      const n=[-q.c*q.grade+q.sn*q.bank,1,-q.sn*q.grade-q.c*q.bank]
      const solid=smooth(.008,.015,Math.abs(road.val(s+8,3)-road.val(s-8,3))/16)
      const cover=smooth(-2.2,6,road.shelter(s))
      const info=[q.width,cover,Math.max(cover,solid)]
      const w=q.width
      const cross=[-w-.831,-w-.44,-w,0,w,w+.44,w+.831]
      for(let j=0;j<cross.length;j++){
        const lat=cross[j]
        const y=j===0||j===6?-.215:j===1||j===5?-.048:0
        const kind=lat<0?q.left:q.right
        const snowy=kind===5?1:0
        const channel=kind===4||kind===3?1:0
        const hard=lat>0&&s>10955&&s<11040||lat<0&&s>15920&&s<15961||s>15969&&s<16044
        const corner=road.val(s+(lat>0?15:-15),4)
        extra.push(clamp((q.curve+corner*.43)*14,-1,1),channel,snowy,hard?1:0)
        const i=lane.vertex(pos(q,lat,y),n,lat,s,info)
        if(s>start&&j>0)lane.join(i-cross.length-1,cross.length)
      }
      if(s>start){
        for(const side of [-1,1])roadSide(bs,side,p,q,road,stage)
        if(p.bridge||q.bridge){
          for(const side of [-1,1])sweep(bs[2],p,q,side*(p.width+.66),side*(q.width+.66),-1.08,-1.08,-.06,-.06,gray)
          if(s%15===0)box(bs[2],p,0,-8,0,5.6,14.4,1.14,gray)
          bs[2].quad(pos(p,-p.width-.66,-1.08),pos(q,-q.width-.66,-1.08),pos(q,q.width+.66,-1.08),pos(p,p.width+.66,-1.08),gray,1/4,2,p.s/4)
        }
        if(p.tunnel||q.tunnel)bore(bs,p,q,road)
      }
      p=q
    }
    const deck=lane.mesh(asphalt,b,false)
    deck.geometry.setAttribute("margin",new T.Float32BufferAttribute(extra,4))
    bs.forEach((batch,j)=>{
      const mesh=batch.mesh(materials[j],b,j!==7)
      if(!mesh)return
      mesh.userData.roadStyle=j
      if(j===8||j===9||j===4||j===3||j===6||j===7){
        const {center,radius}=mesh.geometry.boundingSphere
        const range=[0,0,0,660,508,0,582,312,177,294][j]
        if(batch.coarse){
          // Two meshes on the same corners: every block near, metre by metre far.
          const both=new T.Group(),g=new T.BufferGeometry();for(const k in mesh.geometry.attributes)g.setAttribute(k,mesh.geometry.attributes[k])
          g.setIndex(batch.coarse);g.boundingSphere=mesh.geometry.boundingSphere
          const far=new T.Mesh(g,mesh.material);far.layers.mask=mesh.layers.mask;far.visible=false;far.raycast=()=>{}
          both.add(mesh,far);b.add(both);(stage.banks||=[]).push(g);cuts.push([mesh,far,center,radius+150]);stage.chunk(both,center,radius,range)
        }else stage.chunk(mesh,center,radius,range)
      }
    })
    spent(bs)
  }
  stage.wreck=new Wreck(stage)
}

