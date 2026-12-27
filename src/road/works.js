import {wearMap} from '../repairs.js'
import {thrownStones,culvert} from './loose.js'

/** Parts of the pavement's pixel shader (roadway.js). All run inside its one
 * main(), in this order, so they share variables. */

// Laid in sections, patched, sealed, cracked and marked by tyres.
export const worksShader=`
  // Sections paved at different times have different aggregate and binder.
  // Joints wander across the carriageway with the direction of the paver.
  // Maintenance boundaries follow the road. The paver changes lanes
  // on longer works, leaving a faint longitudinal seam.
  float work=s+21.*sin(s*.0101)+12.*sin(s*.0223);
  float lap=abs(l+.097*(macro-.5)+.043*sin(s*.083));
  float course=(work+.21*l+1.12*macro+step(.0,l)*.51)/83.,job=floor(course),coat=noise(vec2(job,51.));
  float season=mix(noise(vec2(job-1.,51.)),coat,smoothstep(0.,.026,fract(course)));
  // Photographs of the pass show an even, pale grey: the stains stay faint.
  float mottled=.085*(b.g-.32)+.07*(c.g-.32)+.034*(macro-.5)+.043*(season-.52);
  float binder=smoothstep(.36,.79,season);
  float jointAA=min(.21,.5*fwidth(work)+.004);
  float jointLine=stripe(min(fract(course),1.-fract(course))*83.,.032,jointAA);
  float tyre=(.016*dark+.027*rubber)*(1.+bend*.83)*mix(.73,1.17,binder);
  float base=.291+(tex.g-.228)*mix(.78,.46,1.-closeG)+max(chip,-.04)*.22+mottled-tyre*1.12;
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
  // Specks of stone, softer where a pixel covers several of them.
  float freckle=clamp(grains*1.25+.3*(grain-.235),-.14,.1)*(1.-smoothstep(12.,57.,d))*(1.-.55*smoothstep(.6,2.6,lod));
  base+=old*((.022+freckle*(1.-.6*border))*wear-.069*border*(1.-.35*wear));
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

  // Which way the road runs here, for the lips of everything laid in it.
  vec2 gw=dFdx(ground),gh=dFdy(ground);
  float sx=dFdx(s),sy=dFdy(s),det=gw.x*gh.y-gw.y*gh.x;
  vec2 ahead=vec2(sx*gh.y-sy*gw.y,sy*gw.x-sx*gh.x)*sign(det);
  ahead/=max(length(ahead),1e-7);
  vec2 aside=vec2(-ahead.y,ahead.x),lip=vec2(0.);
  // One tile of stones, paint film and crumbs serves all the close detail.
  vec4 worn=vec4(.93,.5,.5,0.);
  if(d<34.)worn=textureGrad(wearMap,ground*1.25,gw*1.25,gh*1.25);
  float along=fwidth(s),crosswise=fwidth(l);

  // Three layers, the oldest first: what shows of an earlier patch, trenches
  // along or across the road, and the patch cut last. High up some are
  // sprayed chip seal. Each has its own mix, sealant and lip.
  float tar=0.,fresh=0.,patched=0.,near=1.-smoothstep(70.,115.,d);
  // Where the line was painted again over the works, and how far off.
  float redone=0.,slip=0.;
  float whole=base;
  if(near>.0){
    for(int i=0;i<3;i++){
      bool cut=i!=1;
      float len=cut?19.7:47.,k=floor(s/len+(cut?0.:.37));
      vec4 h=fract(vec4(.1031,.103,.0973,.1099)*(k*2.+(cut?7.:8.)));
      h+=dot(h,h.wzxy+33.33);h=fract((h.xxyz+h.yzzw)*h.zywx);
      if(h.x>(cut?.36:.27)+.3*village)continue;
      vec4 v=fract(h*vec4(37.7,71.3,53.9,91.1)+h.yzwx);
      float mid=(k+(cut?.3:-.07)+.4*h.y)*len,at_=0.;
      bool lateral=!cut&&h.z<.55,seal=cut&&vP.y>1450.&&h.z>.62;
      vec2 size;
      if(cut){
        size=vec2(.32+2.9*v.x*v.x*v.x,.26+.72*v.y);at_=(h.w-.5)*2.*max(0.,w-size.y-.08);
        if(i==0){
          // The new cut took a corner of the old one.
          if(seal||v.w>.62)continue;
          mid+=size.x*(v.z<.5?-.8:.9);at_+=size.y*(v.y-.5)*1.5;size=vec2(.5+1.7*v.z,.3+.45*v.w);v=v.wxyz;v.z=.6+.2*v.z;
        }
      }
      else if(lateral)size=vec2(.24+.26*v.x,w+1.);
      else{size=vec2(3.+8.*v.x,.27+.14*v.y);at_=sign(h.w-.5)*w*(.3+.42*v.y);}
      vec2 p=vec2(s-mid,l-at_);
      // One lane at a time: the second half never quite meets the first.
      float half_=lateral&&v.x>.35?step(0.,p.y):0.;
      if(lateral)p.x+=p.y*(v.w-.5)*.2+half_*(h.w-.5)*.26;else p.y+=p.x*(v.w-.5)*.05;
      // Four cuts by eye: no side is parallel to another.
      vec2 lean=vec2(sign(p.x)*(v.z-.5)+h.y-.5,sign(p.y)*(h.z-.5));
      vec2 q=abs(p)-size+(lateral?vec2(0.):vec2(p.y*lean.x*.3,p.x*lean.y*.13));
      if(cut&&h.y>.42){
        // Two cuts that were joined: a step in the outline.
        vec2 r=abs(p-size*vec2(h.w>.5?.75:-.75,v.y>.5?.55:-.55))-size*vec2(.62,.78);
        if(max(r.x,r.y)<max(q.x,q.y))q=r;
      }
      float o=max(q.x,q.y);
      if(seal)o=(length(p/(size*vec2(1.5,1.15)))-1.)*size.y;
      // Only now are the ragged edges worth looking up.
      if(o>.75)continue;
      // By hand from the lorry: raked out thin, no cut and no sealant.
      bool raked=cut&&!seal&&v.z<.34;
      float nick=nz(ground*5.19)-.5,bow=nz(ground*1.3)-.5;
      o+=seal?.5*(nz(ground*1.7)-.5)+.09*nick:raked?.34*bow+.12*nick+.09*(nz(ground*14.)-.5):.02*nick+.075*bow;
      if(o>.34)continue;
      float bw=max(.002,.5*(q.x>q.y?along:crosswise));
      float inside=raked?1.-smoothstep(-.014-bw,.01+bw,o+.6*(.24-grain)-grains):1.-smoothstep(-bw,bw,o);
      float age=seal?.93:fract(v.z+.37*half_);
      vec2 grad=q.x>q.y?vec2(sign(p.x),0.):vec2(0.,sign(p.y));
      vec2 out_=ahead*grad.x+aside*grad.y;
      float fine=near*min(1.,.02/bw);
      if(seal){
        // Loose chips thrown off the fresh seal.
        float loose=(1.-smoothstep(.03,.34,o))*(1.-inside);
        base+=.1*loose*smoothstep(.68,.86,worn.g)*smoothstep(.55,.75,worn.b);
        lip+=out_*stripe(o,.04,bw)*.35*fine;
      }else if(!raked){
        // Hot bitumen poured over the cut, wider where the lance lingered.
        float band=.009+.03*smoothstep(.4,.8,nz(vec2(s*2.3,l*2.9)));
        // Poured by hand: it wanders, thins, and wheels have taken some back.
        float kept=smoothstep(.3,.62,nz(vec2(s*1.7,l*3.1)+h.w*40.));
        float poured=age<.82?1.-smoothstep(band-bw,band+bw,abs(o+.022*(nz(ground*17.)-.5))):0.;
        tar=max(tar,poured*min(1.,band/(bw*.8))*(.98-.25*age)*(.12+.88*kept));
        base-=.07*stripe(o,.005,bw)*.005/(.005+bw)*(age>=.82?.4+kept:.8);
        // The saw runs on past the corner before it stops.
        vec2 past=(1.-smoothstep(.05,.16,q.yx))*step(0.,q.yx)*(1.-smoothstep(vec2(.003),vec2(.004+bw*2.),abs(q)));
        if(!lateral)base-=.06*max(past.x,past.y)*min(1.,.008/bw);
        lip+=out_*(poured*clamp(o/band,-1.,1.)*.07+(h.y>.5?.11:-.11)*stripe(o+.022,.022,bw)*(.3+1.4*kept))*fine;
        // Dust settles along the edge of a patch that has sunk.
        base-=.014*(1.-smoothstep(.0,.16,abs(o-.07)))*step(h.y,.5);
      }
      if(inside>0.){
        // The same photo of asphalt, another stretch of it, at its own size.
        float other=textureGrad(asphalt,ground.yx*.57+h.zw,gw.yx*.57,gh.yx*.57).g-.228;
        // Its own mix, but the same road: the grain, the wheel tracks and
        // the grime of what surrounds it carry on across.
        float young=whole*.42+.05+.8*other+.035*(worn.g-.55);
        float old_=whole*(.8+.2*h.x)+.018+1.2*other+.08*(worn.g-.55)+.04*(worn.b-.5);
        float laid=mix(young,old_,smoothstep(.3,.85,age))+.3*grains+.012*nick;
        if(seal)laid=.262+.17*(worn.g-.55)+.17*(worn.b-.5)+.2*grains;
        else{
          // The small roller leaves the edge of its drum, a few lanes side by
          // side, and shivers where it turned back.
          float lane_=lateral?p.x:p.y,go=lateral?l:s,drum=(fract(lane_/.56+v.x)-.5)*.56;
          laid+=((.03*stripe(drum-.012,.009,bw)-.034*stripe(drum+.01,.012,bw))*smoothstep(.3,.6,nz(vec2(go*.9,k)))+.011*(nz(vec2(floor(lane_/.56+v.x)*7.,go*2.6))-.5)*2.)*(1.-.6*age)*(raked?.35:1.)*min(1.,.014/bw);
          // Raked thin at the rim: more stone, less binder. A joint keeps dirt.
          laid+=.045*(1.-smoothstep(.0,.13,-o))*(h.y>.5?-.5:1.)*(age-.2);
          if(lateral&&v.x>.35)laid-=.05*stripe(p.y,.01,bw);
        }
        base=mix(base,laid,inside);
        patched=max(patched,inside);
        fresh=mix(fresh,(1.-age)*(seal?0.:1.),inside);
        aged*=1.-inside;split*=1.-inside;
        tar*=1.-inside*smoothstep(.05,.09,-o);
      }
      // The crew draws the line again across the works, a brush early and
      // seldom quite where it was. Old patches lie under the line already.
      float drawn=(1.-smoothstep(.09,.1+bw,o))*step(age,.8)*step(.3,v.w);
      redone=max(redone,drawn);slip=mix(slip,(h.z-.5)*.085,drawn);
    }
    // Select a different strip, mirror and offset it at each run of paving.
    // Gradients stay continuous even where the lookup wraps across a joint.
    vec2 uv=vec2(l/8.,(s+9.71)/34.3);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float run=floor(uv.y),pick=noise(vec2(run,46.6));
    float dir=pick<.5?-1.:1.;
    vec2 st=vec2(uv.x*dir+.5+.085*(noise(vec2(run,93.1))-.5),uv.y);
    st.x+=.016*(oil-.5)+.006*(grain-.25);
    vec3 sheet=textureGrad(sealant,st,dx*vec2(dir,1.),dy*vec2(dir,1.)).rgb;
    float trace=fract(pick*2.)<.333?sheet.r:fract(pick*2.)<.667?sheet.g:sheet.b;
    float repair=smoothstep(.45,.62,.33*old+.42*oil+.25*macro+.128*village);
    trace*=repair*(1.-patched)*(1.-vC.y)*(1.-smoothstep(.458,.499,abs(st.x-.5)));
    tar=max(tar,trace)*near;
    fresh*=near;
    base=mix(base,.105+.11*grain+.045*macro,tar*.86);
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
    crumbling=broken*(1.-smoothstep(.0,.71,edge))*(1.-lot)*near*(1.-patched);
    base-=.157*min(1.,fault)*broken*near*(1.-patched);
    base+=crumbling*(.38*(grain-.232)-.026);
    // Bites out of the rim: the stones have gone and left a dark hollow.
    float bite=smoothstep(.0,.05,nz(ground*4.4)*.8+.2*chatter-.42-.5*edge+.12*broken);
    bite*=(1.-smoothstep(.02,.34,edge))*(1.-lot)*(1.-walk)*near*(1.-patched);
    base-=bite*(.1-.24*(grit.g-.5)*closeG);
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
    base*=1.-.392*arcs*tight*deposit*(1.-.56*slush)*(.45+1.1*nz(vec2(l*29.,s*.4)));
  }
  // Rubber along the driven line lies in fine streaks. The crumbs it sheds
  // go to the outside of the bend, grit from the verge to the inside.
  if(d<64.&&lot<.5&&max(racing*load,rubber)>.01){
    float thread=nz(vec2((l-vLine)*19.,s*.21));
    float keep=(.2*racing*load+.06*rubber)*(1.-smoothstep(36.,64.,d))*(1.-.4*patched);
    base*=1.-keep*smoothstep(.45,.72,thread);
  }
  if(d<52.&&lot<.5&&(bend>.14||edge<.5)){
    float outward=(vLine-l)*sign(vEdge.x),corner=smoothstep(.14,.6,bend);
    float marbled=corner*smoothstep(1.3,1.9,outward)*(1.-smoothstep(2.7,3.7,outward))+.3*(1.-smoothstep(.05,.5,edge));
    marbled*=smoothstep(.3,.68,noise(vec2(s*1.1,l*3.1)))*(1.-smoothstep(20.,34.,d));
    float crumbs=smoothstep(1.-.56*marbled,1.06-.56*marbled,worn.a)*step(.02,marbled);
    base=mix(base,.092+.06*worn.b,crumbs*.85);
    float within=l*sign(vEdge.x)-w+1.1;
    float strewn=corner*smoothstep(.0,.9,within)*noise(vec2(s*.7,l*2.2+9.));
    float chipped=step(.02,strewn)*smoothstep(1.-.4*strewn,1.1-.4*strewn,worn.g*.55+worn.b*.55)*smoothstep(.55,.8,worn.g);
    base+=chipped*(.02+.2*(worn.g-.55))*(1.-smoothstep(14.,34.,d));
  }

  // The patch binder is smoother than the older, exposed aggregate.
  // Keep the crown of the road cool grey, with warm ground-in fines at its edge.
  float polishBand=rubber*(1.-aged*.65)*(1.-tar);
  float ochre=border*(.34+.66*wear)*(1.-lot)*(1.-vC.y);
  vec3 road=mix(vec3(.985,.993,1.012),vec3(1.126,1.034,.907),ochre)*base;
  // Smooth aggregate along the two wheel tracks. Fresh bitumen has
  // less diffuse return and a narrow, raised edge around each repair.
  float bead=tar*(1.-tar)*4.;
  // The aggregate is scoured in broad pairs, with a warmer strip
  // of loose fines between wheel paths and around the drainage lip.
  float rut=abs(lane-.786+.037*(macro-.5));
  float track=(1.-smoothstep(.092,.37+aa,rut))*(1.-lot)*smoothstep(-.05,.2,edge);
  road*=1.-.09*polishBand-.05*fresh-.17*tar+.113*bead;
  road*=1.-(.05+.045*bend)*track*(.64+.66*wear)*(1.-patched);
  road*=1.+vec3(.138,.089,.025)*border*(.49+.55*macro);
  // The last arm's length is crossed by few wheels: worn smooth, and fine
  // dust from the verge lies in the hollows between the stones.
  float brim=(1.-smoothstep(.1,.95,edge+.5*(oil-.5)))*smoothstep(-.3,.0,edge)*(1.-lot)*(1.-vC.y)*(1.-.7*patched);
  float dusty=brim*(.2+.34*smoothstep(.35,.65,macro+.6*(oil-.5)));
  road=mix(road,vec3(.288,.268,.236),dusty*mix(.75,1.25-smoothstep(.3,.75,grit.g),closeG));
  road*=mix(vec3(.91,.929,.952),vec3(1.05,1.039,1.021),smoothstep(.16,.84,season));
  if(closeG>.01){
    float stoneHeight=tex.g+.61*grains;
    float pit=1.-smoothstep(.042,.122,stoneHeight+.035*oil);
    float flint=smoothstep(.38,.60,stoneHeight)*(.4+.6*streak);
`
/** Textures and uniforms of repairs and wear. */
export function worksUniforms(stage){return {wearMap:{value:wearMap()}}}
/** Anything built per stretch of road: p and q are the ends of one step. */
export function roadworks(chips,p,q,road,stage,line,solid){
  thrownStones(chips,p,q,road,line)
  culvert(solid,q,road,stage)
}
