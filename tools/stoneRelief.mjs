// node tools/stoneRelief.mjs  (ImageMagick)
// Rasterise the same fieldstone rings as the near mesh. Red/green encode
// tangent normals, blue the tone and occlusion, alpha the relief above grout.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Batch} from '../src/graphics.js'
import {Road,clamp} from '../src/route.js'
import {boundary} from '../src/margin.js'
import {stoneCharts,fieldstone,wingStones} from '../src/fieldstone.js'

const raw=readFileSync('public/data/line.bin')
const road=new Road(new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4),[])
road.setOpenings(JSON.parse(readFileSync('public/data/junctions.json')))
const charts=stoneCharts(road),{w,h,scale,stride}=charts
const rgba=Buffer.alloc(w*h*4)
let n=0

function project(batch,chart){
 const {indices,n:normal,uv,color}=batch
 const r=scale*2,W=stride*2,H=chart.h*2
 const dx=16-chart.s*r,dy=r
 const surface=new Float32Array(W*H*4)
 for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2]
   const x=uv[a*2]*r+dx,y=uv[a*2+1]*r+dy
   const u=uv[b*2]*r+dx-x,v=uv[b*2+1]*r+dy-y
   const U=uv[c*2]*r+dx-x,V=uv[c*2+1]*r+dy-y
   const det=u*V-v*U
   if(Math.abs(det)<.001)continue
   const z=normal[a*3+1],f=normal[b*3+1]-z,g=normal[c*3+1]-z
   let nx=(v*g-V*f)*r/det,ny=(U*f-u*g)*r/det
   const length=Math.hypot(nx,ny,1)
   nx/=length;ny/=length
   const left=Math.max(0,Math.floor(x+Math.min(0,u,U))),right=Math.min(W,Math.ceil(x+Math.max(0,u,U)))
   const first=Math.max(0,Math.floor(y+Math.min(0,v,V))),last=Math.min(H,Math.ceil(y+Math.max(0,v,V)))
   for(let j=first;j<last;j++)for(let k=left;k<right;k++){
     const i=(k+W*j)*4,X=k+.5-x,Y=j+.5-y
     const m=(X*V-Y*U)/det,t=(u*Y-v*X)/det
     if(m<0||t<0||t+m>1)continue
     const depth=z+f*m+t*g
     if(depth<=surface[i+3])continue
     const value=l=>color[3*l]*Math.pow(color[3*l+1],.7)
     surface[i]=nx;surface[i+1]=ny;surface[i+2]=(1-m-t)*value(a)+m*value(b)+t*value(c)
     surface[i+3]=depth
   }
 }
 for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
    let u=0,v=0,tone=0,depth=0
    const base=4*(y*W+x)
    for(const i of [base,base+4,base+4*W,base+4*W+4]){
      u+=surface[i];v+=surface[i+1];tone+=surface[i+2]||.731;depth+=surface[i+3]
    }
    const a=4*((chart.y-scale+y/2)*w+chart.x-8+x/2)
    rgba[a]=Math.round(128+u*30)
    rgba[a+1]=Math.round(128+v*30)
    rgba[a+2]=clamp(Math.round(tone*47),0,255)
    rgba[a+3]=Math.min(255,47+8*Math.round(depth*44))
 }
}
for(const tile of charts.tiles){
 const {s,side}=tile
 const batch=new Batch(),key=side<0?'lh':'rh'
 for(const wing of tile.returns)wingStones(batch,null,wing)
 for(let i=Math.max(s-2,0);i<Math.min(road.end,s+10);i++){
   const p=road.at(i),q=road.at(i+1)
   if(boundary(road,i,side)!==3||p.tunnel||q.tunnel)continue
   fieldstone(batch,road,p,q,side,p[key],boundary(road,q.s,side)===3?q[key]:p[key])
 }
 project(batch,tile)
 n++
}
execFileSync('magick',['-size',w+'x'+h,'-depth','8','rgba:-','-quality','94','public/art/facing.webp'],{input:rgba})
console.log(n,'wall sections',w,h)
