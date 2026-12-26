import * as T from 'three'

// The picture after the scene is drawn. The scene is kept as the square root
// of light. First light in the air and the darkness of corners at half size,
// then one steady picture out of the last few, then lens, eye and film.
const depthOf=`
uniform vec2 lens;
uniform sampler2D zmap;
float eyeDepth(vec2 at){return lens.x/(lens.y-texture2D(zmap,at).r);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`

// Red: sunlit air between the eye and what it sees, marched through the two
// shadow maps. Green: how closed in a point is. Blue: depth, for the blur.
const airLight=common=>common+depthOf+`
layout(location=0) out vec4 airOut;
layout(location=1) out vec4 bounceOut;
uniform sampler2D history,above,beams,bounce,raw3d;
uniform float retention,rush;
uniform mat4 previous;
uniform vec4 aboveAt;
uniform float wide;
uniform mat4 toWorld;
uniform vec3 eyeAt,eyeDir;
uniform vec2 airPixel,pixel,tanHalf;
uniform float march,turnOf;
varying vec2 vScreen;
float sunAt(vec3 p){
  vec3 q=(shadowProj*vec4(p,1.)).xyz*.5+.5;
  float b=max(abs(q.x-.5),abs(q.y-.5));
  if(b<.49&&q.z>0.&&q.z<1.)return texture(shadowMapDay,vec3(q.xy,q.z-.0004));
  vec3 r=(ridgeProj*vec4(p,1.)).xyz*.5+.5;
  b=max(abs(r.x-.5),abs(r.y-.5));
  if(b<.497&&r.z>0.&&r.z<1.)return texture(ridgeMap,vec3(r.xy,r.z-.0006));
  return 1.;
}
// Depth has no values between its texels: always ask at the middle of one.
vec2 centred(vec2 at){return (floor(at/pixel)+.5)*pixel;}
void main(){
  vec2 here=centred(vScreen+.25*pixel);
  float z=eyeDepth(here);
  vec4 far=toWorld*vec4(here*2.-1.,1.,1.);
  vec3 ray=far.xyz;
  ray/=dot(ray,eyeDir);
  float slant=length(ray);vec3 dir=ray/slant;
  float dist=z*slant;
  // Four by four offsets that the blur below averages out exactly.
  ivec2 c=ivec2(gl_FragCoord.xy)&3;
  int k=((c.x^c.y)&1)*8+((c.y&1)*4)+(((c.x^c.y)>>1)&1)*2+((c.y>>1)&1);
  float j=fract((float(k)+.5)/16.+turnOf);
  float beam=0.,lit=1.;
  // Shadows of the mountains in the air, out to where the haze ends.
  if(dist>60.){
    float far_=min(dist,14000.),sum=0.,all=0.;
    for(int i=0;i<7;i++){
      float f=(float(i)+j)/7.,t=far_*f*f;
      vec3 p=eyeAt+dir*t;
      float w=f*exp(-t*.00012-(p.y-eyeAt.y)*.0011);
      float top=landAt(p.xz).a;
      sum+=w*smoothstep(-25.,35.,p.y-top)*cloudShade(p);all+=w;
    }
    lit=sum/max(all,1e-5);
  }
  // The air inside the cabin is too little to see.
  if(march>.5&&dist>1.8){
    float reach=min(dist,150.),from=.4,last=0.;
    const int N=7;
    for(int i=0;i<N;i++){
      float f=(float(i)+j)/float(N),t=reach*f*(.30+.70*f);
      float w=reach*(.30+1.40*f)/float(N);
      vec3 p=eyeAt+dir*t;
      beam+=sunAt(p)*w*exp(-t*.0105);
    }
    float mu=dot(dir,sun),g=.68;
    float lobe=.045+.955*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.16;
    // There is less of it to shine through the higher the road climbs.
    // What the trees let through is worth more than what is open anyway.
    float share=beam/max(.01,(1.-exp(-reach*.0105))/.0105);
    beam*=mix(1.25,.72,smoothstep(.45,.95,share));
    beam*=lobe*airThick*exp(-max(0.,eyeAt.y-1150.)/1300.)*daylight(eyeAt+dir*min(reach,40.)).g;
  }
  // Horizons in two directions, turned from pixel to pixel.
  float ao=0.;
  // Keep the lane, instruments and immediate contact area at full rate.
  // During fast motion the outer field gets fewer horizon and light rays.
  vec2 ecc=(here-vec2(.5,.47))*vec2(1.13,.91);
  bool peripheral=dot(ecc,ecc)>.255-.09*rush&&z>4.5;
  int directions=peripheral?1:2;
  if(z<140.){
    vec3 P=vec3((here*2.-1.)*tanHalf*z,-z);
    vec2 px=2.*pixel;
    float zx1=eyeDepth(here+vec2(px.x,0.)),zx0=eyeDepth(here-vec2(px.x,0.));
    float zy1=eyeDepth(here+vec2(0.,px.y)),zy0=eyeDepth(here-vec2(0.,px.y));
    vec2 s=here*2.-1.,e=2.*px;
    vec3 dx=abs(zx1-z)<abs(zx0-z)?vec3((s+vec2(e.x,0.))*tanHalf*zx1,-zx1)-P:P-vec3((s-vec2(e.x,0.))*tanHalf*zx0,-zx0);
    vec3 dy=abs(zy1-z)<abs(zy0-z)?vec3((s+vec2(0.,e.y))*tanHalf*zy1,-zy1)-P:P-vec3((s-vec2(0.,e.y))*tanHalf*zy0,-zy0);
    vec3 n=normalize(cross(dx,dy));
    float radius=min(1.05,.10+z*.055);
    vec2 size=radius/(z*tanHalf)*.5;
    size=min(size,vec2(.11,.19));
    float turn=j*3.14159;
    for(int a=0;a<directions;a++){
      vec2 d=vec2(cos(turn+float(a)*1.5708),sin(turn+float(a)*1.5708));
      for(int m=0;m<3;m++){
        float r=(float(m)+.35+.6*fract(j*7.+float(a)*.5))/3.;r*=r;
        for(int q=0;q<2;q++){
          vec2 at=centred(here+d*size*max(r,.018)*(q==0?1.:-1.));
          float w=eyeDepth(at);
          vec3 v=vec3((at*2.-1.)*tanHalf*w,-w)-P;
          float l2=dot(v,v);
          // Short contacts under the wheels, posts and eaves keep their
          // weight when the wider horizon softens with distance.
          float contact=1.-smoothstep(.0025,.052,l2);
          ao+=max(0.,dot(v,n)/sqrt(l2+1e-5)-.10)*max(0.,1.-l2/(radius*radius))*(.94+.41*contact);
        }
      }
    }
    ao=1.-min(1.,ao/(6.*float(directions))*3.24);
    ao=mix(ao,1.,smoothstep(80.,140.,z));
  }else ao=1.;
  // Now the wider world. The sky over a place is what the heights around it
  // leave open: trees, walls, houses and rock, seen from straight above. And
  // what the sun has lit nearby shines on what it has not.
  vec3 glow=vec3(0.);
  if(wide>.5&&z<140.){
    vec3 at=eyeAt+dir*dist,nw=normalize(cross(dFdx(at),dFdy(at)));if(dot(nw,dir)>0.)nw=-nw;
    vec2 g=(at.xz-aboveAt.xy)*aboveAt.w;float rim=max(abs(g.x),abs(g.y));
    if(rim<.49&&shade<.9){
      float lost=0.,all=0.;
      for(int i=0;i<3;i++){
        float a=(float(i)+j)*2.09440;vec2 d=vec2(cos(a),sin(a));
        float h1=textureLod(above,.5+g+d*2.6*aboveAt.w,1.5).r+aboveAt.z-at.y,h2=textureLod(above,.5+g+d*8.5*aboveAt.w,3.4).r+aboveAt.z-at.y;
        float e=max(max(h1,0.)/2.6,max(h2,0.)/8.5),w=.25+sat(dot(nw,vec3(d.x*.8,.6,d.y*.8)));
        lost+=w*e*e/(1.+e*e);all+=w;
      }
      // Under leaves or a roof only part of the sky comes from the sides.
      float over=smoothstep(1.2,3.5,textureLod(above,.5+g,2.).r+aboveAt.z-at.y);
      float open=1.06-.70*lost/all;open=mix(open,min(open,.70),over);
      ao*=mix(1.,open,(1.-smoothstep(.40,.49,rim))*(1.-shade)*(1.-smoothstep(90.,140.,z)));
    }
    vec4 q=previous*vec4(here*2.-1.,texture2D(zmap,here).r*2.-1.,1.);
    vec2 go=.5+.5*q.xy/max(q.w,.001)-here;
    vec3 P=vec3((here*2.-1.)*tanHalf*z,-z),n=normalize(cross(dFdx(P),dFdy(P)));if(dot(n,P)>0.)n=-n;
    float radius=min(5.,1.2+z*.22);vec2 size=min(radius/(z*tanHalf)*.5,vec2(.22,.34));
    // The filtered light targets still contain the last frame. Only
    // reuse a reprojected patch on the same surface. Never reuse the car.
    vec2 past=here+go;
    float reuse=0.;
    vec3 carried=vec3(0.);
    if(retention>0.&&z>6.&&q.w>.0&&all(lessThan(abs(past-.5),vec2(.49)))&&distance(at,carPos)>3.){
     vec4 former=textureLod(beams,past,0.);
     float error=abs(former.b-log2(q.w*z));
     reuse=.68*(1.-smoothstep(.007,.037,error))*(1.-smoothstep(.024,.095,length(go)));
     carried=textureLod(bounce,past,0.).rgb;
     ao=mix(ao,clamp(former.g,ao-.11,ao+.11),reuse*.74);
    }
    int rays=peripheral?1:(reuse>.33?2:4);
    for(int m=0;m<rays;m++){
      float f=(float(m)+j)/float(rays),a=float(m)*2.39996+j*6.2832;
      vec2 uv=here+vec2(cos(a),sin(a))*size*(.06+.94*f*f);
      if(any(greaterThan(abs(uv-.5),vec2(.497))))continue;
      uv=centred(uv);float w=eyeDepth(uv);
      vec3 v=vec3((uv*2.-1.)*tanHalf*w,-w)-P;float l=length(v)+.05;
      // Camera cuts invalidate the light source as well as the filtered
      // bounce. The cockpit moves with the eye, so world motion would
      // pull sunlit scenery over the wheel. Gather local light directly.
      vec2 oldUV=uv+go;
      bool localLight=retention<=0.||z<2.5||q.w<=0.||any(greaterThan(abs(oldUV-.5),vec2(.5)));
      vec3 c=min(localLight?textureLod(raw3d,uv,0.).rgb:textureLod(history,oldUV,0.).rgb,vec3(1.6));
      // Only what is near, in front of the surface, and really lit.
      glow+=c*c*smoothstep(-.02,.35,dot(v,n)/l)*max(0.,1.-l/(radius*1.8))*smoothstep(.10,.55,dot(c,vec3(.3,.6,.1)));
    }
    glow*=(1.-smoothstep(90.,140.,z))/float(rays);
    glow=mix(glow,min(carried,glow+.065),reuse);
    if(any(isnan(glow)))glow=vec3(0.);
  }
  airOut=vec4(1.-exp(-beam*.0044),ao,log2(z),lit);
  bounceOut=vec4(glow,1.);
}`
const smoothAir=`
layout(location=0) out vec4 airOut;
layout(location=1) out vec4 bounceOut;
uniform sampler2D raw,rawBounce;
uniform vec2 airPixel;
varying vec2 vScreen;
void main(){
  vec4 mid=texture2D(raw,vScreen);
  vec4 sum=vec4(0.);vec3 glow=vec3(0.);
  for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){
    vec4 s=texture2D(raw,vScreen+vec2(x,y)*airPixel);
    float w=max(.0005,1.-abs(s.b-mid.b)*9.);
    sum+=vec4(s.rga,1.)*w;glow+=texture2D(rawBounce,vScreen+vec2(x,y)*airPixel).rgb*w;
  }
  airOut=vec4(sum.rg/sum.a,mid.b,sum.b/sum.a);bounceOut=vec4(glow/sum.a,1.);
}`

// The picture gets its air before it is steadied, so nothing in it can crawl.
const compose=common=>common+depthOf+`
uniform sampler2D raw3d,beams,bounce;
uniform mat4 toWorld;
uniform vec3 eyeAt,eyeDir,airShaft;
uniform float bounceGain;
uniform vec2 airPixel;
varying vec2 vScreen;
// Half-size values that belong to the same surface as this pixel.
vec3 shine;
vec4 half_(vec2 at,float z){
  vec2 cell=(floor(at/airPixel-.5)+.5)*airPixel;
  vec4 sum=vec4(0.);float total=0.,l=log2(z);shine=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 q=cell+airPixel*vec2(i&1,i>>1),f=1.-abs(at-q)/airPixel;
    vec4 s=texture2D(beams,q);
    float w=(f.x*f.y+.01)/(.03+abs(s.b-l));sum+=s*w;shine+=texture2D(bounce,q).rgb*w;total+=w;
  }
  shine/=total;return sum/total;
}
void main(){
  vec4 raw_=texture2D(raw3d,vScreen);vec3 c=raw_.rgb;
  // Bound tiny highlights, and never let an invalid number into the picture.
  c=any(isnan(c))||any(isinf(c))?vec3(.21):clamp(c,0.,7.);
  float depth=texture2D(zmap,vScreen).r,z=lens.x/(lens.y-depth);
  vec4 b=half_(vScreen,z);
  vec3 L=c*c;
  vec4 far=toWorld*vec4(vScreen*2.-1.,1.,1.);
  vec3 ray=far.xyz;ray/=dot(ray,eyeDir);
  float slant=length(ray);vec3 dir=ray/slant;
  if(depth<1.){
    // Corners lose the light of the sky, not that of the sun, and what is
    // left has been thrown back by coloured walls.
    float open=mix(b.g,1.,.75*smoothstep(.30,1.6,dot(L,vec3(.3,.6,.1))));
    open*=open;vec3 tone=c/max(.05,max(c.r,max(c.g,c.b)));
    L*=mix(vec3(open),vec3(1.),tone*tone*.34*(1.-open));
    // What comes from sunlit neighbours, taken up with this surface's colour.
    float bright_=dot(L,vec3(.3,.6,.1))/exposure;
    L+=shine*tone*tone*mix(.16,.42,smoothstep(.0,.16,bright_))*(1.-smoothstep(.25,.8,bright_))*bounceGain;
    float dist=z*slant;
    // A wood or a slope far away is full of shadows that are smaller than a
    // pixel. No texture has them: what is dark gets darker and loses its
    // green, snow and pale rock keep their light.
    float away=smoothstep(250.,2600.,dist)*(1.-shade);
    if(away>0.){
      float y=dot(L,vec3(.26,.64,.10))/max(.05,exposure);
      float deep=1.-smoothstep(.10,.38,y);
      L=mix(L,vec3(y)*vec3(.90,1.03,1.03)*exposure,away*.22*deep);
      L*=1.-away*.27*deep;
      float layer=smoothstep(680.,5200.,dist)*exp(-max(0.,dir.y*dist)/1230.);
      L+=vec3(.014,.025,.048)*layer*deep*exposure;
    }
    // Let the veil grow continuously from the windscreen. A hard cut
    // draws a dark arc on nearby pavement when the car enters cloud.
    if(dist>1.3)L=mix(L,throughAir(L/exposure,eyeAt,dir,dist,b.a,1.-shade*.9)*exposure,smoothstep(1.3,7.,dist));
  }else if(airLayer.y+airLayer.w>0.)L=skyBehind(L/exposure,eyeAt,dir,1.-shade)*exposure;
  L+=airShaft*airShaft*b.r;
  L=sqrt(clamp(L,0.,49.));
  // The road shader marks hot, sunlit asphalt above alpha one. The
  // thermal displacement is applied after reconstruction, never to history.
  gl_FragColor=vec4(any(isnan(L))?vec3(.21):L,sat(raw_.a-1.));
}`

// Reproject the landscape, the car and every other car, each by its own
// movement. Clip old colour to the statistics of its new neighbours.
const integrate=depthOf+`
layout(location=0) out vec4 picture;
layout(location=1) out vec4 motion;
uniform sampler2D hdr,history,corners,oldMotion,raw3d;
uniform mat4 previous,carPrevious,local;
uniform mat4 moverLocal[3],moverPrevious[3];
uniform int movers;
uniform vec2 pixel,shake,historyPixel;
uniform float retention;
in vec2 vScreen;
vec3 sensor(vec2 xy){
  return texture2D(hdr,xy).rgb;
}
// Work in brightness and two colour differences: a tighter box.
vec3 ycc(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);}
vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
vec4 past(vec2 uv){
  // Five taps of a sharp filter, so that a moving picture stays crisp.
  vec2 at=uv/historyPixel,mid=floor(at-.5)+.5,f=at-mid;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w12=w1+w2,t0=(mid-1.)*historyPixel,t3=(mid+2.)*historyPixel,t12=(mid+w2/w12)*historyPixel;
  vec4 a=texture2D(history,vec2(t12.x,t12.y));
  vec3 c=a.rgb*w12.x*w12.y+texture2D(history,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture2D(history,vec2(t0.x,t12.y)).rgb*w0.x*w12.y
    +texture2D(history,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture2D(history,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;
  float w=w12.x*w12.y+w12.x*w0.y+w0.x*w12.y+w3.x*w12.y+w12.x*w3.y;
  return vec4(max(c/w,0.),a.a);
}
void main(){
  // The nearest surface around a pixel decides how it moved, or the edge of
  // whatever is in front would be left behind.
  // Snap to the closest jittered input sample. Reconstruct the output
  // grid over time with greater weight for well aligned samples.
  vec2 source=(floor((vScreen-shake)/pixel)+.5)*pixel;
  vec2 delta=(source+shake-vScreen)/pixel;
  float z0=texture2D(zmap,source).r,z=z0;vec2 near=vec2(0.);
  for(int i=0;i<4;i++){vec2 o=pixel*(i==0?vec2(-1.,-1.):i==1?vec2(1.,-1.):i==2?vec2(-1.,1.):vec2(1.,1.));float w=texture2D(zmap,source+o).r;if(w<z){z=w;near=o;}}
  vec4 q=vec4((source+near)*2.-1.,z*2.-1.,1.);
  vec4 p=local*q;
  float depth=1./max(p.w,.00004);
  // Test the same sample as the dilated motion depth. A bounding box
  // includes asphalt when the suspension compresses or the road banks.
  bool car=depth<32.&&texture2D(raw3d,source+near).a<-.25;
  vec4 oldPos=(car?carPrevious:previous)*q;
  float who=car?1.:0.;
  if(!car)for(int i=0;i<movers;i++){
    vec4 m=moverLocal[i]*q;m.xyz/=m.w;
    if(abs(m.x)<1.12&&abs(m.z+.19)<2.45&&m.y>.02&&m.y<1.45){oldPos=moverPrevious[i]*q;who=.29+.18*float(i);}
  }
  vec2 old=.5+.5*oldPos.xy/max(.001,oldPos.w)-near-(source-vScreen)-shake;
  vec2 vel=old-vScreen;
  vec3 mid=sensor(source),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.),soft=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec3 s=x==0&&y==0?mid:sensor(source+vec2(x,y)*pixel);
    s=ycc(s);m1+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);
  }
  m1/=9.;vec3 dev=sqrt(max(m2/9.-m1*m1,0.));
  vec4 last=past(old);
  vec3 h=ycc(last.rgb),c=ycc(mid);
  float moved=length(vel/pixel);
  // Still picture: trust the past. Fast picture: keep the box tight.
  vec3 reach=dev*mix(1.7,1.0,smoothstep(.5,12.,moved))+.004;
  vec3 bmin=max(lo-.01,m1-reach),bmax=min(hi+.01,m1+reach);
  vec3 centre=.5*(bmin+bmax),half_=.5*(bmax-bmin)+1e-4,off=(h-centre)/half_;
  float over=max(abs(off.x),max(abs(off.y),abs(off.z)));
  if(over>1.)h=centre+off*half_/over;
  float here=log2(max(.001,depth*oldPos.w));
  float dz=last.a-here;
  // Something that was hidden has no past. Test only what has come nearer.
  float keep=retention*(1.-smoothstep(.10,.35,-dz)*smoothstep(.25,1.5,moved))*mix(1.,.68,smoothstep(1.5,12.,moved));
  // Reject history on both sides of a depth break. Keep more of it
  // on subpixel foliage, less on highlights that move independently.
  // The last motion buffer also identifies the object. Reject a newly
  // revealed background even if it is almost touching the car.
  vec3 was=texture2D(oldMotion,old).xyz;
  float edge=smoothstep(.12,.42,abs(was.z-who));
  float change=length((was.xy-vel)/pixel);
  float bright=abs(ycc(last.rgb).x-c.x);
  float reactive=smoothstep(.07,.38,bright)*mix(.77,1.,who);
  float thin=smoothstep(.054,.19,dev.x)*(1.-who)*(1.-reactive);
  // Keep a narrow, high contrast feature when its reprojected depth
  // and velocity agree. Exposed pixels and travelling glints get no bonus.
  float frameMatch=(1.-smoothstep(.022,.14,abs(dz)))*(1.-smoothstep(.55,3.8,change));
  float detail=thin*frameMatch;
  keep+=detail*(retention-keep)*.68;
  float flash=smoothstep(.095,.32,c.x-m1.x)*smoothstep(.065,.24,bright);
  keep*=1.-.52*flash*(1.-frameMatch);
  keep*=1.-.84*smoothstep(.055,.25,abs(dz))*smoothstep(1.2,5.,change);
  keep*=1.-max(edge,.45*smoothstep(1.7,6.,change)*smoothstep(.035,.18,abs(dz)));
  keep*=1.-.86*smoothstep(.18,.62,dz);
  keep*=1.-.55*reactive;
  keep+=max(0.,retention-keep*.84)*min(.55,dot(delta,delta))*keep;
  if(any(greaterThan(abs(old-.5),vec2(.5))))keep=0.;
  float wa=(1.-keep)/(1.+c.x),wb=keep/(1.+h.x);
  vec3 result=rgb((c*wa+h*wb)/(wa+wb));
  picture=vec4(max(result,0.),log2(lens.x/(lens.y-z0)));
  motion=vec4(vel,who,texture2D(hdr,source).a);
}`
const bright=`
uniform sampler2D image;
uniform vec2 spread;
in vec2 vScreen;
void main(){
  vec3 v=min(vec3(4.),.25*(texture2D(image,vScreen+spread).rgb+texture2D(image,vScreen-spread).rgb+
    texture2D(image,vScreen+vec2(spread.x,-spread.y)).rgb+texture2D(image,vScreen-vec2(spread.x,-spread.y)).rgb));
  v*=v;
  float l=dot(v,vec3(.232,.68,.088));
  gl_FragColor=vec4(v*smoothstep(.9,2.4,l),min(.9,sqrt(l)));
}`
// One-pixel double-buffered meter. Give the driver's forward view more
// weight than the dashboard or sky. Never read a pixel back to the CPU.
// The pupil closes quickly and opens slowly, which is what a portal feels like.
const adapt=`
uniform sampler2D glow,meter;
uniform float interval,inside;
void main(){
  // The road on both sides of the car counts most: that is what the driver
  // has to read, in the gorge as well as in the snow.
  float a=textureLod(glow,vec2(.5,.56),6.).a;
  float b=textureLod(glow,vec2(.5,.5),10.).a;
  float road=.5*(textureLod(glow,vec2(.24,.42),5.5).a+textureLod(glow,vec2(.76,.42),5.5).a);
  // A small opening in a dark tunnel reaches the centre of vision
  // before the average exposure notices it.
  float portal=textureLod(glow,vec2(.5,.53),3.7).a;
  float brightness=.28*a+.24*b+.48*road+inside*.26*max(0.,portal-road);
  float target=clamp(pow(.47/max(.05,brightness),brightness<.47?.95:.60),.80,1.85);
  target=mix(target,min(target,1.06),inside*.7);
  float old=texture2D(meter,vec2(.5)).x;
  float opening=inside*smoothstep(.16,.62,portal-road);
  float glare=smoothstep(.15,.55,portal-road);
  float adaptRate=target<old?3.9+inside*2.9+opening*4.2+glare*1.12:1.26+.5*inside;
  float gain=exp2(mix(log2(max(.01,old)),log2(target),1.-exp(-interval*adaptRate)));
  if(!(gain>.01&&gain<9.))gain=1.;
  gl_FragColor=vec4(gain);
}`
const develop=depthOf+`
uniform sampler2D image,glow,gain,air,travel;
uniform float guard,airy,shutter,grain,moment,rush,moodGain;
uniform vec2 airPixel,pixel;
uniform vec3 heat;
uniform vec4 grade;
uniform float strength,heatDepth,heatTime;
in vec2 vScreen;
// Smoke is drawn at half size. Near an edge take the half-size neighbours
// that lie at the same depth, or it would leak around the car.
vec4 airAt(vec2 at){
  vec4 plain=texture2D(air,at);
  float here=eyeDepth(at);
  vec2 cell=(floor(at/airPixel-.5)+.5)*airPixel;
  vec4 sum=vec4(0.);float total=0.;
  for(int i=0;i<4;i++){
    vec2 q=cell+airPixel*vec2(i&1,i>>1);
    vec2 f=1.-abs(at-q)/airPixel;
    float w=max(.0,f.x*f.y)*(1./(.02+abs(eyeDepth(q)-here)/here));
    sum+=texture2D(air,q)*w;total+=w;
  }
  return total>0.?sum/total:plain;
}
float hash(vec2 p){vec3 n=fract(vec3(p.xyx)*.1031);n+=dot(n,n.yzx+33.33);return fract((n.x+n.y)*n.z);}
// The response of film: every colour leaves the straight line gently and
// bright ones go towards white, as in AgX by Troy Sobotka.
vec3 filmic(vec3 L,float chroma){
  const mat3 into=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 back=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  vec3 x=clamp((log2(max(into*L,1e-10))+12.47393)/16.5,0.,1.),q=x*x,w=q*q;
  x=15.5*w*q-40.14*w*x+31.96*w-6.868*q*x+.4298*q+.1191*x-.00232;
  // Grade: slope for red and blue, contrast, strength of colour.
  x=min(1.13*pow(max(x*vec3(grade.x,1.,grade.y),0.),vec3(grade.z)),1.);
  float y=dot(x,vec3(.2126,.7152,.0722));
  return clamp(back*(y+grade.w*(1.+chroma)*(x-y)),0.,1.);
}
void main(){
  vec2 at=vScreen;
  // Hot air behind the pipes bends the view of what lies beyond.
  if(heat.z>0.){
    vec2 d=(at-heat.xy)/vec2(pixel.y/pixel.x>1.?1.:pixel.x/pixel.y,1.)/heat.z;
    float k=exp(-dot(d*vec2(1.,.62)-vec2(0.,.35),d*vec2(1.,.62)-vec2(0.,.35))*1.6)*strength;
    if(k>.01)at+=vec2(sin(at.y*410.-moment*31.)+sin(at.y*173.+at.x*90.-moment*19.),cos(at.x*260.+at.y*120.-moment*27.))*k*pixel*.45*grain;
  }
  if(texture2D(travel,at).z>.8||texture2D(image,at).a<heatDepth)at=vScreen;
  vec4 frame=texture2D(image,at);
  vec4 go=texture2D(travel,at);
  if(go.w>.025&&go.z<.1){
    float wave=sin(at.x*176.+sin(at.y*84.+heatTime*3.1)+heatTime*5.);
    wave+=.5*cos(at.x*340.+at.y*237.-heatTime*7.);
    vec2 shift=vec2(.13,.41)*wave*pixel*go.w*grain;
    frame.rgb=texture2D(image,at+shift).rgb;
  }
  float z=frame.a;
  vec3 c=frame.rgb;
  vec2 r=vScreen-.5;
  float corner=dot(r,r);
  float noise=ign(gl_FragCoord.xy+5.588*mod(moment*60.,64.));
  // Movement of each thing for as long as the shutter was open, and more of
  // it towards the edge of the picture as the speed rises.
  vec2 span=go.xy*shutter*(1.+rush*2.*corner)/pixel;
  float far=length(span);
  if(far>1.1){
    span*=min(1.,mix(11.,46.,rush)*grain/far)*pixel;
    vec3 sum=c*c;float w=1.;
    int taps=int(clamp(3.+far*.66,4.,corner>.23?6.:10.));
    for(int i=0;i<taps;i++){
      vec2 q=at+span*((float(i)+noise)/float(taps)-.5);
      vec4 s=texture2D(image,q);
      vec3 sampleGo=texture2D(travel,q).xyz;
      float same=1.-smoothstep(.06,.16,abs(sampleGo.z-go.z));
      same*=1.-.84*smoothstep(3.,16.,length((go.xy-sampleGo.xy)/pixel))*smoothstep(.02,.18,abs(s.a-z));
      // What is behind may be covered by what is in front, never the reverse.
      float k=same*smoothstep(-.35,-.06,s.a-z);
      sum+=min(s.rgb*s.rgb,vec3(9.))*k;w+=k;
    }
    c=sqrt(sum/w);
  }else{
    // Give back the edge that averaging took.
    vec3 n=texture2D(image,at+vec2(0.,pixel.y)).rgb,s=texture2D(image,at-vec2(0.,pixel.y)).rgb,e=texture2D(image,at+vec2(pixel.x,0.)).rgb,o=texture2D(image,at-vec2(pixel.x,0.)).rgb;
    vec3 low=min(c,min(min(n,s),min(e,o))),high=max(c,max(max(n,s),max(e,o)));
    // Restore fine, low-contrast detail more than hard silhouettes.
    float contrast=dot((high-low)/max(high+low,vec3(.065)),vec3(.26,.64,.10));
    float amount=mix(.96,.27,smoothstep(.08,.51,contrast));
    c=clamp(c+(c-.25*(n+s+e+o))*amount*(1.-smoothstep(.45,1.15,far)),low*.94,high*1.06);
  }
  if(airy>.5){
    vec4 a=airAt(at);
    // Behind the car no cloud takes the road away altogether.
    float most=1.-.24*guard,k=min(1.,most/max(.001,1.-a.a));
    c=c*(1.-(1.-a.a)*k)+a.rgb*k;
  }
  // From here on it is light, not its square root.
  vec3 L=c*c;
  vec3 halo=textureLod(glow,vScreen,1.2).rgb*.40+textureLod(glow,vScreen,2.9).rgb*.33+textureLod(glow,vScreen,4.6).rgb*.27;
  // Light that strays in the glass, wide and faint, when the sun is near.
  L+=halo*.062+textureLod(glow,vScreen,6.2).rgb*vec3(.036,.032,.030);
  // Internal lens reflection opposite a bright source. The bloom mask
  // supplies visibility, so passing a tree also cuts the ghost.
  vec2 ghost=.5-r*.82;
  vec3 glare=textureLod(glow,ghost,3.8).rgb;
  float coating=.79+.21*hash(floor(vScreen*vec2(460.,310.)));
  L+=glare*vec3(.007,.012,.009)*smoothstep(.02,.14,corner)*coating;
  L*=texture2D(gain,vec2(.5)).r*moodGain;
  L*=1.05-.62*corner;
  // The sensor matrix and the film shoulder both pull high-chroma paint
  // towards grey. Recover the pigment's midtones using the vehicle mask,
  // leaving reflected clouds, dark glass and clipped speculars alone.
  float peak=max(L.r,max(L.g,L.b));
  float purity=1.-min(L.r,min(L.g,L.b))/max(.001,peak);
  float chroma=.49*smoothstep(.64,.99,purity)*smoothstep(.024,.26,peak)
               *(1.-smoothstep(.81,2.4,peak))*smoothstep(.8,1.,go.z);
  // Narrow-band red from an LED clips a single channel. Preserve the
  // red shoulder after the sensor matrix spreads it to green and blue.
  float red=(L.r-max(L.g,L.b))/max(.001,peak);
  chroma+=.61*smoothstep(.93,.991,red)*smoothstep(.82,2.17,peak)*smoothstep(.8,1.,go.z);
  // An eye and a sensor see green with some red in it: leaves are olive,
  // not emerald.
  L=1.95*vec3(dot(L,vec3(.9,.096,.004)),dot(L,vec3(.025,.933,.042)),dot(L,vec3(.0,.047,.953)));
  // Soft shoulder above diffuse white to retain cloud and snow texture.
  vec3 excess=max(vec3(0.),L-1.6);
  L-=excess*excess/(excess+5.)*.46;
  vec3 v=filmic(L,chroma);
  float grey=dot(v,vec3(.2126,.7152,.0722));
  // Grain that belongs to the midtones, and dither for the sky.
  float g=hash(gl_FragCoord.xy+fract(moment*7.13)*vec2(517.,331.))+hash(gl_FragCoord.yx+fract(moment*3.71)*vec2(217.,731.))-1.;
  v+=g*(.0045+.013*grey*(1.-grey));
  gl_FragColor=vec4(v,1.);
}`

function pass(shader,uniforms,glsl=null){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
   uniforms,vertexShader:'varying vec2 vScreen;void main(){vScreen=position.xy*.5+.5;gl_Position=vec4(position,1.);}',
   fragmentShader:shader,depthWrite:false,depthTest:false,glslVersion:glsl
 }))
 mesh.frustumCulled=false
 return mesh
}
const M=()=>new T.Matrix4(),V=()=>({value:new T.Vector2()})
// Eight places inside a pixel, evenly spread, in an order that jumps about.
const SHAKE=[[0,-1/6],[-1/4,1/6],[1/4,-7/18],[-3/8,-1/18],[1/8,5/18],[-1/8,-5/18],[3/8,1/18],[-7/16,7/18]]
export class Optics{
 constructor(renderer){
   this.draw=new T.OrthographicCamera()
   const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
   const depth=new T.DepthTexture(1,1,T.UnsignedIntType),flat={type,depthBuffer:false}
   this.hdr=type===T.HalfFloatType
   this.main=new T.WebGLRenderTarget(1,1,{depthTexture:depth,type,samples:this.hdr&&new URLSearchParams(location.search).get('msaa')!=='on'?0:2})
   // Two pictures in one go: what is seen, and how it moved.
   this.history=new T.WebGLRenderTarget(1,1,{...flat,count:2})
   this.current=this.history.clone()
   this.history.textures[1].minFilter=this.current.textures[1].minFilter=T.LinearFilter
   this.bloom=new T.WebGLRenderTarget(1,1,{...flat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   this.meter=new T.WebGLRenderTarget(1,1,flat)
   this.gain=this.meter.clone()
   this.air=new T.WebGLRenderTarget(1,1,flat)
   this.airy_=new T.WebGLRenderTarget(1,1,flat)
   this.rough=new T.WebGLRenderTarget(1,1,{...flat,count:2})
   if(this.hdr){const b=this.rough.textures[1];b.format=T.RGBFormat;b.type=T.UnsignedInt101111Type;b.internalFormat='R11F_G11F_B10F'}
   this.beams=this.rough.clone();this.lightReady=false
   this.last=M();this.body=M();this.inv=M();this.at=new T.Vector4()
   this.location=new T.Vector3(1e8,0,0)
   this.frame=0;this.ink=new T.Color()
   this.u={air:{value:this.air.texture},airy:{value:0},airPixel:V(),lens:V(),grain:{value:1},spread:V(),interval:{value:0},inside:{value:0},meter:{value:null},gain:{value:null},hdr:{value:null},history:{value:null},oldMotion:{value:null},zmap:{value:depth},
     previous:{value:M()},carPrevious:{value:M()},local:{value:M()},moverLocal:{value:[M(),M(),M()]},moverPrevious:{value:[M(),M(),M()]},movers:{value:0},shake:V(),historyPixel:V(),pixel:V(),shutter:{value:0},retention:{value:0},
     image:{value:null},travel:{value:null},glow:{value:this.bloom.texture},raw:{value:this.rough.textures[0]},raw3d:{value:this.main.texture},turnOf:{value:0},beams:{value:this.beams.textures[0]},bounce:{value:this.beams.textures[1]},rawBounce:{value:this.rough.textures[1]},bounceGain:{value:2.6},wide:{value:1},worldTo:{value:M()},above:{value:null},aboveAt:{value:new T.Vector4()},
     toWorld:{value:M()},eyeAt:{value:new T.Vector3()},eyeDir:{value:new T.Vector3()},tanHalf:V(),march:{value:1},
     rush:{value:0},guard:{value:0},moment:{value:0},heat:{value:new T.Vector3()},strength:{value:0},heatDepth:{value:0}}
 }
 /** The passes share light and sky with the scene, so they need its values. */
 attach(stage,common){
   const {u}=this
   u.heatTime=stage.u.t;u.moodGain=stage.u.moodGain;u.airShaft=stage.u.airShaft;u.grade=stage.u.grade;u.hdr.value=this.airy_.texture
   this.compose=pass(compose(common),{...stage.u,...u})
   this.airLight=pass(airLight(common),{...stage.u,...u},T.GLSL3)
   this.smoothAir=pass(smoothAir,u,T.GLSL3)
   this.integrate=pass(integrate,u,T.GLSL3)
   this.bright=pass(bright,u)
   this.adapt=pass(adapt,u)
   this.develop=pass(develop,u)
 }
 /** A new shot: nothing of the last picture can be reused. */
 cuts(stage,c){return stage.camera.position.distanceToSquared(this.location)>25||stage.view!==this.view||c.time<this.clock}
 render(stage,c){
   const {renderer:r,scene,camera,body}=stage
   const {width:ow,height:oh}=r.domElement
   const [w,h]=stage.fit.hold||!stage.fit.ready?[ow,oh]:stage.internal
   const {main,current,history,bloom,u,rough}=this
   const cut=this.cuts(stage,c)
   if(w!==main.width||h!==main.height){
     main.setSize(w,h);this.airy_.setSize(w,h)
     // Everything measured in pixels was tuned at 1920 by 1080.
     const k=u.grain.value=Math.sqrt(w*h/2073600)
     const bw=Math.ceil(w/4/k),bh=Math.ceil(h/4/k);bloom.setSize(bw,bh)
     const divisor=2*Math.max(1,k),aw=Math.ceil(w/divisor),ah=Math.ceil(h/divisor)
     this.lightReady=false
     for(const t of [this.air,rough,this.beams])t.setSize(aw,ah)
     u.airPixel.value.set(1/aw,1/ah)
     u.pixel.value.set(1/w,1/h);u.spread.value.set(Math.max(0,1/bw-4/w)*.25,Math.max(0,1/bh-4/h)*.25)
   }
   // The last picture keeps its old size for one more frame, so a change of
   // resolution loses no history.
   if(current.width!==ow||current.height!==oh)current.setSize(ow,oh)
   u.historyPixel.value.set(1/history.width,1/history.height)
   u.pixel.value.set(1/w,1/h)
   const j=SHAKE[this.frame++&7],proj=camera.projectionMatrix,jx=2*j[0]/w,jy=2*j[1]/h
   // Jitter is relative to the lens shift used by the portrait garage.
   const cx=proj.elements[8],cy=proj.elements[9]
   proj.elements[8]=cx+jx;proj.elements[9]=cy+jy;u.shake.value.set(jx/2,jy/2)
   const coat=stage.kit?.uniforms
   if(coat){
    coat.screenLight.value=history.texture
    coat.screenWeight.value=cut||!this.hdr||stage.thrift||stage.fit.hold&&stage.view===2?0:.46
   }
   r.setRenderTarget(main)
   stage.cullLand?.()
   r.render(scene,camera)
   stage.visibility?.restore()
   this.stats={...r.info.render}
   this.inv.multiplyMatrices(proj,camera.matrixWorldInverse).invert()
   // Optical rays and depth differences are relative to the camera. An
   // absolute far point would lose precision subtracting kilometres
   // to recover millimetres of height in a road reflection.
   u.worldTo.value.copy(camera.matrixWorldInverse).setPosition(0,0,0).premultiply(proj)
   u.toWorld.value.copy(u.worldTo.value).invert()
   u.previous.value.multiplyMatrices(this.last,this.inv)
   u.local.value.copy(body.matrixWorld).invert()
   u.local.value.multiply(this.inv)
   u.carPrevious.value.multiplyMatrices(this.last,this.body).multiply(u.local.value)
   const others=stage.rivals?.near(3)||[]
   u.movers.value=others.length
   others.forEach((o,i)=>{
     u.moverLocal.value[i].copy(o.root.matrixWorld).invert().multiply(this.inv)
     u.moverPrevious.value[i].multiplyMatrices(this.last,o.before).multiply(u.moverLocal.value[i])
   })
   stage.rivals?.settle()
   const dt=c.time-this.clock
   u.retention.value=cut||!this.hdr?0:.88
   u.shutter.value=cut||!this.hdr||!(dt>0)?0:Math.min(.76,.0029*(.12+.88*Math.min(1,Math.max(0,Math.abs(c.u)-23)/17)+.95*u.rush.value)/dt)
   u.interval.value=cut?10:Math.max(0,dt)
   u.inside.value=stage.u.shade.value
   u.moment.value=(this.frame%977)/60
   const pace=Math.max(0,Math.min(1,(Math.abs(c.u||0)-30)/38));u.rush.value=pace*pace*(3-2*pace)
   this.location.copy(camera.position)
   this.view=stage.view
   this.clock=c.time
   this.body.copy(body.matrixWorld)
   proj.elements[8]=cx;proj.elements[9]=cy
   this.last.multiplyMatrices(proj,camera.matrixWorldInverse)
   const n=camera.near,f=camera.far;u.lens.value.set(n*f/(f-n),f/(f-n))
   u.tanHalf.value.set(1/proj.elements[0],1/proj.elements[5])
   u.eyeAt.value.copy(camera.position);camera.getWorldDirection(u.eyeDir.value)
   this.haze(stage,c)
   u.march.value=stage.u.airShaft.value.x>.02?1:0
   u.turnOf.value=cut?0:(this.frame&7)*.61803%1
   u.history.value=history.texture
   const retained=u.retention.value
   if(!this.lightReady)u.retention.value=0
   r.setRenderTarget(rough);r.render(this.airLight,this.draw)
   this.lightReady=true;u.retention.value=retained
   r.setRenderTarget(this.beams);r.render(this.smoothAir,this.draw)
   r.setRenderTarget(this.airy_);r.render(this.compose,this.draw)
   u.airy.value=stage.fx?.active?1:0;u.guard.value=stage.fx?.u.guard.value||0
   if(u.airy.value)this.breathe(stage)
   u.history.value=history.texture
   u.oldMotion.value=history.textures[1]
   r.setRenderTarget(current);r.render(this.integrate,this.draw)
   u.pixel.value.set(1/ow,1/oh)
   u.image.value=current.texture;u.travel.value=current.textures[1]
   r.setRenderTarget(bloom);r.render(this.bright,this.draw)
   u.meter.value=this.meter.texture
   r.setRenderTarget(this.gain);r.render(this.adapt,this.draw)
   u.gain.value=this.gain.texture
   r.setRenderTarget(null);r.render(this.develop,this.draw)
   const prev=this.meter;this.meter=this.gain;this.gain=prev
   this.current=history;this.history=current
 }
 /** The heights around the car from straight above, with their averages. */
 survey(r,depth,top,range,base){
   if(!this.heights){
     this.heights=new T.WebGLRenderTarget(320,320,{type:T.HalfFloatType,format:T.RedFormat,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
     this.lift=pass('uniform sampler2D down;uniform vec2 span;varying vec2 vScreen;void main(){float d=texture2D(down,vec2(vScreen.x,1.-vScreen.y)).r;gl_FragColor=vec4(d>=1.?-60.:span.x-d*span.y);}',{down:{value:depth},span:{value:new T.Vector2()}})
   }
   this.lift.material.uniforms.span.value.set(top-base,range);r.setRenderTarget(this.heights);r.render(this.lift,this.draw);r.setRenderTarget(null);this.u.above.value=this.heights.texture
 }
 /** Where the hot air of the exhaust is on the screen, and how hot. */
 haze(stage,c){
   const {u,at}=this,h=u.heat.value;h.z=0;u.strength.value=0
   if(stage.view!==0)return
   const flame=stage.fx?.flame,[mx,my,mz]=flame?.middle||[0,.27,2.19]
   at.set(mx,my+.24,mz+.5,1).applyMatrix4(stage.body.matrixWorld).applyMatrix4(this.last)
   if(at.w<1)return
   h.set(.5+.5*at.x/at.w,.5+.5*at.y/at.w,Math.min(.20,.34/(at.w*u.tanHalf.value.y)))
   u.heatDepth.value=Math.log2(at.w)
   // Seen best standing still, with pipes that are hot from hard driving.
   const u_=Math.abs(c.u);u.strength.value=Math.min(1.1,.34*Math.max(0,1-u_/9)+.85*(flame?.hot||0))*Math.max(.2,1-u_/55)
 }
 /** Smoke and dust, drawn at half size against the finished depth. */
 breathe(stage){
   const {renderer:r,camera,fx}=stage,{u}=fx
   u.zmap.value=this.u.zmap.value;u.lens.value.copy(this.u.lens.value);u.halfPixel.value.copy(this.u.airPixel.value)
   r.getClearColor(this.ink);const a=r.getClearAlpha()
   r.setClearColor(0,1);r.setRenderTarget(this.air);r.clear(true,false,false);r.autoClear=false
   r.render(fx.air,camera)
   r.autoClear=true;r.setClearColor(this.ink,a)
 }
}
