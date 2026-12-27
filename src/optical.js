import {trackParts,updateParts,PARTS,jitter,shutterSeconds} from './motion.js'
import * as T from 'three'
import {Negative,readNegative} from './negative.js'
import {Lens,sunVertex,cinema} from './lens.js'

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
uniform float retention,rush,adaptive;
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
  vec2 ecc=(here-vec2(.5,.47))*vec2(1.13,.91);
  bool peripheral=dot(ecc,ecc)>.216-.09*rush&&z>4.5;
  // Use fewer lighting samples on smooth, distant regions with valid
  // history. Preserve silhouettes, instruments and the centre of the road.
  float footprint=fwidth(z)/max(z,.01);
  if(adaptive>.5&&retention>0.&&z>18.&&footprint<.018){
    peripheral=peripheral||dot(ecc,ecc)>.076-.028*rush;
  }
  float beam=0.,lit=1.;
  // Shadows of the mountains in the air, out to where the haze ends.
  if(dist>60.){
    float far_=min(dist,14000.),sum=0.,all=0.;
    int count=peripheral?4:7;
    for(int i=0;i<count;i++){
      float f=(float(i)+j)/float(count),t=far_*f*f;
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
    int N=peripheral?4:7;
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
    beam*=mix(1.72,.59,smoothstep(.37,.95,share));
    beam*=lobe*airThick*exp(-max(0.,eyeAt.y-1150.)/1300.)*daylight(eyeAt+dir*min(reach,40.)).g;
  }
  // Horizons in two directions, turned from pixel to pixel.
  float ao=0.;
  // Keep the lane, instruments and immediate contact area at full rate.
  // During fast motion the outer field gets fewer horizon and light rays.
  int directions=peripheral?1:2;
  int steps=peripheral||z>19.?2:3;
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
      for(int m=0;m<steps;m++){
        float r=(float(m)+.35+.6*fract(j*7.+float(a)*.5))/float(steps);r*=r;
        for(int q=0;q<2;q++){
          vec2 at=centred(here+d*size*max(r,.018)*(q==0?1.:-1.));
          float w=eyeDepth(at);
          vec3 v=vec3((at*2.-1.)*tanHalf*w,-w)-P;
          float l2=dot(v,v);
          // Short contacts under the wheels, posts and eaves keep their
          // weight when the wider horizon softens with distance.
          float contact=1.-smoothstep(.0025,.052,l2);
          // Ambient light comes predominantly from the sky. A ledge
          // occluding it weighs more than an equal patch of floor.
          float sky=.97+.21*clamp(v.y*inversesqrt(l2+1e-5),-1.,1.);
          ao+=max(0.,dot(v,n)*inversesqrt(l2+1e-5)-.105)*max(0.,1.-l2/(radius*radius))*sky*(.99+.57*contact);
        }
      }
    }
    ao=1.-min(1.,ao/(2.*float(steps*directions))*3.24);
    ao=mix(ao,1.,smoothstep(80.,140.,z));
  }else ao=1.;
  // Now the wider world. The sky over a place is what the heights around it
  // leave open: trees, walls, houses and rock, seen from straight above. And
  // what the sun has lit nearby shines on what it has not.
  vec3 glow=vec3(0.);
  if(wide>.5&&z<140.){
    vec3 at=eyeAt+dir*dist,nw=normalize(cross(dFdx(at),dFdy(at)));if(dot(nw,dir)>0.)nw=-nw;
    vec2 g=(at.xz-aboveAt.xy)*aboveAt.w;float rim=max(abs(g.x),abs(g.y));
    // Beside the road the probes already know how much sky is left.
    if(rim<.49&&shade<.9)probeAt(at,eyeAt);
    if(rim<.49&&shade<.9&&probeWeight<.97){
      float lost=0.,all=0.;
      int horizons=peripheral?2:3;
      for(int i=0;i<horizons;i++){
        float a=(float(i)+j)*6.283185/float(horizons);vec2 d=vec2(cos(a),sin(a));
        float h1=textureLod(above,.5+g+d*2.6*aboveAt.w,1.5).r+aboveAt.z-at.y,h2=textureLod(above,.5+g+d*8.5*aboveAt.w,3.4).r+aboveAt.z-at.y;
        float e=max(max(h1,0.)/2.6,max(h2,0.)/8.5),w=.25+sat(dot(nw,vec3(d.x*.8,.6,d.y*.8)));
        lost+=w*e*e/(1.+e*e);all+=w;
      }
      // Under leaves or a roof only part of the sky comes from the sides.
      float over=smoothstep(1.2,3.5,textureLod(above,.5+g,2.).r+aboveAt.z-at.y);
      float open=1.06-.70*lost/all;open=mix(open,min(open,.70),over);
      ao*=mix(1.,open,(1.-probeWeight)*(1.-smoothstep(.40,.49,rim))*(1.-shade)*(1.-smoothstep(90.,140.,z)));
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
    // Walk outwards on both sides of a slice and keep the horizon. Only what
    // rises above it is seen from here, and sin^2 of its elevation is the part
    // of the hemisphere it fills, weighted by the cosine of arriving light.
    bool sparse=peripheral||(reuse>.65&&z>32.);
    // One slice a frame turns with the pixel and builds up in the history.
    int slices=retention>0.?1:2,walk=sparse?2:3;
    for(int m=0;m<slices;m++){
      float a=(float(m)+j)*3.14159/float(slices);vec2 d=vec2(cos(a),sin(a))*size;
      for(int side=0;side<2;side++){
        float horizon=.03;
        for(int k=0;k<walk;k++){
          float f=(float(k)+fract(j*5.+.5*float(side)+.37*float(m)))/float(walk);
          vec2 uv=here+(side==0?d:-d)*(.05+.95*f*f);
          if(any(greaterThan(abs(uv-.5),vec2(.497))))break;
          uv=centred(uv);float w=eyeDepth(uv);
          vec3 v=vec3((uv*2.-1.)*tanHalf*w,-w)-P;float l=length(v)+.02,rise=dot(v,n)/l;
          // Skip disjoint surfaces before fetching a colour or motion history.
          if(l>=radius*1.8||rise<=horizon)continue;
          // Camera cuts invalidate the light source as well as the filtered
          // bounce. The cockpit moves with the eye, so world motion would
          // pull sunlit scenery over the wheel. Gather local light directly.
          vec2 oldUV=uv+go;
          bool localLight=retention<=0.||z<2.5||l>.35*radius||q.w<=0.||any(greaterThan(abs(oldUV-.5),vec2(.5)));
          vec3 c=min(localLight?textureLod(raw3d,uv,0.).rgb:textureLod(history,oldUV,0.).rgb,vec3(1.6));
          // The probes hold the steady part. Add what is really lit.
          vec3 hit=c*c*(rise*rise-horizon*horizon)*(1.-smoothstep(radius,radius*1.8,l))*smoothstep(.10,.55,dot(c,vec3(.3,.6,.1)));
          // A lamp or a plate is small: one ray in fifty finds it and would
          // leave a coloured square on the road. Its share is spread by nothing.
          glow+=hit*min(1.,(reuse>.3?.16:.045)/max(1e-4,max(hit.r,max(hit.g,hit.b))));
          horizon=rise;
        }
      }
    }
    glow*=(1.-smoothstep(90.,140.,z))/float(2*slices);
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
uniform sampler2D raw3d,beams,bounce,cloudy;
uniform mat4 toWorld;
uniform vec3 eyeAt,eyeDir,airShaft;
uniform float bounceGain;
uniform vec2 airPixel;
varying vec2 vScreen;
// Half-size values that belong to the same surface as this pixel.
vec3 shine;vec4 bank;
// The clouds are marched from sixteen starting points, laid out in tiles of
// four by four. A box of four by four has no grain left, a second one of three
// by three rounds it: a wisp that few rays hit fades instead of leaving a
// square. Seven texels a side in four fetches; every row of a tile weighs the same.
vec4 calm(vec2 at){
  vec2 c=floor(at/airPixel),f=at/airPixel-c;
  vec2 P[4]=vec2[4](c-2.5+(2.-f)/(3.-2.*f),c-.5+3./(6.-f),c+1.5+(1.+f)/(3.+2.*f),c+3.5),W[4]=vec2[4](3.-2.*f,6.-f,3.+2.*f,f);
  vec4 sum=vec4(0.);
  for(int i=0;i<16;i++)sum+=W[i&3].x*W[i>>2].y*textureLod(cloudy,vec2(P[i&3].x,P[i>>2].y)*airPixel,0.);
  return sum/144.;
}
vec4 half_(vec2 at,float z){
  // On one continuous surface a filtered fetch gives the same, and its depth
  // betrays any edge nearby. That is most of the picture.
  float l=log2(z);vec4 one=texture2D(beams,at);
  if(abs(one.b-l)<.006){shine=z<150.?textureLod(bounce,at,0.).rgb:vec3(0.);bank=z<150.?vec4(0.):calm(at);return one;}
  vec2 cell=(floor(at/airPixel-.5)+.5)*airPixel;
  vec4 sum=vec4(0.);float total=0.;shine=vec3(0.);bank=vec4(0.);
  for(int i=0;i<4;i++){
    vec2 q=cell+airPixel*vec2(i&1,i>>1),f=1.-abs(at-q)/airPixel;
    vec4 s=texture2D(beams,q);
    float w=(f.x*f.y+.01)/(.03+abs(s.b-l));sum+=s*w;total+=w;
    // airLight stops gathering reflected light at 140 m. Leave a margin
    // for the bilateral filter across the boundary.
    if(z<150.)shine+=textureLod(bounce,q,0.).rgb*w;else bank+=textureLod(cloudy,q,0.)*w;
  }
  shine/=total;bank/=total;return sum/total;
}
void main(){
  vec4 raw_=texelFetch(raw3d,ivec2(gl_FragCoord.xy),0);vec3 c=raw_.rgb;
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
    // The colour of the car's black trim is known to be black.
    L+=shine*tone*tone*mix(raw_.a<-1.5?0.:.19,.52,smoothstep(.0,.16,bright_))*(1.-smoothstep(.25,.8,bright_))*bounceGain;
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
  // Clouds between here and there. They have their own air already.
  L=L*(1.-bank.a)+bank.rgb*exposure;
  L+=airShaft*airShaft*b.r;
  L=sqrt(clamp(L,0.,49.));
  // Carry the surface tag with the colour through to reconstruction.
  gl_FragColor=vec4(any(isnan(L))?vec3(.21):L,raw_.a);
}`

// Reproject the landscape, the car and its moving parts, each by its own
// movement. Clip old colour to the statistics of its new neighbours.
const integrate=depthOf+`
layout(location=0) out vec4 picture;
layout(location=1) out vec4 motion;
uniform sampler2D hdr,history,oldMotion;
uniform mat4 previous,carPrevious;
uniform mat4 partPrevious[${PARTS}];
uniform float timeRatio;
uniform vec2 pixel,shake,historyPixel;
uniform float retention;
in vec2 vScreen;
vec3 sensor(vec2 xy){
  return texture2D(hdr,xy).rgb;
}
// Work in brightness and two colour differences: a tighter box.
vec3 ycc(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);}
vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
// Who a pixel belongs to: the landscape, something alive, or a part of the car.
// Animals and people have no matrices here. Their tag (.2, running .26) keeps
// the grass from remembering them once they have gone.
bool alive(float a){return a>.12&&a<.3;}
float owner(float a){return a<-.25?-a-1.:alive(a)?.35:0.;}
vec3 past(vec2 uv){
  // Five taps of a sharp filter, so that a moving picture stays crisp.
  vec2 at=uv/historyPixel,mid=floor(at-.5)+.5,f=at-mid;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w12=w1+w2,t0=(mid-1.)*historyPixel,t3=(mid+2.)*historyPixel,t12=(mid+w2/w12)*historyPixel;
  vec4 a=texture2D(history,vec2(t12.x,t12.y));
  vec3 c=a.rgb*w12.x*w12.y+texture2D(history,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture2D(history,vec2(t0.x,t12.y)).rgb*w0.x*w12.y
    +texture2D(history,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture2D(history,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;
  float w=w12.x*w12.y+w12.x*w0.y+w0.x*w12.y+w3.x*w12.y+w12.x*w3.y;
  return max(c/w,0.);
}
void main(){
  // The nearest surface around a pixel decides how it moved, or the edge of
  // whatever is in front would be left behind.
  // Snap to the closest jittered input sample. Reconstruct the output
  // grid over time with greater weight for well aligned samples.
  vec2 source=(floor((vScreen-shake)/pixel)+.5)*pixel;
  vec2 delta=(source+shake-vScreen)/pixel;
  float z0=texture2D(zmap,source).r,z=z0;vec2 near=vec2(0.);
  vec4 centreSample=texture2D(hdr,source);
  float tag=centreSample.a;
  // Dilate static depth only at a discontinuity. Never give the asphalt
  // a wheel's velocity or a driver's glove the dashboard's depth.
  for(int i=0;i<4;i++){
    vec2 o=pixel*(i==0?vec2(-1.,-1.):i==1?vec2(1.,-1.):i==2?vec2(-1.,1.):vec2(1.,1.));
    float w=texture2D(zmap,source+o).r;
    if(w<z){z=w;near=o;}
  }
  float depthBreak=(z0-z)/max(lens.y-z,1e-7);
  // Scenery beside the body: its history is that of the outline, which stays
  // with the car. Its own movement still goes to the shutter.
  float beside=texture2D(hdr,source+near).a;
  bool rim=tag>=-.25&&depthBreak>=.035&&beside<-1.5;
  vec4 outer=vec4((source+near)*2.-1.,z*2.-1.,1.);
  if(tag<-.25||depthBreak<.035||beside<-.25){
    z=z0;near=vec2(0.);
  }
  vec4 q=vec4((source+near)*2.-1.,z*2.-1.,1.);
  float depth=lens.x/(lens.y-z);
  bool car=tag<-.25;
  int part=clamp(int(round(-tag-2.)),0,${PARTS});
  vec4 oldPos=(car?carPrevious:previous)*q;
  if(car&&part>0)oldPos=partPrevious[part-1]*q;
  float who=car?1.+float(part):alive(tag)?.35:0.;
  vec2 old=.5+.5*oldPos.xy/max(.001,oldPos.w)-near-(source-vScreen)-shake;
  bool invalid=oldPos.w<=.001||retention<=0.||any(greaterThan(abs(old-.5),vec2(.5)));
  // What came in over the edge has no colour to remember, but it did move.
  vec2 vel=retention<=0.||oldPos.w<=.001?vec2(0.):clamp(old-vScreen,-.5,.5);
  if(invalid)old=vScreen;
  if(rim&&retention>0.){
    vec4 at_=carPrevious*outer;old=vScreen+.5+.5*at_.xy/max(.001,at_.w)-(.5+.5*outer.xy);
    invalid=any(greaterThan(abs(old-.5),vec2(.5)));if(invalid)old=vScreen;
  }
  bool outline=false,shared=false;
  vec3 ring=vec3(0.);float low8=9.,high8=-9.;int body_=0;
  // Never let a discarded object's colour influence even the sharpener.
  ivec2 at=clamp(ivec2(old/historyPixel),ivec2(0),textureSize(history,0)-1);
  vec3 was=texelFetch(oldMotion,at,0).xyz;
  float reconstruction=smoothstep(1.02,1.38,pixel.x/historyPixel.x);
  vec3 mid=centreSample.rgb,m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.),soft=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec4 tap=x==0&&y==0?centreSample:texture2D(hdr,source+vec2(x,y)*pixel);vec3 s=tap.rgb;
    if(car&&tap.a>-.25)outline=true;
    // Where two objects meet, the jitter shows now one, now the other.
    // Either has a right to this pixel's past, but nothing else.
    if(abs(owner(tap.a)-was.z)<.085)shared=true;
    // A centred tent fills gaps in the reconstructed grid. Reuse the
    // nine taps that also define the colour clipping volume.
    vec2 kernel=max(vec2(0.),1.-abs(vec2(x,y)+delta));
    soft+=s*(kernel.x*kernel.y);
    s=ycc(s);m1+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);
    if(x!=0||y!=0){ring+=s;low8=min(low8,s.x);high8=max(high8,s.x);if(tap.a<-.25)body_++;}
  }
  // Two panels of the car with different points along their edge leave a hole
  // the size of a pixel. Dark, alone and amid even paint: close it.
  float pit=low8-ycc(mid).x;
  if(body_==8&&pit>.06&&high8-low8<.5*pit){
    vec3 whole=ring/8.;vec3 own=ycc(mid);m1+=whole-own;m2+=whole*whole-own*own;lo=min(whole,lo+vec3(low8-lo.x,0.,0.));soft+=(rgb(whole)-mid)*max(0.,1.-abs(delta.x))*max(0.,1.-abs(delta.y));mid=rgb(whole);
    if(!car){motion=vec4(vel,1.,0.);picture=vec4(mid,log2(lens.x/(lens.y-z0)));return;}
  }
  m1/=9.;vec3 dev=sqrt(max(m2/9.-m1*m1,0.));
  // Pull the current sample towards the output pixel on a sparse grid.
  // Limit filtering across high-contrast boundaries.
  mid=mix(mid,soft,reconstruction*mix(.35,.15,smoothstep(.04,.23,dev.x)));
  motion=vec4(vel,who,clamp(tag-1.,0.,2.));
  float logDepth=log2(lens.x/(lens.y-z0));
  if(invalid||!shared){
    picture=vec4(mid,logDepth);return;
  }
  vec3 h=ycc(past(old)),c=ycc(mid);
  float bright=abs(h.x-c.x);
  float moved=length(vel/pixel);
  // Still picture: trust the past. Fast picture: keep the box tight.
  vec3 reach=dev*mix(1.7,1.0,smoothstep(.5,12.,moved))+.004;
  vec3 bmin=max(lo-.01,m1-reach),bmax=min(hi+.01,m1+reach);
  vec3 centre=.5*(bmin+bmax),half_=.5*(bmax-bmin)+1e-4,off=(h-centre)/half_;
  float over=max(abs(off.x),max(abs(off.y),abs(off.z)));
  if(over>1.)h=centre+off*half_/over;
  float here=log2(max(.001,depth*oldPos.w));
  // Discrete IDs and depth must not be interpolated across silhouettes.
  float dz=texelFetch(history,at,0).a-here;
  if(rim||outline)dz=0.;
  // Something that was hidden has no past. Test only what has come nearer.
  float keep=retention*(1.-smoothstep(.10,.35,-dz)*smoothstep(.25,1.5,moved))*mix(1.,.68,smoothstep(1.5,12.,moved));
  // Reject history on both sides of a depth break. Keep more of it
  // on subpixel foliage, less on highlights that move independently.
  // The last motion buffer also identifies the object. Reject a newly
  // revealed background even if it is almost touching the car.
  float change=length((was.xy*timeRatio-vel)/historyPixel);
  float reactive=smoothstep(.07,.38,bright)*(car?1.:.77);
  float thin=smoothstep(.054,.19,dev.x)*(1.-min(1.,who))*(1.-reactive);
  // Keep a narrow, high contrast feature when its reprojected depth
  // and velocity agree. Exposed pixels and travelling glints get no bonus.
  float frameMatch=(1.-smoothstep(.022,.14,abs(dz)))*(1.-smoothstep(.55,3.8,change));
  // Leaf cards reserve the middle of positive alpha for coverage. Give
  // a wind-blown edge less history as soon as its motion disagrees.
  float foliage=step(.4,tag)*(1.-step(.76,tag));
  float detail=max(thin,foliage*.72)*frameMatch;
  keep*=1.-.52*foliage*smoothstep(.8,3.,change)*reactive;
  // Trust subpixel lines more on the reconstructed grid. Match
  // velocity and depth first so a moving fence cannot tag the sky.
  keep+=detail*(retention-keep)*(.71+.24*reconstruction);
  float flash=smoothstep(.095,.32,c.x-m1.x)*smoothstep(.065,.24,bright);
  keep*=1.-.52*flash*(1.-frameMatch);
  keep*=1.-.84*smoothstep(.055,.25,abs(dz))*smoothstep(1.2,5.,change);
  keep*=1.-.45*smoothstep(1.7,6.,change)*smoothstep(.035,.18,abs(dz));
  keep*=1.-.86*smoothstep(.18,.62,dz);
  keep*=1.-(.55-.18*detail*reconstruction)*reactive;
  keep+=max(0.,retention-keep*.84)*min(.55,dot(delta,delta))*keep;
  // At rest, a fine needle can alternate between sky and leaf on jitter
  // alone. Let clipped history bridge that gap only for almost still scenery.
  float stable=(1.-smoothstep(.06,.48,moved))*(1.-smoothstep(.12,.85,change));
  float narrow=smoothstep(.033,.15,dev.x)*step(who,.01);
  keep=max(keep,stable*narrow*retention*.92);
  // The same for the car: its outline, its lamps and the gaps between its
  // panels are thinner than a pixel. A bright glint gets no such help.
  if(rim||car){
    float edge=max(float(outline),smoothstep(.06,.18,dev.x))*(1.-smoothstep(.5,1.1,hi.x-m1.x));
    float held=rim||outline?1.-smoothstep(.6,2.5,length((was.xy*timeRatio-vel)/historyPixel)*float(car&&was.z>.9)):(1.-smoothstep(.2,1.4,change))*(1.-smoothstep(.02,.08,abs(dz)));
    keep=max(keep,held*edge*retention*.93);
  }
  // A new surface or an independently moving highlight cannot inherit
  // colour from the previous object, even on a poorly aligned sample.
  keep*=1.-smoothstep(.02,.13,abs(dz))*smoothstep(.5,2.6,change);
  keep*=1.-reactive*smoothstep(1.,6.,change)*.82;
  keep=min(keep,alive(tag)?tag>.23?.5:.88:.96);
  // Recover texture contrast lost to resampling, within the measured
  // neighbourhood. Only sharpen after the surface survived rejection.
  float gain=mix(.10,.19,reconstruction)*frameMatch*(1.-reactive);
  c.x=clamp(c.x+clamp((c.x-m1.x)*gain,-.016,.016),lo.x,hi.x);
  float wa=(1.-keep)/(1.+c.x),wb=keep/(1.+h.x);
  vec3 result=rgb((c*wa+h*wb)/(wa+wb));
  picture=vec4(max(result,0.),logDepth);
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
uniform vec3 spot;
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
  // A camera operator measures the light on the car, not that of the sky.
  if(spot.z>0.)brightness=mix(brightness,.62*textureLod(glow,spot.xy,4.6).a+.38*textureLod(glow,spot.xy,5.8).a,spot.z);
  // Photographs of the pass keep their shade readable: the meter follows about
  // two thirds of the way into it, and only half as far out into the snow.
  float target=clamp(pow(.47/max(.05,brightness),brightness<.47?1.35:.60),.80,3.1);
  if(spot.z>0.)target=clamp(pow(.43/max(.02,brightness),1.6),.62,9.);
  else target=mix(target,min(target,1.06),inside*.7);
  float old=texture2D(meter,vec2(.5)).x;
  float opening=inside*smoothstep(.16,.62,portal-road);
  float glare=smoothstep(.15,.55,portal-road);
  float adaptRate=target<old?3.9+inside*2.9+opening*4.2+glare*1.12:1.26+.5*inside;
  // Behind a camera somebody turns the ring in time.
  if(spot.z>0.)adaptRate*=2.2;
  float gain=exp2(mix(log2(max(.01,old)),log2(target),1.-exp(-interval*adaptRate)));
  if(!(gain>.01&&gain<12.))gain=1.;
  gl_FragColor=vec4(gain);
}`
// Local exposure. A guided filter splits the picture into large areas of light
// and the detail within them, at a small size. Each texel keeps a line that
// follows the brightness across an edge, so there is no halo around a ridge or
// a windscreen pillar. Only the large areas are drawn together.
const zones=`
uniform sampler2D image;
in vec2 vScreen;
uniform vec2 zonePixel;
void main(){
  float a=0.;
  for(int i=0;i<4;i++){
    vec3 c=texture2D(image,vScreen+zonePixel*.25*vec2(i&1,i>>1)*2.-zonePixel*.25).rgb;
    a+=clamp(log2(max(dot(c*c,vec3(.26,.64,.10)),.0008)),-9.,3.);
  }
  a*=.25;gl_FragColor=vec4(a,a*a,0.,1.);
}`
const guide=`
uniform sampler2D zone,oldGuide;
uniform vec2 zonePixel;
uniform float interval;
in vec2 vScreen;
void main(){
  vec2 m=textureLod(zone,vScreen,3.).rg*2.,o=zonePixel*8.;
  for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1)*2.-1.;m+=textureLod(zone,vScreen+o*s,3.).rg;}
  m/=6.;
  float spread=max(0.,m.y-m.x*m.x),k=spread/(spread+.55);
  vec2 line=vec2(k,m.x*(1.-k));
  vec2 old=texture2D(oldGuide,vScreen).rg;
  gl_FragColor=vec4(mix(old,line,interval>=9.?1.:1.-exp(-interval*14.)),0.,1.);
}`
const develop=depthOf+`
uniform sampler2D image,glow,gain,air,travel,guideMap,rayMap;
uniform float guard,airy,shutter,grain,moment,rush,moodGain,localRange,aboard;
uniform vec2 airPixel,pixel,focus;
uniform vec3 heat;
uniform float rayGain;
uniform float strength,heatDepth,heatTime,brakeHaze,skimmed;
uniform vec4 plumes[4];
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
${readNegative}
void main(){
  vec2 at=vScreen;
  #ifdef CINEMA
  // Straight lines bow a little near the edge of a wide lens.
  {vec2 bow=(at-.5)*vec2(pixel.y/pixel.x,1.);float k=dot(bow,bow);at=.5+(at-.5)*(1.+glass.x*(k-(glass.x<0.?.25:1.04)));}
  vec2 framed=at;
  #else
  #define framed vScreen
  #endif
  // Hot air behind the pipes bends the view of what lies beyond.
  if(heat.z>0.){
    vec2 d=(at-heat.xy)/vec2(pixel.y/pixel.x>1.?1.:pixel.x/pixel.y,1.)/heat.z;
    float k=exp(-dot(d*vec2(1.,.62)-vec2(0.,.35),d*vec2(1.,.62)-vec2(0.,.35))*1.6)*strength;
    if(k>.01)at+=vec2(sin(at.y*410.-moment*31.)+sin(at.y*173.+at.x*90.-moment*19.),cos(at.x*260.+at.y*120.-moment*27.))*k*pixel*.45*grain;
  }
  float sourceDepth=heat.z>0.?heatDepth:-100.;
  if(brakeHaze>.0){
    for(int i=0;i<4;i++){
      vec4 plume=plumes[i];
      if(plume.z<=0.)continue;
      vec2 d=(vScreen-plume.xy)*vec2(pixel.y/pixel.x,.62)/plume.z;
      float w=max(0.,1.-dot(d,d));
      if(w>0.){
        sourceDepth=max(sourceDepth,plume.w);
        at+=pixel*w*w*brakeHaze*vec2(sin(d.y*21.-moment*20.+d.x*3.),.53*cos(d.x*14.+moment*16.));
      }
    }
  }
  if(texture2D(travel,at).z>.8||texture2D(image,at).a<sourceDepth)at=framed;
  vec4 frame=texture2D(image,at);
  vec4 go=texture2D(travel,at);
  if(go.w>1.&&go.z<.1){
    // A mirage: seen this flat, the hot road is a mirror that never rests.
    float low=2.-go.w,line=.80+.09*sin(at.x*61.+heatTime*1.7)+.07*sin(at.x*147.-heatTime*2.9)+.05*sin(at.x*331.+heatTime*5.3);
    float m=smoothstep(line,line-.22,low);
    float up=low/70.*skimmed+pixel.y*grain*(1.2*sin(at.x*210.+at.y*900.-heatTime*6.)+.8*sin(at.y*1700.+heatTime*9.));
    vec2 q=at+vec2(pixel.x*grain*1.3*sin(at.y*1300.-heatTime*7.),max(0.,up));
    vec4 s=texture2D(image,q);
    if(m>0.&&texture2D(travel,q).z<.1&&s.a>frame.a-.6)frame.rgb=mix(frame.rgb,s.rgb,m*.86);
  }else if(go.w>.025&&go.z<.1){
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
  // A centred box shutter in linear light. Perspective already makes the
  // edges move faster. Each tap must be from the same moving surface.
  vec2 span=go.xy*shutter;
  float far=length(span/pixel);
  #ifdef CINEMA
  {vec2 N=textureLod(swept,at,0.).xy/pixel;far=max(far,length(N));}
  if(far>.75)c=sqrt(smear(at,vec4(c*c,z),10.,noise));
  if(far>.75){}
  #else
  if(far>.75){
    span*=min(1.,48.*grain/far);
    int taps=int(clamp(ceil(far*.85),3.,12.));
    vec3 sum=vec3(0.);float w=0.;
    for(int i=0;i<taps;i++){
      float t=(float(i)+.5+.45*(noise-.5))/float(taps)-.5;
      vec2 q=at+span*t;
      if(any(greaterThan(abs(q-.5),vec2(.5))))continue;
      vec4 s=texture2D(image,q);
      vec3 sampleGo=texture2D(travel,q).xyz;
      float same=1.-smoothstep(.05,.18,abs(sampleGo.z-go.z));
      float mismatch=length((go.xy-sampleGo.xy)*shutter/pixel);
      float depthGap=abs(s.a-z);
      float k=same*(1.-smoothstep(.045,.31,depthGap)*smoothstep(.75,5.,mismatch));
      k*=1.-smoothstep(.15,.55,depthGap);
      sum+=min(s.rgb*s.rgb,vec3(49.))*k;w+=k;
    }
    if(w>.01)c=mix(c,sqrt(sum/w),smoothstep(.75,1.6,far));
  }
  #endif
  else{
    vec3 n=texture2D(image,at+vec2(0.,pixel.y)).rgb,s=texture2D(image,at-vec2(0.,pixel.y)).rgb,e=texture2D(image,at+vec2(pixel.x,0.)).rgb,o=texture2D(image,at-vec2(pixel.x,0.)).rgb;
    vec3 low=min(c,min(min(n,s),min(e,o))),high=max(c,max(max(n,s),max(e,o)));
    // Restore along fine lines. Bound overshoot by local range to avoid
    // ringing against bright snow and around moving dark silhouettes.
    vec3 lum=vec3(.26,.64,.10);
    float contrast=dot((high-low)/max(high+low,vec3(.065)),lum);
    float amount=mix(1.04,.18,smoothstep(.078,.45,contrast));
    vec3 along=abs(n-s),across=abs(e-o);
    vec3 direction=mix(.5*(n+s),.5*(e+o),smoothstep(-.075,.075,dot(along-across,lum)));
    vec3 detail=c-mix(.25*(n+s+e+o),direction,.58);
    vec3 limit=min(.075*(high-low),vec3(.022));
    #ifdef CINEMA
    amount*=.5;
    #endif
    c=clamp(c+detail*amount*(1.-smoothstep(.32,.75,far)),max(vec3(0.),low-limit),high+limit);
  }
  #ifdef CINEMA
  // The glass bends red and blue by different amounts, more so far out.
  {
    vec2 fringe=(at-.5)*dot(at-.5,at-.5)*glass.y*4.;
    vec3 here=texture2D(image,at).rgb;
    // The shutter has already drawn out what moves.
    float sharp_=1.-smoothstep(.6,2.5,far);
    c.r=max(0.,c.r+(texture2D(image,at+fringe).r-here.r)*sharp_);c.b=max(0.,c.b+(texture2D(image,at-fringe).b-here.b)*sharp_);
  }
  if(focus.y>0.){
    // What lies out of focus. Behind first, then what spreads in front.
    float out_=focus.y*(1.-focus.x*exp2(-z))/pixel.y;
    vec3 far_=vec3(0.);vec4 near_=vec4(0.);
    for(int i=0;i<4;i++){vec2 q=at+halfTexel*(vec2(i&1,i>>1)-.5)*.9;far_+=.25*textureLod(behind,q,0.).rgb;near_+=.25*textureLod(before,q,0.);}
    vec3 L_=mix(c*c,far_,smoothstep(.7,1.9,out_));
    c=sqrt(mix(L_,near_.rgb,max(near_.a,smoothstep(1.2,3.,-out_))));
  }
  #endif
  if(airy>.5){
    vec4 a=airAt(at);
    // Behind the car no cloud takes the road away altogether.
    float most=1.-.24*guard,k=min(1.,most/max(.001,1.-a.a));
    c=c*(1.-(1.-a.a)*k)+a.rgb*k;
  }
  // From here on it is light, not its square root.
  vec3 L=c*c;
  vec3 halo=textureLod(glow,vScreen,1.2).rgb*.40+textureLod(glow,vScreen,2.9).rgb*.33+textureLod(glow,vScreen,4.6).rgb*.27;
  // Rays from the edges of the iris, or from the lashes of an eye.
  L+=textureLod(rayMap,vScreen,0.).rgb*rayGain;
  #ifdef CINEMA
  // Bright light goes through the film, comes back from its base and reddens
  // the edge of what is dark beside it.
  L+=max(vec3(0.),textureLod(glow,vScreen,1.6).rgb-.35*L)*vec3(.105,.026,.006)*glass.w;
  if(sunSeen>0.){
    float aspect=pixel.y/pixel.x;vec2 d=(vScreen-sunAt.xy)*vec2(aspect,1.);
    L+=textureLod(starMap,.5+d/.95,0.).rgb*vec3(1.,.95,.86)*sunSeen*2.7;
    L+=ghosts(vScreen,aspect)*vec3(.025,.022,.018)*sunSeen;
    L+=vec3(.10,.082,.058)*sunSeen*exp(-2.1*length(d));
  }
  #endif
  L+=halo*.054+textureLod(glow,vScreen,6.2).rgb*vec3(.036,.032,.030);
  // Internal lens reflection opposite a bright source. The bloom mask
  // supplies visibility, so passing a tree also cuts the ghost.
  vec2 ghost=.5-r*.82;
  vec3 glare=textureLod(glow,ghost,3.8).rgb;
  float coating=.79+.21*hash(floor(vScreen*vec2(460.,310.)));
  float exposed=texture2D(gain,vec2(.5)).r*moodGain;
  // In a dark tunnel the eye is wide open and would show it as a green stain.
  L+=glare*vec3(.008,.011,.009)*smoothstep(.02,.14,corner)*coating/(1.+.9*max(0.,exposed*exposed-1.));
  // Distance of this area from middle grey, in stops. Open up shade by up to
  // one and a half and hold back snow and cloud by up to .6.
  vec2 line=texture2D(guideMap,vScreen).rg;
  float stops=line.x*log2(max(dot(L,vec3(.26,.64,.10)),.0008))+line.y+log2(max(exposed,.01))+2.2;
  // Film sees the whole frame at once; an eye does not.
  #ifdef CINEMA
  float reach_=localRange*.6;
  #else
  float reach_=localRange;
  #endif
  // From the driver's seat the cabin stays what it is, a dark room.
  L*=exposed*exp2(reach_*(stops<0.?mix(1.6,.38,aboard*smoothstep(.8,1.,go.z))*(1.-exp(.32*stops)):-.62*(1.-exp(-.42*stops))));
  #ifdef CINEMA
  L*=.91*(1.04-glass.z*corner*(1.1+1.2*corner));
  #else
  L*=1.05-.62*corner;
  #endif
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
  vec3 v=negative(L);
  float grey=dot(v,vec3(.2126,.7152,.0722));
  v=clamp(grey+(1.+chroma)*(v-grey),0.,1.);
  // Grain that belongs to the midtones, and dither for the sky.
  float g=hash(gl_FragCoord.xy+fract(moment*7.13)*vec2(517.,331.))+hash(gl_FragCoord.yx+fract(moment*3.71)*vec2(217.,731.))-1.;
  #ifdef CINEMA
  // Each layer has its own grains. Together they are mostly grey.
  vec2 seat=gl_FragCoord.xy/max(1.,grain*1.35);float roll=floor(fract(moment*24.)*7919.+floor(moment*24.))*1.37;
  vec3 speck=vec3(clump(seat,roll),clump(seat+37.,roll+91.),clump(seat+71.,roll+17.))+.55*clump(seat*.47,roll+53.);
  speck=mix(vec3(dot(speck,vec3(.34))),speck,.42);
  v+=speck*filmGrain*(.012+.115*grey*(1.-grey)*(1.-.45*grey))+g*.0035;
  #else
  v+=g*(.0045+.013*grey*(1.-grey));
  #endif
  gl_FragColor=vec4(v,1.);
}`

// A photograph: the light of many exposures, each through another point of the
// lens and at another moment, added up before anything is developed.
const expose=depthOf+`
layout(location=0) out vec4 light;
layout(location=1) out vec4 kind;
uniform sampler2D image,travel,air;
uniform float airy,guard,part;
uniform vec2 airPixel;
in vec2 vScreen;
void main(){
  vec4 frame=texelFetch(image,ivec2(gl_FragCoord.xy),0);vec3 c=frame.rgb;
  if(airy>.5){
    vec4 a=texture(air,vScreen);
    float most=1.-.24*guard,k=min(1.,most/max(.001,1.-a.a));c=c*(1.-(1.-a.a)*k)+a.rgb*k;
  }
  light=vec4(min(c*c,vec3(49.)),min(frame.a,20.))*part;
  kind=vec4(0.,0.,texelFetch(travel,ivec2(gl_FragCoord.xy),0).z,1.)*part;
}`
const mean=`
layout(location=0) out vec4 picture;
layout(location=1) out vec4 motion;
uniform sampler2D plate,plateKind;
uniform float part;
void main(){
  vec4 c=texelFetch(plate,ivec2(gl_FragCoord.xy),0)*part;
  picture=vec4(sqrt(max(c.rgb,0.)),c.a);
  motion=vec4(0.,0.,texelFetch(plateKind,ivec2(gl_FragCoord.xy),0).z*part,0.);
}`

function pass(shader,uniforms,glsl=null,vertex='varying vec2 vScreen;void main(){vScreen=position.xy*.5+.5;gl_Position=vec4(position,1.);}'){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
   uniforms,vertexShader:vertex,
   fragmentShader:shader,depthWrite:false,depthTest:false,glslVersion:glsl
 }))
 mesh.frustumCulled=false
 return mesh
}
const M=()=>new T.Matrix4(),V=()=>({value:new T.Vector2()})
export class Optics{
 constructor(renderer){
   this.draw=new T.OrthographicCamera()
   // Every target here is half precision. Some chips offer only that.
   const float=renderer.extensions.has('EXT_color_buffer_float'),type=float||renderer.extensions.has('EXT_color_buffer_half_float')?T.HalfFloatType:T.UnsignedByteType
   const depth=new T.DepthTexture(1,1,T.UnsignedIntType),flat={type,depthBuffer:false}
   this.hdr=type===T.HalfFloatType;this.type=type;this.renderer=renderer
   this.main=new T.WebGLRenderTarget(1,1,{depthTexture:depth,type,samples:this.hdr&&new URLSearchParams(location.search).get('msaa')!=='on'?0:2})
   // Two pictures in one go: what is seen, and how it moved.
   this.history=new T.WebGLRenderTarget(1,1,{...flat,count:2})
   this.current=this.history.clone()
   // Object IDs are discrete, including at the subpixel shutter taps.
   for(const target of [this.history,this.current]){
     const motion=target.textures[1]
     motion.minFilter=motion.magFilter=T.NearestFilter
   }
   this.bloom=new T.WebGLRenderTarget(1,1,{...flat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   this.meter=new T.WebGLRenderTarget(1,1,flat)
   this.gain=this.meter.clone()
   // Large areas of light for the local exposure, and the line that fits them.
   this.zone=new T.WebGLRenderTarget(240,135,{type,format:T.RGFormat,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   this.guide=new T.WebGLRenderTarget(80,45,{type,format:T.RGFormat,depthBuffer:false});this.oldGuide=this.guide.clone()
   this.air=new T.WebGLRenderTarget(1,1,flat)
   this.airy_=new T.WebGLRenderTarget(1,1,flat)
   this.rough=new T.WebGLRenderTarget(1,1,{...flat,count:2})
   if(float){const b=this.rough.textures[1];b.format=T.RGBFormat;b.type=T.UnsignedInt101111Type;b.internalFormat='R11F_G11F_B10F'}
   this.cloudy=new T.WebGLRenderTarget(1,1,flat);this.beams=this.rough.clone();this.lightReady=false
   this.last=M();this.body=M();this.inv=M();this.at=new T.Vector4()
   this.location=new T.Vector3(1e8,0,0)
   this.parts=[];this.orientation=new T.Quaternion()
   this.frame=0;this.ink=new T.Color()
   this.u={air:{value:this.air.texture},cloudy:{value:this.cloudy.texture},airy:{value:0},airPixel:V(),focus:V(),lens:V(),grain:{value:1},spread:V(),interval:{value:0},inside:{value:0},meter:{value:null},gain:{value:null},hdr:{value:null},history:{value:null},oldMotion:{value:null},zmap:{value:depth},
     partPrevious:{value:Array.from({length:PARTS},M)},timeRatio:{value:1},
     previous:{value:M()},carPrevious:{value:M()},local:{value:M()},shake:V(),historyPixel:V(),pixel:V(),shutter:{value:0},retention:{value:0},
     image:{value:null},travel:{value:null},glow:{value:this.bloom.texture},raw:{value:this.rough.textures[0]},raw3d:{value:this.main.texture},turnOf:{value:0},beams:{value:this.beams.textures[0]},bounce:{value:this.beams.textures[1]},rawBounce:{value:this.rough.textures[1]},bounceGain:{value:1.9},zone:{value:null},oldGuide:{value:null},guideMap:{value:null},negativeMap:{value:null},zonePixel:{value:new T.Vector2(1/240,1/135)},localRange:{value:this.hdr?1:0},aboard:{value:0},wide:{value:this.hdr?1:0},worldTo:{value:M()},above:{value:null},aboveAt:{value:new T.Vector4()},
     toWorld:{value:M()},skimmed:{value:1},eyeAt:{value:new T.Vector3()},eyeDir:{value:new T.Vector3()},tanHalf:V(),march:{value:1},
     adaptive:{value:0},rush:{value:0},guard:{value:0},moment:{value:0},heat:{value:new T.Vector3()},strength:{value:0},heatDepth:{value:0},brakeHaze:{value:0},plumes:{value:Array.from({length:4},()=>new T.Vector4())}}
 }
 /** The passes share light and sky with the scene, so they need its values. */
 attach(stage,common){
   const {u}=this
   u.heatTime=stage.u.t;u.moodGain=stage.u.moodGain;u.rayGain={value:.05};u.airShaft=stage.u.airShaft;u.grade=stage.u.grade;u.hdr.value=this.airy_.texture
   this.lens=new Lens(this,pass)
   this.compose=pass(compose(common),{...stage.u,...u})
   stage.banks_.make(common,u)
   this.airLight=pass(airLight(common),{...stage.u,...u},T.GLSL3)
   this.smoothAir=pass(smoothAir,u,T.GLSL3)
   this.integrate=pass(integrate,u,T.GLSL3)
   this.bright=pass(bright,u)
   this.adapt=pass(adapt,u)
   this.zones=pass(zones,u)
   this.fitLine=pass(guide,u)
   this.develop=pass(develop,u)
   this.negative=new Negative(this.renderer,this.type,pass);u.negativeMap.value=this.negative.map.texture
   // The same developer with a camera in front of it, for films and photographs.
   const cut=develop.indexOf('void main(){')
   this.cinema=pass(develop.slice(0,cut)+cinema+'\n'+develop.slice(cut),u,null,sunVertex)
 }
 track(root){this.parts=trackParts(root)}
 /** A new shot: nothing of the last picture can be reused. */
 cuts(stage,c){
   const camera=stage.camera
   return camera.position.distanceToSquared(this.location)>25||stage.view!==this.view||
    Math.abs(camera.quaternion.dot(this.orientation))<.985||
    Math.abs(camera.projectionMatrix.elements[5]/this.zoom-1)>.09||
    c.time<this.clock||c.time-this.clock>.1
 }
 render(stage,c){
   const {renderer:r,scene,camera,body}=stage
   const {width:ow,height:oh}=r.domElement
   const [w,h]=stage.fit.hold||!stage.fit.ready?[ow,oh]:stage.internal
   const {main,current,history,bloom,u,rough}=this
   const cut=this.cuts(stage,c),dt=c.time-this.clock
   const exposure=shutterSeconds(dt,cut)
   stage.u.exposureSeconds.value=exposure
   u.shutter.value=this.hdr&&exposure?exposure/dt:0
   u.timeRatio.value=dt>0&&this.lastDT>0?Math.min(4,dt/this.lastDT):1
   this.lastDT=dt
   const fast=stage.fit.rate>90&&!stage.fit.hold
   if(w!==main.width||h!==main.height||fast!==this.fast){
     this.fast=fast
     main.setSize(w,h);this.airy_.setSize(w,h)
     // Everything measured in pixels was tuned at 1920 by 1080.
     const k=u.grain.value=Math.sqrt(w*h/2073600)
     const bw=Math.ceil(w/4/k),bh=Math.ceil(h/4/k);bloom.setSize(bw,bh)
     // The broad light and fog resolve temporally. On very short
     // refresh intervals reserve more samples for the final picture.
     // Keep the 2:1 grid in stills. At high refresh, reproject the
     // broad lighting from a smaller target, independent of the scene.
     // At high refresh scale only diffuse light and air. Protect small
     // inputs from a second large reduction when reconstructing.
     const divisor=(fast?Math.max(2.5,Math.min(3,3*k)):2)*Math.max(1,k),aw=Math.ceil(w/divisor),ah=Math.ceil(h/divisor)
     this.lightReady=false
     for(const t of [this.air,rough,this.beams,this.cloudy])t.setSize(aw,ah)
     u.airPixel.value.set(1/aw,1/ah)
     u.pixel.value.set(1/w,1/h);u.spread.value.set(Math.max(0,1/bw-4/w)*.25,Math.max(0,1/bh-4/h)*.25)
   }
   // The last picture keeps its old size for one more frame, so a change of
   // resolution loses no history.
   if(current.width!==ow||current.height!==oh)current.setSize(ow,oh)
   u.historyPixel.value.set(1/history.width,1/history.height)
   u.pixel.value.set(1/w,1/h)
   const {plate}=stage,j=plate?.at||jitter[this.frame++&15],proj=camera.projectionMatrix,jx=2*j[0]/w,jy=2*j[1]/h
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
   try{
    if(this.primed!==false&&stage.vehicle?.visible){stage.prime?.(r,camera);r.autoClear=false}
    r.render(scene,camera)
   }finally{r.autoClear=true;stage.visibility?.restore()}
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
   updateParts(this.parts,u.partPrevious.value,this.last,this.inv)
   u.retention.value=cut||!this.hdr?0:.88
   u.adaptive.value=fast||(!stage.fit.hold&&stage.thrift>0)?1:0
   const pace=Math.max(0,Math.min(1,(Math.abs(c.u||0)-27)/40));u.rush.value=pace*pace*(3-2*pace)
   u.interval.value=cut?10:Math.max(0,dt)
   u.inside.value=stage.u.shade.value;u.aboard.value=stage.view===2?1:0
   u.moment.value=stage.u.t.value
   this.location.copy(camera.position)
   this.orientation.copy(camera.quaternion);this.zoom=proj.elements[5]
   this.view=stage.view
   this.clock=c.time
   this.body.copy(body.matrixWorld)
   proj.elements[8]=cx;proj.elements[9]=cy
   this.last.multiplyMatrices(proj,camera.matrixWorldInverse)
   const n=camera.near,f=camera.far;u.lens.value.set(n*f/(f-n),f/(f-n))
   u.tanHalf.value.set(1/proj.elements[0],1/proj.elements[5]);u.skimmed.value=proj.elements[5]
   u.eyeAt.value.copy(camera.position);camera.getWorldDirection(u.eyeDir.value)
   this.haze(stage,c)
   u.march.value=stage.u.airShaft.value.x>.02?1:0
   u.turnOf.value=plate?plate.k*.61803%1:cut?0:(this.frame&7)*.61803%1
   u.history.value=history.texture
   const retained=u.retention.value
   if(!this.lightReady)u.retention.value=0
   r.setRenderTarget(rough);r.render(this.airLight,this.draw)
   this.lightReady=true;u.retention.value=retained
   r.setRenderTarget(this.beams);r.render(this.smoothAir,this.draw)
   stage.banks_.draw(this.cloudy)
   r.setRenderTarget(this.airy_);r.render(this.compose,this.draw)
   u.airy.value=stage.fx?.active?1:0;u.guard.value=stage.fx?.u.guard.value||0
   if(u.airy.value)this.breathe(stage)
   u.history.value=history.texture
   u.oldMotion.value=history.textures[1]
   r.setRenderTarget(current);r.render(this.integrate,this.draw)
   u.pixel.value.set(1/ow,1/oh)
   u.image.value=current.texture;u.travel.value=current.textures[1]
   if(plate)this.expose(ow,oh,plate.k)
   else this.finish(stage,ow,oh)
   this.current=history;this.history=current
 }
 /** Add this picture to the photograph. */
 expose(w,h,k){
   const {renderer:r,u}=this
   if(!this.plate){
     const deep=r.extensions.has('EXT_float_blend')&&r.extensions.has('EXT_color_buffer_float')
     this.plate=new T.WebGLRenderTarget(1,1,{type:deep?T.FloatType:T.HalfFloatType,count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
     this.plate.textures[1].type=T.HalfFloatType
     // Half precision runs out of steps in a long sum. Give it small parts.
     u.part={value:1};this.share=deep?1:1/64
     u.plate={value:this.plate.textures[0]};u.plateKind={value:this.plate.textures[1]}
     this.adding=pass(expose,u,T.GLSL3);Object.assign(this.adding.material,{transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation})
     this.averaging=pass(mean,u,T.GLSL3)
   }
   if(this.plate.width!==w||this.plate.height!==h)this.plate.setSize(w,h)
   u.part.value=this.share
   r.setRenderTarget(this.plate);if(!k){const a=r.getClearAlpha();r.setClearAlpha(0);r.clear();r.setClearAlpha(a)}
   r.autoClear=false;r.render(this.adding,this.draw);r.autoClear=true
 }
 /** Develop what n exposures have added up to. */
 print(stage,n){
   const {renderer:r,u,current}=this,{width:w,height:h}=this.plate
   u.part.value=1/(n*this.share)
   r.setRenderTarget(current);r.render(this.averaging,this.draw)
   u.image.value=current.texture;u.travel.value=current.textures[1]
   u.pixel.value.set(1/w,1/h);u.interval.value=10;u.shutter.value=0;u.heat.value.z=0;u.brakeHaze.value=0;u.airy.value=0
   this.finish(stage,w,h)
 }
 dropPlate(){this.plate?.dispose()}
 /** From light to the picture on the screen. */
 finish(stage,ow,oh){
   const {renderer:r,u,bloom}=this,push=u.moodGain.value
   u.moodGain.value=push*2**(stage.lens?.ev||0)
   if(stage.lens)this.lens.set(stage,stage.lens);else if(this.filmed)this.lens.off()
   this.filmed=!!stage.lens
   u.rayGain.value=stage.lens?.085:stage.view===2?.022:.045
   r.setRenderTarget(bloom);r.render(this.bright,this.draw)
   u.meter.value=this.meter.texture
   r.setRenderTarget(this.gain);r.render(this.adapt,this.draw)
   u.gain.value=this.gain.texture
   if(this.hdr){
     r.setRenderTarget(this.zone);r.render(this.zones,this.draw)
     u.zone.value=this.zone.texture;u.oldGuide.value=this.oldGuide.texture
     r.setRenderTarget(this.guide);r.render(this.fitLine,this.draw)
     u.guideMap.value=this.guide.texture
     const line=this.guide;this.guide=this.oldGuide;this.oldGuide=line
   }
   this.negative.update(r,this.draw,u.grade)
   this.lens.glints(r,bloom,stage.lens?u.iris.value.z:.055)
   if(stage.lens)this.lens.drag(r,ow,oh,stage.lens.sharp)
   if(stage.lens&&u.focus.value.y>0)this.lens.defocus(r,ow,oh)
   r.setRenderTarget(null);r.render(stage.lens?this.cinema:this.develop,this.draw)
   const prev=this.meter;this.meter=this.gain;this.gain=prev
   u.moodGain.value=push
 }
 /** The heights around the car from straight above, with their averages. */
 survey(r,depth,top,range,base){
   if(!this.hdr)return
   if(!this.heights){
     this.heights=new T.WebGLRenderTarget(320,320,{type:T.HalfFloatType,format:T.RedFormat,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
     this.lift=pass('uniform sampler2D down;uniform vec2 span;varying vec2 vScreen;void main(){float d=texture2D(down,vec2(vScreen.x,1.-vScreen.y)).r;gl_FragColor=vec4(d>=1.?-60.:span.x-d*span.y);}',{down:{value:depth},span:{value:new T.Vector2()}})
   }
   this.lift.material.uniforms.span.value.set(top-base,range);r.setRenderTarget(this.heights);r.render(this.lift,this.draw);r.setRenderTarget(null);this.u.above.value=this.heights.texture
 }
 /** Where the hot air of the exhaust is on the screen, and how hot. */
 haze(stage,c){
   const {u,at}=this,h=u.heat.value;h.z=0;u.strength.value=0
   u.brakeHaze.value=0
   if(stage.view!==0)return
   const brakes=stage.fx?.heat,speed=Math.abs(c.u)
   if(brakes&&speed<35&&Math.max(...brakes)>.32){
     u.brakeHaze.value=(1-speed/35)*1.75
     for(let i=0;i<4;i++){
       const plume=u.plumes.value[i],hot=Math.max(0,brakes[i>>1]-.32)
       at.set(i%2?.91:-.91,.73,(i<2?-1.296:1.161)+speed*.016,1).applyMatrix4(stage.body.matrixWorld).applyMatrix4(this.last)
       if(at.w<1||!hot){plume.z=0;continue}
       plume.set(.5+.5*at.x/at.w,.5+.5*at.y/at.w,(.045+.15*hot)/(at.w*u.tanHalf.value.y),Math.log2(at.w))
     }
   }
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
