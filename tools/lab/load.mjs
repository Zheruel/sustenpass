// What the rest of the Mac does with the graphics chip. Needs no privileges.
import {execFileSync} from 'node:child_process'
/** GPU milliseconds that programs outside this process tree have used so far.
 * The difference over a measurement tells how much was not ours. */
export function outside(){
 let parents;const out=execFileSync('ioreg',['-r','-c','AGXDeviceUserClient','-d1','-w0'],{encoding:'utf8',maxBuffer:64e6}),used=new Map()
 for(const block of out.split('+-o ')){
  const pid=+block.match(/"IOUserClientCreator" = "pid (\d+)/)?.[1];if(!pid)continue
  for(const m of block.matchAll(/"accumulatedGPUTime"=(\d+)/g))used.set(pid,(used.get(pid)||0)+ +m[1]/1e6)
 }
 parents=new Map(execFileSync('ps',['-Ao','pid=,ppid='],{encoding:'utf8'}).trim().split('\n').map(l=>l.trim().split(/ +/).map(Number)))
 const ours=p=>{for(let i=0;p>1&&i<20;i++,p=parents.get(p))if(p===process.pid)return true;return false}
 const now=new Map();for(const [p,ms] of used)if(!ours(p))now.set(p,ms)
 return now
}
export function spent(a,b){let s=0;for(const [p,ms] of b)s+=Math.max(0,ms-(a.get(p)||0));return s}
/** Share of the time other programs keep the chip busy, in per cent. */
export async function share(ms=700){const a=outside(),t=performance.now();await new Promise(r=>setTimeout(r,ms));return 100*spent(a,outside())/(performance.now()-t)}
/** Wait for a pause in whatever else uses the chip, but not for ever. */
export async function calm(seconds=+(process.env.WAIT||30),loud=true){
 const end=Date.now()+seconds*1000;let q
 do q=await share();while(q>12&&Date.now()<end)
 if(loud)console.log(q>12?`Other programs use ${q.toFixed(0)} % of the GPU. Differences still hold, absolute times do not.`:`GPU free (others ${q.toFixed(0)} %)`)
 return q
}
