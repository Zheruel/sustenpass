import * as T from 'three'
import {Shape} from './stock.js'

// Half-width, glass sill, headliner, scuttle, parcel shelf and driver's seat.
// Measurements are in the local coordinates of the seven roadside models.
const cabins={
 golf:    [.745,.925,1.376,-1.092,1.79,.154],
 passat:  [.747,.902,1.384,-1.177,1.94,.101],
 astra:   [.72,.957,1.391,-1.044,1.54,.163],
 aclass:  [.703,.973,1.349,-.951,1.58,.199],
 defender:[.804,1.266,1.815,-1.108,1.86,.112],
 t3:      [.787,1.238,1.764,-1.979,1.92,-.684],
 p930:    [.655,.806,1.197,-.698,1.147,.363]
}

const interiors=new Map()
function cabin(name){
 if(interiors.has(name))return interiors.get(name)
 const [w,sill,roof,front,rear,seat]=cabins[name]
 const s=new Shape(),cab=name==='t3',small=name==='p930'
 const cloth=cab?[.236,.195,.16]:[.129,.134,.14]
 const vinyl=[.077,.079,.089],steel=[.336,.327,.303],dark=[.038,.043,.049]
 const stem=seat-.533,shoulder=roof-.308
 s.box(dark,w*1.83,.16,rear-front,0,sill-.232,(front+rear)/2)
 s.soft(vinyl,w*1.812,.186,stem-front+.09,.045,0,sill-.112,(front+stem)/2)
 s.soft(dark,.32,.115,.26,.04,-w*.5,sill-.019,stem-.089)
 const y=sill+.015
 s.ring(dark,.167,.017,-w*.5,y,stem+.079,-.509,0,0,24)
 s.link(vinyl,[-w*.5,y,stem+.079],[-w*.5,y-.1,stem-.089],.052)
 s.link(vinyl,[-w*.5-.16,y,stem+.079],[-w*.5+.16,y,stem+.079],.022)
 s.link(vinyl,[-w*.5,y,stem+.079],[-w*.5,y-.143,stem+.158],.02)
 const rearSeat=small?rear-.291:cab?.648:Math.min(rear-.343,seat+.841)
 s.box(vinyl,w*1.79,.098,rear-rearSeat,0,sill-.085,(rearSeat+rear)*.5)
 s.soft(dark,w*1.732,.47,.128,.03,0,sill-.184,rearSeat,.18)
 for(const i of [-1,1]){
   const x=i*w*.53
   s.box(vinyl,.076,.26,rear-front-.31,i*w*.912,sill-.163,(front+rear)*.5)
   s.soft(cloth,.455,.505,.127,.056,x,shoulder-.211,seat,.205)
   for(const k of [-1,1]){
     s.soft(vinyl,.076,.401,.117,.037,x+k*.193,shoulder-.2,seat-.058,.205)
     s.tube(steel,.009,.092,x+k*.065,shoulder+.062,seat+.058)
   }
   s.soft(cloth,.242,.188,.128,.045,x,shoulder+.159,seat+.065,-.14)
   if(!small)s.soft(cloth,.211,.153,.104,.04,x,shoulder+.08,rearSeat+.043,-.19)
   s.link(dark,[i*w*.852,roof-.086,seat+.184],[i*w*.887,sill-.065,seat+.092],.019)
 }
 const mirror=front+(cab?.515:.796)
 s.soft(dark,.249,.073,.042,.016,0,roof-.087,mirror)
 s.link(vinyl,[0,roof-.079,mirror-.016],[0,roof-.009,mirror-.084],.015)
 const g=s.geometry()
 interiors.set(name,g)
 return g
}

// Separate only cabin glass. Several models use the same material for
// mirrors and the protective covers in front of the lamps.
const groups=new WeakMap()
function glazing(g,name){
 if(groups.has(g))return groups.get(g)
 const [w,y,,front,rear]=cabins[name]
 const rest=[],glass=[],{position:p,color:c}=g.attributes,idx=g.index.array
 for(let i=0;i<idx.length;i+=3){
   const j=idx[i],k=idx[i+1],l=idx[i+2]
   const pane=Math.floor(c.getX(j)/2)===1
   let use=false
   if(pane){
     const x=Math.abs((p.getX(j)+p.getX(k)+p.getX(l))/3)
     const h=(p.getY(j)+p.getY(k)+p.getY(l))/3
     const z=(p.getZ(j)+p.getZ(k)+p.getZ(l))/3
     use=x<w+.093&&h>y-.092&&z>front-.19&&z<rear+.41
   }
   const dst=use?glass:rest
   dst.push(j,k,l)
 }
 const pair=[rest,glass].map(list=>{
   const geo=new T.BufferGeometry()
   for(const [key,a] of Object.entries(g.attributes))geo.setAttribute(key,a)
   geo.setIndex(list)
   geo.boundingSphere=g.boundingSphere
   return geo
 })
 groups.set(g,pair)
 return pair
}

export function fitCabin(body,name,mat,glass){
 const [shell,windows]=glazing(body.geometry,name)
 body.geometry=shell
 const seats=new T.Mesh(cabin(name),mat)
 const glazingMesh=new T.Mesh(windows,glass)
 glazingMesh.renderOrder=3
 body.add(seats,glazingMesh)
}
