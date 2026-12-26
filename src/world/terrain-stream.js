import {BufferAttribute} from 'three'
import {binary} from '../assets.js'

// The collision survey and coarsest index are permanent. Draw either of
// those while the intermediate triangles stream in by valley sector.
export function terrainStream(stage){
 const sectors=new Map()
 function add(x,mesh){
  const key=Math.floor((x+12000)/1500)
  if(!sectors.has(key))sectors.set(key,{key,tiles:[],retry:0})
  const sector=sectors.get(key)
  sector.tiles.push(mesh)
  return sector
 }
 async function request(sector){
  try{
   const data=await binary('ridge'+sector.key),view=new DataView(data)
   let p=0
   const indices=sector.tiles.map(g=>{
    const count=view.getUint32(p,true)*3
    const a=new Uint16Array(data,p+4,count);p+=4+2*count
    return new BufferAttribute(a,1)
   })
   if(p!==data.byteLength)throw Error('Incorrect ridge sector')
   sector.tiles.forEach((g,i)=>g.setIndex(indices[i]))
   sector.ready=true
  }catch{sector.retry=performance.now()+15000}
  finally{sector.pending=null}
 }
 function stream(c){
  if(!stage.shown)return
  const forward=stage.road.at(c.s+c.direction*Math.max(420,Math.abs(c.u)*16)).x
  for(const s of sectors.values()){
   const x=s.key*1500-11250
   if(!s.ready&&!s.pending&&Math.min(Math.abs(forward-x),Math.abs(c.x-x))<2650&&performance.now()>=s.retry)s.pending=request(s)
  }
 }
 return stage.terrainStream={add,stream,sectors,ready:()=>Promise.all([...sectors.values()].map(s=>s.pending))}
}
