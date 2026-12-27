import * as T from 'three'
import {patches} from './patches.js'
import {builder,CELL,plantVertex,plantFragment} from './flora.js'

/** Dwarf shrubs of the heath, leaf by leaf: rust-leaved alpenrose in bloom and
 * prostrate juniper. Near the camera every bush has its woody stems, rosettes
 * and trusses; farther off the same bush is a few broad cards on the same
 * root, so one grows into the other without a jump. */
const PATCH=4.5,NEAR=[-2,-1,12,19],FAR=[10,17,72,92]
const WOOD=[.25,.19,.14],SHADE=[.14,.19,.09]
const rand=seed=>()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296

const tint=k=>[k,k*.93,k*.9]
const leathery=k=>[k*.96,k*.84,k*.82]
/** A dark heart, so that no one looks through a bush. */
function core(b,radius,height,sides,colour=SHADE){
 for(let i=0;i<sides;i++){
  const a=i/sides*6.283,c=(i+1)/sides*6.283,m=(a+c)/2,rim=q=>[Math.cos(q)*radius,.0,Math.sin(q)*radius]
  b.tri([0,height,0],rim(c),rim(a),colour,[Math.cos(m)*.7,.7,Math.sin(m)*.7])
 }
}
const ball=(a,r,h,fall)=>[Math.cos(a)*r,h*(1-fall),Math.sin(a)*r]

function alpenrose(b,rnd,{radius,height,bloom},near){
 core(b,radius*(near?.55:.68),height*(near?.5:.58),near?9:6)
 // Shoots spread evenly over a dome, a skirt of them down to the ground.
 const tops=near?32:9,skirt=near?13:5
 // A second layer closes the gaps down into the bush.
 for(let i=0,n=near?11:0;i<n;i++){
  const a=i*2.399+3,f=Math.sqrt((i+.5)/n)*.7
  b.face([Math.cos(a)*radius*f,height*(.55-.25*f)*(.8+rnd()*.4),Math.sin(a)*radius*f],.14,CELL.rosette,[Math.cos(a)*f,1,Math.sin(a)*f],{colour:leathery(.6+rnd()*.14),spin:rnd()*6,see:.3})
 }
 for(let i=0;i<tops+skirt;i++){
  const top=i<tops,a=i*2.399+rnd(),f=top?Math.sqrt((i+.5)/tops):.95+rnd()*.14
  const r=radius*f*(.92+rnd()*.16),y=top?height*(1-.5*f*f)*(.82+rnd()*.34):height*(.14+rnd()*.34)
  const at=[Math.cos(a)*r,y,Math.sin(a)*r],out=[Math.cos(a)*f*(top?.9:1.5),top?1:.55,Math.sin(a)*f*(top?.9:1.5)]
  const light=(top?.88:.66)*(.85+rnd()*.3)*(1+.25*(y/height-.5))
  b.face(at,(near?.12:.27)*(.85+rnd()*.35),CELL.rosette,out,{colour:leathery(light),spin:rnd()*6,dome:near&&top&&i%2===0?-.12:0,see:.55})
  const flowering=top&&rnd()<bloom
  if(near){
   if(i%3===0){
    const mid=[at[0]*.55,at[1]*.5,at[2]*.55]
    b.limb([at[0]*.12,0,at[2]*.12],mid,.009,.006,WOOD);b.limb(mid,[at[0]*.96,at[1]-.012,at[2]*.96],.006,.0028,WOOD)
   }
   b.blade(at,rnd()*6.283,.036+rnd()*.022,.02,{cell:CELL.rose,colour:leathery(light*1.3),rise:.35+rnd()*.8,curl:-.4,cup:.18,see:.7})
   if(flowering){
    const head=[at[0],at[1]+.022,at[2]]
    b.face(head,.055+rnd()*.02,CELL.truss,out,{colour:[.94,.86,.92],spin:rnd()*6,dome:.22,see:.85})
    for(let k=0;k<3;k++){const q=a+k*2.1+rnd();b.stand([head[0]+Math.cos(q)*.026,head[1]+.006,head[2]+Math.sin(q)*.026],.028,.03,q,CELL.bell,{see:1,lean:-.012})}
   }
  }else if(flowering)b.face([at[0],at[1]+.04,at[2]],.09+rnd()*.04,CELL.truss,out,{colour:[.94,.86,.92],spin:rnd()*6,see:.85})
 }
}

function juniper(b,rnd,{radius,height},near){
 core(b,radius*.7,height*.62,near?9:6,[.21,.25,.15])
 // Sprays lie out from the middle and turn up at their tips.
 const sprays=near?46:11
 for(let i=0;i<sprays;i++){
  const a=i*2.399+rnd()*.6,f=Math.sqrt((i+.5)/sprays)
  const from=ball(a,radius*f*.55,height*(.55+rnd()*.2),f*f*.8),light=(.56+.3*(1-f*.5))*(.82+rnd()*.34)
  b.blade(from,a+(rnd()-.5)*.8,(near?.21:.34)*(.8+rnd()*.5),(near?.11:.24)*(.85+rnd()*.3),
   {cell:CELL.juniper,colour:[light*1.04,light,light*.93],rise:1.15-f*.95+rnd()*.35,curl:-.25,cup:.16,rows:near?3:2,see:.45})
  if(near&&i%8===0)b.limb([0,.02,0],[from[0]*1.25,from[1]*.8,from[2]*1.25],.012,.004,WOOD)
 }
 for(let i=0,n=near?22:5;i<n;i++){
  const a=i*2.399+1,f=Math.sqrt((i+.5)/n)*.85,at=ball(a,radius*f,height*(.85+rnd()*.35),f*f*.6),light=.62+rnd()*.24
  b.face(at,(near?.12:.3)*(.85+rnd()*.3),CELL.tuft,[Math.cos(a)*f*.8,1,Math.sin(a)*f*.8],{colour:[light*1.04,light,light*.93],spin:rnd()*6,dome:near&&i%2===0?.16:0,see:.45})
 }
}

/** The bushes of one patch: where each stands, its kind and size. */
function specs([roses,junipers],seed){
 const rnd=rand(seed),list=[],n=roses+junipers
 for(let i=0;i<n;i++){
  // One to a cell of a grid, jostled.
  const side=Math.ceil(Math.sqrt(n)),x=(i%side+.15+rnd()*.7)/side,z=((i/side|0)+.15+rnd()*.7)/side
  const rose=i<roses
  list.push({x,z,rose,seed:(rnd()*1e9)|0,root:rnd(),
   radius:rose?.24+rnd()*.2:.4+rnd()*.3,height:rose?.26+rnd()*.22:.13+rnd()*.16,bloom:.05+rnd()*rnd()*.8})
 }
 return list
}
function patch(list,near){
 const b=builder()
 for(const q of list){b.plant(q.x,q.z,q.root,false);(q.rose?alpenrose:juniper)(b,rand(q.seed),q,near)}
 return b.geometry()
}

export function heath(stage,survey,noise){
 const material=ring=>new T.ShaderMaterial({uniforms:{...stage.u,reach:{value:ring[3]},ring:{value:new T.Vector4(...ring)}},
  vertexShader:plantVertex,fragmentShader:plantFragment,defines:{PATCH:PATCH.toFixed(1),HEATH:1},side:T.DoubleSide})
 // Dense and open rose heath, juniper, and the two together.
 const beds=[[6,0],[3,1],[0,3],[2,2]].map((n,i)=>specs(n,7300+i*53))
 const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function pick(x,z,y,r){
  const h=y+140*(noise(x/130+7,z/130+3)-.5)
  if(h<1350||h>2400||survey(x,z,0,2)>.05||survey(x,z,1,2)>.66)return -1
  if(.65*noise(x/23+31,z/23)+.35*noise(x/5.3+5,z/5.3+17)+(r-.5)*.2<.48)return -1
  const kind=noise(x/41+3,z/41+9),rose=step(1600,1780,h)*(1-step(2150,2290,h))
  if(rose>r*.8+.1&&kind<.68)return kind<.38?0:1
  return step(1350,1600,h)*(1-step(2300,2400,h))>r+.35?kind>.8?2:3:-1
 }
 for(const [ring,near,cap] of [[NEAR,true,300],[FAR,false,900]]){
  const m=material(ring)
  patches(stage,{size:PATCH,reach:ring[3],shapes:beds.map(list=>({geometry:patch(list,near),material:m})),pick,cap})
 }
}
