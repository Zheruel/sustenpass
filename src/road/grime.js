// Weathering of the roadside: textures to load with the rest (public/art) and
// layers appended to the soil array, after the geology.
export const grimeArt=['grime']
export const grimeCount=1
const LAYER=15
/** Fill 1024² RGBA layers of the soil array, from byte `offset`. The picture
 * holds a mask in each quarter, see tools/grime.py. */
export function grimeLayers(data,offset,stage){
 const n=1024,image=stage.u.grime.value.image
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n
 const c=canvas.getContext('2d',{willReadFrequently:true}),w=image.width/2,h=image.height/2
 for(let k=0;k<4;k++){
  c.drawImage(image,k%2*w,(k>>1)*h,w,h,0,0,n,n)
  const pixels=c.getImageData(0,0,n,n).data
  for(let i=0;i<n*n*4;i+=4)data[offset+i+k]=pixels[i]
 }
 // Only the array needs it.
 stage.u.grime.value.dispose();delete stage.u.grime
}

// Goes after `grainy`. R rust, G rain runs (downwards is +v), B lichen,
// A road spray.
export const grimeShader=`
  vec4 grime(vec2 uv){return texture(soil,vec3(uv,${LAYER}.));}
  const vec3 SPRAY=vec3(.225,.2,.172);
  vec3 rustTone(float k){return mix(vec3(.17,.108,.082),vec3(.43,.255,.14),k);}
  // Old stone and concrete: rain tracks and lime below the joints, crusts of
  // lichen, and what wheels throw at the foot. up is the height over the
  // road in metres, -10 where nobody knows.
  void weatherStone(inout vec3 base,vec3 p,vec3 n,float up,float d,float lime,float tracks){
    float keep=1.-smoothstep(80.,220.,d);
    if(keep<=0.)return;
    vec3 a=abs(n);
    bool top=a.y>.7;
    vec2 f=top?p.xz:vec2(a.x>a.z?p.z:p.x,p.y);
    // Patches a few metres across decide what takes hold where.
    float here=nz(f*vec2(.42,.7)),there=nz(f*.21+23.);
    vec4 g=grime(vec2(f.x,-f.y)*.47);
    if(!top){
      float run=grime(vec2(f.x*.29+.17,-f.y*.17)).g;
      float streak=smoothstep(.14,.7,run+(here-.58)*1.15);
      base*=mix(vec3(1.),vec3(.58,.56,.5),streak*keep*tracks);
      float leach=grime(vec2(f.x*.53+.61,-f.y*.31+.4)).g*smoothstep(.55,.72,there);
      base=mix(base,vec3(.76,.75,.7)*(.85+.3*g.a),smoothstep(.08,.55,leach)*lime*keep*.85);
    }
    // Pale grey-green crusts in rosettes. The ochre kind only dots the tops,
    // where birds sit: on a face it would read as rust.
    float crust=smoothstep(.3,.78,g.b+(there-.62)*1.9+.1*(n.y-.2));
    float gold=top?smoothstep(.78,.86,nz(f*5.+41.)):0.;
    vec3 leaf=mix(vec3(.6,.62,.55),vec3(.54,.47,.26),gold)*(.76+.45*g.a);
    base=mix(base,leaf,crust*keep*(top?.34:.46));
    if(up>-9.){
      float low=(1.-smoothstep(.04,.62,up+.8*(here-.5)))*(.35+.65*smoothstep(.35,.65,there));
      base=mix(base,SPRAY*(.75+.55*g.a),low*keep*(.34+.5*smoothstep(.55,.95,g.a+.2*there)));
    }
  }
  // The face of a portal: its uv carries metres from the middle of the road,
  // flagged 64 below by tunnel.js. Exhaust rolls out under the crown and
  // rises: a soft plume with no edges, thickest against the arch ring.
  float soot(vec2 uv){
    float x=uv.x*3.82,h=-(uv.y+64.)*3.82;
    float out_=length(vec2(x/4.125,(h-2.31)/3.22))-1.;
    vec2 q=vec2(x,h);
    float billow=nz(q*.8)+.5*nz(q*2.3+11.);
    // It leaves the bore on the side the wind blows from least: never even.
    float lean=x-.7*(nz(vec2(portals.x*.13,5.))-.5)*4.;
    float spread=2.5+.75*max(0.,h-5.3)+.9*(billow-.75);
    float plume=exp(-lean*lean/(spread*spread))*(1.-smoothstep(6.6,10.2+1.6*billow,h))*smoothstep(3.6,5.1,h);
    float ring=(1.-smoothstep(.02,.75,out_+.3*(billow-.75)))*smoothstep(1.6,4.6,h);
    // Rain has drawn it down from the coping again in streaks.
    float drawn_=.78+.44*nz(vec2(x*2.6,h*.22));
    return sat((.95*plume+.6*ring)*(.5+.62*billow)*drawn_*(.85+.3*grime(uv*1.3).a));
  }
`
