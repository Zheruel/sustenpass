import {routeWindow} from './lookahead.js'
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
  // Check intermediate sectors even when a switchback brings both ends
  // of the route into the same valley. Prioritize the nearest encounter.
  const heading=c.direction*Math.sign(c.u||1),now=performance.now()
  if(heading===lastDir&&Math.abs(c.s-lastS)<48&&Math.abs(c.u-lastSpeed)<8&&now<nextCheck)return
  lastS=c.s;lastDir=heading;lastSpeed=c.u;nextCheck=now+1000
  const points=routeWindow(stage.road,c.s,c.direction,c.u,stage.ortho?.transfer)
  for(const p of points)for(const s of sectors.values()){
   if(!s.ready&&!s.pending&&Math.abs(p.x-(s.key*1500-11250))<2650&&now>=s.retry)s.pending=request(s)
  }
 }
 let lastS,lastDir,lastSpeed,nextCheck=0
 return stage.terrainStream={add,stream,sectors,ready:()=>Promise.all([...sectors.values()].map(s=>s.pending))}
}
