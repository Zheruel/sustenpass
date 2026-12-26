import {bridges} from './bridges.js'
import {sealMap} from './repairs.js'
import {batter,fieldstone,projectStones,nearStones,stoneVertex,stoneShader,mortar,stoneCharts,wingStones} from './fieldstone.js'
import {approaches,looseGravel} from './world/approaches.js'
import {footway,footwayShade,silt} from './footways.js'
import {boundary,crossings,guideAt,hash,kerbLevel,linkedGuide} from './margin.js'
import {graniteShader,marker,coping,delineator} from './masonry.js'
import {barrier,bridgeRail,cylinder,pipeRail,reflector,galvanized,timberPost} from './guardrails.js'
import {Wreck,note,spent} from './world/wreck.js'
import {escarpment,against,quarry} from './fracture.js'
import {grainy} from './world/land.js'
import {cutShader} from './cuttings.js'
import {bore} from './tunnel.js'
import * as T from 'three'
import {shader,basicVertex,vec,Batch,face,pos,box,add,mult} from './graphics.js'
import {mix,clamp,smooth,heaveAt} from './route.js'

const pavement=grainy+`
uniform sampler2D asphalt,asphaltN,cracks,earth,earthN,sealant,banks;
uniform int bankCount;
vec4 bankAt(int i,float l){
 int j=clamp(i,0,bankCount-1);
 ivec2 uv=ivec2((j%32)*12,j/32);
 vec4 centre=.5*(texelFetch(banks,uv+ivec2(4,0),0)+texelFetch(banks,uv+ivec2(5,0),0));
 vec4 edge=texelFetch(banks,uv+ivec2(l<0.?0:9,0),0);
 return mix(centre,edge,min(1.,abs(l)/2.65));
}
varying float vLine;varying vec4 vEdge;
varying float vWalk;
float stripe(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
void main(){
  float l=vUV.x,s=vUV.y,w=vC.x;
  vec3 eye=cameraPosition-vP;
  float d=length(eye);
  eye/=max(.001,d);
  float aa=min(.185,fwidth(l)*.55+.002);
  vec2 ground=vP.xz;
  vec2 coord=mat2(.414,-.27,.27,.414)*ground;
  // Offset the aggregate lookup by its relief along the actual sightline.
  // Limit parallax at grazing angles and beneath the white paint.
  if(d<14.){
    float high=textureLod(asphalt,coord,0.).g-.24;
    vec2 shift=eye.xz*(.0038*high*(1.-smoothstep(6.,14.,d))/max(.24,dot(eye,normalize(vN))));
    coord+=mat2(.414,-.27,.27,.414)*shift;
  }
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
  float drain=vEdge.y,walk=vWalk;
  float slush=vEdge.z;
  float lot=vEdge.w;
  float snowLine=smoothstep(2080.,2210.,vP.y);
  float dark=1.-smoothstep(.064,.41,abs(lane-.825));
  float rubber=1.-smoothstep(.12,.79,abs(lane-.78));
  // The recorded driving line cuts across the standard road wear in bends.
  float racing=1.-smoothstep(.075,.37+aa,abs(abs(l-vLine+.038*(macro-.5))-.784));
  float load=smoothstep(.04,.65,bend)*(.62+.38*macro)*(1.-lot);
  rubber=mix(rubber,max(rubber*.64,racing),load);
  dark=max(dark,racing*load);
  // Keep a band of aggregate visible after the millimetre stones
  // have fallen below a pixel. World space keeps it still under steering.
  vec2 bed=mat2(.108,.076,-.076,.108)*ground;
  vec3 grit=texture2D(asphalt,bed,-.35).rgb;
  vec2 slope=texture2D(asphaltN,bed,-.35).rg*2.-1.;
  float grains=grit.g-texture2D(asphalt,bed,2.4).g;
  // Sections paved at different times have different aggregate and binder.
  // Joints wander across the carriageway with the direction of the paver.
  // Maintenance boundaries follow the road. The paver changes lanes
  // on longer works, leaving a faint longitudinal seam.
  float work=s+21.*sin(s*.0101)+12.*sin(s*.0223);
  float lap=abs(l+.097*(macro-.5)+.043*sin(s*.083));
  float course=(work+.21*l+1.12*macro+step(.0,l)*.51)/83.,job=floor(course),roll=noise(vec2(job,51.));
  float season=mix(noise(vec2(job-1.,51.)),roll,smoothstep(0.,.004,fract(course)));
  float mottled=.163*(b.g-.32)+.15*(c.g-.32)+.073*(macro-.5)+.043*(season-.52);
  float binder=smoothstep(.36,.79,season);
  float jointAA=min(.21,.5*fwidth(work)+.004);
  float jointLine=stripe(min(fract(course),1.-fract(course))*83.,.032,jointAA);
  float tyre=(.016*dark+.027*rubber)*(1.+bend*.83)*mix(.73,1.17,binder);
  float base=.274+(tex.g-.228)*mix(.78,.46,1.-closeG)+max(chip,-.04)*.22+mottled-tyre*1.12;
  base-=.031*binder+.059*jointLine*(1.-smoothstep(12.,38.,d));
  base-=.021*stripe(lap,.013+.006*macro,aa)*(1.-smoothstep(8.,39.,d));
  base+=clamp(grains,-.08,.105)*mix(1.18,.79,binder)*(1.05-.33*dark)*(1.-smoothstep(24.,86.,d));
  base+=.024*(nz(vec2(l*3.,s*.055))-.5)+.016*(nz(vec2(l*9.,s*.28))-.5);
  // Wheels polish the stones; beside their tracks and at the edges the binder
  // has gone, stones stand out, and in the oldest stretches it is cracked.
  float aged=smoothstep(.47,.68,nz(vec2(s*.043,l*.23+9.))*.72+.34*(1.-smoothstep(.15,1.2,edge))-.1*dark);
  float split=smoothstep(.56,.66,nz(vec2(s*.029,77.))+.12*(aged-.5));
  base+=max(chip,-.04)*.16*aged*(1.-.45*dark)+min(0.,chip+.055)*.40*split*aged-.012*aged*closeG;
  // A road surface wears out in sections. The two edges of the old village
  // paving show the greatest difference between the binder and exposed stone.
  float village=smoothstep(173.,264.,s)*(1.-smoothstep(545.,694.,s));
  float oil=nz(vec2(l*1.04,s*.071));
  float streak=nz(vec2(l*3.23,s*.62));
  float scuff=.43*oil+.34*macro+.23*streak;
  float border=1.-smoothstep(.15,.83,edge+.28*(oil-.5));
  float wear=smoothstep(.417,.648,scuff+.105*border+.045*dark+.116*(grain-.28)+.029*split);
  float old=mix(.22+.55*(1.-season),1.,village)*(1.-vC.y);
  float freckle=clamp(grains*1.6+.58*(grain-.235),-.16,.19)*(1.-smoothstep(12.,57.,d));
  base+=old*((.047+freckle)*wear-.069*border*(1.-.6*wear));
  // Where cars turn in and out of the side streets the thin top course
  // has worn through. The surviving dark edges crumble into islands.
  float apron=0.;
  if(village>0.&&d<81.){
    float reach=.68+1.57*(oil-.39)+.98*(macro-.5)+.482*(streak-.5);
    float tooth=1.42*(grain-.28)+2.35*grains+.235*(nz(ground*8.81)-.5);
    apron=1.-smoothstep(-.072,.106,edge-reach+tooth);
    apron*=village*(1.-smoothstep(41.,81.,d));
    base=mix(base,base*.591+.031+grains*.5,apron);
  }
  float joint=stripe(l-.225-.083*(oil-.5)-.026*(macro-.5),.011,aa)*.011/(.011+aa*.65);
  base-=.044*joint*(.2+.8*smoothstep(.40,.62,macro));

  // Shorter hand-laid patches and longer sawn strips. Allow the cuts to
  // run at an angle and let the aggregate break away along each edge.
  float tar=0.,fresh=0.,near=1.-smoothstep(60.,136.,d);
  if(near>.0){
    float nick=nz(ground*5.19)-.5;
    float along=fwidth(s),crosswise=fwidth(l);
    for(int i=0;i<2;i++){
      float len=i==0?32.8:15.6,u=s/len+float(i)*.27,k=floor(u);
      float h=noise(vec2(k,7.+float(i)*31.)),h2=noise(vec2(k,19.+float(i)*13.));
      if(h>(i==0?.79:.85)){
        float half_=len*(.117+.241*h2),wide=i==0?w*.47:.284+.64*h2;
        float offset=i==0?sign(h2-.5)*w*.53:(h2-.5)*w*1.41;
        vec2 p=vec2((fract(u)-.5)*len,l-offset);
        p+=p.yx*vec2(.32*(h-.89),.047*(h2-.5));
        vec2 q=abs(p)-vec2(half_,wide)+.044*nick+.072*(oil-.5)+.06*(grain-.26);
        float o=max(q.x,q.y),bw=max(.002,.49*(q.x>q.y?along:crosswise));
        float inlay=1.-smoothstep(-bw,bw,o);
        fresh=max(fresh,inlay*(.6+.4*h2));
        float rim=.014+.018*oil;
        tar=max(tar,stripe(o,rim,bw)*rim/(rim+bw*.67));
      }
    }
    // Select a different strip, mirror and offset it at each run of paving.
    // Gradients stay continuous even where the lookup wraps across a joint.
    vec2 uv=vec2(l/8.,(s+9.71)/34.3);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float run=floor(uv.y),pick=noise(vec2(run,46.6));
    float dir=pick<.5?-1.:1.;
    vec2 st=vec2(uv.x*dir+.5+.085*(noise(vec2(run,93.1))-.5),uv.y);
    st.x+=.016*(oil-.5)+.0016*nick;
    vec3 sheet=textureGrad(sealant,st,dx*vec2(dir,1.),dy*vec2(dir,1.)).rgb;
    float trace=fract(pick*2.)<.333?sheet.r:fract(pick*2.)<.667?sheet.g:sheet.b;
    float repair=smoothstep(.382,.555,.33*old+.42*oil+.25*macro+.128*village);
    trace*=repair*(1.-fresh)*(1.-vC.y)*(1.-smoothstep(.458,.499,abs(st.x-.5)));
    tar=max(tar,trace)*near;
    fresh*=near;
    base=mix(base,base*.69+.023+.076*grains,fresh);
    base=mix(base,.073+.11*grain+.045*macro,tar*.94);
    base+=.028*(1.-smoothstep(9.,31.,d))*tar*(1.-tar)*(2.*grains+macro-.64);
  }
  // Frost lifts the margin first. Short transverse splits meet a ragged
  // seam running along the joint between the shoulder and the wearing course.
  float crumbling=0.;
  if(near>.0&&edge<1.3){
    float side=sign(l),m=nz(vec2(s*.33,31.*side)),chatter=nz(vec2(s*4.8,side*27.));
    float seam=edge-.38+.26*(m-.5)+.078*(chatter-.5)+.045*(grain-.23);
    float broken=smoothstep(.43,.64,nz(vec2(s*.093,17.*side))+.21*(macro-.5));
    float width=.006+.015*m;
    float fault=stripe(seam,width,aa)*width/(width+.66*aa);
    float branch=mod(s+.73*edge+.24*macro+.08*nz(ground*4.8),2.71)-1.355;
    float crossAA=max(.002,.38*fwidth(s));
    fault+=stripe(branch,.013,crossAA)*.013/(.013+crossAA)*(1.-smoothstep(.0,.54,abs(seam)));
    crumbling=broken*(1.-smoothstep(.0,.71,edge))*(1.-lot)*near;
    base-=.157*min(1.,fault)*broken*near;
    base+=crumbling*(.38*(grain-.232)-.026);
    base-=.027*(1.-smoothstep(.03,.46,edge))*(.5+.65*macro);
  }
  // Lock-up and slip are short events. Two tyre shoulders leave an uneven
  // deposit on either side of the tread, which breaks up on the high stone.
  float tight=smoothstep(.248,.68,bend);
  if(tight>.01){
    float arcs=0.;
    for(int i=0;i<2;i++){
      float f=float(i),u=s/(23.+f*16.)+f*.42,k=floor(u);
      float h=noise(vec2(k,43.+f*21.)),v=fract(u),slide=noise(vec2(k,81.+f))-.5;
      float x=l-(h-.46)*w*1.31-(v-.5)*slide*3.8-.54*vEdge.x*v*(1.-v);
      float pair=abs(abs(x)-.79);
      float turn=1.-smoothstep(.078,.162+aa,pair);
      turn*=.77+.23*smoothstep(.012,.077,pair);
      float amount=smoothstep(.04,.31,v)*(1.-smoothstep(.52,.97,v));
      arcs=max(arcs,turn*amount*smoothstep(.29,.77,h));
    }
    float deposit=clamp(.52+.28*oil+.42*(grain-.2)+.32*(macro-.5),0.,1.);
    base*=1.-.392*arcs*tight*deposit*(1.-.56*slush);
  }

  // The patch binder is smoother than the older, exposed aggregate.
  // Keep the crown of the road cool grey, with warm ground-in fines at its edge.
  float polishBand=rubber*(1.-aged*.65)*(1.-tar);
  float ochre=border*(.34+.66*wear)*(1.-lot)*(1.-vC.y);
  vec3 road=mix(vec3(.985,.993,1.012),vec3(1.126,1.034,.907),ochre)*base;
  if(closeG>.01){
    float stoneHeight=tex.g+.61*grains;
    float pit=1.-smoothstep(.042,.122,stoneHeight+.035*oil);
    float flint=smoothstep(.38,.60,stoneHeight)*(.4+.6*streak);
    road+=closeG*(1.-.78*tar)*(.062*flint-.032*pit)*(1.-.52*polishBand);
  }
  float paint=smoothstep(.10,.36,b.g)*.36+.64;
  float dash=mod(s+1.5,9.);
  float dashAA=min(1.,fwidth(s)*.5);
  float center=max(vC.z,1.-smoothstep(1.5-dashAA,1.5+dashAA,abs(dash-4.5)));
  float tooth=near*(.013*(nz(ground*8.3)-.5)+.023*(grain-.225));
  float zebra=min(abs(s-${crossings[0]}.),abs(s-${crossings[1]}.));
  float centerLine=stripe(l+tooth,.065,aa)*center*smoothstep(2.42-dashAA,2.52+dashAA,zebra);
  float sideLine=stripe(edge-.225+tooth,.065,aa)*mix(.29,1.,smoothstep(680.,910.,s));
  float stripeVal=max(sideLine,centerLine)*(1.-smoothstep(160.,480.,d));
  float loss=nz(vec2(l*17.,s*12.7))*.54+.46*nz(ground*39.);
  float chips=.812+.198*smoothstep(.16,.33,grain)+.42*grains;
  chips*=1.-.52*smoothstep(.119,.263,.30-grain)*(.53+.47*macro);
  stripeVal*=1.-lot*.825;
  stripeVal*=1.-.48*apron*loss;
  stripeVal*=1.-.31*racing*load*smoothstep(.29,.64,loss+.25*season);
  chips*=1.-.4*smoothstep(.61,.85,loss+.28*(macro-.5)+.11*crumbling+.10*(season-.5))*(1.-smoothstep(18.,54.,d));
  road+=vec3(.029,.023,.012)*(loss-.5)*(1.-smoothstep(6.,24.,d));
  road=mix(road,vec3(.815,.81,.76)*chips,paint*stripeVal);
  float crossing=1.-smoothstep(1.71-dashAA,1.74+dashAA,zebra+.4*tooth);
  float bands=1.-smoothstep(.188-aa,.199+aa,abs(fract((l+tooth)*1.1+.5)-.5));
  float yellow=bands*crossing*(1.-smoothstep(.15,.26,abs(l)-w+.54));
  float fade=.9+.28*(grain-.28)+.19*(macro-.5)-.38*smoothstep(.57,.74,loss+.087*dark);
  road=mix(road,vec3(.842,.579,.118)*(.82+.18*paint)*fade,yellow);
  vec4 stones=texture(soil,vec3(ground/1.35,8.));vec3 gravel=stones.rgb;
  float brk=nz(vP.xz*4.85)-.5;
  // Short lengths of crumbling asphalt expose the adjoining fines.
  float erosion=smoothstep(.57,.77,nz(vec2(s*.32,sign(l)*31.))+.16*brk);
  float chipEdge=.123*brk+.213*(gravel.g-.43)+.167*(macro-.5)-erosion*(.048+.073*gravel.g);
  chipEdge+=((nz(ground*5.7)-.5)*.084+(macro-.5)*.125)*(1.-lot)*(1.-binder*.58);
  float off=(1.-smoothstep(-.058,.061,edge+chipEdge))*(1.-lot)*(1.-walk);
  // Fine dark grit collects against the asphalt. Beyond the gravel,
  // break up the contact with the grass before the road mesh drops away.
  float dirt=nz(ground*.92)*.55+.45*macro;
  vec3 aggregate=gravel*(.47+.28*stones.a+.19*dirt);
  aggregate*=mix(vec3(.77,.755,.73),vec3(1.07,1.05,.99),smoothstep(.12,.79,dirt));
  vec3 grass=texture(soil,vec3(ground/2.9,7.)).rgb;
  float encroach=smoothstep(-.084,.119,-edge-vergeWidth+chipEdge*1.7+(grass.g-.38)*.279);
  encroach*=1.-smoothstep(1780.,2074.,vP.y);
  float fringe=smoothstep(.16,.54,-edge+.24*brk+.26*(dirt-.5))*(1.-snowLine);
  vec3 sod=mix(vec3(.285,.247,.184),grass*vec3(.66,.79,.51),.55+.35*brk);
  aggregate=mix(aggregate,sod,max(fringe,encroach*.88)*(1.-drain));
  // Rain carries the verge onto the road in tongues; cars sweep them thin.
  float tongue=smoothstep(.56,.8,nz(vec2(s*.061+sign(l)*17.,3.))+.22*(macro-.5))*(1.-lot)*(1.-walk)*(1.-smoothstep(40.,130.,d));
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
  if(d<52.&&gutter>.01){
    float bevel=abs(edge+.096);
    float groove=stripe(bevel-.074,.009,aa);
    float fines=nz(ground*4.21);
    road*=1.-gutter*(.32*groove+.16*(1.-smoothstep(.0,.065,bevel))+.16*fines);
    road+=.074*gutter*stripe(bevel-.088,.006,aa);
  }
  // Recessed cast iron storm drains against the kerb, with a bright worn
  // rim, a cross brace and separate bars. Fade the slots below a pixel.
  if(d<70.&&abs(edge)<.58){
    vec2 iron=vec2(mod(s+sign(l)*6.5,26.)-5.,edge-mix(.014,.093,walk));
    float frame=max(abs(iron.x)-.303,abs(iron.y)-.177);
    float fine=1.-smoothstep(.014,.073,dashAA),mask=1.-smoothstep(-aa,aa,frame);
    float lip=stripe(frame+.021,.009,aa);
    float gap=stripe(mod(iron.x+.025,.05)-.025,.014,max(aa,dashAA));
    float holes=gap*smoothstep(.009,.021,abs(iron.y))*(1.-smoothstep(-.05,-.034,frame));
    vec3 grate=vec3(.223,.217,.207)*(.76+.64*grain+.21*macro+.56*lip-.79*mix(.36,holes,fine));
    float curbShade=(1.-smoothstep(-.09,.085,edge+.028*brk))*walk;
    road*=1.-curbShade*(.21+.34*macro+.119*grain);
    road=mix(road,mix(grate,vec3(.055,.057,.058),walk),mask*max(drain,walk)*(1.-smoothstep(42.,70.,d)));
  }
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
  float dank=smoothstep(.50,.56,nz(vec2(s*.055,l*.21+3.))*.62+nz(vec2(s*.21,l*.55))*.2+macro*.16+.10*brk+.12*(grain-.25))*max((1.-smoothstep(.10,.55,fieldD.g)),mouth);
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
  road*=1.-max(.436*wet,.52*dank);
  vec3 stone=texture2D(earthN,ground*.51).xyz*2.-1.;
  // Transform each scan's tangent frame back onto the road.
  vec2 rough=mat2(.838,.546,-.546,.838)*a.xy+mat2(.818,-.575,.575,.818)*slope*.74;
  rough*=.94*(1.-.27*dark)*(1.-.8*max(tar,melt));
  vec3 N=normalize(n+vec3(rough.x,0.,rough.y)+vec3(ripple.x,0.,ripple.y)*.5+vec3(stone.x,0.,stone.y)*off*.54);
  float vis=shadeFor(vP,n,fieldD.g);
  if(d<112.&&vC.y<.01&&fieldD.g>.3){
    float awayFromCar=smoothstep(3.,7.,distance(vP.xz,carPos.xz));
    vis=mix(vis,dapple(vP,vis),.51*awayFromCar*fieldD.g);
  }
  float tunnel=vC.y;
  vec3 color=lit(road,N,vis,fieldD.b);
  color=mix(color,vec3(dot(color,vec3(.26,.64,.1)))*vec3(.996,1.,1.014),.84*(1.-yellow));
  if(d<120.&&tunnel<.1){
    float cell=s*.25;
    vec4 bank=mix(bankAt(int(cell),l),bankAt(int(cell)+1,l),fract(cell));
    float nearLight=(1.-smoothstep(74.,120.,d))*(1.-.77*vis);
    color*=1.-bank.a*.22*nearLight;
    color+=road*bank.rgb*sunTint*.41*nearLight;
  }
  float grazing=pow(1.-abs(dot(eye,n)),5.);
  float gloss=pow(max(0.,dot(N,normalize(eye+sun))),16.);
  float polish=.74+.25*dark+.20*rubber-.19*aged;
  color+=skyLight(vec3(.087,.099,.117))*grazing*(.29+vis*.71)*polish;
  color+=sunLight(vec3(.125,.124,.119))*gloss*vis*(1.+1.6*tar+1.1*dark*(1.-aged)-.4*aged);
  // A broad glancing highlight along the smooth wheel paths. Fade
  // the grain before it becomes smaller than one screen sample.
  float sheen=pow(max(0.,dot(n,normalize(sun+eye))),33.);
  color+=sunLight(vec3(1.,.952,.873))*vis*sheen*(.033+.079*polishBand+.042*tar+.018*binder)*(1.-off);
  color+=tar*grazing*skyLight(vec3(.039,.042,.049))*(.48+.52*vis);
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
  float hot=vis*(1.-tunnel)*(1.-off)*(1.-wet)*smoothstep(.26,.55,sun.y);
  hot*=smoothstep(24.,54.,d)*(1.-smoothstep(95.,155.,d))*(1.-smoothstep(1560.,1950.,vP.y));
  gl_FragColor=vec4(fogged(color,vP,d),1.+hot);
}`

const objectShader=grainy+`
uniform sampler2D wall,wallN,concrete,concreteN,rock,rockN,crag,cragT,earth,wood;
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
    ${footwayShade}
  } else if(style==0.&&vUV.x< -7.){
    ${timberPost}
  } else if(style==0.&&vUV.x<-.5){
    // Dust and splash dry around the foot of a roadside post.
    float grit=texture2D(concrete,vP.xz*1.8+vP.y*.63).g;
    base*=.87+.22*grit-.42*(1.-smoothstep(.02,.66,vUV.y+.17*(grit-.5)));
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
    ${galvanized}
  } else if(style==7.){
    col=vC*mix(.58,2.7,shade)*(.85+.22*vis);
    if(vUV.x>2.9){
      vec2 uv=vUV-vec2(3.5,.5);
      float edge=max(abs(uv.x),abs(uv.y));
      vec2 dots=uv*vec2(13.,24.);
      float prism=cos(dots.x*6.283)*cos(dots.y*6.283);
      float facets=.14*prism*(1.-smoothstep(.16,.68,length(fwidth(dots))));
      float lampLight=sat(lamp(vP)*1.75)*shade;
      col=vC*((.455+.292*vis+facets)+lampLight*2.1)*(.53+.47*smoothstep(.0,.072,.5-edge));
    }
  }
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
function roadSide(bs,side,p,q,road,stage,charts){
  const key=side<0?'left':'right',kh=side<0?'lh':'rh'
  const kind=p[key]
  let a=(p.width+.47)*side,b=(q.width+.47)*side
  const next=boundary(road,q.s,side)
  const bridge=kind===2&&!!p.bridge
  const end=kind!==next||kind===2&&q.bridge!==p.bridge
  const s=p.s,keep=run=>{
    const parts=note(bs,run),what=kind===2&&!bridge?'parapet':'rail';if(parts.length){for(const q of parts)q.what=what;stage.fixtures[side].set(s,parts)}
  }
  // Single things that can be run over.
  const stand=(kind,l,r,h,run)=>{const part=note(bs,run),at=pos(p,l);Object.assign(stage.world.mark(at[0],at[2],r,kind,h),{part,s,y:at[1]})}
  if(p.tunnel||q.tunnel)return
  if(kind!==7&&road.openings[side>0?1:0][p.s]>.24)return
  // Wind and wheels gather chips and dry leaves along the open shoulder.
  if(!bridge&&(kind===0||kind===1||kind===4)&&hash(19*p.s+side*7)>.937)
    silt(bs[15],p,q,side,219*p.s+side,.042+.076*hash(71*p.s))
  if(bridge)keep(()=>bridgeRail(bs,p,q,side,!road.val(s-1,9)||boundary(road,s-1,side)!==2,end))
  else if(kind===1||kind===6)keep(()=>{
    if(kind===1)barrier(bs,p,q,road,side)
    else pipeRail(bs,p,q,a,b,side,end,s===0||road.at(s-1)[key]!==kind)
  })
  else if(kind===2||kind===3||kind===7)keep(()=>{
    const high=kind===3?p[kh]:kind===7?kerbLevel(road,p.s,side):.71
    const highQ=kind===3?(end?high:q[kh]):kind===7?kerbLevel(road,q.s,side):high
    const width=kind===3?.46:kind===7?1.38:.44
    const wall=kind===7?bs[11]:bs[10]
    if(kind===7){a-=side*.37;b-=side*.37}
    if(kind===3){
      mortar(bs[14],p,q,side,high,highQ)
      fieldstone(bs[13],road,p,q,side,high,highQ)
      if(hash(p.s+side*111)>.815)silt(bs[15],p,q,side,177*p.s+side,.426)
      a+=side*batter(high);b+=side*batter(highQ)
      // Suppress planting across the whole stone footprint, including
      // the back of the cap. A blade on the bank can lean into the face.
      bs[14].footprint??=new Batch()
      bs[14].footprint.quad(pos(p,side*(p.width+.341),-.097),pos(q,side*(q.width+.341),-.097),
        pos(q,b+side*.49,highQ),pos(p,a+side*.49,high))
    }else if(kind===2)sweep(wall,p,q,a,b,-.37,-.37,high,highQ,rockTint,1,0,.72)
    if(kind===2)sweep(wall,p,q,a+side*width,b+side*width,-1.02,-1.02,high,highQ,rockTint,1,0,.6)
    if(kind===7)footway(wall,p,q,side,high,highQ)
    else cap(bs[2],p,q,a,b,high,highQ,side*width,gray)
    if(kind!==7)coping(bs,p,q,a,b,side,high,highQ)
    for(const direction of [-1,1]){
      if(direction===1?!end:s>0&&boundary(road,s-1,side)===kind)continue
      const rock=direction>0?q:p,lat=direction>0?b:a,height=direction>0?highQ:high
      if(kind===2)box(bs[9],rock,lat+side*width*.5,height*.5-.19,0,width,height+.38,.038,gray)
      if(kind===3){
        const wing=charts.wing(rock.s,side,direction)
        wingStones(bs[13],bs[14],wing)
        const u=wing.at(wing.start),v=wing.at(wing.start+3)
        const A=side*(u.width+.47+batter(u.height)),B=side*(v.width+.47+batter(v.height))
        cap(bs[2],u,v,A,B,u.height,v.height,side*width,gray)
        coping(bs,u,v,A,B,side,u.height,v.height,wing.length)
        const last=direction>0?v:u,lip=direction>0?B:A
        const toe=side*(last.width+.47+batter(-.79))
        bs[9].quad(pos(last,toe,-.79),pos(last,toe+side*width,-.79),pos(last,lip+side*width,last.height),pos(last,lip,last.height),gray,width,last.height+.79,0,-.79)
        bs[9].quad(pos(u,A+side*width,u.height),pos(v,B+side*width,v.height),
          pos(v,B+side*width,-.79),pos(u,A+side*width,-.79),gray,wing.length,1.6)
        bs[14].footprint.quad(pos(u,side*(u.width+.36),-.1),pos(v,side*(v.width+.36),-.1),
          pos(v,B+side*.49,v.height),pos(u,A+side*.49,u.height))
      }
    }
    if(kind===2&&s%12===0)reflector(bs,p,a-.058*side,.52,side)
  })
  else if(kind===4||kind===5){
    if(kind===5)escarpment(bs,side,p,q,road,false,true)
    escarpment(bs,side,p,q,road,kind===5)
  }else if(kind===8){
    const linked=linkedGuide(s,side)
    // Only the masonry on a dropping shoulder has a continuous coping.
    // On a grass bank the stones are rooted independently in the ground.
    const toe=pos(p,side*(p.width+1.83))
    const fall=toe[1]-stage.world.land(toe[0],toe[2])
    if(fall>.66&&fall<35){
      const x=side*(p.width+.79),y=side*(q.width+.79)
      sweep(bs[10],p,q,x,y,-.92,-.92,-.026,-.026,rockTint,1,1,.71)
      coping(bs,p,q,a-.17*side,b-.17*side,side,.017,.017,1,true)
    }
    const build=()=>{
      if(linked&&!end)cylinder(bs[6],p,q,side*(p.width+.513),side*(q.width+.513),.762,.027,[.451,.47,.482])
      if(guideAt(road,s,side))marker(bs,p,side,linked)
    }
    if(linked)keep(build)
    else if(guideAt(road,s,side))stand('stone',side*(p.width+.513),.165,p.y<1630?.73:.548,build)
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
    stand('post',l,.06,1,()=>delineator(bs,p,l,side))
  }
}
// Small clusters on the sloping shoulder, below the painted edge.
function shoulderChips(batch,p,s){
 if(p.tunnel||p.bridge||hash(s+1519)>.19)return
 const side=hash(s+271)<.5?-1:1
 if((side<0?p.left:p.right)>=3)return
 let seed=s*17
 const next=()=>hash(seed+=33)
 for(let j=0;j<6;j++){
  const gap=.09+next()*.26,f=next()*.82,r=.009+.033*next()**2
  const tone=.146+next()*.245,c=[tone,tone*.98,tone*.93]
  const point=(x,z,h)=>pos(p,side*gap+side*p.width+x,h-(gap+side*x)*.048/.44,f+z)
  const top=point(0,0,r*.57),a=next()*6.28
  const edge=t=>point(r*Math.cos(t),r*1.35*Math.sin(t),-.003)
  for(let k=0;k<4;k++)batch.tri(edge(a+k*Math.PI/2),edge(a+(k+1)*Math.PI/2),top,c,[[0,6],[1,6],[.51,6.122]])
 }
}
export function roadway(stage,data,line){
  const pavementVS='attribute float driven;attribute vec4 margin; varying float vLine;varying vec4 vEdge; attribute float walkEdge; varying float vWalk;\n'+basicVertex.replace('vP=position;','vLine=driven; vEdge=margin; vWalk=walkEdge; vP=position;')
  against(stage.world);quarry(data.crag);stage.fixtures={[-1]:new Map(),1:new Map()}
  const road=stage.road,asphalt=shader({...stage.u,sealant:{value:sealMap()}},pavement,pavementVS)
  const materials=stage.solids=objectMaterials(stage),cuts=[]
  // Fasteners share the zinc finish but only the near spans need them.
  const wallMaterial=shader({...stage.u,wallEye:{value:stage.camera.position}},grainy+stoneShader,stoneVertex)
  materials.push(materials[6],wallMaterial,wallMaterial,materials[11])
  const charts=stoneCharts(road)
  bridges(stage)
  ;(stage.alive||=[]).push(()=>{const p=stage.camera.position;for(const [near,far,c,r] of cuts)far.visible=!(near.visible=p.distanceToSquared(c)<r*r)})
  for(let start=0;start<road.end;start+=160){
    const stop=Math.min(road.end,start+160),extra=[],paths=[],driven=[],chips=new Batch(),lane=new Batch(),bs=materials.map(()=>new Batch())
    const b=new T.Group()
    const mid=road.at((start+stop)/2)
    stage.scene.add(b)
    stage.chunk(b,vec(mid.x,mid.y,mid.z),95,1450)
    let p=road.at(start)
    for(let s=start;s<=stop;s++){
      const q=road.at(s)
      if(s<stop)shoulderChips(chips,q,s)
      const n=[-q.c*q.grade+q.sn*q.bank,1,-q.sn*q.grade-q.c*q.bank]
      const solid=smooth(.008,.015,Math.abs(road.val(s+8,3)-road.val(s-8,3))/16)
      const cover=smooth(-2.2,6,road.shelter(s))
      const info=[q.width,cover,Math.max(cover,solid)]
      const w=q.width
      const cross=[-w-.831,-w-.44,-w,-w*.5,0,w*.5,w,w+.44,w+.831]
      for(let j=0;j<cross.length;j++){
        const lat=cross[j]
        const y=j===0||j===8?-.215:j===1||j===7?-.048:heaveAt(s,lat,q.tunnel)
        const kind=lat<0?q.left:q.right
        const snowy=kind===5?1:0
        const channel=kind===4||kind===3?1:0
        const hard=lat>0&&s>10955&&s<11040||lat<0&&s>15920&&s<15961||s>15969&&s<16044
        const corner=road.val(s+(lat>0?15:-15),4)
        extra.push(clamp((q.curve+corner*.43)*14,-1,1),channel,snowy,hard?1:0)
        paths.push(kind===7?1:0);driven.push(line?.[s]||0)
        const i=lane.vertex(pos(q,lat,y),n,lat,s,info)
        if(s>start&&j>0)lane.join(i-cross.length-1,cross.length)
      }
      if(s>start){
        for(const side of [-1,1])roadSide(bs,side,p,q,road,stage,charts)
        if(p.tunnel||q.tunnel)bore(bs,p,q,road)
      }
      p=q
    }
    for(const entry of approaches)if(entry[0]>=start&&entry[0]<stop)looseGravel(bs[15],stage.world,entry)
    const stones=chips.mesh(materials[11],b,false)
    if(stones){
      const {center,radius}=stones.geometry.boundingSphere
      stage.chunk(stones,center,radius,32)
    }
    const deck=lane.mesh(asphalt,b,false)
    deck.geometry.setAttribute("driven",new T.Float32BufferAttribute(driven,1))
    deck.geometry.setAttribute("margin",new T.Float32BufferAttribute(extra,4))
    deck.geometry.setAttribute("walkEdge",new T.Float32BufferAttribute(paths,1))
    bs.forEach((batch,j)=>{
      const mesh=batch.mesh(materials[j],b,j!==7)
      if(!mesh)return
      mesh.userData.roadStyle=j
      if(j===13||j===14)projectStones(mesh,batch.sections,charts)
      if(j===14){
        stage.meadow.exclude(batch.footprint.geom())
        delete batch.footprint
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,642)
      }
      if(j===13)nearStones(stage,mesh,batch.sections)
      if(j===15){
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,32)
      }
      if(j===12){
        const {center,radius}=mesh.geometry.boundingSphere
        stage.chunk(mesh,center,radius,60)
        mesh.userData.fittings=true
      }
      if(j===11)stage.meadow.exclude(mesh.geometry)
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

