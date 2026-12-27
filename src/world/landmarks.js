import * as T from 'three'
import {common} from '../graphics.js'
import {Kit,festive,paint,wood,metal,stone,SNOW,PINE,OAK,ZINC,BRONZE,SANDSTONE,LETTERED,LAMPLIT,pool} from './kit.js'
import {KILOMETRES,FIRST} from './inscriptions.js'
import {bicycle} from '../encounters.js'
import {Shape,stockMaterial} from '../stock.js'
import {boundary} from '../margin.js'

// What was set beside the road by hand when it was built, 1938 to 1945, and
// what people have added since. Each at its own place on the real pass
// (Inventar historischer Verkehrswege der Schweiz, BE 1508).
const GRANITE=[.62,.62,.60],DARK=[.44,.45,.45]

/** A block with its edges knocked off, from the ground up. */
function block(k,w,h,d,x,y,z,ry=0,c=GRANITE,n=0){
 const g=new T.BoxGeometry(w,h,d,Math.max(1,Math.round(w/.28)),Math.max(1,Math.round(h/.28)),1).toNonIndexed(),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const q=[p.getX(i),p.getY(i),p.getZ(i)],e=Math.sin(q[0]*7.1+q[1]*9.7+n*3.1)*.5+Math.sin(q[0]*17.3-q[1]*13.1+n)*.3
  p.setZ(i,q[2]+Math.sign(q[2])*.014*e);p.setY(i,q[1]+(q[1]>h*.49?.01*e:0))
 }
 g.computeVertexNormals();return k.put(g,stone(c),x,y+h/2,z,0,ry,0)
}
/** Courses of dressed stone, as in the walls along the road. */
function masonry(k,w,h,d,x,y,z,ry,rnd){
 const rows=Math.max(1,Math.round(h/.27)),H=h/rows,cs=Math.cos(ry),sn=Math.sin(ry)
 for(let r=0;r<rows;r++)for(let u=-w/2;u<w/2-.02;){
  let l=.32+.38*rnd();if(w/2-u-l<.24)l=w/2-u
  const m=u+l/2,t=.86+.24*rnd();block(k,l-.012,H-.012,d+.03*rnd(),x+cs*m,y+r*H,z-sn*m,ry,GRANITE.map(v=>v*t),r*7+u);u+=l
 }
 k.box(stone(DARK.map(v=>v*.6)),w-.05,h-.03,d-.05,x,y+h/2,z,0,ry,0)
}
/** Water from a pipe into a trough. */
function fountain(site,l,f,ry,{log=false,w=1.9}={}){
 const k=new Kit(site.kit.at),d=.62,h=.5
 if(log){
  for(const z of [-1,1])k.plank(OAK,w,.46,.09,0,.27,z*(d/2-.045));for(const x of [-1,1])k.plank(OAK,.09,.46,d-.18,x*(w/2-.05),.27,0);k.plank(OAK,w-.1,.08,d-.1,0,.08,0)
 }else{
  for(const z of [-1,1])block(k,w,h,.13,0,0,z*(d/2-.065),0,GRANITE,z);for(const x of [-1,1])block(k,.13,h,d-.26,x*(w/2-.065),0,0,0,GRANITE,x+5);k.box(stone(DARK),w-.2,.16,d-.2,0,.08,0)
 }
 k.box(pool,w-.2,.012,d-.2,0,h-.07,0)
 const post=-w/2-.16;if(log)k.pole(OAK,[post,-.3,0],[post,1.15,0],.09,.085,10);else block(k,.30,1.12,.30,post,0,0,0,GRANITE,9)
 k.link(metal(ZINC),[post,.86,0],[post+.42,.84,0],.018,.018,8)
 k.link(pool,[post+.42,.83,0],[post+.50,h-.08,0],.010,.016,6)
 merge(site,k,l,f,ry);site.mark(l,f,w*.5,'fountain',.6)
}
function bench(site,l,f,ry){
 const k=new Kit(site.kit.at)
 for(const x of [-.62,.62])block(k,.16,.42,.4,x,-.03,0,0,GRANITE,x)
 for(const z of [-.13,.05,.23])k.plank(PINE,1.75,.05,.155,0,.42,z-.05);merge(site,k,l,f,ry);site.mark(l,f,.6,'bench',.5)
}
function merge(site,k,l,f,ry,y=site.ground(l,f)){
 const m=new T.Matrix4().makeRotationY(ry).setPosition(l,y,-f);for(const g of k.list){g.applyMatrix4(m);site.kit.list.push(g)}
}

/** White blocks with a rounded head and black figures, one a kilometre. */
function kilometres(stage){
 const {road,world}=stage,{material,at}=festive(stage),p={},out=[]
 // Valley side first; where that is all wall, the other verge, then a little further along.
 const places=[];for(const near of [[0,9,-9,18,-18,30,-30],[42,-42,55,-55,70,-70]])for(const hill of [1,-1])for(const shift of near)places.push([shift,hill])
 for(const n of KILOMETRES)for(const [shift,hill] of places){
  const s=FIRST+(n-12)*1000+shift;road.at(s,p);if(p.tunnel||p.bridge)continue
  // On the valley side, behind the rail where there is one.
  const drop=side=>{const l=side*(p.width+9);return world.land(p.x-p.sn*l,p.z+p.c*l)},side=(drop(-1)<drop(1)?-1:1)*hill
  const kind=boundary(road,s,side);if(kind>1&&kind<6)continue
  const l=side*(p.width+(kind===1||kind===6?1.12:.86)),x=p.x-p.sn*l,z=p.z+p.c*l,y=world.land(x,z)
  if(y<-1e3||Math.abs(y-p.y)>1.1||world.hit(x,z,.35))continue
  const k=new Kit(at),w=.46,h=.74,d=.26,N=12,pos=[],a=(i,v)=>{const u=i/N*2-1;return [u*w/2,v*(h+.10*Math.sqrt(1-Math.min(1,u*u*.96))-.12)-.12*(1-v),0]}
  // Front, back and the skin between them.
  for(let i=0;i<N;i++)for(const e of [1,-1]){const A=a(i,0),B=a(i+1,0),C=a(i+1,1),D=a(i,1),q=v=>[v[0],v[1],e*d/2];pos.push(...(e>0?[A,B,C,A,C,D]:[B,A,D,B,D,C]).flatMap(q))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();k.put(g,stone([.86,.855,.83]))
  const rim=[];for(let i=0;i<N;i++){const D=a(i,1),C=a(i+1,1);rim.push(D[0],D[1],d/2,C[0],C[1],d/2,C[0],C[1],-d/2,D[0],D[1],d/2,C[0],C[1],-d/2,D[0],D[1],-d/2)}
  const t=new T.BufferGeometry();t.setAttribute('position',new T.Float32BufferAttribute(rim,3));t.computeVertexNormals();k.put(t,stone([.80,.795,.76]))
  for(const e of [1,-1])k.box(stone([.80,.795,.76]),.004,h-.02,d,e*w/2,h/2-.12,0)
  for(const e of [1,-1])k.print('km'+n,.40,.513,0,.30,e*(d/2+.004),0,e<0?Math.PI:0,0,{ink:LETTERED})
  const m=new T.Mesh(k.geometry(),material);m.position.set(x,y,z);m.rotation.y=Math.atan2(-p.c,-p.sn);m.layers.enable(1);m.updateMatrixWorld(true);stage.scene.add(m)
  stage.chunk(m,m.position.clone(),1,240);Object.assign(world.mark(x,z,.24,'stone',.7),{mesh:m,s,y});out.push([n,Math.round(s)]);break
 }
 return out
}

/** Set into the rock above a rest place: the plate the interned Polish
 * soldiers left to the country that had taken them in. */
function memorial(stage,Site,rnd){
 const site=new Site(stage,3017),k=site.kit,l=-(site.p.width+.84),ry=Math.PI/2
 masonry(k,1.75,1.95,.72,l,-.32,0,ry,rnd);block(k,1.95,.17,.86,l,1.62,0,ry,GRANITE,3)
 k.print('plaque',1.16,.657,l+.415,1.06,0,0,ry,0,{ink:BRONZE});k.box(stone(DARK),.03,.72,1.23,l+.385,1.06,0)
 for(const z of [-.53,.53])for(const y of [.78,1.34])k.ball(metal([.45,.36,.24]),.014,.014,.014,l+.42,y,z)
 site.done(260)
 const rest=new Site(stage,3000),r=rest.p.width
 fountain(rest,r+2.35,1.5,-Math.PI/2,{w:1.7});bench(rest,r+2.1,-1.6,Math.PI/2);rest.done(240)
}
/** The bend into the sky, and the stone that says when it was built. */
function himmelrank(stage,Site,rnd){
 const site=new Site(stage,12246),k=site.kit,l=-(site.p.width+.86),ry=Math.PI/2
 masonry(k,2.5,1.62,.8,l,-.35,0,ry,rnd);block(k,2.7,.16,.94,l,1.26,0,ry,GRANITE,4)
 k.print('himmel',1.94,.863,l+.470,.72,0,0,ry,0,{ink:SANDSTONE});k.box(stone([.50,.50,.43]),.05,.90,1.98,l+.430,.72,0)
 site.done(320)
}
/** A basin in the retaining wall at Baerfeden, between two tunnels. */
function basin(stage,Site,rnd){
 const site=new Site(stage,9006),k=site.kit,l=-(site.p.width+.80),ry=Math.PI/2,N=10
 masonry(k,2.3,1.75,.62,l,-.3,0,ry,rnd);block(k,2.45,.15,.74,l,1.44,0,ry,GRANITE,6)
 // Half a round basin, its lip and the water in it.
 const X=l+.33
 for(let i=0;i<N;i++){const a=-Math.PI/2+Math.PI*(i+.5)/N;k.box(stone(GRANITE.map(v=>v*(.92+.1*(i%3)))),.1,.42,.2,X+.44*Math.cos(a),.42,.52*Math.sin(a),0,-a,0)}
 k.tube(stone(DARK),.42,.24,X,.36,0,0,0,0,.42,18);k.tube(pool,.42,.012,X,.575,0,0,0,0,.42,20)
 k.link(metal(ZINC),[X-.02,.98,0],[X+.24,.96,0],.02,.02,8);k.link(pool,[X+.24,.955,0],[X+.29,.57,0],.011,.017,6);site.done(200)
}
/** Bern and Uri meet in the middle of the summit tunnel. */
function border(stage,Site){
 const site=new Site(stage,16264),k=site.kit
 for(const s of [-1,1]){k.box(stone([.20,.18,.15]),.04,1.06,1.06,s*4.105,1.62,0);k.print('arms',.98,.98,s*4.068,1.62,0,0,-s*Math.PI/2,0,{ink:LAMPLIT})}
 site.done(150)
}
/** The rest place on the inside of the bend at 1453 metres. */
function rest(stage,Site){
 const site=new Site(stage,4764),r=site.p.width
 fountain(site,r+6.2,2,Math.PI/2);bench(site,r+6.4,-1.4,-Math.PI/2);bench(site,r+6.1,5.2,-Math.PI/2);bare(stage,site,r+5.6,2,2.6,8.6);site.done(240)
}
/** Stone boxes with grit for the winter. */
function grit(stage,Site,rnd){
 let n=0
 for(const s0 of [2150,3300,5480,6420,7820,9700,10480,11700,12630,13720,14460,15050])places:for(let s=s0;s<s0+420;s+=12)for(const side of [-1,1])for(const out of [1.62,2.3,3.1]){
  const site=new Site(stage,s),{p}=site,l=side*(p.width+out);if(p.tunnel||p.bridge||boundary(stage.road,s,side)!==0||!site.free(l,0,.6)||Math.abs(site.ground(l,0))>.7)continue
  const k=new Kit(site.kit.at);masonry(k,1.15,.62,.75,0,-.14,0,0,rnd);k.plank(PINE,1.25,.045,.42,0,.52,-.2,.12);k.plank(PINE,1.25,.045,.42,0,.50,.22,.12)
  merge(site,k,l,0,side*Math.PI/2);site.mark(l,0,.6,'stone',.6);site.done(170);n++;break places
 }
 return n
}
/** Four stalls on the car park of the pass. */
function market(stage,Site,people,rnd){
 const site=new Site(stage,16040),list=[],{p}=site,busy=[]
 for(const [i,[name,c]] of [['cheese',[.80,.66,.24]],['bells',[.70,.05,.05]],['honey',[.20,.38,.16]],['sausage',[.62,.34,.10]]].entries()){
  let at=null
  for(const side of [-1,1])for(let d=6;d<30&&!at;d+=1.4)for(let f=-46;f<=46&&!at;f+=3.1){
   const l=side*(p.width+d);if(busy.some(([a,b])=>Math.hypot(a-l,b-f)<4.4)||!site.free(l,f,2.2))continue
   const y=site.ground(l,f);if([[1.4,1],[-1.4,1],[1.4,-1],[-1.4,-1]].every(([a,b])=>Math.abs(site.ground(l+a,f+b)-y)<.22))at=[l,f,side]
  }
  if(!at)break
  const [l,f,side]=at,k=new Kit(site.kit.at);busy.push(at)
  // The counter looks at the road: local +z.
  k.plank(PINE,2.5,.05,.85,0,.86,.1);for(const x of [-1.18,1.18])for(const z of [-.75,.5])k.pole(PINE,[x,-.1,z],[x,z<0?2.35:2.1,z],.035,.035,7)
  for(let j=0;j<9;j++)k.plank(OAK.map(v=>v*(.9+.2*rnd())),.27,.8,.025,-1.1+j*.275,.42,.5)
  for(let j=0;j<10;j++)k.box(paint(j&1?SNOW:c),.29,.012,1.78,-1.305+j*.29,2.29,-.05,.16);for(let j=0;j<10;j++)k.box(paint(j&1?SNOW:c),.29,.2,.012,-1.305+j*.29,2.05,.83)
  k.print(name,1.9,.38,0,.60,.518)
  for(let j=0;j<15;j++){
   const x=-1.08+(j%8)*.3,z=j<8?.28:-.05,y=.89
   if(name==='cheese'){const r=.09+.05*rnd();k.tube(paint([.80,.60+.1*rnd(),.26]),r,.085,x,y+.045,z,0,0,0,r,14);if(j%3===0)k.tube(paint([.74,.52,.22]),r,.085,x,y+.132,z,0,0,0,r,14)}
   else if(name==='bells'){const r=.05+.05*rnd();k.link(metal([.62,.45,.18]),[x,y,z],[x,y+r*1.9,z],r,r*.62,12);k.box(paint([.55,.06,.05]),.03,.05,.09,x,y+r*1.9+.02,z)}
   else if(name==='honey')k.tube(metal([.78,.44+.12*rnd(),.08]),.045,.11,x,y+.055,z,0,0,0,.045,10).tube(paint([.75,.72,.6]),.048,.02,x,y+.12,z,0,0,0,.048,10)
   else k.link(paint([.36+.1*rnd(),.12,.08]),[x-.11,y+.03,z],[x+.11,y+.03,z+.02],.03,.027,8)
  }
  if(name==='sausage')for(let j=0;j<9;j++)k.link(paint([.38,.13,.09]),[-1+j*.25,2.03,-.4],[-1+j*.25,1.72-.08*rnd(),-.4],.028,.024,7)
  for(const x of [-.8,.75])k.box(wood(PINE),.5,.3,.36,x,.15,-.55)
  const ry=side>0?-Math.PI/2:Math.PI/2;merge(site,k,l,f,ry);site.mark(l,f,1.45,'table',2)
  const stand=(a,b,face,pose)=>{const L=l-side*b,F=f+a,[x,z]=site.out(L,F),[X,Z]=site.out(face?l:l-side*9,F);list.push([x,stage.world.height(x,z),z,Math.atan2(X-x,Z-z),pose]);stage.world.mark(x,z,.4,'crowd',1.7)}
  stand(.2,-.95,false,5);if(i<3)stand(-.5,1.55,true,4+i%2);if(i&1)stand(.6,1.7,true,2)
 }
 site.done(520);people.group(list,rnd);return {stalls:busy.length,people:list.length}
}
/** The hut under the Tierberge: a grey block with red and white shutters. */
function hut(stage){
 const {material,at}=festive(stage),k=new Kit(at),x=1609.5,z=3220,w=stage.world
 for(let i=0;i<3;i++)k.box(stone(GRANITE.map(v=>v*(1-.04*i))),15,2.9,9.6,0,1.45+i*2.9,0)
 const r=Math.hypot(5.1,2.6),t=Math.atan2(2.6,5.1);for(const s of [-1,1])k.box(metal([.40,.42,.44]),16.2,.2,r+.5,0,9.9,s*2.5,s*t)
 for(const s of [-1,1]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([s*7.5,8.7,-4.8,s*7.5,8.7,4.8,s*7.5,11.2,0],3));g.computeVertexNormals();k.put(g,stone(GRANITE))}
 for(let i=0;i<3;i++)for(let j=0;j<5;j++)for(const s of [-1,1]){const X=-5.6+j*2.8,Y=1.6+i*2.9;k.box(metal([.10,.13,.16]),.95,1.15,.1,X,Y,s*4.82);for(const e of [-1,1])for(const q of [0,1])k.box(paint(q^(e>0)?[.70,.05,.05]:SNOW),.5,.6,.09,X+e*.76,Y-.3+q*.6,s*4.85)}
 k.box(wood(OAK),17,.2,3,0,.1,6.2);k.link(paint(SNOW),[9.5,-.5,5],[9.5,8,5],.06,.04,6);k.print('swiss',1.7,1.7,10.4,7,5,0,0,0,{free:u=>u,swing:.16,nu:8,nv:4})
 const m=new T.Mesh(k.geometry(),material);let y=w.land(x,z);if(y<-1e3)y=2795
 m.position.set(x,y-.4,z);m.rotation.y=-.5;m.updateMatrixWorld(true);stage.scene.add(m);stage.chunk(m,m.position.clone(),10,5200);return Math.round(y)
}
/** Two touring cyclists have got off where the view opens. */
function riders(stage,Site,people,rnd){
 const list=[],{world}=stage,material=stockMaterial(stage);let n=0
 for(const [s,side,colours] of [[12222,1,[[.55,.09,.05],[.08,.30,.42]]],[7440,1,[[.05,.32,.20]]],[15650,-1,[[.60,.42,.05],[.30,.08,.35]]]]){
  const site=new Site(stage,s),{p}=site;let l=0,f=0
  search:for(let d=2.6;d<16;d+=1.1)for(const g of [0,4,-4,9,-9,15,-15]){l=side*(p.width+d);if(site.free(l,g,1.5)&&Math.abs(site.ground(l,g)-site.ground(l,g+2))<.4&&Math.abs(site.ground(l,g))<2.5){f=g;break search}l=0}
  if(!l)continue
  colours.forEach((c,i)=>{
   const b=new Shape();bicycle(b,c);const m=new T.Mesh(b.geometry(),material),[x,z]=site.out(l,f+i*2.3),y=world.height(x,z);if(y<-1e3)return
   m.position.set(x,y,z);m.rotation.set(0,-p.h-Math.PI/2+.3*(i-.5),.14,'YXZ');m.layers.enable(1);m.updateMatrixWorld(true);stage.scene.add(m);stage.chunk(m,m.position.clone(),2,190)
   Object.assign(world.mark(x,z,.5,'bike',1),{mesh:m,s,y});const [X,Z]=site.out(l-side*1.1,f+i*2.3+.3),[A,B]=site.out(l+side*30,f+20)
   list.push([X,world.height(X,Z),Z,Math.atan2(A-X,B-Z),i?2:4]);world.mark(X,Z,.4,'crowd',1.7);n++
  });people.group(list.splice(0),rnd)
 }
 return n
}
/** A few metres are missing from the vault of the tunnel above Himmelrank,
 * and the day looks in. The rough shaft and the sky at its end are worked
 * out where the ray goes, so nothing has to be cut out of the mountain. */
function skylight(stage){
 const {road}=stage,p=road.at(12359.5,{}),half=[1.75,1.9],g=new T.PlaneGeometry(half[0]*2,half[1]*2,8,1),a=g.attributes.position
 // It hangs a hand below the lining and follows its curve.
 for(let i=0;i<a.count;i++){const x=a.getX(i),f=a.getY(i),q=road.at(12359.5+f,{}),h=2.31+3.22*Math.sqrt(1-(x/4.125)**2)-.035;a.setXYZ(i,q.x-q.sn*x,q.y+h,q.z+q.c*x)}
 g.computeBoundingSphere()
 const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...stage.u,across:{value:new T.Vector3(-p.sn,0,p.c)},along:{value:new T.Vector3(p.c,0,p.sn)}},
  vertexShader:'varying vec2 q;varying vec3 vP;void main(){q=(uv*2.-1.)*vec2(1.,1.);vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:common+`varying vec2 q;varying vec3 vP;uniform vec3 across,along;
  void main(){
   vec3 d=normalize(vP-cameraPosition);if(d.y<.02)discard;
   const vec2 H=vec2(${half});const float deep=2.1;
   vec2 o=q*H,v=vec2(dot(d,across),dot(d,along));
   // The hole is torn, not sawn.
   float torn=.36*(fb(o*2.1+7.)-.5)+.14*(fb(o*7.)-.5),edge=max(abs(q.x)*(1.-.08*q.y*q.y),abs(q.y))+torn;
   if(edge>.9)discard;
   vec2 k=(H*.94-o*sign(v))/(abs(v)+1e-4);
   float s=min(k.x,k.y),up=d.y*s;vec3 c;
   if(up>deep*(.8+.3*fb(o*1.3)))c=skyColour(d)*1.05;
   else{
    vec2 w=k.x<k.y?vec2(o.y+v.y*s,up):vec2(o.x+v.x*s,up);
    float rock=.32+.40*fb(w*3.1)+.26*fb(w*11.)+.14*fb(w*37.);
    c=vec3(.50,.51,.50)*rock*(.22+.95*smoothstep(-.3,deep,up));c=mix(c,vec3(.16,.21,.09)*rock*2.,smoothstep(.62,.75,fb(w*1.9+4.))*.5);
   }
   c*=1.-.55*smoothstep(.78,.9,edge);
   gl_FragColor=vec4(fogged(c,vP,distance(vP,cameraPosition)),1.);
  }`}))
 m.matrixAutoUpdate=false;stage.scene.add(m);stage.chunk(m,g.boundingSphere.center.clone(),3,130)
}
/** No grass grows through a trough or where people stand. */
function bare(stage,site,l,f,w,d){
 const pos=[];for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const [x,z]=site.out(l+a*w/2,f+b*d/2);pos.push(x,stage.world.height(x,z)+.02,z)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(12),2));g.computeVertexNormals();g.computeBoundingSphere();stage.meadow?.exclude?.(g)
}
export function landmarks(stage,Site,people,rnd){
 const out={stones:kilometres(stage)}
 memorial(stage,Site,rnd);himmelrank(stage,Site,rnd);basin(stage,Site,rnd);border(stage,Site);rest(stage,Site);skylight(stage)
 out.grit=grit(stage,Site,rnd);out.market=market(stage,Site,people,rnd);out.hut=hut(stage);out.riders=riders(stage,Site,people,rnd)
 return out
}
