import {plantBox} from './windowFlowers.js'
import {add,mult,obox,rand} from './graphics.js'
import {beam,encode} from './joinery.js'

const pi=Math.PI
const wire=[.136,.152,.153],rubber=[.057,.06,.058],ash=[.682,.504,.321]
const tin=[.577,.592,.588],pickled=[.353,.374,.363],linen=[.859,.837,.781]
const red=[.843,.089,.137],brick=[.708,.052,.086],soil=[.118,.086,.057]

// Offsets from the main gable. Leave the line from the top of the steps to
// reception open. A slight difference in angle and spacing between tables
// is enough to keep the backrests and legs from lining up in elevation.
export const seating=[
 [13.52,-9.187,1],[16.27,-8.026,-1],[13.381,-5.612,0],[16.355,-4.541,1],
 [13.736,-2.323,-1],[17.007,-1.249,1],[22.638,-9.131,1],[22.152,-5.67,-1],
 [22.703,-2.338,1],[22.138,.996,0],[17.317,4.417,-1],[21.448,4.337,1],[23.802,4.31,-1]
]

export function furniture(b,f,frame,deck,dab,seed){
 const rng=rand(seed)
 const pt=(x,y,z)=>frame.at(x,deck+y,z)
 const rod=(a,d,w,col=wire,batch=f)=>beam(batch,a,d,w,w,encode(18,col))
 // Stacks of frustums for rolled rims, weighted feet and small crockery.
 function turn(batch,x,z,profile,color,n=12){
  for(let i=0;i<n;i++){
   const a=2*pi*i/n,t=a+2*pi/n
   const at=(a,[r,y])=>pt(x+r*Math.cos(a),y,z+r*Math.sin(a))
   for(let j=1;j<profile.length;j++){
    const p=profile[j-1],q=profile[j]
    const c=at(a,p),d=at(t,p),e=at(t,q),h=at(a,q)
    if(!p[0])batch.tri(c,e,h,color)
    else if(!q[0])batch.tri(c,d,e,color)
    else batch.quad(c,d,e,h,color)
   }
  }
 }

 function chair(x,z,t){
  const c=Math.cos(t),s=Math.sin(t)
  const at=(u,y,v)=>pt(x+u*c+v*s,y,z-u*s+v*c)
  const tube=(p,q,w=.021)=>rod(at(...p),at(...q),w,wire)
  const enamel=mult(wire,.945+.35*rng())
  // The pierced seat curves into a rounded, raked back. Rails and legs
  // follow the corners of the pan, even on a chair pulled out at an angle.
  const pad=encode(19,enamel)
  dab(x,z,.617,.614,.351)
  for(const a of [-1,1]){
   const u=a*.215
   const fore=[u*1.092,.008,-.228],aft=[u*1.082,.008,.247]
   for(const [x0,,z0] of [fore,aft])
    dab(x+x0*c+z0*s,z-x0*s+z0*c,.104,.104,.677)
   rod(at(...fore),at(u,.478,-.161),.024,wire,b)
   rod(at(...aft),at(u,.428,.164),.024,wire,b)
   tube([u,.418,.164],[u,.864,.283],.026)
   tube([u,.612,-.133],[u,.671,.219],.025)
   tube([u,.605,-.132],[u,.464,-.167])
   tube([u,.453,-.215],[u,.45,.181],.027)
   tube([u,.239,-.198],[u,.239,.199],.014)
   tube([u,.865,.283],[u*.86,.908,.293])
  }
  for(const v of [-.207,.155])tube([-.222,.45,v],[.222,.45,v],.025)
  for(let i=0;i<6;i++){
   const a=i/6,r=(i+1)/6
   const back=u=>.169+.043*Math.sin(pi*u)
   const top=u=>.87+.066*Math.sin(pi*u)
   const U=u=>(u-.5)*.436
   const pan=(u,v)=>at(U(u),.458-.014*Math.sin(pi*u),v)
   const along=(u,h)=>at(U(u),h,back(u)+(h-.452)*.246)
   b.quad(pan(a,-.198),pan(r,-.198),pan(r,back(r)),pan(a,back(a)),pad,r-a,1,a,0)
   b.quad(along(a,.55),along(r,.55),along(r,top(r)),along(a,top(a)),pad,r-a,.91,a,0)
   rod(along(a,top(a)),along(r,top(r)),.024,wire)
  }
 }

 function table(x,z,shade){
  const surface=encode(18,mult(pickled,.87+.28*rng()))
  turn(b,x,z,[[.423,.721],[.439,.726],[.44,.751],[.433,.758],[0,.758]],surface,24)
  turn(f,x,z,[[.437,.735],[.443,.739],[.441,.753]],encode(18,tin),24)
  turn(b,x,z,[[.117,.066],[.055,.127],[.046,.661],[.123,.721]],encode(18,wire),10)
  if(shade)turn(b,x,z,[[.244,0],[.252,.041],[.231,.085],[0,.085]],encode(16,[.369,.378,.359]))
  else for(let j=0;j<4;j++){
   const a=j*pi*.5-.26
   rod(pt(x,.087,z),pt(x+.317*Math.cos(a),.018,z+.317*Math.sin(a)),.044,wire,b)
  }
  dab(x,z,1.061,1.062,.381)
  dab(x,z,.502,.502,.685)
  const start=rng()*.883
  for(let i=0;i<(rng()>.735?3:4);i++){
   const a=start+pi*.5*i+.183*rng(),d=.664+.148*rng()
   chair(x+Math.cos(a)*d,z+Math.sin(a)*d,pi*.5-a+.342*(rng()-.5))
  }
  if(rng()<.57){
   // Espresso cup, ring handle and porcelain saucer.
   const u=x+.217*Math.cos(start),v=z+.217*Math.sin(start)
   turn(f,u,v,[[.029,.759],[.072,.766],[.076,.778],[.066,.775],[0,.77]],linen)
   turn(f,u,v,[[.026,.769],[.042,.842],[.038,.843],[.036,.822]],linen)
   turn(f,u,v,[[.038,.83],[0,.83]],soil)
   let p=pt(u+.033,.831,v)
   for(let i=1;i<=6;i++){
    const a=pi*i/6
    const q=pt(u+.033+.027*Math.sin(a),.811+.019*Math.cos(a),v)
    rod(p,q,.009,linen);p=q
   }
  }
 }

 function parasol(x,z,open,index,canvas){
  const height=2.651+.21*rng(),phi=rng()*2*pi
  const shade=mult(canvas??(index%3?red:brick),.921+.157*rng())
  const at=(angle,r,y)=>pt(x+Math.cos(angle)*r,height+y,z+Math.sin(angle)*r)
  turn(b,x,z,[[.022,.758],[.018,height+.037],[0,height+.059]],encode(18,tin),8)
  turn(f,x,z,[[.039,1.103],[.041,1.178],[0,1.186]],rubber,8)
  turn(f,x,z,[[.084,height-.024],[.072,height+.029],[.03,height+.041],[0,height+.046]],encode(18,tin),10)
  if(open){
   const radius=1.249+.134*rng(),N=8
   dab(x,z,2.214,2.214,.274)
   turn(f,x,z,[[.045,height-.807],[.041,height-.711]],encode(18,tin),8)
   // Stretch each panel between adjacent ribs. A shallow catenary at
   // the hem meets the sag of the short valance hanging over the edge.
   const rings=[[.033,-.006,.0],[.46,-.108,.353],[.854,-.292,.684],[1,-.401,1],[1.002,-.567,1.36]]
   for(let k=0;k<N;k++){
    const a=phi+2*pi*k/N,t=a+2*pi/N
    const rib=at(a,radius,-.395)
    rod(at(a,0,-.045),at(a,.512*radius,-.157),.017,linen)
    rod(at(a,.512*radius,-.157),rib,.015,linen)
    rod(at(a,0,-.752),at(a,.542*radius,-.177),.016,tin)
    const panel=(m,j)=>{
     const [r,y]=rings[j]
     const sag=Math.sin(m*pi)
     const mid=at(a,r*radius,y)
     const q=add(mid,add(at(t,r*radius,y),mid,-1),m)
     q[1]-=sag*r*(j===4?.085:.049)
     return q
    }
    const ink=encode(17,mult(shade,.947+.079*rng()))
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
     const u=i*.25,v=u+.25
     b.quad(panel(u,j),panel(v,j),panel(v,j+1),panel(u,j+1),
      ink,.25,rings[j+1][2]-rings[j][2],u,rings[j][2])
    }
    rod(at(a,radius,-.405),at(a,radius,-.584),.012,linen)
   }
  }else{
   // Twist the creases about the shaft as the panels gather at the tie.
   const folds=[[.025,0,0],[.116,-.484,.461],[.161,-.798,.673],[.109,-.94,.751],[.21,-1.267,.973],[.245,-1.49,1.36]]
   const edge=(i,j)=>{
    const [r,y]=folds[j],a=phi+pi*i/8+y*.224
    return at(a,r*(i%2?.63:1),y-(j===5&&i%2?.081:0))
   }
   for(let i=0;i<16;i++){
    const fabric=encode(17,mult(shade,i%2?.844:1))
    for(let j=0;j<folds.length-1;j++)
     b.quad(edge(i,j),edge(i+1,j),edge(i+1,j+1),edge(i,j+1),
      fabric,.5,folds[j+1][2]-folds[j][2],(i%2)*.5,folds[j][2])
   }
   turn(b,x,z,[[.122,height-.951],[.122,height-.896]],canvas??brick,12)
   rod(at(phi,.119,-.919),at(phi,.178,-1.114),.021,canvas??brick)
  }
 }

 function planter(x,z,t){
  const c=Math.cos(t),s=Math.sin(t)
  const at=(u,h,v)=>pt(x+c*u+s*v,.374+h,z-s*u+c*v)
  function box(y,w,h,d,col,batch=b){
   const o=at(0,y,0)
   obox(batch,o,add(at(.5*w,y,0),o,-1),[0,h*.5,0],add(at(0,y,.5*d),o,-1),col)
  }
  box(.138,1.062,.251,.374,mult(ash,.63))
  box(.277,1.101,.073,.413,ash)
  box(.318,1.026,.017,.336,soil)
  for(const sign of [-1,1]){
   rod(at(.391*sign,0,-.187),at(.391*sign,0,.187),.033,wire)
   for(const v of [-.194,.194])
    rod(at(.391*sign,.036,v),at(.391*sign,.264,v),.024,wire)
  }
  const paint=rng()>.42?[.936,.685,.088]:[.872,.128,.097]
  plantBox(b,at(-.509,.326,0),at(.509,.326,0),.336,paint)
 }
 return {table,chair,parasol,planter}
}

export function cafe(b,f,frame,deck,dab,standalone=0){
 const {table,parasol,planter}=furniture(b,f,frame,deck,dab,standalone||2177)
 // Separate tables are moveable street furniture with their own collision
 // bodies. Their positions are in the local frame of the prop.
 if(standalone){
  table(0,0,1)
  parasol(0,0,true,standalone)
  return
 }
 for(const [i,[x,z,shade]] of seating.entries()){
  table(x,z,shade)
  if(shade)parasol(x,z,shade>0,i)
 }
 for(const x of [12.361,14.467,16.372,21.577,23.642])planter(x,-11.575,0)
 for(const z of [-9.813,-6.564,-3.119,.154,3.456])planter(25.251,z,.5*pi)
}
