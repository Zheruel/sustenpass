// Light in the cabin. What comes in through the glass is added up as light:
// the sky through screen and side windows, the sun through the same openings
// so that its patches wander with every bend. `rad` and `clear` hold square
// roots, as everywhere in the scene, and meet as light at the end.
import {TILE} from './grain.js'
const tiles=TILE.map(t=>t.toFixed(2))
export const cabinLight=`
 uniform sampler2D inkMap;
 uniform mediump sampler2DArray grainMap;
 uniform vec3 roadUp;
 vec3 interiorSurface(int k, vec3 base, vec3 n, vec3 v, vec3 r, float cv, vec3 env,
                         float direct, float facing, float sunR, vec3 keyTint, float ao, float fill){
    vec3 right=normalize(cross(carFront,roadUp));
    // Centimetres along the panel, and how many a pixel covers.
    vec2 ux=dFdx(vUV),uy=dFdy(vUV);float cm=max(length(ux),length(uy))+1e-5;
    bool suede=k==24||k==35,skin_=k==25||k==26;
    float layer=suede?1.:k==37?2.:k==30?3.:0.,tile=suede?${tiles[1]}:k==37?${tiles[2]}:k==30?${tiles[3]}:k==26?1.1*${tiles[0]}:${tiles[0]};
    vec4 G=textureGrad(grainMap,vec3(vUV/tile,layer),ux/tile,uy/tile),stroke=vec4(.5);
    vec3 pu=dFdx(vLocal),pv=dFdy(vLocal);float turn_=ux.x*uy.y-uy.x*ux.y<0.?-1.:1.;
    vec3 along=normalize(mat3(modelMatrix)*(pu*uy.y-pv*ux.y)*turn_+1e-9),across=normalize(mat3(modelMatrix)*(pv*ux.x-pu*uy.x)*turn_+1e-9);
    if(suede||skin_||k==30||k==37){
      vec2 tilt=(G.xy*2.-1.)*(suede?.20:k==25?.42:k==26?.30:.55);
      // The hand of the upholsterer: strokes in the nap and soft waves in hide.
      stroke=textureGrad(grainMap,vec3(vUV/29.,1.),ux/29.,uy/29.);
      tilt+=(stroke.xy*2.-1.)*(suede?.26:.10);
      n=normalize(n+tilt.x*along+tilt.y*across);
      if(dot(v,n)<.02)n=normalize(n+v*(.02-dot(v,n)));
      r=reflect(-v,n);cv=sat(dot(v,n));facing=max(0.,dot(n,sun));sunR=max(0.,dot(r,sun));
    }
    vec3 C=vP-carPos;
    vec3 local=vec3(dot(C,right),dot(C,roadUp),dot(C,-carFront));
    vec3 R=vec3(dot(r,right),dot(r,roadUp),-dot(r,carFront));
    vec3 N=vec3(dot(n,right),dot(n,roadUp),-dot(n,carFront));
    // Project the moving sun ray through the header, A pillars and
    // side lights in body space. The finite penumbra softens trim shadows.
    vec3 S=vec3(dot(sun,right),dot(sun,roadUp),dot(sun,-carFront));
    // Where the ray to the sun leaves the cabin: header and side glass. The
    // edges of a patch are as soft as the sun is wide.
    vec3 roofHit=local+S*max(0.,1.205-local.y)/max(.12,S.y);
    float soft_=.010+.022*length(roofHit-local);
    float screen=smoothstep(.43-soft_,.43+soft_,-roofHit.z)*(1.-smoothstep(.60-soft_,.60+soft_,abs(roofHit.x)));
    vec3 sideHit=local+S*max(0.,.66-local.x*sign(S.x))/max(.06,abs(S.x));
    float belt=.915+.05*abs(sideHit.z);
    float windowSide=smoothstep(belt-soft_,belt+soft_,sideHit.y)*(1.-smoothstep(1.17-soft_,1.17+soft_,sideHit.y))
      *(1.-smoothstep(.46-soft_,.46+soft_,abs(sideHit.z-.02)));
    float glass=max(screen,windowSide);
    direct=mix(direct,fill*(1.-shade)*smoothstep(.10,.60,ao),.61)*glass;
    float high=smoothstep(.22,1.,local.y);
    float forward=smoothstep(.19,.81,-R.z);
    float side=smoothstep(.29,.903,abs(R.x));
    float cabinOpen=max(forward,side);
    float port=cabinOpen*smoothstep(.16-.37*high,.28+.06*(1.-high),R.y);
    float through=port*(1.-smoothstep(.48,.79,R.y))+.054;
    float bounce=smoothstep(-.21,.56,N.y);
    float grazing=pow(1.-cv,3.8);
    vec3 refl0=vec3(.076,.081,.094)*(.7+.5*R.y)+env*(.042+.068*high);
    vec3 aperture=mix(refl0,env*(.917-.28*shade),through);
    vec2 moment=vec2(1.74,2.13)*vLocal.yy+vLocal.xz*1.23;
    vec2 thread=vec2(vLocal.x+.47*vLocal.z+.61*vLocal.y,vLocal.y-.3*vLocal.x-.96*vLocal.z);
    vec2 texel=thread*1230.;
    vec2 dp=fwidth(texel);
    float att=1./(1.+.081*dot(dp,dp));
    float grain=(noise(floor(texel))-.5)*att;
    float lobe=pow(sunR,37.);
    float backfill=pow(max(0.,-.893*N.z+.45*N.y),4.);
    float rim=pow(sat(1.-cv),2.82)*(.4+.56*high);
    float above=.61+.34*high;
    float weight=(.55+.24*N.y+.114*abs(N.x)-.09*N.z)*above;
    // How much sky a point sees: most under the screen, little in the footwell.
    float toScreen=sat(.30+.70*dot(N,vec3(0.,.55,-.835)))*mix(.34,1.,smoothstep(.55,-.75,local.z));
    float toSide=sat(.25+.75*abs(N.x))*smoothstep(.10,.62,abs(local.x))*.42;
    float opened=(toScreen+toSide)*mix(.10,1.,smoothstep(.30,.98,local.y));
    vec3 heaven=skyTone(.55);heaven*=heaven;heaven=mix(vec3(dot(heaven,vec3(.25,.6,.15))),heaven,.45);
    vec3 beam=sunTone();beam*=beam;beam=mix(vec3(dot(beam,vec3(.3,.6,.1))),beam,.75);
    vec3 fromSky=heaven*(.46+5.2*opened)*(1.-.75*shade);
    vec4 bankLight=roadside(vP,n);
    fromSky=fromSky*(1.-.34*bankLight.a)+bankLight.rgb*opened*fill*(.3*heaven+.65*beam);
    vec3 fromSun=beam*direct*facing*.82;
    // Where the sun comes in it leaves a bright patch on dash, seat or door,
    // and that patch lights whatever faces it. More comes up from the road
    // and the bonnet through the glass, onto the pillars and the roof.
    float dayIn=(1.-shade)*fill;
    vec3 patch_=vec3(0.,1.04,-.76)-S*min(1.6,.36/max(.12,S.y));patch_=clamp(patch_,vec3(-.60,.58,-.98),vec3(.60,.84,.70));
    vec3 toPatch=patch_-local;float reach_=dot(toPatch,toPatch);toPatch*=inversesqrt(reach_+1e-4);
    float shed=sat(-toPatch.y*.8+.35)*sat(.22+.78*dot(N,toPatch))/(.11+reach_);
    fromSky+=beam*vec3(1.04,1.,.93)*dayIn*(.040*(1.-.4*N.y)+.034*shed*smoothstep(.02,.3,S.y));
    float upward=sat(.18-.82*N.y)*mix(.12,1.,smoothstep(.75,-.65,local.z))*high;
    fromSky+=(beam*.115*sat(sun.y*1.4)+heaven*.21)*dayIn*upward;
    vec3 light0=sqrt(fromSky+fromSun);
    float night=(1.-.754*shade)*mix(.52,1.,fill);
    vec3 rad=base*light0;
    vec3 clear=vec3(0.);
    if(suede||k==37||k==30){
      // Race-Tex, knit and tufted carpet: millions of short fibres. Dark seen
      // straight, a pale bloom along the edges, and strokes where a hand went.
      float bloom=pow(1.-cv,3.2)*(k==37?.40:.75);
      float nap=suede?.34*(G.b-.5)+.24*(stroke.b-.5)+.05*(G.a-.5):k==37?.95*(G.b-.5):1.15*(G.b-.42);
      rad*=(k==30?.66:k==37?.92:.84)*(1.+nap);
      // Fibres that lean to the light mirror a little of the sky.
      float sheen=pow(sat(R.y*.6+.55-.35*R.z),3.);
      rad=sqrt(rad*rad+mix(base*base,vec3(.15),.30)*light0*light0*bloom*.50*(1.+.8*nap)
        +aperture*aperture*sheen*(.0035+.022*bloom)*(k==37?.5:1.)
        +beam*direct*(pow(sunR,5.)*.006+rim*.022));
      if(k==35){
        // Holes of a millimetre, four millimetres apart, in offset rows.
        vec2 q=vUV/vec2(.42,.364);q.x+=.5*step(1.,mod(q.y,2.));
        vec2 c=(fract(q)-.5)*vec2(.42,.364);
        float hole=mix(.075,1.-smoothstep(.052-.5*cm,.052+.5*cm,length(c)),1.-smoothstep(.10,.24,cm));
        rad*=1.-.80*hole;
      }
    }else if(k==25||k==26||k==32||k==40){
      float smoothness=k==26?.62:k==32?.78:k==40?1.64:1.;
      float cell=skin_?G.b-.5:0.;
      // Pigment thins on the pebbles and gathers in the valleys.
      if(skin_)rad*=(1.+.30*cell)*(1.+.13*(stroke.b-.5));
      else rad*=1.+grain*.12;
      clear=aperture*(.115+.42*grazing)*(1.+.55*cell+.20*(G.a-.5)*float(skin_))*sqrt(smoothness);
      clear=sqrt(max(vec3(0.),clear*clear+beam*direct*(lobe*.045+pow(sunR,135.)*.10)*smoothness*(1.+1.2*cell)));
      if(k==40)clear+=aperture*.25;
    }else if(k==27||k==31||k==34||k==36){
      if(k==36){
        // Two by two twill, tows of two millimetres. Warp and weft mirror the
        // screen at different angles, which is what makes the squares.
        vec2 q=vUV/.2;float seen=1.-smoothstep(.05,.17,cm);
        bool warp=mod(floor(q.x)+floor(q.y),4.)<2.;
        vec3 fibre=warp?along:across;float f_=(warp?fract(q.x):fract(q.y))-.5;
        vec3 H=normalize(v+normalize(.45*roadUp+carFront));
        float a_=dot(H,fibre),line_=pow(sqrt(max(0.,1.-a_*a_)),26.);
        float round_=1.-1.9*f_*f_;
        rad*=mix(1.,round_*(.55+.95*line_),seen);
        clear=aperture*(.21+.55*grazing)*mix(1.,.55+.9*line_*round_,seen)+keyTint*direct*.34*pow(sunR,120.);
      }else{
        float knurl=1.;
        float resolveBrush=1.-smoothstep(.18,1.05,fwidth(vLocal.y)*2300.);
        float brush=mix(1.,.93+.24*att*(.6*noise(vLocal.yz*vec2(2734.,37.))+.4*noise(vLocal.xy*vec2(31.,1900.))),resolveBrush);
        if(k==31){
           vec2 st=vUV*vec2(31.,6.);
           float grid=cos((st.x+st.y)*6.2832)*cos((st.x-st.y)*6.2832);
           knurl=1.+.67*grid/(1.+dot(fwidth(st),fwidth(st)));
        }
        float band=smoothstep(-.18,.206,R.y)-.45*smoothstep(.38,.93,R.y);
        vec3 soft=mix(aperture,vec3(.43,.484,.527)*(.74+band*.77),.44);
        rad=base*(.211+soft*(.937+.36*grazing)+.289*light0+.19*band)*brush*knurl;
        clear=(soft*(.097+.14*grazing)+keyTint*direct*(.46*lobe+.53*pow(sunR,136.)))*knurl;
        if(k==34)rad*=.72;
      }
    }else if(k==28){
       rad=base*(.6+.21*light0);
       clear=aperture*(.436+.485*grazing)+keyTint*direct*(.68*pow(sunR,275.)+.19*lobe);
    }else if(k==29||k==39){
       float edge=abs(fract(vUV.y)-.5);
       float d=min(.09,.5*fwidth(vUV.y));
       float gap=smoothstep(.341-d,.46+d,edge);
       float g=1./(1.+fwidth(vUV.y)*.71);
       rad=base*(.44+.69*light0)*(.8+.24*abs(sin(vUV.x*6.28))+grain*.31);
       rad*=1.-.824*gap*g;
    }else if(k==33){
       vec4 print_=texture2D(inkMap,vUV);
       if(vUV.x<.08&&vUV.y<.17){
         // Colour region of the legend sheet. The fine metallic inlay
         // reflects the glass and stays in the steering wheel's shadow.
         if(print_.a<.45)discard;
         base=mix(print_.rgb,vec3(dot(print_.rgb,vec3(.3,.6,.1))),.13);
         rad=base*(.43+.51*light0+.23*aperture);
         clear=.13*aperture+.54*keyTint*direct*pow(sunR,98.);
       }else{
         if(print_.r<.13)discard;
         rad=base*(.71+.27*light0)*(.36+.67*print_.r);
         night=1.-.23*shade;
       }
    }else if(k==38){
       rad=base*(.88+.113*light0);
       night=1.-.18*shade;
    }
    // In a tunnel the instruments light the cabin: the dials
    // in white on the wheel, the hands and the roof, the map in slate blue
    // on the console, and two thin lines of light in the doors.
    float eve=shade;
    vec3 lit_=vec3(0.);
    if(eve>.02){
      vec3 a=vec3(-.366,.835,-.83)-local,b=vec3(.03,.785,-.80)-local;
      float la=dot(a,a),lb=dot(b,b);a/=sqrt(la+1e-5);b/=sqrt(lb+1e-5);
      float dials=sat(.28+.72*dot(N,a))*smoothstep(-.05,.55,-a.z)/(1.+13.*la);
      float map=sat(.28+.72*dot(N,b))*smoothstep(-.05,.55,-b.z)/(1.+15.*lb);
      float door=smoothstep(.45,.66,abs(local.x))*exp(-190.*(local.y-.68)*(local.y-.68))*sat(.4-N.x*sign(local.x));
      lit_=(vec3(.50,.475,.44)*dials*(1.-.7*smoothstep(.52,.62,abs(local.x)))+vec3(.40,.55,.66)*map+vec3(.03,.10,.24)*door)*(.16+1.25*base)*eve;
    }
    float hush=(.30+.70*ao);
    return max(vec3(.003),sqrt(night*night*(rad*rad*hush*hush+clear*clear*1.5*(.35+.65*ao))+lit_*lit_*(.4+.6*ao)*1.6));
 }`

