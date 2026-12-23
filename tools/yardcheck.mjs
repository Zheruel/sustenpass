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

import * as T from 'three'
import {yards} from '../src/yards.js'
const data={yards:json('yards'),buildings:[]}
const scene=new T.Scene()
yards({scene,u:{},solids:[new T.MeshBasicMaterial()],chunk(){}},data)
scene.updateMatrixWorld(true)
const v=new T.Vector3(),p={}
let worst=Infinity
for(const [i,[kind,station]] of data.yards[1].entries()){
 const obj=scene.children[i],pos=obj.geometry.attributes.position
 let min=Infinity
 for(let j=0;j<pos.count;j++){
   v.fromBufferAttribute(pos,j).applyMatrix4(obj.matrixWorld)
   road.locate(v.x,v.z,station,p)
   const side=Math.sign(p.lateral)
   const delta=Math.abs(p.lateral)-p.width-roadGap(road,p.s,side,.922,boundary(road,p.s,side))
   min=Math.min(min,delta)
 }
 console.log(station,kind,min.toFixed(3))
 worst=Math.min(min,worst)
}
assert(worst>0)
