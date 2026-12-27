// The land, road and aerial picture for offline tools, as the game loads them.
import {readFileSync} from 'node:fs'
import {Road} from '../../src/route.js'

export const read=name=>new Uint8Array(readFileSync(`public/data/${name}.bin`)).buffer
export const json=name=>JSON.parse(readFileSync(`public/data/${name}.json`))
export function road(){
 const r=new Road(new Float32Array(read('line')),json('spans'));r.shoulder=new Uint8Array(read('shoulder'));return r
}
/** Every land tile: its corner, side and triangles. */
export function tiles(){
 const out=[]
 for(const name of ['land0','land1']){
  const buf=read(name),v=new DataView(buf)
  for(let p=0;p<buf.byteLength;){
   const n=v.getUint32(p,true),m=v.getUint32(p+4,true),size=v.getUint32(p+8,true),x=v.getFloat32(p+12,true),y=v.getFloat32(p+16,true),z=v.getFloat32(p+20,true),k=v.getFloat32(p+24,true)
   p+=28;const q=new Uint16Array(buf,p,n*5),index=new Uint16Array(buf,p+n*10,m*3);p+=n*10+m*6
   const position=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)position[i*3+c]=[x,y,z][c]+k*q[i*5+c]
   out.push({x,z,size,position,index})
  }
 }
 return out
}
