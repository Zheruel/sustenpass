// Where a point in a press photo lies on the tail. node tools/trace.mjs photo depth x,y x,y ...
// x and y in pixels of the full-size photo. Prints q, half width and height.
import {readFileSync} from 'node:fs'
import {tail} from '../src/coach/tail.js'
const [n,depth,...pts]=process.argv.slice(2),W=2560,[ox,oy,sc]=(process.env.CROP||'0,0,1').split(',').map(Number)
const {pos,R,fov,size}=JSON.parse(readFileSync('reports/comparisons/measurements.json')).views[n]
const f=size[1]/2/Math.tan(fov*Math.PI/360),k=size[0]/W
const project=p=>{const d=p.map((v,i)=>v*.001-pos[i]),c=R.map(r=>r[0]*d[0]+r[1]*d[1]+r[2]*d[2]);return [(size[0]/2-f*c[0]/c[2])/k,(size[1]/2+f*c[1]/c[2])/k]}
for(const s of pts){
 const [px,py]=s.split(',').map(Number),x=ox+px/sc,y=oy+py/sc;let best=[1e9]
 for(const side of [-1,1])for(let q=0;q<=1.25;q+=.02)for(let h=130;h<=745;h+=10){const p=tail(q,h,+depth);p[0]*=side;const [a,b]=project(p),e=Math.hypot(a-x,b-y);if(e<best[0])best=[e,side,q,h]}
 let [e,side,q,h]=best,dq=.01,dh=5
 for(let i=0;i<60;i++){let moved=false;for(const [a,b] of [[dq,0],[-dq,0],[0,dh],[0,-dh]]){const p=tail(Math.max(0,q+a),h+b,+depth);p[0]*=side;const [u,v]=project(p),g=Math.hypot(u-x,v-y);if(g<e){e=g;q=Math.max(0,q+a);h+=b;moved=true}}if(!moved){dq/=2;dh/=2}}
 const p=tail(q,h,+depth);console.log(s.padEnd(12),'q',(side*q).toFixed(3),'x',(p[0]*side).toFixed(0),'y',h.toFixed(0),'z',p[2].toFixed(0),'err',e.toFixed(1))
}
