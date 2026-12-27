import {clamp,smooth} from '../route.js'

const el=id=>document.getElementById(id)
export const clock=(sec,digits=1)=>{
  const k=10**digits,n=Math.round(sec*k),m=Math.floor(n/(60*k))
  return m+':'+((n%(60*k))/k).toFixed(digits).padStart(digits?digits+3:2,'0')
}
export const signed=(x,digits=1)=>(x<0?'−':'+')+Math.abs(x).toFixed(digits)
export const DISPLAY=['When needed','Always','Nothing at all']
/** Only touches the page when something really changed. */
class Text{
  constructor(node){this.node=node;this.value=null;this.o=null;this.c=null}
  set(v){if(v!==this.value){this.value=v;this.node.textContent=v}}
  html(v){if(v!==this.value){this.value=v;this.node.innerHTML=v}}
  fade(o){o=Math.round(o*20)/20;if(o!==this.o){this.o=o;this.node.style.opacity=o}}
  cls(c){if(c!==this.c){this.c=c;this.node.className=c}}
}
// The dial: a sweep of 270 degrees from the lower left, up to 9500.
const TOP=9500,RED=8700,R=54,SWEEP=1.5*Math.PI*R
const arc=(r,a=0,b=1)=>{const p=k=>{const t=(.75+1.5*k)*Math.PI;return (r*Math.cos(t)).toFixed(2)+' '+(r*Math.sin(t)).toFixed(2)};return `M${p(a)}A${r} ${r} 0 ${b-a>.667?1:0} 1 ${p(b)}`}
const ticks=Array.from({length:10},(_,i)=>{const t=(.75+1.5*i*1000/TOP)*Math.PI,c=Math.cos(t),s=Math.sin(t);return `M${(57.5*c).toFixed(1)} ${(57.5*s).toFixed(1)}L${(61*c).toFixed(1)} ${(61*s).toFixed(1)}`}).join('')
/** Speed, gear, revs. The rest shows itself when there is a reason. */
export class Hud{
  constructor(road){
    this.road=road
    for(const id of ['notice','hint','speed','unit','gear','dial','aid'])this[id]=new Text(el(id))
    el('dial').querySelector('svg').innerHTML=`<path class="tick" d="${ticks}"/><path class="track" d="${arc(R)}"/><path class="revs" d="${arc(R)}" stroke-dasharray="0 999"/><path class="red" d="${arc(R,RED/TOP,1)}"/>`
    const q=(id,s)=>new Text(el(id).querySelector(s))
    this.revs=q('dial','.revs');this.mini=el('mini')
    this.noticeEnd=this.hintEnd=this.miniAt=this.mapO=0;this.wait=[]
    this.line=[];for(let s=0;s<=road.end;s+=12)this.line.push([road.val(s,0),road.val(s,2)])
  }
  /** One line at the bottom, for a moment. */
  say(html,life=3200){this.notice.html(html);this.notice.fade(html?1:0);this.noticeEnd=performance.now()+life}
  /** The same line for a personal best. It waits its turn. */
  tell(html,life=4200){if(this.wait.length<3)this.wait.push([html,life])}
  help(html,life=9000){this.hint.html(html);this.hintEnd=performance.now()+life}
  frame(g,now,dt){
    const {seen:c}=g,display=g.options.display|0,inside=g.mode===2&&!g.inputs.rear
    this.dial.cls(inside?'inside':'')
    this.speed.set(String(Math.round(Math.hypot(c.u,c.v)*3.6)))
    this.gear.set(String(c.gear||'R'));this.gear.cls(c.auto&&!(c.paddle>0)?'':'hand')
    const revs=Math.round(clamp(c.rpm/TOP,0,1)*200)/200
    if(revs!==this.revsAt){this.revsAt=revs;this.revs.node.setAttribute('stroke-dasharray',(revs*SWEEP).toFixed(1)+' 999')}
    // What the electronics are doing, as small as the lamps in the real car.
    const aid=c.assist===0?'':c.abs>.4&&c.brake>.2?'ABS':c.esc>.35?'PSM':c.tc>.45&&c.throttle>.3?'TC':'';if(aid)this.aid.set(aid);this.aid.fade(aid?.95:0);this.unit.fade(aid?0:.75)
    if(now>this.noticeEnd){this.notice.fade(0);if(this.wait.length&&now>this.noticeEnd+350&&!g.winding&&!g.away)this.say(...this.wait.shift())}
    if(g.info)this.notice.fade(0);this.hint.cls(g.info?'all':'')
    // One line at a time, in one place.
    if((now>this.hintEnd||now<this.noticeEnd||Math.abs(c.u)>30&&!g.basicNow)&&!g.info)this.hint.fade(0)
    else if(this.hintEnd>now)this.hint.fade(1)
    this.near(g,display,dt)
    if(this.mapO>.02&&now>this.miniAt){this.miniAt=now+55;this.map(g)}
  }
  /** The map comes when there is something to know: a bend the driver has not
   * learned, walking pace, the meadow. */
  near(g,display,dt){
    const c=g.c,a=g.advice,need=display===1||!display&&(c.away||Math.abs(c.u)<7||a&&a.strength>.12||performance.now()<(g.mapTill||0))
    this.mapO+=((need?1:0)-this.mapO)*(1-Math.exp(-dt*(need?6:1.6)));if(this.mapO<.02&&!need)this.mapO=0
    const o=Math.round(this.mapO*25)/25;if(o!==this.mapAt){this.mapAt=o;this.mini.style.opacity=o}
  }
  /** The road ahead, seen from above, the way you are going at the top. The
   * next bend turns red while it is too fast. */
  map(g){
    const n=this.mini,ratio=Math.min(2,devicePixelRatio||1),w=n.clientWidth*ratio|0;if(!w)return
    if(n.width!==w){n.width=n.height=w}
    const x=n.getContext('2d'),c=g.seen,k=w/(300+Math.min(260,Math.abs(c.u)*4)),a=g.advice
    this.heading=this.heading===undefined?c.yaw:this.heading+Math.atan2(Math.sin(c.yaw-this.heading),Math.cos(c.yaw-this.heading))*.25
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,w)
    const cs=Math.cos(this.heading),sn=Math.sin(this.heading),put=(X,Z)=>{const dx=X-c.x,dz=Z-c.z;return [w*.5+(-dx*sn+dz*cs)*k,w*.68-(dx*cs+dz*sn)*k]}
    x.lineJoin=x.lineCap='round'
    const i0=Math.max(0,(c.s/12|0)-50),i1=Math.min(this.line.length-1,(c.s/12|0)+50),trace=(p,q,colour,wide)=>{x.beginPath();for(let i=p;i<=q;i++)x.lineTo(...put(...this.line[i]));x.strokeStyle=colour;x.lineWidth=wide*w/190;x.stroke()}
    trace(i0,i1,'#0c0f1266',7);trace(i0,i1,'#fffffff0',2.4)
    if(a&&a.over>1.02){const b=a.bend,[p,q]=[b.brake,b.exit].map(s=>s/12).sort((u,v)=>u-v);trace(Math.max(i0,p|0),Math.min(i1,Math.ceil(q)),'#ff4538',3.4)}
    const [X,Y]=put(c.x,c.z),t=c.yaw-this.heading,r=w/190;x.save();x.translate(X,Y);x.rotate(t);x.beginPath();x.moveTo(0,-8*r);x.lineTo(5.5*r,6.5*r);x.lineTo(0,3.6*r);x.lineTo(-5.5*r,6.5*r);x.closePath();x.fillStyle='#fff';x.strokeStyle='#0c0f12b0';x.lineWidth=2.4*r;x.stroke();x.fill();x.restore()
  }
}
export {smooth}
