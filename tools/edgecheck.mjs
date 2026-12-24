import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Road} from '../src/route.js'
import {boundary,roadGap,run,clearance,guideAt,linkedGuide} from '../src/margin.js'

const json=name=>JSON.parse(readFileSync('public/data/'+name+'.json'))
const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),json('spans'))
road.setOpenings(json('junctions'))
let samples=0,markers=0,gaps=0,profiles=0
for(const side of [-1,1]){
 for(let s=0;s<road.end;s+=.125){
   const kind=boundary(road,s,side),gap=roadGap(road,s,side,.922,kind)
   assert(Number.isFinite(gap)&&gap>=.095&&gap<=1.24)
   if(kind===8&&Number.isInteger(s)&&guideAt(road,s,side)){
     assert(Math.abs(gap-(linkedGuide(s,side)?.39:.348))<1e-4)
     markers++
   }
   if(kind===8&&Number.isInteger(s)&&!linkedGuide(s,side)&&guideAt(road,s,side)){
     let next=s+1
     while(next<s+6&&boundary(road,next,side)===8&&!guideAt(road,next,side))next++
     if(next-s>=3&&guideAt(road,next,side)){
       assert(roadGap(road,(s+next)/2,side,.922,kind)>1)
       gaps++
     }
   }
   if((kind===4||kind===5)&&run(road,s,side,kind,4)===1){
     assert.equal(gap,clearance(s,side,kind===5))
     profiles++
   }
   samples++
 }
}
console.log({samples,markers,gaps,profiles})

