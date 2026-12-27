import {crossings} from '../margin.js'

/** Parts of the pavement's pixel shader (roadway.js). All run inside its one
 * main(), in this order, so they share variables. */

// Paint, gravel from the verge, drains, lids and water.
export const detailsShader=`
    road+=closeG*(1.-.78*tar)*(.083*flint-.048*pit)*(1.-.52*polishBand);
  }
  float paint=smoothstep(.10,.36,b.g)*.36+.64;
  float dash=mod(s+1.5,9.);
  float dashAA=min(1.,fwidth(s)*.5);
  float center=max(vC.z,1.-smoothstep(1.5-dashAA,1.5+dashAA,abs(dash-4.5)));
  // Thermoplastic stands a few millimetres proud of the road: its edge
  // follows the stones, the film maps into cracks and grit lines both sides.
  float tooth=near*(.017*(nz(ground*8.3)-.5)+.028*(grain-.225))+.005*(worn.g-.5);
  float zebra=min(abs(s-${crossings[0]}.),abs(s-${crossings[1]}.));
  float centerLine=stripe(l+tooth+slip,.065,aa)*center*smoothstep(2.42-dashAA,2.52+dashAA,zebra);
  float sideLine=stripe(edge-.225+tooth+slip,.065,aa)*mix(.29,1.,smoothstep(680.,910.,s));
  float stripeVal=max(sideLine,centerLine)*(1.-smoothstep(160.,480.,d));
  float loss=nz(vec2(l*17.,s*12.7))*.54+.46*nz(ground*39.);
  float chips=.812+.198*smoothstep(.16,.33,grain)+.42*grains;
  chips*=1.-.52*smoothstep(.119,.263,.30-grain)*(.53+.47*macro);
  stripeVal*=1.-lot*.825;
  stripeVal*=1.-.48*apron*loss;
  stripeVal*=1.-.31*racing*load*smoothstep(.29,.64,loss+.25*season);
  stripeVal*=1.-.6*tar*(1.-redone);
  chips=mix(chips,.97+.2*grains,.75*redone);
  chips*=1.-.4*smoothstep(.61,.85,loss+.28*(macro-.5)+.11*crumbling+.10*(season-.5))*(1.-smoothstep(18.,54.,d));
  road+=vec3(.029,.023,.012)*(loss-.5)*(1.-smoothstep(6.,24.,d));
  // Where a section was painted again the old line still shows beside it.
  if(coat>.55&&d<70.){
    float ghost=max(stripe(l-.19+tooth,.045,aa)*center,stripe(edge-.39+tooth,.045,aa));
    road=mix(road,vec3(.52,.505,.47),.2*ghost*smoothstep(.42,.66,loss)*(1.-redone)*(1.-patched)*(1.-lot)*(1.-smoothstep(40.,70.,d)));
  }
  // Stone tips wear through the film first, cracks follow with age.
  float worn_=smoothstep(.22,.72,loss+.55*(season-.5)+.3*racing*load)*(1.-.85*redone);
  float film=(1.-.72*smoothstep(.64,.86,worn.g)*worn_)*(1.-.85*(1.-worn.r)*(.3+.7*worn_));
  road=mix(road,vec3(.8,.79,.745)*chips*(1.-.1*worn_),paint*stripeVal*mix(1.,film,1.-smoothstep(24.,46.,d)));
  if(d<34.){
    // Signed to the nearest edge of the nearest line, and which way is out.
    float middle=center>.5?l+tooth+slip:9.,side=edge-.225+tooth+slip;
    bool own=abs(middle)<abs(side);
    float x=own?middle:side,rim=abs(x)-.065;
    float away=sign(x)*(own?1.:-sign(l)),fine=(1.-smoothstep(20.,34.,d))*(own?1.:sideLine>0.||abs(rim)<.05?1.:0.);
    lip+=aside*away*stripe(rim+.004,.009,aa)*.45*min(1.,.011/aa)*fine*(1.-lot);
    road*=1.-.16*stripe(rim-.018,.012,aa)*(.2+1.6*worn.b)*fine*(1.-lot)*(1.-smoothstep(.0,.3,abs(rim)-.04));
  }
  float crossing=1.-smoothstep(1.71-dashAA,1.74+dashAA,zebra+.4*tooth);
  float bands=1.-smoothstep(.188-aa,.199+aa,abs(fract((l+tooth)*1.1+.5)-.5));
  float yellow=bands*crossing*(1.-smoothstep(.15,.26,abs(l)-w+.54));
  float fade=.9+.28*(grain-.28)+.19*(macro-.5)-.38*smoothstep(.57,.74,loss+.087*dark);
  road=mix(road,vec3(.842,.579,.118)*(.82+.18*paint)*fade,yellow);
  float brk=nz(vP.xz*4.85)-.5,off=0.;
  // The longest tongue of gravel reaches 1.15 + 0.7 metres into the lane.
  vec2 gx=dFdx(ground),gy=dFdy(ground);
  if(edge<1.86){
    vec4 stones=textureGrad(soil,vec3(ground/1.35,8.),gx/1.35,gy/1.35);vec3 gravel=stones.rgb;
    // Short lengths of crumbling asphalt expose the adjoining fines.
    float erosion=smoothstep(.57,.77,nz(vec2(s*.32,sign(l)*31.))+.16*brk);
    float chipEdge=.123*brk+.213*(gravel.g-.43)+.167*(macro-.5)-erosion*(.048+.073*gravel.g);
    chipEdge+=((nz(ground*5.7)-.5)*.084+(macro-.5)*.125)*(1.-lot)*(1.-binder*.58);
    off=(1.-smoothstep(-.058,.061,edge+chipEdge))*(1.-lot)*(1.-walk);
    // Fine dark grit collects against the asphalt. Beyond the gravel,
    // break up the contact with the grass before the road mesh drops away.
    float dirt=nz(ground*.92)*.55+.45*macro;
    vec3 aggregate=gravel*(.47+.28*stones.a+.19*dirt);
    aggregate*=mix(vec3(.77,.755,.73),vec3(1.07,1.05,.99),smoothstep(.12,.79,dirt));
    vec3 grass=textureGrad(soil,vec3(ground/2.9,7.),gx/2.9,gy/2.9).rgb;
    float encroach=smoothstep(-.084,.119,-edge-vergeWidth+chipEdge*1.7+(grass.g-.38)*.279);
    encroach*=1.-smoothstep(1780.,2074.,vP.y);
    float fringe=smoothstep(.16,.54,-edge+.24*brk+.26*(dirt-.5))*(1.-snowLine);
    vec3 sod=mix(vec3(.285,.247,.184),grass*vec3(.66,.79,.51),.55+.35*brk);
    aggregate=mix(aggregate,sod,max(fringe,encroach*.88)*(1.-drain));
    // Rain carries the verge onto the road in tongues; cars sweep them thin.
    float tongue=smoothstep(.56,.8,nz(vec2(s*.061+sign(l)*17.,3.))+.22*(macro-.5))*(1.-lot)*(1.-walk)*(1.-smoothstep(40.,130.,d));
    if(tongue>.01){
      float reachIn=tongue*(1.15+.7*nz(vec2(s*.7,sign(l)*5.))),lies=1.-smoothstep(.0,reachIn,edge);
      float bits=smoothstep(.62-.5*lies,.8-.36*lies,textureGrad(earth,ground*1.7,gx*1.7,gy*1.7).g*.75+.42*brk+.18*(1.-dark));
      // Cars keep the line itself nearly clean. Between the pebbles is only
      // a film of dust, and from afar it is all one can tell.
      bits*=mix(1.,.45,smoothstep(8.,30.,d))*(1.-.7*sideLine);
      off=max(off,bits*lies*lies*(.25+.6*smoothstep(.5,.68,nz(ground*1.9))));
      road=mix(road,vec3(.292,.27,.235)*(.8+.5*dirt),lies*.38*(1.-.6*sideLine));
    }
    road=mix(road,aggregate,off);
  }
  // The broken lip of the asphalt over what lies beside it.
  float torn=off*(1.-off)*4.*smoothstep(.25,.0,edge)*(1.-drain)*(1.-smoothstep(25.,60.,d));
  road*=1.-.42*torn;lip-=aside*sign(l)*torn*.12;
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
  // Sand and chips collect in the cast channel, most where water slows.
  if(d<60.&&gutter>.01){
    float silted=smoothstep(.5,.72,nz(vec2(s*.19,sign(l)*3.))+.3*(worn.b-.5))*(1.-smoothstep(35.,60.,d));
    road=mix(road,vec3(.36,.33,.28)*(.45+1.1*worn.g),gutter*silted*.75);
    road=mix(road,vec3(.5,.48,.44)*(.6+.8*worn.b),gutter*smoothstep(.55,.62,worn.a)*.8);
  }
  // Cast iron gully gratings in a concrete collar, settled a little below
  // the road: rusty frame, deep slots, leaves and grit caught in some.
  if(d<70.&&abs(edge)<.66){
    vec2 iron=vec2(mod(s+sign(l)*6.5,26.)-5.,edge-mix(.02,.093,walk));
    float frame=max(abs(iron.x)-.31,abs(iron.y)-.18),collar=frame-.105;
    float shown=max(drain,walk)*(1.-smoothstep(42.,70.,d));
    if(collar<.05){
      float fine=1.-smoothstep(.014,.073,dashAA),mask=1.-smoothstep(-aa,aa,frame);
      float set_=(1.-smoothstep(-aa,aa,collar))*(1.-walk);
      vec3 cement=vec3(.405,.392,.36)*(.78+.6*grain+.3*(worn.g-.5)+.2*(macro-.5));
      cement*=1.-.45*stripe(collar+.004,.007,aa)-.3*smoothstep(.62,.9,1.-worn.r);
      road=mix(road,cement,set_*(1.-mask)*shown);
      float rusty=smoothstep(.35,.65,nz(vec2(s*4.,edge*7.))+.3*(worn.b-.5));
      float lipRim=stripe(frame+.02,.011,aa);
      float slot=mod(iron.x+.024,.048)-.024;
      float gap=stripe(slot,.0125,max(aa,dashAA))*(1.-smoothstep(-.052,-.036,frame))*smoothstep(.006,.02,abs(iron.y));
      vec3 metal=mix(vec3(.205,.2,.195),vec3(.29,.2,.13),rusty)*(.8+.5*grain+.3*(worn.g-.5)+.55*lipRim*(1.-.5*rusty));
      // The far wall of each slot catches what light gets in.
      float wall_=stripe(slot*sign(iron.x)-.008,.004,max(aa,dashAA));
      vec3 hole=vec3(.035,.036,.038)+.11*wall_*(1.-rusty*.4);
      float caught=smoothstep(.56,.72,nz(vec2(s*1.7,edge*9.+4.))+.35*(worn.g-.5));
      hole=mix(hole,vec3(.3,.235,.14)*(.5+worn.b),caught);
      vec3 grate=mix(metal,hole,mix(.36,gap,fine));
      grate=mix(grate,vec3(.32,.25,.15)*(.5+worn.b),caught*.35*smoothstep(.5,.6,worn.g));
      float curbShade=(1.-smoothstep(-.09,.085,edge+.028*brk))*walk;
      road*=1.-curbShade*(.21+.34*macro+.119*grain);
      road=mix(road,mix(grate,vec3(.055,.057,.058),walk),mask*shown);
      // Water has left its silt on the way in.
      road*=1.-.22*(1.-smoothstep(.0,.28,collar+.12*(macro-.5)))*(1.-set_)*shown;
      vec2 slope_=abs(iron.x)-.31>abs(iron.y)-.18?vec2(sign(iron.x),0.):vec2(0.,-sign(iron.y)*sign(l));
      float tipped=(stripe(frame,.012,aa)-.6*stripe(collar,.02,aa))*(1.-smoothstep(12.,28.,d))*shown;
      lip-=(ahead*slope_.x+aside*slope_.y)*tipped*.65;
    }
  }
  float damp=nz(vec2(s*.153,4.*sign(l)))+.18*brk+.208*(grain-.28);
  float rivulet=1.-smoothstep(.017,.068,abs(edge+.049+.132*brk));
  float melted=slush;
  float runoff=max(.56*drain,melted)*smoothstep(.213,.58,damp);
  float puddle=nz(vec2(l*.72,s*.357)+macro*.3)*.51+macro*.32+damp*.17;
  float boundary=.493+.095*edge-.154*slush+.107*brk+.139*(grain-.214);
  float shine=smoothstep(boundary,boundary+.09,puddle)*melted*(1.-smoothstep(.0,.118,-edge));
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
  ripple+=lip*1.7;
  // Where the sun hardly comes and before a tunnel the road dries last.
  vec3 fieldD=daylight(vP);
  float mouth=smoothstep(.02,.3,vC.y)*(1.-smoothstep(.5,.98,vC.y));
  float dank=smoothstep(.50,.56,nz(vec2(s*.055,l*.21+3.))*.62+nz(vec2(s*.21,l*.55))*.2+macro*.16+.10*brk+.12*(grain-.25))*max((1.-smoothstep(.10,.55,fieldD.g)),mouth);
  dank*=1.-smoothstep(120.,300.,d);wet=max(wet,dank*.28);
  wet*=1.-lot*(.463+.537*smoothstep(-.043,.219,-edge));
  // Cast iron lids in the village: a studded cover in its frame, bedded in a
  // ring of newer mortar, a little below the road.
  if(s>220.&&s<655.&&abs(l-.96)<.6){
    vec2 iron=vec2(mod(s+8.,63.)-31.5,l-.96);
    float rad=length(iron);
    if(rad<.58){
      vec2 dir=iron/max(rad,1e-4),out_=ahead*dir.x+aside*dir.y;
      float soft=max(aa,along*.6),fine=1.-smoothstep(.006,.022,soft);
      float ragged=rad+.05*(nz(ground*4.3)-.5);
      float bed=1.-smoothstep(.47-soft,.47+soft,ragged);
      vec3 mortar_=road*.76+vec3(.022,.021,.019)+.06*(worn.b-.5);
      road=mix(road,mortar_,bed);
      road*=1.-.3*stripe(ragged-.474,.007,soft)*min(1.,.012/soft);
      float frame=1.-smoothstep(.385-soft,.385+soft,rad),cover=1.-smoothstep(.315-soft,.315+soft,rad);
      float turn=noise(vec2(floor((s+8.)/63.),3.))*3.14;
      mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      vec2 cell=spin*iron/.064,f=fract(cell)-.5;
      float box_=max(abs(f.x),abs(f.y));
      float stud=(1.-smoothstep(.24,.32,box_))*(1.-step(.262,rad))*fine;
      float rim=stripe(rad-.288,.012,soft);
      float rusty=smoothstep(.38,.72,nz(iron*9.+turn)+.3*(worn.b-.5));
      vec3 metal_=mix(vec3(.15,.148,.146),vec3(.19,.142,.1),rusty)*(.9+.9*(grain-.23)+.3*(worn.g-.5));
      // Tyres keep the raised metal bright.
      metal_=mix(metal_,vec3(.265,.255,.242),max(stud,rim)*(.75-.45*rusty));
      metal_*=1.-.55*stripe(rad-.322,.007,soft);
      // Grit packed between the studs.
      metal_=mix(metal_,vec3(.27,.245,.2),(1.-stud)*(1.-rim)*smoothstep(.62,.85,worn.a+.3*nz(iron*14.)-.1)*fine*.8);
      vec3 ringed=vec3(.2,.185,.165)*(.85+.3*(worn.g-.5));
      road=mix(road,mix(ringed,metal_,cover),frame);
      road*=1.-.45*stripe(rad-.388,.006,soft)*min(1.,.01/soft);
      tar=max(tar,cover*.3);off*=1.-frame;
      vec2 flank=(abs(f.x)>abs(f.y)?vec2(sign(f.x),0.):vec2(0.,sign(f.y)))*spin;
      vec2 bevel=(ahead*flank.x+aside*flank.y)*stripe(box_-.29,.06,soft/.064)*step(rad,.262)*fine;
      ripple+=bevel*.7+out_*(.5*stripe(rad-.298,.008,soft)-.5*stripe(rad-.276,.008,soft)-.45*stripe(rad-.39,.012,soft))*(1.-smoothstep(9.,30.,d));
    }
  }
  road*=1.-max(.436*wet,.52*dank);
  vec3 stone=vec3(0.);
  if(off>0.||wet>0.)stone=textureGrad(earthN,ground*.51,gx*.51,gy*.51).xyz*2.-1.;
`
