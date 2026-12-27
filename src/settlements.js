import {alpenrose} from './alpenrose.js'
import {woodFinish} from './millwork.js'
import {roomLight} from './windowRooms.js'
import {windowFlowers} from './windowFlowers.js'
import {fitLouvres} from './shutters.js'
import {bindViews,windowReflection} from './windowViews.js'
import {facadeShade} from './facadeShade.js'
import {steingletscher} from './steingletscher.js'
import {storehouse} from './storehouse.js'
import {steinalp} from './steinalp.js'
import {terraceShade} from './terrace.js'
import {pierce} from './apertures.js'
import {dairy} from './dairy.js'
import {dairySpan} from './dairySpan.js'
import {hardstandingGLSL,trackGLSL} from './world/hardstanding.js'
import {yards} from './yards.js'
import {facade,roofs,encode} from './joinery.js'
import * as T from 'three'
import {basicVertex,shader,vec,Batch,face,rand,obox,add,mult} from './graphics.js'
import {clamp,mix} from './route.js'

// The survey provides untextured roof and wall triangles. Facade dimensions and
// eave heights come from joining contiguous CityGML triangles in buildings.py.
const villageShader=`
  varying vec2 vLocalShade;
  uniform sampler2D facadeMap,terraceMap;
  uniform mat4 roomFromWorld;
  uniform sampler2D wood,roof,concrete,wall,rock,needles;
  uniform mediump sampler2DArray soil;
  ${hardstandingGLSL}
  ${trackGLSL}
  ${windowReflection}
  ${roomLight}
  ${woodFinish}
  void main(){
    float style=floor(vC.x*.5+.0001);
    vec3 col=vec3(vC.x-style*2.,vC.yz);
    vec3 eye=cameraPosition-vP;
    float away=length(eye),d=length(eye+lodShift);
    vec3 n=normalize(vN);
    n*=dot(n,eye)>0.?1.:-1.;
    vec2 uv=vUV;
    float vis=shadeAt(vP,n);
    float ao=1.;
    vec3 reflection=vec3(0.);
    if(style==1.||style==2.||style==8.||style==10.||style==26.||style==32.){
      vec3 plaster=texture2D(concrete,uv*.29).rgb;
      float c=.62+plaster.g*.64;
      float ht=uv.y-(style==32.?3.068:0.);
      bool halfTimber=style==1.||style==32.,vertical=style==10.||style==32.;
      vec2 cover=texture2D(facadeMap,vLocalShade).rg;
      float shelter=cover.r,damp=cover.g;
      if(halfTimber||style==10.||style==26.) {
        vec2 board=vertical?uv:uv.yx;
        float seam=fract(board.x/.196+.003*fb(uv*2.7));
        vec3 timber=texture2D(wood,board*vec2(.886,.397)).rgb;
        vec3 side=normalize(vec3(n.z,0.,-n.x)+1e-4),over_=vertical?side:vec3(0.,1.,0.);
        float ridge_=texture2D(wood,(board+vec2(.006,0.))*vec2(.886,.397)).g-timber.g,near=1.-smoothstep(9.,38.,d);
        float ash=fb(vec2(floor(board.x/.196)+.5,board.y*.22));
        col*=vec3(1.11,1.08,1.07)*(.324+2.031*timber)*(.721+.481*ash);
        // Silvering on exposed grain stops under the eaves. Sheltered
        // ends retain their warm colour, even on the same board.
        float silver=(1.-shelter)*smoothstep(.34,.79,ash+.13*damp);
        col=mix(col,vec3(dot(col,vec3(.32,.54,.14)))*vec3(1.16,1.15,1.13),.60*silver);
        col*=1.-.17*shelter*(.55+damp);
        float aa=min(.24,.57*fwidth(board.x/.196));
        col*=.62+.38*smoothstep(.011-aa,.051+aa,min(seam,1.-seam));
        if(!halfTimber||ht>2.4)n=normalize(n+over_*(ridge_*2.4+.55*(smoothstep(.10,.0,seam)-smoothstep(.90,1.,seam)))*near);
        col*=1.+.17*(1.-smoothstep(.0,.076+aa,abs(seam-.921)));
        col=mix(col,vec3(col.g)*vec3(1.04,1.,.98),.299*smoothstep(.46,.79,fb(uv*.37)));
        // Sun burns the boards brown, rain washes them grey in runs.
        float run=fb(vec2(uv.x*5.3,uv.y*.45)),old=fb(vec2(uv.x*.8+3.,uv.y*1.1));
        // Faded boards, unevenly darkened by runoff and the eaves.
        float sap=texture2D(wood,vec2(board.x*.49,board.y*.119)+.32).g;
        col*=(.78+.36*run)*(.75+.88*sap);
        col=mix(col,vec3(dot(col,vec3(.3,.55,.15)))*vec3(1.10,1.,.89),.24+.42*smoothstep(.48,.75,old));
        // Silver fibres on sun-facing planks, rusty pairs of nail heads
        // over each stud. Filter both away before they can flicker.
        if(near>.001){
          float bleach=smoothstep(.33,.79,ash+.28*old)*(1.-shelter);
          col=mix(col,vec3(dot(col,vec3(.28,.62,.1)))*vec3(1.09,1.033,.955),.43*bleach);
          vec2 fixedPt=vec2(min(abs(seam-.22),abs(seam-.78))*.196,
                            (fract(board.y/1.26+.23)-.5)*1.26);
          float rad=length(fixedPt);
          float footprint=clamp(.53*length(fwidth(board)),.002,.08);
          float pin=1.-smoothstep(.006-footprint,.008+footprint,rad);
          col*=1.-near*(pin*.59+.17*exp(-65.*rad))*(1.-smoothstep(.009,.036,footprint));
        }
        if(ht<2.30&&halfTimber)col=vec3(.846,.825,.779)*c;
        if(abs(ht-2.32)<.082&&halfTimber)col=vec3(.245,.159,.079);
      }
      if(style==2.)col*=c*(.92+.137*fb(uv*1.17))+.042;
      if(style==2.||halfTimber&&ht<2.23){
        // Plaster: patched by hand, stained below the sills, splashed at the foot.
        float run=fb(vec2(uv.x*4.7,uv.y*.63)),patchy=fb(uv*.83);
        float foot=damp*(.67+.68*fb(uv*3.1));
        float eroded=smoothstep(.55,.84,run+.21*(plaster.g-.5)+.21*foot);
        col*=.916+.173*patchy;
        col*=mix(vec3(1.),vec3(.824,.783,.69),eroded*(.21+.53*shelter));
        // Trowel marks catch the light that comes from the side.
        vec3 side=normalize(vec3(n.z,0.,-n.x)+1e-4);vec2 q=uv*.93;float h0=texture2D(concrete,q).g,near=1.-smoothstep(8.,34.,d);
        n=normalize(n+(side*(texture2D(concrete,q+vec2(.012,0.)).g-h0)+vec3(0.,1.,0.)*(texture2D(concrete,q+vec2(0.,.012)).g-h0))*near*1.5);
        // Chips expose the warm lime under the top coat around the plinth.
        float flake=smoothstep(.56,.73,.61*patchy+.32*run+.38*foot+1.4*(h0-.41));
        col=mix(col,col*vec3(.70,.67,.58),foot*.6);
        col*=1.-vec3(.108,.157,.211)*flake*near*smoothstep(.08,.57,foot);
      }
      if(uv.y<.30||style==8.){
        vec2 t=uv+vec2(.031,.017)*(plaster.r-.36)+.014*fb(uv*6.4);
        float bed=t.y*5.22;
        vec2 st=vec2(t.x*(2.54+.641*noise(vec2(floor(bed),2.)))+floor(bed)*.473,bed);
        vec2 side=fract(st)-.5,gap=abs(side);
        float edge=max(gap.x,gap.y);
        vec3 grain=texture2D(rock,t*vec2(.923,1.01)).rgb;
        float aa=clamp(.42*fwidth(edge),.003,.095);
        float joint=smoothstep(.472-aa,.494+aa,edge+.017*(grain.g-.4));
        float stone=noise(floor(st)),course=noise(floor(st)+17.);
        vec3 hue=mix(vec3(.304,.288,.256),vec3(.25,.255,.279),course);
        col=(hue+grain*.53)*(.78+.36*stone);
        vec2 bevel=sign(side)*smoothstep(vec2(.402,.39),vec2(.48),gap);
        vec3 tangent=vec3(n.z,0.,-n.x);
        float relief=1.-smoothstep(.05,.42,max(fwidth(st.x),fwidth(st.y)));
        n=normalize(n+relief*(1.-joint)*(.43*(tangent*bevel.x+vec3(0.,bevel.y,0.))+
            .12*(tangent*(stone-.5)+vec3(0.,course-.5,0.))));
        vec3 mortar=vec3(.26,.253,.235)*(.77+.68*grain.g);
        col=mix(col,mortar,joint);
        col*=1.-.16*smoothstep(.425,.49,edge);
      }
      ao=(1.-.59*damp)*(1.-shelter*.67);
      // Damp wood and plaster below ledges dry more slowly.
      col*=1.-shelter*.09-damp*.12;
      float chalk=fb(vec2(uv.x*2.7,uv.y*.42)+col.rb*11.);
      float skirt=(1.-smoothstep(.04,.44,uv.y+.12*(chalk-.5)));
      col*=mix(vec3(1.),vec3(.74,.768,.674),skirt*(.48+.52*chalk));
      ao*=1.-.39*skirt;
      col*=mix(vec3(.943,.967,1.031),vec3(1.073,1.022,.941),smoothstep(.24,.76,chalk));
      vis*=1.-.24*shelter;
    }else if(style==12.){
      vec3 grain=texture2D(concrete,vP.xz*.52).rgb;
      col*=.66+grain.g*.82;
      col*=.91+.17*fb(vP.xz*.64);
      reflection=skyColour(reflect(-eye/away,n))*.026*max(0.,n.y);
    }else if(style==15.||style==33.){
      // Small chippings set into cement aggregate, divided by expansion joints.
      vec2 q=uv*(style==15.?vec2(9.12,11.46):vec2(14.,11.));
      vec2 contact=texture2D(terraceMap,uv).rg;
      ao=style==15.?contact.r:contact.g;
      float a=fb(q*.63),grit=texture2D(rock,q*1.25).g;
      vec3 stone=texture2D(concrete,q).rgb;
      float joint=min(abs(fract(q+.5).x-.5),abs(fract(q+.5).y-.5));
      float aa=max(fwidth(q.x),fwidth(q.y));
      col*=.47+stone*.51+grit*.64+.17*a;
      col*=1.-.4*(1.-smoothstep(.0,.004+aa,joint))*(1.-smoothstep(.0,.03,aa));
      n=normalize(n+vec3(1.,0.,-.5)*(grit-.5)*.167);
    }else if(style==16.){
      // The blocks use a single projection across their face and return.
      vec2 q=abs(n.y)>.71?vP.xz:vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
      vec3 g=texture2D(rock,q*.88).rgb;
      float edge=min(.5-abs(uv.x-.5),.5-abs(uv.y-.5));
      col*=.534+.909*g+.137*fb(q*4.52);
      col*=.82+.18*smoothstep(.002,.063,edge);
      n=normalize(n+vec3(n.z,.29,-n.x)*(g.r-.5)*.39);
    }else if(style==17.){
      // Scalloped parasol valances, with a white edge and a printed
      // rosette on the canvas. Let some sunlight through from behind.
      vec2 p=(uv-vec2(.5,.706))*vec2(1.,1.414);
      float r=length(p);
      float petal=cos(atan(p.y,p.x)*8.);
      float da=min(.069,max(fwidth(p.x),fwidth(p.y)));
      float bloom=1.-smoothstep(.102-da,.116+da,r-.047*petal);
      bloom*=smoothstep(.033,.055,r);
      float hem=smoothstep(1.3-da,1.31+da,uv.y);
      float stripe=1.-smoothstep(.01,.021+da,abs(uv.y-1.024));
      float seam=1.-smoothstep(.008,.015+da,min(uv.x,1.-uv.x));
      col=mix(col,vec3(.926,.909,.856),max(max(bloom,hem),stripe*.87));
      col*=1.-seam*.126;
      col*=.923+.128*fb(uv*vec2(42.,71.))+.043*cos(uv.x*21.);
      reflection=col*sunTone()*.201*sat(-dot(n,sun))*daylight(vP).g;
    }else if(style==19.){
      // Open diamond mesh quickly becomes a single darker surface.
      vec2 p=uv*vec2(21.,31.);
      float near=1.-smoothstep(.18,.66,max(fwidth(p.x),fwidth(p.y)));
      vec2 diamond=abs(fract(p)-.5);
      if(diamond.x+diamond.y<.457*near)discard;
      col*=.82+.284*near;
      reflection=skyColour(reflect(-eye/away,n))*(.019+.041*abs(n.y));
    }else if(style==20.){
      // Window light and the pendants inside a dining room.
      vec3 p=(roomFromWorld*vec4(vP,1.)).xyz;
      vec2 offset=mod(p.xz-vec2(.345,-.25),vec2(3.604,3.546))-vec2(1.802,1.773);
      float pool=1./(1.+dot(offset,offset)*.968);
      float floorShade=.52+.48*smoothstep(-.032,.367,p.y);
      float perimeter=smoothstep(.03,1.45,min(min(p.x-.4,11.1-p.x),min(-p.z,p.z+11.38)));
      float shadow=mix(.59,1.,perimeter)*floorShade;
      float up=dot(n,normalize(vec3(-offset.x,2.129-p.y,-offset.y)+.001));
      float cut=sat(.493+.62*up);
      ao=(.478-.174*perimeter)*floorShade;
      vis*=.415;
      vec3 grain=texture2D(wood,vec2(p.x+p.z,p.y+.23*p.z)*vec2(.617,.24)).rgb;
      col*=.678+.624*grain;
      reflection=col*vec3(.624,.451,.325)*.071*shadow*(.364+pool*(.568+1.53*cut));
    }else if(style==21.){
      reflection=col*.472;
      col*=.35;
    }else if(style==22.){
      ao=.39+.61*uv.y;
      col*=.656+.514*uv.y;
      reflection=col*sunTone()*.17*sat(-dot(n,sun))*daylight(vP).g*uv.y;
    }else if(style==23.){
      vec2 q=abs(n.y)>.71?vP.xz:vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
      float grit=texture2D(concrete,q*.571).g;
      float drip=fb(q*vec2(6.11,1.367)+grit*.644)*.49+.51*fb(q*vec2(11.13,2.351));
      col*=.762+.458*grit+.083*drip;
      col=mix(col,col*vec3(.837,.806,.764),smoothstep(.581,.937,drip+.141*(1.-uv.y)));
      ao=.847+.132*uv.y;
    }else if(style==24.){
      vec2 cell=uv*vec2(6.,10.);
      vec2 q=abs(fract(cell)-.5);
      float aa=max(fwidth(cell.x),fwidth(cell.y));
      float grid=smoothstep(.472-aa,.503+aa,max(q.x,q.y))*(1.-smoothstep(.15,.43,aa));
      float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      float frame=1.-smoothstep(.005,.009+aa*.076,edge);
      float dye=.955+.118*noise(floor(cell));
      col=col*dye+vec3(.113,.121,.133)*grid;
      col=mix(col,vec3(.279,.293,.311),frame);
      vec3 e=eye/away,r=reflect(-e,n);
      float fres=pow(1.-sat(dot(n,e)),4.);
      vec3 gleam=mix(landGlow,skyColour(r),smoothstep(.053,.475,r.y));
      reflection=(gleam*(.113+.471*fres)+sunTone()*pow(sat(dot(r,sun)),186.)*vis*.882)*(1.-.624*frame);
    }else if(style==25.){
      vec2 q=vec2(uv.x,abs(uv.y));
      vec3 stone=texture2D(concrete,q*.813).rgb;
      vec3 chip=texture2D(rock,q*2.013).rgb;
      float grit=dot(chip,vec3(.27,.63,.1));
      float wear=fb(vP.xz*.728);
      float track=1.-smoothstep(.083,.403,abs(q.y-.768+.04*wear));
      float verge=smoothstep(1.122,1.58,q.y+.103*(wear-.336));
      float joint=1.-smoothstep(.019,.074+fwidth(q.x),abs(fract(q.x/3.657)-.5)*3.657);
      col*=.415+.82*stone+.59*chip+.211*wear;
      col*=1.-.091*track-.097*joint-verge*(.29+grit*.31);
      float exposed=smoothstep(-1.32,.82,min(q.x,34.46-q.x)+.89*(grit-.359)+.82*(wear-.44)-.46*verge);
      ao=.981-.343*verge*exposed;
      n=normalize(n+vec3(grit-.379,0.,stone.g-.443)*.138);
      if(exposed<.999){
        float weather=texture(soil,vec3(vP.xz/9.3,2.)).g;
        vec3 cut,loose=shingle(vP.xz,weather,cut);
        float asphalt=apronCover(vP.xz,d).x;
        float binder=texture(soil,vec3(vP.xz*.47,5.)).g;
        vec3 approach=mix(loose,vec3(.333,.34,.351)+.732*(binder-.24)+.067*(weather-.51)-.024,asphalt);
        col=mix(approach*.954,col,exposed);
        n=normalize(n+vec3(cut.x,0.,cut.y)*.96*(1.-exposed)*(1.-asphalt));
      }
    }else if(style==27.){
      // Painted cheese boxes on the Steingletscher terrace.
      vec2 p=uv*vec2(4.26,1.67),q=fract(p)-.5;
      float id=noise(floor(p)+floor(dot(n.zx,vP.xz)*.763)+3.);
      q+=vec2(.373,.396)*(id-.5);
      float r=.142+id*.103,near=length(q*vec2(1.134,1.));
      float side=length((q-vec2(.036+.013*id,.025))*vec2(1.134,1.));
      float chip=(1.-smoothstep(r-.012,r+.013,near))*smoothstep(r-.035,r,side);
      col=mix(col,vec3(.578,.231,.106),chip);
      float wear=texture2D(wood,vP.xz*.647+vP.y*.18).g;
      float edge=min(min(uv.y,1.-uv.y),min(uv.x,1.-uv.x)*3.1);
      col*=.741+.471*wear;
      col=mix(col,vec3(.538,.396,.248),1.-smoothstep(.0,.017,edge+.13*(wear-.334)));
      ao=.762+.235*smoothstep(.04,.44,uv.y);
    }else if(style==28.){
      vec2 q=uv*vec2(25.,4.);
      float motif=length(fract(q+vec2(floor(q.y)*.5,0.))-.5);
      col=mix(col,vec3(.799,.831,.681),smoothstep(.107,.318,motif));
      col*=.831+.163*fb(vP.xz*6.2+vP.y*7.21)+.071*cos(q.x*4.);
    }else if(style==30.){
      // Turned aluminium. The open face of the rack catches a soft
      // vertical band of daylight between the wall and the overhang.
      vec3 dir=reflect(-eye/away,n);
      float spin=dot(dir.xz,vec2(.397,-.918));
      float wear=fb(vP.xz*26.6+vP.y*vec2(7.5,-8.7));
      float scuff=fb(vec2(vP.x+vP.z,uv.y*391.4));
      float broad=smoothstep(-.25,.78,spin-.19*dir.y);
      float side=smoothstep(-.08,.14,spin)*(1.-smoothstep(.75,.99,spin));
      float open=smoothstep(-.16,.5,dir.y)*smoothstep(.016,.36,spin-.52*dir.y);
      vec3 room=vec3(.183,.142,.112)*(.62+.31*wear);
      vec3 stripe=skyTone(.84)*(.13+.28*broad+.254*side+.079*scuff);
      vec3 gleam=mix(room,landGlow*.76,broad)+stripe;
      gleam=mix(gleam,skyColour(dir)*.94,.61*open);
      float ring=smoothstep(.031,.084,uv.y)*(1.-smoothstep(.413,.455,uv.y));
      float rough=.743+.25*wear+.166*scuff-.126*ring;
      reflection=col*rough*(gleam+sunTone()*pow(sat(dot(dir,sun)),83.)*vis*1.12);
      col*=.224+.088*ring;
    }else if(style==29.){
      // Hammer marks break up the reflection on brass cowbells. The
      // lower lip is polished from use while the shoulder has oxidised.
      vec2 p=vec2(dot(vP.xz,vec2(.747,-.664)),vP.y);
      float patina=fb(p*14.23+.72*n.xz);
      float hammer=noise(p*166.)-.514;
      float rim=1.-smoothstep(.0,.051,uv.y);
      col*=.621+.371*patina+.138*hammer+.262*rim;
      col=mix(col,vec3(.183,.164,.094),.69*smoothstep(.57,.872,patina)*(1.-rim));
      n=normalize(n+vec3(hammer,.82*(patina-.48),.43*hammer)*.092);
      vec3 r=reflect(-eye/away,n);
      float high=smoothstep(.056,.514,r.y+.21*hammer);
      vec3 bounce=mix(landGlow*.613,skyColour(r),high);
      reflection=col*(bounce*(.43+.263*rim)+sunTone()*pow(sat(dot(r,sun)),115.)*vis*1.3);
      ao=.689+.298*rim;
    }else if(style==18.){
      float f=pow(1.-sat(dot(n,eye/away)),4.);
      vec3 dir=reflect(-eye/away,n);
      vec3 gleam=mix(landGlow,skyColour(dir),smoothstep(.05,.46,dir.y));
      reflection=gleam*col*(.366+.59*f)+sunTone()*pow(sat(dot(dir,sun)),73.)*.54*vis;
      col*=.71;
    }else if(style==14.){
      // The end grain is cut across, quite different from the bark.
      vec2 q=uv+.079*vec2(sin(col.r*241.),cos(col.r*531.));
      float r=length(q)+.055*fb(q*4.9);
      float rings=.092*sin(68.*r+col.g*94.)/(1.+s2(22.*fwidth(r)));
      float cut=texture2D(wood,.12*uv+col.rb).g;
      col*=.67+1.22*cut+rings;
      col*=1.-.49*smoothstep(.72,.93,r);
      ao=.68;
    }else if(style==13.){
      // Prismatic glass in a small porch lantern.
      float rib=cos(uv.x*53.)/(1.+s2(9.*fwidth(uv.x)));
      col=vec3(.236,.213,.183)*(.91+.086*rib);
    }else if(style==3.||style==11.){
      // uv.y runs down the slope in metres.
      vec3 slate=texture2D(roof,uv*.61).rgb,down=vec3(n.x*n.y,n.y*n.y-1.,n.z*n.y);float steep=length(down);down=steep>.02?down/steep:vec3(1.,0.,0.);vec3 across=cross(n,down);
      float moss=fb(uv*.43)*.54+.28*fb(uv*2.1)+.18*fb(uv*8.6),streak=fb(vec2(uv.x*2.9,uv.y*.31)),clay=step(col.b*1.5,col.r);
      if(n.y<-.01){
        float aa=min(.24,.6*fwidth(uv.x/.17)),seam=abs(fract(uv.x/.17)-.5);
        col=vec3(.392,.306,.226)*(.52+texture2D(wood,uv*vec2(.783,.398)).g*1.4)*(1.-.45*smoothstep(.46-aa,.495+aa,seam))*(.86+.28*noise(vec2(floor(uv.x/.17),3.)));
        // The underside of the overhang receives bounced light from the yard.
        ao=.69;reflection=col*.043;
      }else if(style==11.){
        // Sheet metal with standing seams, dull after years of snow.
        float x=uv.x/.53,aa=fwidth(x),f=fract(x)-.5,near=1.-smoothstep(.10,.35,aa);
        col*=(.82+.26*fb(uv*vec2(1.7,.6)))*(.90+.18*slate.g)*(1.-.16*smoothstep(.45,.8,streak));
        col=mix(col,vec3(.36,.25,.18),smoothstep(.68,.86,moss*.6+streak*.4)*.55);
        float rib=smoothstep(.045+aa,.02,abs(f))*near;
        n=normalize(n+across*sign(f)*rib*.9+across*(fb(uv*vec2(1.9,.8))-.5)*.05);col*=1.-.35*smoothstep(.10,.03,f)*step(.0,f)*near;
        vec3 e=eye/away;reflection=skyColour(reflect(-e,n))*(.10+.30*pow(1.-sat(dot(e,n)),4.))*(.4+.6*vis);
      }else{
        float tall=mix(.29,.17,clay),wide=mix(.31,.18,clay),v=uv.y/tall,row=floor(v),f=v-row;
        float x=uv.x/wide+.5*mod(row,2.)+.08*noise(vec2(row,5.)),id=floor(x),g=x-id;
        float aa=max(fwidth(v),fwidth(uv.x)/wide),near=1.-smoothstep(.18,.75,aa);
        float one=noise(vec2(id,row)),two=noise(vec2(id+7.3,row*1.7+2.));
        // The lower end of a clay tile is round, that of a slate is cut.
        float lip=f+clay*.34*pow(abs(g-.5)*2.,3.),gap=min(g,1.-g);
        col*=(.74+.62*slate.g)*mix(1.,.72+.56*one,.35+.65*near);
        float shadow=(1.-smoothstep(.0,.13+aa,f-clay*.02))*.62+(1.-smoothstep(.012,.035+aa,gap))*.42+smoothstep(.93,1.02,lip)*.30;
        col*=1.-min(.75,shadow)*near-.13*(1.-near);
        n=normalize(n+(down*(.10+.13*(one-.5))+across*.14*(two-.5)+across*clay*.5*(g-.5))*near);
        col*=.66+.36*streak+.17*slate.g;
        // A broken grey lip along the bottom of each overlapping slate.
        float glint=smoothstep(.857,.94,lip)*(1.-smoothstep(.94,1.,lip));
        col*=1.+glint*(.08+.22*one)*near;
        vec3 r=reflect(-eye/away,n);
        reflection=skyColour(r)*.035*max(0.,r.y)*(.24+.76*vis);
        col=mix(col,vec3(.27,.31,.15)*(.6+.8*slate.g),smoothstep(.66,.83,moss+.085*(1.-f)*near)*.5);
        col=mix(col,vec3(.50,.50,.44),smoothstep(.70,.80,fb(uv*3.7+9.))*.30);
        reflection+=vec3(.050,.058,.075)*max(0.,n.y)*vis*(1.-.6*clay);
      }
    }else if(style==4.){
      vec2 st=abs(uv-.5);
      float rim=max(st.x,st.y);
      vec3 dir=reflect(-eye/max(.001,away),n);
      // Each opening gets its own curtains and a recessed, shaded room.
      // Trace past the glass in the frame's basis, so curtains move against
      // the back wall as the car passes the house.
      bool local=col.g>=32.;
      float seed=local?fract(col.r)/.999:fract(col.g*79.52+col.r*37.4);
      vec3 right=vec3(n.z,0.,-n.x);
      vec2 ray=vec2(dot(eye,right),eye.y)/max(.14*d,dot(n,eye));
      vec2 curtain=uv-.152*ray;
      float fold=.55+.23*sin(curtain.x*93.+curtain.y*1.71)+.14*sin(curtain.x*134.);
      float hang=abs(curtain.x-.5)+.046*sin(curtain.y*4.8+seed*3.);
      float lace=smoothstep(.144,.178,hang-.333*seed);
      vec3 room=roomAt(uv,ray,seed);
      room*=mix(vec3(.79,.894,1.08),vec3(1.21,.988,.78),fract(seed*37.18));
      // A shaft of direct light cast through this particular opening.
      float key=dot(sun,n);
      if(key>.09&&d<42.){
        vec2 lightSlope=vec2(dot(sun,right),sun.y)/key;
        vec2 hit=uv-.5+(lightSlope-ray)*1.31;
        vec2 pane=abs(hit);
        float beam=(1.-smoothstep(.38,.51,max(pane.x,pane.y)))*smoothstep(.011,.05,pane.x);
        room+=vec3(.22,.176,.117)*beam*vis*(1.-smoothstep(20.,42.,d));
      }
      vec3 linen=mix(vec3(.466,.43,.383),vec3(.348,.375,.385),step(.63,fract(seed*13.2)));
      vec3 inside=mix(room,(linen*(.641+.54*seed))*fold,lace*.91);
      // A few partially lowered blinds behind the glass. Their slats
      // resolve only close up and retreat behind the outer window frame.
      float cloth=step(.73,fract(seed*9.59));
      float hem=.22+.63*fract(seed*51.);
      float lowered=cloth*smoothstep(hem-.009,hem+.008,curtain.y);
      float slats=1.+.13*cos(curtain.y*141.)*(1.-smoothstep(.009,.051,fwidth(curtain.y)));
      inside=mix(inside,mix(vec3(.175,.20,.203),vec3(.486,.462,.421),seed)*slats,lowered);
      // Service door fanlights look into an uncurtained room.
      if(local?col.r>=1.:col.b>.9)inside=mix(vec3(.032,.026,.021),room,.41);
      float wave=fb(uv*vec2(4.3,1.31)+seed*14.);
      vec3 look=normalize(dir+right*(wave-.5)*.009);
      vec3 glass=streetAt(look,n,d,col.gb)*vec3(.773,.826,.866);
      float blaze=max(0.,dot(dir,sun));glass+=sunTone()*daylight(vP).g*(5.*pow(blaze,700.)+.9*pow(blaze,40.));
      float fres=pow(1.-sat(dot(n,eye/away)),4.);
      glass*=.893+.207*fract(seed*11.3);
      reflection=glass*(.504+.671*fres)+inside*(.861-.69*fres);
      vec2 reveal=uv-.081*ray;
      float depth=smoothstep(.0,.105,min(reveal.x,1.-reveal.x))*smoothstep(.0,.095,min(reveal.y,1.-reveal.y));
      reflection*=(.55+.45*depth)*(.49+.51*smoothstep(.01,.105,.5-rim));
      col=vec3(.006);
    }else if(style==5.){
      float frame=min(1.,step(.389,abs(uv.x-.5))+step(.421,abs(uv.y-.5)));
      float slat=fract(uv.y*21.),edge=fwidth(uv.y*21.);
      float slot=smoothstep(.055,.32,slat)*(1.-.19*smoothstep(.82,.99,slat));
      float close=(1.-frame)*(1.-smoothstep(.24,.92,edge));
      n=normalize(n+vec3(0.,close*(.41-.80*smoothstep(.81,.985,slat)),0.));
      col*=1.-.32*close*(1.-smoothstep(.33,.39,abs(uv.x-.5)))*smoothstep(.29,.393,abs(uv.x-.5));
      col*=mix(mix(.58,1.045,slot),1.,max(frame,smoothstep(12.,52.,d)));
      col*=.63+texture2D(wood,uv*vec2(.22,.62)).g*1.14;
    }else if(style==6.||style==7.){
      float rim=max(abs(uv.x-.5),abs(uv.y-.5));
      vec3 timber=texture2D(wood,uv*vec2(style==6.?.93:2.6,.72)).rgb;
      col*=.32+timber.g*2.15;
      vec2 board=uv*vec2(style==7.?17.:7.,1.);
      float wear=texture2D(wood,vec2(board.x*.158,uv.y*.63+col.g)).g;
      float joint=abs(fract(board.x+.5)-.5);
      col*=.778+.21*noise(vec2(floor(board.x),.5))+.55*wear;
      col*=1.-.47*(1.-smoothstep(.006,.038,joint))*(1.-smoothstep(.06,.68,fwidth(board.x)));
      col*=1.-.25*(1.-smoothstep(.01,.28,uv.y+.062*wear));
      if(style==7.&&abs(uv.x-.5)<.006)col*=.46;
      if(rim>.483)col*=.27;
      if(style==6.&&abs(uv.x-.5)<.285&&abs(uv.y-.725)<.139)col=vec3(.13,.21,.23);
    }
    if(style==31.||(style==0.&&col.r>col.b*1.3&&col.b>col.r*.38)){
      col=millwork(col,uv,d,style==31.,n);
    }
    vec3 light=lit(col,n,vis,ao);
    light+=col*skyLight(vec3(.103,.082,.069))*(1.-vis*.71);
    gl_FragColor=vec4(fogged(light+reflection,vP,away),1.);
  }`
const white=[.9,.883,.849],pine=[.33,.219,.138],dark=[.137,.109,.089],zinc=[.421,.453,.474],up=[0,1,0]
const palette=[[.444,.078,.073],[.114,.264,.216],[.244,.313,.357],[.333,.198,.113],[.476,.151,.117],[.11,.283,.325],[.573,.596,.467],[.36,.235,.15]]
function coords(start,ex,ez){
  return (x,y,z)=>[start[0]+ex[0]*x+ez[0]*z,start[1]+y,start[2]+ex[2]*x+ez[2]*z]
}
function chapel(batch,p){
  // Gadmen's small timber roof lantern stands close to the west gable.
  const a=[.832,0,-.555],b=[.555,0,.832]
  const pt=coords(p,a,b)
  const box=(x,y,z,w,h,d,c)=>obox(batch,pt(x,y,z),mult(a,w*.5),[0,h*.5,0],mult(b,d*.5),c)
  box(-4.75,9.3,.16,2.13,3.19,1.96,[.336,.254,.198])
  for(const s of [-1,1]){
    for(let j=0;j<6;j++)box(-4.75,9.38+j*.149,s*1.01+.16,1.39,.109,.091,[.127,.106,.091])
    batch.quad(pt(-6.07,10.64,s*1.27+.16),pt(-3.43,10.64,s*1.27+.16),pt(-3.43,11.86,.16),pt(-6.07,11.86,.16),[.183,.194,.236])
    batch.tri(pt(-4.75+s*1.06,10.53,-.91),pt(-4.75+s*1.06,10.53,1.23),pt(-4.75+s*1.06,11.78,.16),[.293,.236,.191])
  }
  box(-4.75,12.22,.16,.062,.81,.062,zinc)
  box(-4.75,12.313,.16,.444,.057,.063,zinc)
}
export function settlements(stage,data) {
  stage.frontages=data.frontages
  const tiles=new Map()
  const shade=facadeShade(data.buildings,data.yards[0])
  const vertex='attribute vec2 localShade; varying vec2 vLocalShade;\n'+basicVertex
     .replace('vUV=uv;', 'vUV=uv; vLocalShade=localShade;')
     .replace('vP=position;', 'vP=(modelMatrix*vec4(position,1.)).xyz;')
     .replace('vN=normal;', 'vN=mat3(modelMatrix)*normal;')
     .replace('viewMatrix*vec4(vP,1.)','modelViewMatrix*vec4(position,1.)')
  const patio=terraceShade()
  patio.room=new T.Matrix4()
  const material=shader({...stage.u,facadeMap:{value:shade.map},terraceMap:{value:patio.map},roomFromWorld:{value:patio.room}},villageShader,vertex)
  material.defaultAttributeValues.localShade=[0,0]
  yards(stage,data,material)
  for(const [index,[p,s,d,kind,verts,wall,roof,sections]] of data.buildings.entries()){
    const tile=s===10992?'dairy':Math.floor(p[0]/110)+Math.floor(p[2]/110)*1000
    if(!tiles.has(tile))tiles.set(tile,[new Batch(),new Batch(),new Batch()])
    const [main,detail,fittings]=tiles.get(tile)
    // One house's footprint determines its palette. Changing an opening
    // must not repaint the village or rearrange the other elevations.
    const seed=Math.imul(Math.round(p[0]*100),31337)^Math.imul(Math.round(p[2]*100),6637)
    const rnd=rand(seed)
    const vs=[]
    main.shade??=[]
    while(main.shade.length<main.uv.length)main.shade.push(0,0)
    for(let i=0;i<verts.length;i+=3)vs.push([p[0]+verts[i]/100,p[1]+verts[i+1]/100,p[2]+verts[i+2]/100])
    const hotel=kind===2,church=kind===1,barn=kind===3
    const plaster=church||s===10986||s===11019||s===384||s===412||s===450||(!hotel&&!barn&&s>600&&rnd()<.27)
    const style=plaster?2:kind===2&&s>16000?8:barn?10:1
    const tint=plaster?mult(white,.894+rnd()*.12):mult([.476,.304,.194],.75+rnd()*.55)
    const metal=s===11019||barn&&rnd()<.42;const tilesCol=metal?mult([.47,.475,.48],.85+rnd()*.3):rnd()<.115&&!church&&!hotel?[.535,.267,.172]:mult([.396,.394,.401],.681+rnd()*.432)
    const paint=s===16033||s===391?palette[0]:s===16152?palette[2]:s===11019||s===384||s===500?palette[1]:s===412?palette[4]:palette[Math.floor(rnd()*palette.length)]
    const near=stage.road.at(s)
    if(s===10992)dairySpan(stage,detail,fittings)
    const build=s===1101&&sections.length===12?alpenrose:s===11003?steinalp:s===10986?storehouse:s===10992?dairy:null
    const lodge=build?.(stage,detail,fittings,p,sections,shade,vs,roof,patio)
    const openings=s===11019?steingletscher(stage,detail,fittings,p,sections,shade,patio):null
    let topArea=0,chimney
    for(const tri of [wall,roof]){
      const isRoof=tri===roof
      const col=s===11019
        ?encode(isRoof?11:2,isRoof?[.266,.272,.278]:[.915,.913,.891])
        :encode(isRoof?metal?11:3:style,isRoof?tilesCol:tint)
      for(let i=0;i<tri.length;i+=3){
        const a=vs[tri[i]],b=vs[tri[i+1]],c=vs[tri[i+2]],n=face(a,b,c)
        const len=Math.hypot(n[0],n[2])
        const tx=len>.028?n[2]/len:1,tz=len>.028?-n[0]/len:0
        const uv=q=>{
          const x=q[0]-p[0],z=q[2]-p[2],y=q[1]-p[1]
          return [x*tx+z*tz,isRoof?-(tz*x-tx*z)*n[1]-len*y:y+(lodge?.offset??(s===11019?2.35:0))]
        }
        if(!isRoof){
          const parts=openings?pierce([a,b,c],openings):[[a,b,c]]
          for(const part of parts){
            main.tri(...part,lodge?.wall(a,b,c)??col,part.map(uv))
            shade.project(sections,part,n,main.shade)
          }
          continue
        }
        const terrace=isRoof&&Math.abs(n[1])>.997
        main.tri(a,b,c,terrace?encode(12,[.384,.385,.371]):lodge?.roof??col,[a,b,c].map(uv))
        main.shade.push(0,0,0,0,0,0)
        const area=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))
        if(!terrace&&area>topArea){chimney=mult(add(add(a,b),c),1/3);topArea=area}
      }
    }
    if(d>153||s===11019||lodge)continue
    const full=d<51||hotel||church
    for(const [j,section] of sections.entries()){
      const local=rand(seed^Math.round(section[0]*3361+section[1]*6703))
      facade(detail,p,section,kind,paint,local,s,near,data.yards[0][index][j],plaster,full,shade.stamp(section),fittings)
    }
    if(full)roofs(detail,p,vs,roof,tilesCol)
    if(church)chapel(main,p)
    else if(!barn&&chimney&&topArea>14.){
      obox(main,add(chimney,up,.46),[.263,0,0],[0,.977,0],[0,0,.254],mult(white,.68))
      if(full){
        obox(detail,add(chimney,up,.075),[.281,0,0],[0,.297,0],[0,0,.274],mult(zinc,.78))
        for(const y of [1.19,1.28])obox(detail,add(chimney,up,y),[.285,0,0],[0,.022,0],[0,0,.276],mult(white,.61))
        for(const sign of [-1,1])obox(detail,add(add(chimney,up,1.95),[.125*sign,0,0]),[.017,0,0],[0,.086,0],[0,0,.012],dark)
        obox(detail,add(chimney,up,2.025),[.218,0,0],[0,.026,0],[0,0,.221],mult(zinc,.59))
      }
      obox(main,add(chimney,up,1.38),[.334,0,0],[0,.075,0],[0,0,.339],dark)
      ;(stage.chimneys||=[]).push([...add(chimney,up,1.95),s]);obox(main,add(chimney,up,1.67),[.154,0,0],[0,.241,0],[0,0,.156],zinc)
    }
  }
  const plants=[],panels=[]
  for(const [main,detail,fittings] of tiles.values()){
    if(detail.plants)plants.push(...detail.plants)
    if(detail.louvres)panels.push(...detail.louvres)
    const b=main.mesh(material,stage.scene)
    // Chapel trim and chimneys are outside the wall atlas.
    while(main.shade.length<main.uv.length)main.shade.push(0,0)
    b.geometry.setAttribute('localShade',new T.Float32BufferAttribute(main.shade,2))
    const sphere=b.geometry.boundingSphere
    stage.chunk(b,sphere.center,sphere.radius,2300)
    const m=detail.mesh(material,stage.scene)
    if(m){
      bindViews(m,stage.frontages)
      stage.chunk(m,sphere.center,sphere.radius,640)
    }
    const trim=fittings.mesh(material,stage.scene)
    if(trim){
      trim.userData.fittings=true
      const bounds=trim.geometry.boundingSphere
      stage.chunk(trim,bounds.center,bounds.radius,93)
    }
  }
  windowFlowers(stage,plants)
  fitLouvres(stage,panels)
}
