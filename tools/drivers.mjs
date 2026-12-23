import {readFileSync} from 'node:fs'
import {Vehicle,DT} from '../src/dynamics.js'
import {Road,smooth} from '../src/route.js'
import {use,line,Local,PEOPLE} from './people.js'
export * from './people.js'
export const road=new Road(new Float32Array(readFileSync('public/data/line.bin').buffer),JSON.parse(readFileSync('public/data/spans.json')))
// Same openings at side roads as graphics.js gives the browser.
road.openings=[new Float32Array(road.end+1),new Float32Array(road.end+1)]
for(const [s,side,r] of JSON.parse(readFileSync('public/data/junctions.json'))){
 const row=road.openings[side>0?1:0]
 for(let i=Math.max(0,s-9);i<Math.min(s+10,row.length);i++)row[i]=Math.max(row[i],smooth(r+2.25,r+.24,Math.abs(i-s)))
}
use(road)
export function drive(dir,driver,{from=dir>0?241:16590,to=dir>0?16500:241,velocity=0,assist=2,each=()=>{},limit=1500}={}){
 const c=new Vehicle(road,from);c.assist=assist
 c.reset(from,dir,velocity,dir*1.48)
 const out={hits:0,places:[],maxSlip:0,off:0}
 while(c.time<limit&&(dir>0?c.s<to:c.s>to)){
  c.step(driver.input(c));each(c)
  if(c.contact&&c.impact>.4&&(!out.places.length||Math.abs(c.s-out.places.at(-1))>12)){out.hits++;out.places.push(c.s|0)}
  out.maxSlip=Math.max(out.maxSlip,Math.abs(c.slide)*57.3)
  if(Math.abs(c.lateral)>c.path.width-.9)out.off+=DT
 }
 out.time=c.time;out.s=c.s;return out
}
