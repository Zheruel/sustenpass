import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Road,smooth} from '../src/route.js'
import {boundary,roadGap,run,clearance} from '../src/margin.js'

const json=name=>JSON.parse(readFileSync('public/data/'+name+'.json'))
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),json('spans'))
road.openings=[new Float32Array(road.end+1),new Float32Array(road.end+1)]
for(const [s,side,r] of json('junctions')){
 const row=road.openings[side>0?1:0]
 for(let i=Math.max(0,s-9);i<Math.min(s+10,row.length);i++)row[i]=Math.max(row[i],smooth(r+2.25,r+.24,Math.abs(i-s)))
}
let samples=0,markers=0,gaps=0,profiles=0
for(const side of [-1,1]){
 for(let s=0;s<road.end;s+=.125){
   const kind=boundary(road,s,side),gap=roadGap(road,s,side,.922,kind)
   assert(Number.isFinite(gap)&&gap>=.095&&gap<=1.24)
   if(kind===8&&s%5===0){
     assert(Math.abs(gap-.331)<1e-4)
     markers++
   }
   if(kind===8&&s%5===2.5&&run(road,s,side,kind,3)>.99){
     assert(gap>1)
     gaps++
   }
   if((kind===4||kind===5)&&run(road,s,side,kind,4)===1){
     assert.equal(gap,clearance(s,side,kind===5))
     profiles++
   }
   samples++
 }
}
console.log({samples,markers,gaps,profiles})

