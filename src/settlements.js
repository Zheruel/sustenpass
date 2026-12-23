import {yards} from './yards.js'
import {facade,roofs} from './joinery.js'
import * as T from 'three'
import {shader,vec,Batch,face,rand,obox,add,mult} from './graphics.js'
import {clamp,mix} from './route.js'

// The survey provides untextured roof and wall triangles. Facade dimensions and
// eave heights come from joining contiguous CityGML triangles in buildings.py.
const villageShader=`
  uniform sampler2D wood,roof,concrete,wall,rock,needles;
  void main(){
    float style=floor(vC.x*.5+.0001);
    vec3 col=vec3(vC.x-style*2.,vC.yz);
    vec3 eye=cameraPosition-vP;
    float d=length(eye);
    vec3 n=normalize(vN);
    n*=dot(n,eye)>0.?1.:-1.;
    vec2 uv=vUV;
    float vis=shadeAt(vP,n);
    float ao=1.;
    vec3 reflection=vec3(0.);
    if(style==1.||style==2.||style==8.||style==10.){
      vec3 plaster=texture2D(concrete,uv*.29).rgb;
      float c=.62+plaster.g*.64;
      float ht=uv.y;
      if(style==1.||style==10.) {
        vec2 board=style==10.?uv:uv.yx;
        float seam=fract(board.x/.196+.003*fb(uv*2.7));
        vec3 timber=texture2D(wood,board*vec2(.886,.397)).rgb;
        vec3 side=normalize(vec3(n.z,0.,-n.x)+1e-4),over_=style==10.?side:vec3(0.,1.,0.);
        float ridge_=texture2D(wood,(board+vec2(.006,0.))*vec2(.886,.397)).g-timber.g,near=1.-smoothstep(9.,38.,d);
        float ash=fb(vec2(floor(board.x/.196)+.5,board.y*.22));
        col*=vec3(1.11,1.08,1.07)*(.324+2.031*timber)*(.721+.481*ash);
        float aa=min(.24,.57*fwidth(board.x/.196));
        col*=.62+.38*smoothstep(.011-aa,.051+aa,min(seam,1.-seam));
        if(style==10.||ht>2.4)n=normalize(n+over_*(ridge_*2.4+.55*(smoothstep(.10,.0,seam)-smoothstep(.90,1.,seam)))*near);
        col*=1.+.17*(1.-smoothstep(.0,.076+aa,abs(seam-.921)));
        col=mix(col,vec3(col.g)*vec3(1.04,1.,.98),.299*smoothstep(.46,.79,fb(uv*.37)));
        // Sun burns the boards brown, rain washes them grey in runs.
        float run=fb(vec2(uv.x*5.3,uv.y*.45)),old=fb(vec2(uv.x*.8+3.,uv.y*1.1));
        col*=.70+.50*run;col=mix(col,vec3(dot(col,vec3(.3,.55,.15)))*vec3(1.10,1.,.89),.24+.42*smoothstep(.48,.75,old));
        if(ht<2.30&&style==1.)col=vec3(.846,.825,.779)*c;
        if(abs(ht-2.32)<.082&&style==1.)col=vec3(.245,.159,.079);
      }
      if(style==2.)col*=c*(.92+.137*fb(uv*1.17))+.042;
      if(style==2.||style==1.&&ht<2.23){
        // Plaster: patched by hand, stained below the sills, splashed at the foot.
        float run=fb(vec2(uv.x*4.7,uv.y*.33)),patchy=fb(uv*.83),foot=1.-smoothstep(.25,.95,ht+.6*(fb(uv*3.1)-.5));
        col*=.93+.10*patchy;col*=mix(vec3(1.),vec3(.80,.79,.75),smoothstep(.58,.9,run)*.15);
        // Trowel marks catch the light that comes from the side.
        vec3 side=normalize(vec3(n.z,0.,-n.x)+1e-4);vec2 q=uv*.93;float h0=texture2D(concrete,q).g,near=1.-smoothstep(8.,34.,d);
        n=normalize(n+(side*(texture2D(concrete,q+vec2(.012,0.)).g-h0)+vec3(0.,1.,0.)*(texture2D(concrete,q+vec2(0.,.012)).g-h0))*near*1.5);
        col=mix(col,col*vec3(.70,.67,.58),foot*.6);
      }
      if(ht<.30||style==8.){
        vec2 t=uv+vec2(.021,.017)*(plaster.r-.36)+.012*fb(uv*6.4);
        float bed=t.y*5.22;
        vec2 st=vec2(t.x*(2.54+.641*noise(vec2(floor(bed),2.)))+floor(bed)*.473,bed);
        vec2 gap=abs(fract(st)-.5);
        float edge=max(gap.x,gap.y);
        vec3 grain=texture2D(rock,t*vec2(.923,1.01)).rgb;
        float aa=clamp(.42*fwidth(edge),.003,.095);
        float joint=smoothstep(.474-aa,.495+aa,edge+.013*grain.g);
        col=(vec3(.316,.314,.295)+grain*.556)*(.863+.31*noise(floor(st)));
        col*=1.-.263*joint-.099*smoothstep(.423,.49,edge);
      }
      ao=.64+.36*smoothstep(-.4,.85,ht);
    }else if(style==3.||style==11.){
      // uv.y runs down the slope in metres.
      vec3 slate=texture2D(roof,uv*.61).rgb,down=vec3(n.x*n.y,n.y*n.y-1.,n.z*n.y);float steep=length(down);down=steep>.02?down/steep:vec3(1.,0.,0.);vec3 across=cross(n,down);
      float moss=fb(uv*.43)*.7+.3*fb(uv*2.1),streak=fb(vec2(uv.x*2.9,uv.y*.31)),clay=step(col.b*1.5,col.r);
      if(n.y<-.01){
        float aa=min(.24,.6*fwidth(uv.x/.17)),seam=abs(fract(uv.x/.17)-.5);
        col=vec3(.392,.306,.226)*(.52+texture2D(wood,uv*vec2(.783,.398)).g*1.4)*(1.-.45*smoothstep(.46-aa,.495+aa,seam))*(.86+.28*noise(vec2(floor(uv.x/.17),3.)));
        reflection=col*.13;
      }else if(style==11.){
        // Sheet metal with standing seams, dull after years of snow.
        float x=uv.x/.53,aa=fwidth(x),f=fract(x)-.5,near=1.-smoothstep(.10,.35,aa);
        col*=(.82+.26*fb(uv*vec2(1.7,.6)))*(.90+.18*slate.g)*(1.-.16*smoothstep(.45,.8,streak));
        col=mix(col,vec3(.36,.25,.18),smoothstep(.68,.86,moss*.6+streak*.4)*.55);
        float rib=smoothstep(.045+aa,.02,abs(f))*near;
        n=normalize(n+across*sign(f)*rib*.9+across*(fb(uv*vec2(1.9,.8))-.5)*.05);col*=1.-.35*smoothstep(.10,.03,f)*step(.0,f)*near;
        vec3 e=eye/d;reflection=skyColour(reflect(-e,n))*(.10+.30*pow(1.-sat(dot(e,n)),4.))*(.4+.6*vis);
      }else{
        float tall=mix(.29,.17,clay),wide=mix(.31,.18,clay),v=uv.y/tall,row=floor(v),f=v-row;
        float x=uv.x/wide+.5*mod(row,2.)+.08*noise(vec2(row,5.)),id=floor(x),g=x-id;
        float aa=max(fwidth(v),fwidth(x)),near=1.-smoothstep(.18,.75,aa);
        float one=noise(vec2(id,row)),two=noise(vec2(id+7.3,row*1.7+2.));
        // The lower end of a clay tile is round, that of a slate is cut.
        float lip=f+clay*.34*pow(abs(g-.5)*2.,3.),gap=min(g,1.-g);
        col*=(.74+.62*slate.g)*mix(1.,.72+.56*one,.35+.65*near);
        float shadow=(1.-smoothstep(.0,.13+aa,f-clay*.02))*.62+(1.-smoothstep(.012,.035+aa,gap))*.42+smoothstep(.93,1.02,lip)*.30;
        col*=1.-min(.75,shadow)*near-.13*(1.-near);
        n=normalize(n+(down*(.10+.13*(one-.5))+across*.14*(two-.5)+across*clay*.5*(g-.5))*near);
        col*=.90+.20*streak;
        col=mix(col,vec3(.27,.31,.15)*(.6+.8*slate.g),smoothstep(.60,.80,moss+.10*(1.-f)*near)*.62);
        col=mix(col,vec3(.50,.50,.44),smoothstep(.70,.80,fb(uv*3.7+9.))*.30);
        reflection=vec3(.050,.058,.075)*max(0.,n.y)*vis*(1.-.6*clay);
      }
    }else if(style==4.){
      vec2 st=abs(uv-.5);
      float rim=max(st.x,st.y);
      vec3 dir=reflect(-eye/max(.001,d),n);
      float a=fb(floor(vP.xz*.35));
      float ridge=.071+.126*sin(dir.x*4.+dir.z*2.)+.166*fb(dir.xz*4.9);
      float detail=fb(dir.xz*36.+dir.y*3.);
      vec3 trees=vec3(.112,.152,.149)*(.56+.93*detail);
      vec3 glass=mix(trees,skyColour(dir)*.635,smoothstep(ridge-.015,ridge+.051,dir.y));
      float blaze=max(0.,dot(dir,sun));glass+=sunTone()*daylight(vP).g*(5.*pow(blaze,700.)+.9*pow(blaze,40.));
      float fres=pow(1.-abs(dot(n,normalize(eye))),3.);
      float fold=.48+.31*sin(uv.x*93.+uv.y*1.71)+.106*sin(uv.x*134.);
      float lace=smoothstep(.186+col.r,.327+col.r,st.x+.079*sin(uv.y*5.3+a*8.));
      vec3 inside=vec3(.047,.062,.066)+vec3(.316,.296,.243)*fold*lace*(.57+col.g*2.);
      reflection=glass*(.36+.86*fres)+inside*.9;
      reflection=reflection*mix(1.,.45,nightfall)+lampLit(vP,uv,fold);
      reflection*=.56+.44*smoothstep(.0,.184,.5-rim);
      col=vec3(.006);
    }else if(style==5.){
      float frame=min(1.,step(.389,abs(uv.x-.5))+step(.421,abs(uv.y-.5)));
      float slot=smoothstep(.08,.27,fract(uv.y*21.));
      col*=mix(mix(.58,1.045,slot),1.,max(frame,smoothstep(12.,52.,d)));
      col*=.63+texture2D(wood,uv*vec2(.22,.62)).g*1.14;
    }else if(style==6.||style==7.){
      float rim=max(abs(uv.x-.5),abs(uv.y-.5));
      vec3 timber=texture2D(wood,uv*vec2(style==6.?.93:2.6,.72)).rgb;
      col*=.32+timber.g*2.15;
      if(style==7.&&(abs(uv.y-.22)<.036||abs(uv.y-.77)<.036||abs(uv.x-.5)<.013))col*=.55;
      if(rim>.469)col*=.27;
      if(style==6.&&abs(uv.x-.5)<.285&&abs(uv.y-.725)<.139)col=vec3(.13,.21,.23);
    }else if(style==9.){
      // Geraniums: round heads of blossom over round leaves, hanging over the box.
      vec2 g=uv*vec2(15.,3.9)+.25*vec2(fb(uv*vec2(40.,11.))-.5,fb(uv*vec2(37.,13.)+7.)-.5),c0=floor(g);
      float leafD=9.,headD=9.,tint=0.,shadeL=0.;vec2 bud=vec2(0.);
      for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
        vec2 c=c0+vec2(i,j);float a=noise(c+.5),b=noise(c*1.7+31.5),k=noise(c*2.3+11.5);
        if(c.y<-1.||c.y>4.)continue;
        vec2 q=g-c-vec2(.2+.6*a,.2+.6*b);float r=length(q);
        if(r<leafD){leafD=r;shadeL=k*(1.-.5*r);}
        if(k>.42){vec2 h=g-c-vec2(.25+.5*b,.3+.5*k);float e=length(h)*(1.35-.4*a);if(e<headD){headD=e;tint=a;bud=h;}}
      }
      float reach=.86-.3*abs(fb(vec2(uv.x*9.,3.))-.5)*2.;
      if(uv.y>reach+.12*(fb(uv*vec2(60.,20.))-.4)||uv.y<.24*fb(vec2(uv.x*13.,9.))||leafD>.66&&headD>.5)discard;
      float petals=fb(bud*7.+tint*20.),blossom=1.-smoothstep(.40,.46,headD+.16*(petals-.5));
      vec3 green=mix(vec3(.10,.2,.045),vec3(.27,.42,.12),shadeL)*(.75+.4*fb(uv*vec2(90.,24.)));
      col=mix(green,col*(.5+.75*petals+.35*tint)*(1.12-.7*headD),blossom);ao=.62+.38*max(blossom,uv.y);
    }
    if(style==0.&&col.r>col.b*1.3&&col.b>col.r*.38){
      // Sawn wood: grain, knots and a winter or forty.
      vec2 q=vec2(vP.x+vP.z,vP.y);float g=fb(q*vec2(31.,7.))*.5+fb(q*vec2(9.,27.))*.5;
      col=mix(col,vec3(dot(col,vec3(.3,.55,.15)))*vec3(1.05,1.,.93),.30)*(.72+.56*g);
    }
    vec3 light=lit(col,n,vis,ao);
    light+=col*skyLight(vec3(.103,.082,.069))*(1.-vis*.71);
    gl_FragColor=vec4(fogged(light+reflection,vP,d),1.);
  }`
const encode=(style,c)=>[c[0]+style*2,c[1],c[2]]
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
  yards(stage,data)
  const tiles=new Map(),rnd=rand(5362)
  const material=shader(stage.u,villageShader)
  for(const [index,[p,s,d,kind,verts,wall,roof,sections]] of data.buildings.entries()){
    const tile=Math.floor(p[0]/110)+Math.floor(p[2]/110)*1000
    if(!tiles.has(tile))tiles.set(tile,[new Batch(),new Batch()])
    const [main,detail]=tiles.get(tile)
    const vs=[]
    for(let i=0;i<verts.length;i+=3)vs.push([p[0]+verts[i]/100,p[1]+verts[i+1]/100,p[2]+verts[i+2]/100])
    const hotel=kind===2,church=kind===1,barn=kind===3
    const plaster=church||s===10986||s===11019||s===384||s===412||s===450||(!hotel&&!barn&&s>600&&rnd()<.27)
    const style=plaster?2:kind===2&&s>16000?8:barn?10:1
    const tint=plaster?mult(white,.894+rnd()*.12):mult([.476,.304,.194],.75+rnd()*.55)
    const metal=barn&&rnd()<.42;const tilesCol=metal?mult([.47,.475,.48],.85+rnd()*.3):rnd()<.115&&!church&&!hotel?[.535,.267,.172]:mult([.396,.394,.401],.681+rnd()*.432)
    const paint=s===16033||s===391?palette[0]:s===16152?palette[2]:s===11019||s===384?palette[1]:s===412?palette[4]:palette[Math.floor(rnd()*palette.length)]
    const near=stage.road.at(s)
    let topArea=0,chimney
    for(const tri of [wall,roof]){
      const isRoof=tri===roof
      const col=encode(isRoof?metal?11:3:style,isRoof?tilesCol:tint)
      for(let i=0;i<tri.length;i+=3){
        const a=vs[tri[i]],b=vs[tri[i+1]],c=vs[tri[i+2]],n=face(a,b,c)
        const len=Math.hypot(n[0],n[2])
        const tx=len>.028?n[2]/len:1,tz=len>.028?-n[0]/len:0
        const uv=[a,b,c].map(q=>{
          const x=q[0]-p[0],z=q[2]-p[2],y=q[1]-p[1]
          return [x*tx+z*tz,isRoof?-(tz*x-tx*z)*n[1]-len*y:y]
        })
        main.tri(a,b,c,col,uv)
        if(!isRoof)continue
        const area=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))
        if(area>topArea){chimney=mult(add(add(a,b),c),1/3);topArea=area}
      }
    }
    if(d>153)continue
    const full=d<51||hotel||church
    for(const [j,section] of sections.entries())facade(detail,p,section,kind,paint,rnd,s,near,data.yards[0][index][j],plaster,full)
    if(full)roofs(detail,p,vs,roof,tilesCol)
    if(church)chapel(main,p)
    else if(!barn&&chimney&&topArea>14.){
      obox(main,add(chimney,up,.46),[.263,0,0],[0,.977,0],[0,0,.254],mult(white,.68))
      obox(main,add(chimney,up,1.38),[.334,0,0],[0,.075,0],[0,0,.339],dark)
      ;(stage.chimneys||=[]).push([...add(chimney,up,1.95),s]);obox(main,add(chimney,up,1.67),[.154,0,0],[0,.241,0],[0,0,.156],zinc)
    }
  }
  for(const [main,detail] of tiles.values()){
    const b=main.mesh(material,stage.scene)
    const sphere=b.geometry.boundingSphere
    stage.chunk(b,sphere.center,sphere.radius,2300)
    const m=detail.mesh(material,stage.scene)
    if(m)stage.chunk(m,sphere.center,sphere.radius,640)
  }
}

