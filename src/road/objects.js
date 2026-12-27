import {grainy} from '../world/land.js'
import {graniteShader} from '../masonry.js'
import {footwayShade} from '../footways.js'
import {timberPost,galvanized} from '../guardrails.js'
import {cutShader} from '../cuttings.js'
import {slabShader} from '../world/slabs.js'
import {shader} from '../graphics.js'
import {grimeShader} from './grime.js'

// Everything that stands or hangs beside the road.
const objectShader=grainy+grimeShader+slabShader+`
uniform sampler2D wall,wallN,concrete,concreteN,rock,rockN,crag,cragT,earth,wood;
uniform float style;
void main(){
  vec3 n=normalize(vN);
  if(dot(n,cameraPosition-vP)<0.)n=-n;
  vec3 normal=n;
  float away=length(cameraPosition-vP),d=length((cameraPosition+lodShift)-vP);
  float ao=1.;
  vec3 base=vC;
  vec3 tex;
  float soak=0.,open_=1.;
  ${graniteShader} if(style==1.){
    vec3 nB=texture2D(wallN,vUV).rgb*2.-1.;
    vec3 b=texture2D(wall,vUV).rgb;
    normal=normalize(n+vec3(-n.z*nB.x,nB.y,n.x*nB.x)*.91);
    tex=mix(b,vec3(b.g),.48);ao*=.47+.53*smoothstep(.04,.43,b.g);
    vec2 uv=vec2(dot(vP.xz,vec2(.73,.67)),vP.y);
    float damp=smoothstep(.36,.79,fb(uv*vec2(.59,.19))+.08*fb(uv*6.));
    float speck=texture2D(rock,vP.xz*.45+uv*.69).g;
    base*=tex*(.74+.28*fb(vP.xz*.78+vP.y*.32)+.33*speck);
    base*=mix(vec3(1.),vec3(.71,.783,.706),damp);
  } else if(style==2.||style==5.){
    vec3 b=texture2D(concrete,vUV).rgb;
    vec3 nB=texture2D(concreteN,vUV).xyz*2.-1.;
    normal=normalize(n+vec3(-n.z*nB.x,nB.y,n.x*nB.x)*.77);
    base*=b*(1.14+.15*fb(vP.xz*.62));
  } else if(style==11.){
    ${footwayShade}
  } else if(style==0.&&vUV.x< -7.){
    ${timberPost}
  } else if(style==0.&&vUV.x<-.5){
    // Dust and splash dry around the foot of a roadside post.
    float grit=texture2D(concrete,vP.xz*1.8+vP.y*.63).g;
    base*=.87+.22*grit-.42*(1.-smoothstep(.02,.66,vUV.y+.17*(grit-.5)));
    if(d<90.){
      // Spots of road dirt higher up and the streaks rain drew through them.
      vec4 g=grime(vec2(vP.x+vP.z,-vP.y)*1.3);
      base*=1.-.3*smoothstep(.1,.55,g.g)*smoothstep(.3,.9,vUV.y);
      base=mix(base,SPRAY*(.8+.4*g.r),(1.-smoothstep(.15,.85,vUV.y+.3*(g.r-.5)))*smoothstep(.5,.88,g.a)*.9);
    }
  } else if(style==0.&&base.r>base.b*1.3&&base.b>base.r*.38){
    vec2 q=vec2(vP.x+vP.z,vP.y);float g=fb(q*vec2(43.,5.))*.6+fb(q*vec2(11.,1.3)+9.)*.4;
    // Pickets and posts: grey where the rain gets at them.
    base=mix(base,vec3(dot(base,vec3(.3,.55,.15)))*vec3(1.04,1.,.94),.30+.45*g)*(.66+.62*g);
  } else ${cutShader}
  if(style==1.||style==2.||style==9.||style==10.){
    bool portal=style<3.&&vUV.y< -32.;
    float up=-10.;
    // Walls count their height over the road in v, marker stones too.
    if(style==10.||style==9.&&vUV.x< -1.5)up=vUV.y;
    if(portal)up=-(vUV.y+64.)*3.82;
    // Cast concrete shows every track; broken stone hides many.
    // Nothing grows on stone the exhaust has blackened.
    float sooty=style==2.?smoothstep(.85,.45,vC.g):0.;vec3 bare=base;
    weatherStone(base,vP,n,up,d,style==9.?.35:.8,style==2.?.5:.78);
    base=mix(base,bare,sooty*.85);
    if(portal&&d<260.)base=mix(base,vec3(.055,.05,.046),sat(soot(vUV))*.84);
  }
  float vis=shadeAt(vP,n)*open_;
  vec3 col=lit(base,normal,vis,ao);
  if(style==8.||style==3.){
    if(soak>.02){
      // Water runs over the face. Its glints travel down.
      vec3 e=(cameraPosition-vP)/away,r=reflect(-e,normal);float run=fb(vec2(vUV.x*7.,vP.y*1.1+t*1.5))*fb(vec2(vUV.x*23.,vP.y*2.7+t*2.9));
      col+=soak*skyColour(vec3(r.x,abs(r.y),r.z))*(.05+.3*pow(1.-max(0.,dot(e,n)),4.))*(.6+run*1.4);
      col+=soak*sunTone()*vis*pow(max(0.,dot(r,sun)),24.)*(.35+run*2.2);
    }
  }
  if(style==4.){
    // Snow lets light in: soft edges, blue where it is thick.
    float into=sat(dot(normal,sun)*.84+.16);vec3 e=(cameraPosition-vP)/away;
    vec3 air=skyTone(normal.y);air=mix(air,vec3(dot(air,vec3(.3,.59,.11))),.34);
    col=base*ao*sumLight(air*vec3(1.42,1.44,1.46)*(.72+.2*normal.y),snowSun()*into*vis*.92);
    col+=base*vec3(.012,.034,.06)*skyTint*(1.-vis*into);
    vec3 r=reflect(-e,normal);col+=soak*(skyColour(vec3(r.x,abs(r.y),r.z))*.12+sunTone()*vis*pow(max(0.,dot(r,sun)),30.)*.5);
    col+=vis*sunTone()*(.12*pow(max(0.,dot(normal,normalize(sun+e))),96.)/(1.+d*.075)+5.*sparkle(vP,normal,e,d));
  }else if(style==5.) {
    float lampWave=.5+.5*cos(vUV.x*PI*.50);
    float sideLit=.5+.5*cos(vUV.x*PI*.25);
    float patchY=1.-smoothstep(.0,2.4,abs(vUV.y-1.11));
    float patchY2=1.-smoothstep(.0,2.4,abs(vUV.y-4.27));
    float hot=mix(patchY2,patchY,sideLit);
    float illum=.021+.96*hot*pow(max(.0001,lampWave),5.8)+.108*lampWave;
    base*=.784+.276*fb(vUV*.69)+.127*fb(vUV*3.4);
    if(d<90.){
      // Wheels spray the foot of the walls brown; water finds the joints of
      // the vault. Below the springing v is a third of the height.
      vec4 g=grime(vec2(vUV.x*1.1,vUV.y*.55));
      if(vUV.y<.775){
        float low=1.-smoothstep(.2,1.7,vUV.y*3.+.6*(g.r-.5));
        base=mix(base,SPRAY*.75*(.8+.4*g.a),low*(.42+.25*smoothstep(.3,.9,g.a)));
      }
      float leak=grime(vec2(vUV.x*.37+.3,abs(vUV.y-2.7)*-.21)).g*smoothstep(.55,.75,nz(vec2(vUV.x*.9,3.)));
      base*=1.-.45*smoothstep(.15,.7,leak);
    }
    vec3 hidden=base*(vec3(.096,.119,.155)+vec3(.89,.67,.47)*illum+lamp(vP)*vec3(.71,.81,1.));
    hidden+=base*vec3(.373,.532,.805)*entrance(vUV.x*3.);
    col=mix(col,hidden,.98);
  } else if(style==6.) {
    ${galvanized}
  } else if(style==7.){
    col=vC*mix(.58,2.7,shade)*(.85+.22*vis);
    if(vUV.x>2.9){
      vec2 uv=vUV-vec2(3.5,.5);
      float edge=max(abs(uv.x),abs(uv.y));
      vec2 dots=uv*vec2(13.,24.);
      float prism=cos(dots.x*6.283)*cos(dots.y*6.283);
      float facets=.14*prism*(1.-smoothstep(.16,.68,length(fwidth(dots))));
      float lampLight=sat(lamp(vP)*1.75)*shade;
      col=vC*((.455+.292*vis+facets)+lampLight*2.1)*(.53+.47*smoothstep(.0,.072,.5-edge));
    }
  }
  gl_FragColor=vec4(fogged(col,vP,away),1.);
}`
export function objectMaterials(stage){
  // Compile out unrelated material paths on the large rock faces and
  // railings. Small fixtures can continue sharing a single program.
  return Array.from({length:12},(_,style)=>{
    if(style===3||style===6||style===8){
      return shader({...stage.u},objectShader.replace('uniform float style;', 'const float style='+style+'.;'))
    }
    return shader({...stage.u,style:{value:style}},objectShader)
  })
}
