// The path tracer against cases with a known answer, and the packed field.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readProbes,CELL,PW,PH} from '../../src/world/probes.js'
import {Road} from '../../src/route.js'
import {fingerprint} from '../probe-pack.mjs'
const data=n=>new Uint8Array(readFileSync('public/data/'+n+'.bin')).buffer
const close=(a,b,e,what)=>assert.ok(Math.abs(a-b)<=e,`${what}: ${a} is not ${b}`)

test('traced light matches an open plane, a white furnace and a hollow of foliage',t=>{
 const dir=mkdtempSync(join(tmpdir(),'light-'));t.after(()=>rmSync(dir,{recursive:true}))
 execFileSync('clang++',['-O2','-std=c++20','-ffast-math','tools/pathtrace.cpp','-o',dir+'/trace'])
 const quad=(a,b,c,d)=>[a,b,c,a,c,d].flat()
 function run({tris,albedo,crowns=[],sun=[0,0,0],sky=[1,1,1],at=[0,-1,0],bounces=6}){
  const n=tris.length/9,parts=[new Uint32Array([n,crowns.length/6,1,2,8192,8192,bounces,0]),
   new Float32Array([0,1,0,...sun,...sky,1,1,0,...sun,...sky]),new Float32Array(tris),new Float32Array(Array.from({length:n},()=>albedo).flat()),new Uint8Array(n),
   new Float32Array(crowns),new Float32Array(at),new Float32Array([at[0],.7,at[2],1,0,0])]
  writeFileSync(dir+'/in',Buffer.concat(parts.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))))
  execFileSync(dir+'/trace',[dir+'/in',dir+'/out'])
  const o=new Float32Array(new Uint8Array(readFileSync(dir+'/out')).buffer);return {valid:o[0],ground:o[1],open:o[2],rgb:[...o.slice(3,6)],low:[...o.slice(9,12)],side:o.slice(15)}
 }
 const S=4e3,plane=quad([-S,0,-S],[-S,0,S],[S,0,S],[S,0,-S])
 // Lambert: what the plane sends back is its reflectance times all it gets.
 const flat=run({tris:plane,albedo:[.2,.4,.6],sun:[2,2,2]})
 assert.equal(flat.valid,1);close(flat.ground,0,.01,'ground');close(flat.open,1,.01,'open sky')
 ;[.2,.4,.6].forEach((a,c)=>{close(flat.rgb[c],a*3,a*.03,'plane, sun overhead');close(flat.low[c],a*(1+2*Math.SQRT1_2),a*.03,'plane, sun at 45 degrees')})
 close(flat.side[0],0,.01,'nothing beside an open plane')
 // White walls under a white sky are as bright as the sky, whatever the shape.
 const R=3,H=8,box=[plane,quad([-R,0,-R],[R,0,-R],[R,H,-R],[-R,H,-R]),quad([-R,0,R],[R,0,R],[R,H,R],[-R,H,R]),quad([-R,0,-R],[-R,0,R],[-R,H,R],[-R,H,-R]),quad([R,0,-R],[R,0,R],[R,H,R],[R,H,-R])].flat()
 const furnace=run({tris:box,albedo:[1,1,1],bounces:400});furnace.rgb.forEach(v=>close(v,1,.02,'white furnace'))
 // One bounce must lose most of it, or the others are not being counted.
 assert.ok(run({tris:box,albedo:[1,1,1],bounces:1}).rgb[0]<.5)
 // A crown overhead closes the sky and dims the ground, but light gets in.
 const under=run({tris:plane,albedo:[.3,.3,.3],crowns:[0,5,0,3,3.5,0],sun:[2,2,2]})
 assert.ok(under.open<.75&&under.open>.2&&under.rgb[0]<flat.rgb[0]*1.6&&under.rgb[0]>.05)
})

test('the probes were traced for the present land, trees, houses and suns',()=>{
 assert.deepEqual(readProbes(data('probes')).inputs,fingerprint(),'run node tools/light-probes.mjs')
})

test('every stretch of road has probes, dense where the light changes',()=>{
 const d=readProbes(data('probes')),road=new Road(new Float32Array(data('line')),[]),taken=new Uint8Array(PW*PH),levels=new Map(),start=new Map()
 let p=0
 for(let k=0;k<d.cols*d.rows;k++){
  const [x,y,n]=d.index.subarray(k*3,k*3+3);if(!n)continue
  assert.ok([5,9,17].includes(n)&&x+n<=PW&&y+2*n<=PH&&y>=d.rows)
  for(let j=0;j<2*n;j++)for(let i=0;i<n;i++)assert.equal(taken[(y+j)*PW+x+i]++,0)
  levels.set(n,(levels.get(n)||0)+1);start.set(k,[p,n]);p+=n*n
 }
 assert.equal(p,d.count);assert.equal(start.size,d.tiles);for(const n of [5,9,17])assert.ok(levels.get(n)>100)
 let turned=0,shaded=0,open=0
 for(let s=0;s<=road.end;s+=5){
  const q=road.at(s),u=(q.x-d.ox)/CELL,v=(q.z-d.oz)/CELL,tile=start.get(Math.floor(v)*d.cols+Math.floor(u));assert.ok(tile,'no probes at '+s)
  const [b,n]=tile,i=b+Math.round((v%1)*(n-1))*n+Math.round((u%1)*(n-1));assert.ok(d.weight[i]>240)
  const lum=m=>{const o=d.moods[m];return (.26*o[i*6]**2+.64*o[i*6+1]**2+.1*o[i*6+2]**2)/65025}
  const a=lum(0),e=lum(1);if(e>a*1.5)turned++;if(a<.03)shaded++;if(a>.08)open++
 }
 // The evening sun lights other slopes than the morning sun.
 assert.ok(turned>300&&shaded>200&&open>200,JSON.stringify({turned,shaded,open}))
 // Tiles of the same density agree along their common edge.
 for(const [k,[a,n]] of start){const right=start.get(k+1);if(!right||right[1]!==n||(k+1)%d.cols===0)continue
  for(let j=0;j<n;j++)for(let c=0;c<6;c++)assert.equal(d.moods[0][(a+j*n+n-1)*6+c],d.moods[0][(right[0]+j*n)*6+c])}
})
