/** Cut rock (3 and its loose blocks, 8) and snow (4). Used inside the shader
 * for everything built beside the road. */
export const cutShader=`
  if(style==3.||style==8.){
    // Grain lies flat on the side of the block it belongs to, so it never runs.
    vec3 e=(cameraPosition-vP)/d,facet=normalize(cross(dFdx(vP),dFdy(vP))),w=abs(facet);if(dot(facet,e)<0.)facet=-facet;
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
        value*=1.-.39*fine*keep*smoothstep(.08,.49,high-m.b);
      }
      vec2 o=(m.xy*2.-1.)*1.06;normal=normalize(T*o.x+B*o.y+n*sqrt(max(.05,1.-dot(o,o))));
      q=p*vec2(24.,-12.);
    }else{
      n=normalize(mix(n,facet,.84));normal=n;tall=.3;q=f;
      m=vec3(.5,.5,vC.y);k=vec3(.27+.28*vC.x,.14,.5);
    }
    normal=normalize(normal+.5*(T*g.x+B*g.y));
    float big=nz(q*vec2(.13,.09)),mid=nz(q*vec2(.7,.5));
    base=mix(vec3(.17,.172,.176),vec3(.80,.785,.75),clamp(-.02+value*.5+k.r*.62+(big-.5)*.26,0.,1.));
    base*=mix(vec3(1.),mix(vec3(.93,1.,1.05),vec3(1.09,1.,.88),nz(q*vec2(.31,.23)+7.)),.75);
    base=mix(base,base*vec3(1.24,.86,.5),smoothstep(.3,.86,k.g+.3*(big-.5))*.8);
    // Rain keeps to the hollows and leaves dark streaks below them.
    float streak=nz(vec2(q.x*2.1+.5*k.b,q.y*.16))*.85+big*.4;
    float stain=smoothstep(.66,.95,streak+.22*(.5-k.b));
    // Ferrous seams cross the pale feldspar. Wet fissures darken in the
    // same direction as the water draining off the upper shelves.
    float vein=abs(nz(q*vec2(.54,1.48)+.22*mid)+.09*(speck-.5)-.49);
    float quartz=(1.-smoothstep(.004,.039,vein))*smoothstep(.35,.76,big);
    base+=quartz*vec3(.126,.116,.099)*(1.-smoothstep(20.,88.,d));
    base*=1.-.42*stain;
    // Lichen in round patches on faces that see the sky, moss where it is damp.
    float spots=nz(q*4.7),spot=spots*.6+speck*.25+.3*(value-.4)+.35*(mid-.5);
    base=mix(base,vec3(.62,.64,.47)*(.6+.9*value),smoothstep(.6,.72,spot+.35*normal.y)*smoothstep(.75,.95,m.b)*(1.-stain)*.45);
    base=mix(base,vec3(.16,.165,.16),smoothstep(.6,.85,(1.-spots)*.6+speck*.4+.3*(big-.5))*.5);
    float seep=.4*smoothstep(.8,1.,big*.75+.45*stain*(.5+mid));
    float low=smoothstep(1980.,1500.,vP.y),moss=smoothstep(.55,.95,normal.y+.55*(1.-m.b)+.35*seep+.7*(mid-.5))*low;
    base=mix(base,vec3(.175,.205,.115)*(.55+1.3*value),moss*.68);
    // Iron follows drainage seams. Ochre crusts prefer sheltered ledges.
    float oxideSeam=nz(vP.xz*vec2(4.2,3.8)+vP.y*.18+mid*.49);
    float oxide=smoothstep(.57,.84,oxideSeam+.17*stain)*smoothstep(.27,.75,streak);
    float crust=smoothstep(.61,.76,spot+.24*(mid-.37)+.15*normal.y)*(1.-seep);
    base*=mix(vec3(1.),vec3(1.13,.91,.72),oxide*.67);
    base=mix(base,vec3(.59,.538,.31)*(.57+.69*value),crust*.27);
    // Turf hangs over the edge and sits on every ledge that holds some earth.
    vec3 leafy=texture(soil,vec3(vP.xz*.6+vP.y*vec2(.24,-.32),0.)).rgb;float leaf=dot(leafy,vec3(.31,.52,.17))/max(.05,dot(textureLod(soil,vec3(.5,.5,0.),10.).rgb,vec3(.31,.52,.17)));
    float ledge=smoothstep(.55,.72,normal.y+.35*(mid-.5)+.3*(big-.5))*smoothstep(.46,.64,big+.25*(leaf-1.));
    float turf=max(smoothstep(.42,.60,n.y+.55*(mid-.5)+.22*(leaf-1.)+.1*(value-.4)),ledge*.6)*mix(.75,1.,low);
    // Over the shoulder everything is meadow again.
    turf=max(turf,max(smoothstep(.62,.8,n.y+.3*(mid-.5)),smoothstep(1.02,1.5,vC.x+.5*(mid-.5)))*.97);
    // The survey normals roll across the lip. The actual rock underneath
    // must be flat enough to collect soil, even on the last row of the mesh.
    turf*=smoothstep(.19,.62,facet.y+.16*(mid-.5)+.19*(leaf-1.));
    base*=clamp(.98+.95*(value-.44)+.16*(mid-.5),.64,1.32);
    base*=mix(vec3(1.),vec3(.88,.96,1.05),smoothstep(1650.,2110.,vP.y));
    leaf*=.35+.8*nz(vP.xz*3.1+vP.y*2.3)+.5*nz(vP.xz*8.7+vP.y*7.1);
    base=mix(base,mix(vec3(.19,.235,.115),vec3(.235,.245,.14),big)*(.30+.72*leaf),turf);
    float rootBand=turf*(1.-turf)*4.*low;
    base=mix(base,leafy*vec3(.61,.64,.44),.29*rootBand);
    ao*=mix(.27+.73*m.b,1.,turf*.7);base*=.66+.34*ao;
    soak=seep*(.6+.4*smoothstep(1300.,1900.,vP.y))*(1.-turf);
    base*=1.-.35*soak;normal=normalize(mix(normal,n,soak*.35+turf*.5));
    if(style==8.)base*=vC.x*(.72+.28*vC.y);
    foliation(vP,d,(1.-turf)*.92,base,normal);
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
