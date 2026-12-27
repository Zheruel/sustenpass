/** Cut rock (3 and its loose blocks, 8) and snow (4). Used inside the shader
 * for everything built beside the road. */
export const cutShader=`
  if(style==3.||style==8.){
    // Grain lies flat on the side of the block it belongs to, so it never runs.
    vec3 e=(cameraPosition-vP)/away,facet=normalize(cross(dFdx(vP),dFdy(vP))),w=abs(facet);if(dot(facet,e)<0.)facet=-facet;
    n=normalize(vN);if(dot(n,facet)<0.)n=-n;normal=n;
    // Continuous projections keep the grain intact where the survey
    // turns a corner. Use the same weights for albedo and surface relief.
    w=pow(abs(n),vec3(4.));w/=dot(w,vec3(1.));
    vec2 f=vec2(dot(vP.xz,vec2(.71,.69)),vP.y+.17*vP.x),q;
    vec3 m,k,T=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-4)),B=cross(n,T);float fine=1.-smoothstep(10.,32.,d),tall=vC.y;
    vec3 p0=vP*.47;
    vec3 scan=texture2D(rock,p0.zy).rgb*w.x+texture2D(rock,p0.xz).rgb*w.y+texture2D(rock,p0.xy).rgb*w.z;
    vec2 sx=texture2D(rockN,p0.zy).rg*2.-1.,sy=texture2D(rockN,p0.xz).rg*2.-1.,sz=texture2D(rockN,p0.xy).rg*2.-1.;
    vec3 relief_=vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz,0.)*w.z;
    float value=dot(scan,vec3(.31,.52,.17))*1.24,speck=.5;
    vec2 g=vec2(dot(relief_,T),dot(relief_,B));
    if(fine>.01){
      vec2 f2=mat2(.8,-.6,.6,.8)*vec2(vP.x-vP.z*.78,vP.y+.13*vP.z)*1.9;
      speck=texture2D(rock,f2).g;value*=mix(1.,.45+1.75*speck,fine*.8);
      g+=1.2*fine*(texture2D(rockN,f2).rg*2.-1.);
    }
    if(style==3.){
      // One map of joints and blocks (tools/crag.py) shapes the mesh and draws
      // the surface: an edge in the light is an edge of the block. The grain
      // frays the lines of the map, which are a centimetre wide.
      vec2 gx=dFdx(vUV),gy=dFdy(vUV),p=vUV+g.xy*fine*vec2(.00045,.0009);
      m=textureGrad(crag,p,gx,gy).rgb;k=textureGrad(cragT,p,gx,gy).rgb;
      // Trace a short ray into the measured joint mask. The deep, dark
      // split shifts behind its lip when seen obliquely from the road.
      if(fine>.01){
        float depth=1.-m.b;
        vec2 shift=vec2(dot(e,T),-dot(e,B))*vec2(.0021,.0042)*fine/max(.38,dot(n,e));
        vec2 at=p-shift*depth;
        vec3 behind=textureGrad(crag,at,gx,gy).rgb;
        float keep=smoothstep(.06,.64,depth);
        m=mix(m,behind,keep);
        k=mix(k,textureGrad(cragT,at,gx,gy).rgb,keep);
        float high=textureGrad(crag,at+vec2(dot(sun,T),-dot(sun,B))*vec2(.004,.008),gx,gy).b;
        value*=1.-.24*fine*keep*smoothstep(.08,.49,high-m.b);
      }
      vec2 o=(m.xy*2.-1.)*.20;normal=normalize(T*o.x+B*o.y+n*sqrt(max(.05,1.-dot(o,o))));
      q=p*vec2(24.,-12.);
    }else{
      n=normalize(mix(n,facet,.84));normal=n;tall=.3;q=f;
      m=vec3(.5,.5,vC.y);k=vec3(.27+.28*vC.x,.14,.5);
    }
    normal=normalize(normal+.5*(T*g.x+B*g.y));
    float big=nz(q*vec2(.13,.09)),mid=nz(q*vec2(.7,.5));
    base=mix(vec3(.30,.303,.307),vec3(.665,.662,.65),clamp(.11+value*.44+k.r*.30+(big-.5)*.26,0.,1.));
    base*=mix(vec3(1.),mix(vec3(.93,1.,1.05),vec3(1.09,1.,.88),nz(q*vec2(.31,.23)+7.)),.75);
    // The rock breaks into upright slabs along its layers, those into
    // splinters. Every face lies at its own tilt; a joint is a dark line, and
    // who stands further out throws a shadow on the neighbour.
    float broken_=0.,torn_=mix(.18,1.,smoothstep(.36,.64,nz(q*vec2(1.9,1.3)+4.)));
    if(d<300.){
      vec3 along_=normalize(cross(bedding,vec3(0.,1.,0.)));
      mat3 beds=mat3(along_,cross(along_,bedding),bedding);
      vec3 ragged=vP+(nz(q*4.3+1.7)-.5)*vec3(.022,.012,.030)+(vec3(mid,big,nz(q.yx*.8+3.))-.5)*vec3(.13,.10,.12),id,over;
      float pixel_=d*.0011,rim,rise,clean,slope=max(.12,dot(sun,n));vec3 beam=sun-n*dot(sun,n);
      for(int i=0;i<2;i++){
        float keep=i==0?1.-smoothstep(140.,300.,d):1.-smoothstep(24.,80.,d);
        if(keep<.01)break;
        slabs(ragged,beds,i==0?vec3(1.5,2.3,.88):vec3(.58,.86,.36),n,id,over,rim,rise,clean);
        float high=i==0?.30:.10,wide=(i==0?.020:.008)*(.4+1.2*id.y);
        float strong=mix(.10,1.,smoothstep(.35,.9,clean))*(rise>0.?1.:.38);
        float joint=strong*(1.-smoothstep(wide*.3,wide+pixel_,rim))*min(1.,(wide+.3*pixel_)/(wide*.65+.5*pixel_))*torn_;
        float dark_=step(.0,rise)*smoothstep(-.012-pixel_,.012+pixel_,rise*high*dot(beam,over)/slope-rim);
        float worn=1.-smoothstep(0.,(i==0?.05:.018)+pixel_,rim);
        vec3 tilt=(id-.5)*(i==0?.86:.66);
        normal=normalize(normal+keep*(T*tilt.y+B*tilt.z+over*worn*strong*(rise<0.?1.1:-.30)));
        open_*=1.-.86*keep*dark_;
        base*=1.+keep*((i==0?.22:.18)*(id.z-.5)-joint*(i==0?.46:.26)-.16*strong*worn*step(0.,rise)+.22*strong*worn*step(rise,0.));
        if(i==0)base=mix(base,base*vec3(1.17,.94,.76),keep*smoothstep(.74,.9,id.y)*smoothstep(.3,.7,mid));
        broken_=max(broken_,keep*joint);
      }
    }
    base=mix(base,base*vec3(1.17,.92,.70),smoothstep(.3,.86,k.g+.3*(big-.5))*.7);
    // Rain keeps to the hollows and leaves dark streaks below them.
    float streak=nz(vec2(q.x*2.1+.5*k.b,q.y*.16))*.85+big*.4;
    float stain=smoothstep(.66,.95,streak+.22*(.5-k.b));
    // Ferrous seams cross the pale feldspar. Wet fissures darken in the
    // same direction as the water draining off the upper shelves.
    float vein=abs(nz(q*vec2(.54,1.48)+.22*mid)+.09*(speck-.5)-.49);
    float quartz=(1.-smoothstep(.004,.039,vein))*smoothstep(.35,.76,big);
    base+=quartz*vec3(.126,.116,.099)*(1.-smoothstep(20.,88.,d));
    // A hard, undercut seam and a pale chipped lip where each layer of the
    // schist comes out of the face, at the dip the survey gives the pass.
    // Filter at the projected width of a single pixel.
    float fold=dot(vP,bedding)*.6+.53*big+.16*mid+.039*speck;
    float band=fract(fold)-.5,width_=max(.004,fwidth(fold));
    float crack=(1.-smoothstep(.0,.032+width_,abs(band)))*.032/(.032+width_);
    float lip=(1.-smoothstep(.0,.038+width_,abs(band-.058)))*.038/(.038+width_);
    float breakage=smoothstep(.62,.92,streak+.25*mid)*smoothstep(.42,.66,nz(vec2(fold*.31,dot(vP.xz,vec2(.36,-.29)))))*(1.-smoothstep(42.,130.,d));
    base*=1.-.46*stain+breakage*(.15*lip-.47*crack);
    normal=normalize(normal+vec3(0.,(.42*lip-.57*crack)*breakage,0.));
    // Lichen in round patches on faces that see the sky, moss where it is damp.
    float spots=nz(q*4.7),spot=spots*.6+speck*.25+.3*(value-.4)+.35*(mid-.5);
    base=mix(base,vec3(.62,.64,.47)*(.6+.9*value),smoothstep(.6,.72,spot+.35*normal.y)*smoothstep(.75,.95,m.b)*(1.-stain)*.45);
    base=mix(base,vec3(.25,.255,.25),smoothstep(.6,.85,(1.-spots)*.6+speck*.4+.3*(big-.5))*.34);
    float seep=.4*smoothstep(.8,1.,big*.75+.45*stain*(.5+mid));
    float low=smoothstep(1980.,1500.,vP.y),moss=smoothstep(.55,.95,normal.y+.55*(1.-m.b)+.35*seep+.7*(mid-.5))*low;
    base=mix(base,vec3(.175,.205,.115)*(.55+1.3*value),moss*.68);
    // Iron follows drainage seams. Ochre crusts prefer sheltered ledges.
    float oxideSeam=nz(vP.xz*vec2(4.2,3.8)+vP.y*.18+mid*.49);
    float oxide=smoothstep(.57,.84,oxideSeam+.17*stain)*smoothstep(.27,.75,streak);
    float crust=smoothstep(.61,.76,spot+.24*(mid-.37)+.15*normal.y)*(1.-seep);
    base*=mix(vec3(1.),vec3(1.08,.95,.84),oxide*.6);
    base=mix(base,vec3(.52,.515,.40)*(.57+.69*value),crust*.2);
    // Turf hangs over the edge and sits on every ledge that holds some earth.
    vec3 leafy=texture(soil,vec3(vP.xz*.6+vP.y*vec2(.24,-.32),0.)).rgb;float leaf=dot(leafy,vec3(.31,.52,.17))/max(.05,dot(textureLod(soil,vec3(.5,.5,0.),10.).rgb,vec3(.31,.52,.17)));
    float ledge=smoothstep(.55,.72,normal.y+.35*(mid-.5)+.3*(big-.5))*smoothstep(.46,.64,big+.25*(leaf-1.));
    float turf=step(style,3.5)*max(smoothstep(.42,.60,n.y+.55*(mid-.5)+.22*(leaf-1.)+.1*(value-.4)),ledge*.6)*mix(.75,1.,low);
    // Over the shoulder everything is meadow again.
    if(style==3.)turf=max(turf,max(smoothstep(.62,.8,n.y+.3*(mid-.5)),smoothstep(1.02,1.5,vC.x+.5*(mid-.5)))*.97);
    // The survey normals roll across the lip. The actual rock underneath
    // must be flat enough to collect soil, even on the last row of the mesh.
    turf*=smoothstep(.19,.62,facet.y+.16*(mid-.5)+.19*(leaf-1.));
    base*=clamp(.98+.95*(value-.44)+.16*(mid-.5),.64,1.32);
    base*=mix(vec3(1.),vec3(.88,.96,1.05),smoothstep(1650.,2110.,vP.y));
    leaf*=.35+.8*nz(vP.xz*3.1+vP.y*2.3)+.5*nz(vP.xz*8.7+vP.y*7.1);
    base=mix(base,mix(vec3(.19,.235,.115),vec3(.235,.245,.14),big)*(.30+.72*leaf),turf);
    float rootBand=turf*(1.-turf)*4.*low;
    base=mix(base,leafy*vec3(.61,.64,.44),.29*rootBand);
    ao*=mix(.72+.28*m.b,1.,turf*.7);base*=.66+.34*ao;
    soak=seep*(.6+.4*smoothstep(1300.,1900.,vP.y))*(1.-turf);
    base*=1.-.35*soak;normal=normalize(mix(normal,n,soak*.35+turf*.5));
    // Fresh gneiss is grey. Rust and patina tint it, they never dye it.
    base=mix(base,vec3(dot(base,vec3(.31,.52,.17)))*vec3(.985,1.,1.012),.62*(1.-turf)*(1.-.6*moss));
    if(style==8.)base*=vC.x*(.72+.28*vC.y);
    foliation(vP,d,(1.-turf)*.62,base,normal);
    // Grit and spray along the foot.
    float foot=1.-smoothstep(.05,1.1,tall+.5*(mid-.5));
    base=mix(base,base*vec3(.8,.77,.73),foot*.94);
  }else if(style==4.){
    vec2 p=vec2(vUV.x,vP.y),q=vec2(vP.x+.36*vP.z,vP.y+.067*vP.x);
    vec3 f=texture2D(rockN,p*.61+q*.219).rgb*2.-1.,f2=texture2D(rockN,vec2(p.x*.13,p.y*.29)).rgb*2.-1.;
    float coarse=texture2D(earth,q*.893).g,grit=nz(p*3.1+q*1.6),crust=nz(p*vec2(23.,17.)+q*.51);
    float tall=vUV.y;
    // A winter in layers: storms are thick and white, thaws thin and glassy.
    float bent=p.y+.16*nz(vec2(p.x*.11,2.))+.06*nz(vec2(p.x*.7,5.))+.018*grit;
    float storm=nz(vec2(bent*3.1,p.x*.018)),thaw=smoothstep(.035,.0,abs(fract(bent*1.63+.35*storm)-.5)-.012)*(1.-smoothstep(18.,70.,d));
    float face=1.-smoothstep(.8,.97,tall);
    float dirt=smoothstep(.62,.86,nz(vec2(p.x*.19,bent*2.3))*.6+storm*.5+.12*(coarse-.5));
    float drip=smoothstep(.55,.85,nz(vec2(p.x*2.3,p.y*.22)))*face;
    float grime=1.-smoothstep(.02,.3,tall+.16*(grit-.5)+.1*(nz(vec2(p.x*.4,1.))-.5));
    normal=normalize(n+vec3(-n.z*f.x,f.y,n.x*f.x)*(.3+.3*grime)+vec3(-n.z*f2.x,f2.y,n.x*f2.x)*.62+vec3(0.,(crust-.5)*.2-thaw*.16,0.));
    base=mix(vec3(.90,.925,.955),vec3(.8,.87,.94),face*(.35+.65*storm))*(.9+.1*crust+.08*(coarse-.5));
    base=mix(base,vec3(.7,.82,.9),thaw*.55);
    base=mix(base,vec3(.6,.555,.485)*(.62+.6*coarse),clamp(grime*(.62+.5*grit)+dirt*face*.4,0.,.92));
    base=mix(base,base*vec3(.86,.93,.98),drip*.5);soak=grime*.5+drip*.45*face;
    ao*=.55+.45*smoothstep(-.01,.12,tall);
    if(tall>1.5){float core=abs(dot(normalize(vN),normalize(cameraPosition-vP)));normal=n;ao=1.;base=mix(vec3(.86,.92,.96),vec3(.42,.52,.58),core*.8)*(.86+.2*nz(vP.xy*vec2(9.,5.)));soak=1.6;}
  }`
