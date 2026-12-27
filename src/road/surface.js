import {treadLayers} from './tread.js'

/** Parts of the pavement's pixel shader (roadway.js). All run inside its one
 * main(), in this order, so they share variables. */

// What the wearing course itself looks like close by: the aggregate, its
// relief and its grain.
export const surfaceSample=`
  float macro=nz(ground*.216)*.58+nz(ground*.064)*.42;
  vec3 n=normalize(vN);
  // Each run of paving has its own mix: fine new mat, open old stone, or
  // chips in worn binder. The joints are the ones the works draw.
  float paved=(s+21.*sin(s*.0101)+12.*sin(s*.0223)+.21*l+1.12*macro+step(.0,l)*.51)/83.;
  float mix0=noise(vec2(floor(paved),51.)),mix1=noise(vec2(floor(paved)-1.,51.));
  float kind=mix0<.46?1.:mix0<.7?2.:0.,older=mix1<.46?1.:mix1<.7?2.:0.;
  float tile=kind==1.?1.5:1.25,relief=kind==1.?.005:kind==2.?.0038:.003;
  // The four road layers sit at the end of the soil array (tread.js).
  float courses=float(textureSize(soil,0).z-4);
  mat2 lay=mat2(.838,.546,-.546,.838);
  vec2 coord=lay*ground/tile;
  vec2 across=dFdx(ground),down=dFdy(ground);
  vec2 cu=lay*across/tile,cv=lay*down/tile;
  float lod=log2(max(1.,1024.*max(min(length(cu),length(cv)),.25*max(length(cu),length(cv)))));
  // Close by, walk the sightline down between the stones, then look from
  // where it landed toward the sun to find what shades it.
  float reach=(1.-smoothstep(5.,11.,d))*(1.-smoothstep(1.5,3.,lod));
  float stoneShade=1.;
  if(reach>0.){
    float layer=courses+kind,depth=relief*reach/tile;
    vec2 drift=lay*eye.xz*(depth/max(.22,dot(eye,n)));
    int steps=int(mix(9.,3.,smoothstep(.1,.75,dot(eye,n))));
    float dz=1./float(steps),z=0.,back=0.;
    vec2 from=coord+drift*.45;
    float gap=1.-textureLod(soil,vec3(from,layer),lod).g,last=gap;
    for(int i=0;i<9;i++){
      if(i>=steps||gap<=0.)break;
      back=z;last=gap;z+=dz;
      gap=1.-textureLod(soil,vec3(from-drift*z,layer),lod).g-z;
    }
    z=mix(back,z,clamp(last/max(1e-4,last-gap),0.,1.));
    coord=from-drift*z;
    if(sun.y>.02&&dot(sun,n)>0.){
      float high=1.-z;
      vec2 climb=lay*sun.xz*(depth/max(.14,dot(sun,n)));
      float block=0.;
      for(int i=1;i<5;i++){
        float rise=z*(float(i)-.45)*.25;
        block=max(block,(textureLod(soil,vec3(coord+climb*rise,layer),lod).g-high-rise)*(1.15-float(i)*.15));
      }
      stoneShade=1.-.7*smoothstep(.01,.22,block)*reach;
    }
  }
  vec4 grit=textureGrad(soil,vec3(coord,courses+kind),cu,cv);
  vec2 bump=(grit.ba*2.-1.)*lay;
  // Two metres of one course running into the next.
  float change=smoothstep(0.,.024,fract(paved));
  if(change<1.&&older!=kind){
    float was=older==1.?1.5:1.25;
    vec4 under=textureGrad(soil,vec3(lay*ground/was,courses+older),lay*across/was,lay*down/was);
    float take=clamp((change-.5)*3.+(grit.g-under.g)+.5,0.,1.);
    grit=mix(under,grit,take);bump=mix((under.ba*2.-1.)*lay,bump,take);
  }
  // Within a metre or two the grain of the stones themselves: the fine course
  // again at a fraction of its size.
  float speck=1.-smoothstep(.4,1.4,lod+d*.25);
  if(speck>0.){
    vec4 mote=textureGrad(soil,vec3(coord*4.7,courses),cu*4.7,cv*4.7);
    grit.r+=(mote.r-.232)*.55*speck;
    bump+=(mote.ba*2.-1.)*lay*.45*speck;
  }
  // Pits hold dirt and see less sky.
  float cavity=mix(1.,.86+.24*smoothstep(.1,.8,grit.g),1.-smoothstep(9.,30.,d));
  // Half-resolved stones would crawl as the camera moves: they fade first.
  float settle=1.-.28*smoothstep(-.5,2.,lod);
  vec3 tex=vec3(.232+(grit.r*cavity-.232)*.74*settle);
  vec3 a=vec3(bump,sqrt(max(.1,1.-dot(bump,bump))));
  // Close by the photo of old asphalt lies at its true size; the same photo
  // enlarged only gives the mottling, so its stones are blurred away there.
  float closeG=1.-smoothstep(9.,42.,d);
  vec3 b=texture2D(cracks,vec2(l*.135,s*.102),2.6*closeG).rgb;
  vec3 c=texture2D(cracks,mat2(.072,.062,-.062,.072)*ground,2.6*closeG).rgb;
  float chip=0.;if(closeG>0.)chip=(texture2D(cracks,vec2(l+3.4*nz(vec2(s*.021,51.)),s)*.53).g-.345)*closeG;
  float grain=tex.g+max(chip,-.06)*.4;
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
  // Clumps of stone and the waves of the course stay visible after the
  // stones themselves fall below a pixel.
  mat2 skew=mat2(.737,-.676,.676,.737);
  vec4 broad=texture(soil,vec3(skew*ground/6.1,courses+3.));
  vec2 slope=(broad.ba*2.-1.)*skew;
  float grains=(broad.r-.232)*.36+(grit.g-.5)*.014*(1.-smoothstep(8.,26.,d));
`
// How the finished surface takes the light.
export const surfaceLight=`
  // Scanned stones and waves, flattened where wheels or bitumen smooth them.
  vec2 rough=a.xy*.62+slope*.22;
  rough*=(1.-.27*dark)*(1.-.8*max(tar,melt))*(1.-.35*fresh);
  vec3 N=normalize(n+vec3(rough.x,0.,rough.y)+vec3(ripple.x,0.,ripple.y)*.5+vec3(stone.x,0.,stone.y)*off*.54);
  float vis=shadeFor(vP,n,fieldD.g);
  float span=distance(vP.xz,carPos.xz);
  float lowSun=1.-smoothstep(.27,.53,sun.y);
  if(d<112.&&vC.y<.01&&fieldD.g>.3){
    float awayFromCar=smoothstep(3.,7.,span);
    vis=mix(vis,dapple(vP,vis),.51*awayFromCar*fieldD.g);
  }
  vis*=mix(stoneShade,1.,max(max(stripeVal,yellow)*.65,max(tar,off)));
  float tunnel=vC.y;
  vec3 color=lit(road,N,vis,fieldD.b);
  color=mix(color,vec3(dot(color,vec3(.26,.64,.1)))*vec3(.996,1.,1.014),.84*(1.-yellow));
  if(d<120.&&tunnel<.1){
    float nearLight=(1.-smoothstep(74.,120.,d))*(1.-.77*vis);
    color+=skyLight(road)*lowSun*.127*nearLight*(1.-vis)*smoothstep(1.45,2.7,span);
  }
  // Glass spheres in traffic paint give a small, view-dependent
  // backscatter peak against the sun. Keep it band-limited.
  float beads=pow(max(0.,dot(eye,sun)),19.)*max(stripeVal,yellow);
  color+=vis*sunTone()*beads*(.12+.32*chips);
  float grazing=pow(1.-abs(dot(eye,n)),5.);
  float polish=.64+.27*dark+.24*rubber-.24*aged+.46*track;
  color+=skyLight(vec3(.087,.099,.117))*grazing*(.29+vis*.71)*polish;
  // One microfacet glint of the sun: polished tops and bitumen are smoother,
  // and stones too small to see widen the highlight instead of sparkling.
  float gloss=.69-.21*polishBand-.3*tar-.05*binder+.05*aged-1.1*(tex.g-.232);
  float a2=clamp(gloss,.3,.95);a2*=a2;a2*=a2;
  a2=min(1.,a2+.32*smoothstep(-.5,3.,lod));
  vec3 H=normalize(eye+sun);
  float nl=max(0.,dot(N,sun)),nv=max(.06,dot(N,eye)),nh=max(0.,dot(N,H));
  float lobe=nh*nh*(a2-1.)+1.;
  float vism=.5/max(.02,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  float fresnel=.04+.96*pow(1.-max(0.,dot(eye,H)),5.);
  float glint=a2/(3.14159*lobe*lobe)*vism*fresnel*nl;
  color+=sunLight(vec3(1.,.952,.873))*vis*min(glint,.9)*(1.15+.2*tar)*(1.-off);
  color+=tar*grazing*skyLight(vec3(.039,.042,.049))*(.48+.52*vis);
  if(wet>0.){
    vec3 reflection=reflect(-eye,normalize(mix(n,N,.093-.058*shine+.16*melt)));
    float poolMask=max(shine*smoothstep(.706,.819,puddle+.067*(macro-.5)),max(melt*.75,dank*(.42+.4*smoothstep(.42,.6,puddle))));
    vec3 sky=skyTint*mix(vec3(.175,.192,.208),vec3(.512,.605,.713),smoothstep(.043,.393,reflection.y+.086*stone.x));
    vec3 glimmer=mix(sky,skyColour(reflection),poolMask*.49);
    color+=wet*(.095+.255*grazing+.221*poolMask)*glimmer*(.47+.461*vis)*(.82+.21*stone.y);
    color+=sunTint*wet*pow(max(0.,dot(reflection,sun)),63.+123.*poolMask)*vis*(.19+.44*poolMask);
  }
  if(tunnel>0.){
    vec3 under=road*vec3(.18,.182,.208);
    float beam=lamp(vP);
    float spill=pool(s,l);
    under+=road*(beam*vec3(.637,.754,.933)+spill*vec3(.432,.423,.412));
    under+=vec3(.103,.101,.098)*spill*spill*grazing;
    under+=vec3(.269,.383,.592)*road*entrance(s);
    color=mix(color,mix(under,vec3(dot(under,vec3(.28,.62,.1)))*vec3(1.015,1.,.984),.85),tunnel);
  }
  float hot=vis*(1.-tunnel)*(1.-off)*(1.-wet)*smoothstep(.26,.55,sun.y);
  hot*=mix(.77,1.19,binder)*smoothstep(24.,54.,d)*(1.-smoothstep(130.,240.,d))*mix(1.,.55,smoothstep(1560.,2100.,vP.y));
  // Where the eye only just skims the hot road, the light bends up again and
  // the road shows what stands above it. Alpha says how flat the look is.
  hot=min(hot,.98);
  float skim=dot(eye,normalize(vN))*70.;
  float mirage=vis*(1.-tunnel)*(1.-off)*(1.-wet)*smoothstep(.26,.55,sun.y);
  if(mirage>.6&&skim>.02&&skim<1.)hot=2.-skim;
`
/** Textures and uniforms of the surface. */
export function treadUniforms(stage){treadLayers(stage);return {}}
