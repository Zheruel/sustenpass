// Writes the best line and the calm speeds, public/data/pace.bin. Run it
// after a change to the road or to dynamics.js, then tools/walls.mjs.
import {writeFileSync} from 'node:fs'
import {road,line} from './drivers.mjs'
import {envelope} from '../src/play/line.js'

const l=line(),plans=[1,-1].map(d=>envelope(road,l,d,{grip:.8,brake:.6}).speed),out=new Int16Array((road.end+1)*3)
for(let i=0;i<=road.end;i++){out[i*3]=l[i]*8000;out[i*3+1]=plans[0][i]*300;out[i*3+2]=plans[1][i]*300}
writeFileSync('public/data/pace.bin',Buffer.from(out.buffer))
console.log('pace.bin',out.byteLength)
