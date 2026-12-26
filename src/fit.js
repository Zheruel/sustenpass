// How many pixels this machine can draw, and when it is polite to change that.
const RATES=[30,48,50,60,72,75,90,100,120,144,165,180,240]
/** From the finest picture to the plainest: megapixels and economy.
 * Economy 1 halves edge samples and the mirror's rate, 2 also shortens the
 * grass and coarsens the near shadow. One step is about 10 % in width. */
export const STEPS=[[8.3,0],[6.8,0],[5.5,0],[4.5,0],[3.7,0],[3,0],[2.45,0],[2.07,0],[1.65,0],[1.35,0],[1.1,0],[1.1,1],[.9,1],[.72,1],[.72,2],[.58,2],[.46,2]]
const LIMIT=8.3e6,WINDOW=90
// The game times itself at the opening. The heaviest places, 840 m from behind
// and 3480 m from the seat, cost up to this much more. See tools/cost.mjs.
const HARD=1.5
const sorted=a=>[...a].sort((x,y)=>x-y)
export class Fit{
  constructor(stage){
    this.stage=stage;this.i=7;this.at=-1;this.want=null
    this.rate=60;this.every=1;this.raw=[];this.quick=0
    this.gaps=[];this.busy=[];this.clean=0;this.bad=0;this.now=0;this.changed=0;this.fall=null;this.rest=0
    this.failed=new Map();this.model=null;this.smooth=false;this.hold=false;this.log=[]
    // The screen's own pace, watched while the game loads.
    let last=0;const watch=t=>{if(this.ready)return;if(last)this.pace(t-last);last=t;requestAnimationFrame(watch)};requestAnimationFrame(watch)
  }
  /** Device pixels of the window, up to 4K. */
  get native(){const r=devicePixelRatio||1;return Math.min(innerWidth*innerHeight*r*r,LIMIT)}
  /** Pixels at step i. Close to native means native, which is sharpest. */
  pixels(i){const n=this.native,p=STEPS[i][0]*1e6;return p>n*.9?n:p}
  size(i=this.i){
    const r=devicePixelRatio||1,w=innerWidth*r,h=innerHeight*r,k=Math.sqrt(this.pixels(i)/Math.max(1,w*h)),top=this.stage.renderer.capabilities.maxTextureSize/Math.max(w,h)
    const f=Math.min(1,k,top)
    return [Math.max(2,Math.round(w*f)),Math.max(2,Math.round(h*f))]
  }
  // Temporal reconstruction runs on the display grid. Stop adding
  // postprocessing pixels on economy tiers or when there is no HDR history.
  scale(i=this.i){
    if(!this.stage.optics?.hdr||STEPS[i][1]||this.upscale===2)return 1
    const large=this.native>3.1e6
    const limit=this.upscale===1?(large?5/3:1.5):(large?1.5:1.25)
    return Math.min(limit,Math.sqrt(this.native/this.pixels(i)))
  }
  output(){
    const [w,h]=this.size(),[nw,nh]=this.size(0)
    const scale=this.ready?this.scale():1
    if(scale>1&&w*scale>=nw-1&&h*scale>=nh-1)return [nw,nh]
    return [Math.min(nw,Math.round(w*scale)),Math.min(nh,Math.round(h*scale))]
  }
  /** The first step that is worth having: larger ones only repeat native. */
  get top(){let i=0;while(i<STEPS.length-1&&!STEPS[i+1][1]&&this.pixels(i+1)>=this.native)i++;return i}
  get period(){return 1000*this.every/this.rate}
  /** Milliseconds in the heaviest place. */
  cost(i){
    const {a,b}=this.model
    // Scene, AO and fog use input pixels. Resolve and film use output pixels.
    const mp=this.pixels(i)/1e6*(.72+.28*this.scale(i)**2)
    return HARD*(a+b*mp*(STEPS[i][1]?.75:1))
  }
  /** The finest step that should take no more than this part of a frame. */
  best(share,period=this.period){
    let i=this.top;while(i<STEPS.length-1&&this.cost(i)>share*period)i++
    // Part of a frame is the same at every size. When that part alone is too
    // much, a soft picture is late as well: stop where fewer pixels win little.
    if(this.cost(i)>share*period)for(i=this.top;i<STEPS.length-1&&this.cost(i)>1.3*HARD*this.model.a;i++);
    return i
  }

  /** Time a few frames behind the loading screen. Waiting for one pixel to
   * come back is the only clock that every browser has. */
  measure(draw){
    const {stage}=this,gl=stage.renderer.getContext(),px=new Uint8Array(4)
    const end=()=>{stage.renderer.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
    const burst=n=>{
      const k=Math.sqrt(n/this.native),r=devicePixelRatio||1
      stage.renderer.setSize(Math.round(innerWidth*r*k),Math.round(innerHeight*r*k),false)
      draw();draw();end()
      let best=1e9
      for(let k=0;k<2;k++){const q=performance.now();draw();draw();draw();end();best=Math.min(best,(performance.now()-q)/3);if(best>50)break}
      return best
    }
    // Wake the chip first, or a fast one is mistaken for a slow one.
    // Small and large take turns, and the best of each counts: whatever else
    // the computer did is not ours. It is done when both were seen twice, or
    // after a good half second. That is what tells a busy moment from a slow
    // machine, and the part that pixels cost from the part they do not.
    const y=Math.min(this.native,2.6e6),x=y*.3,first=burst(x),small=[],large=[],began=performance.now()
    const sure=a=>{const s=sorted(a);return s.length>1&&s[1]<s[0]*1.06}
    if(first<70)for(let k=0;k<12&&(k<2||performance.now()-began<650&&!(sure(small)&&sure(large)));k++){large.push(burst(y));small.push(burst(x))}
    const many=large.length?Math.min(...large):0,few=Math.min(first,...small)
    const b=many?Math.max(.02,(many-few)/(y-x)*1e6):few*.7/x*1e6
    // Never settled: something else is busy, and that slows it all alike.
    const calm=!many||sure(small)&&sure(large)?1:.7
    this.model={a:calm*Math.max(.3,few-b*x/1e6),b:calm*b}
    this.judge();this.ready=true;this.choose();this.i=this.best(.85);this.put(this.i)
  }
  /** Fast screens: every frame if the picture stays sharp, or an even share
   * of them. An even 60 looks better than an uneven 90. */
  choose(){
    const most=Math.max(1,Math.floor(this.rate/59))
    for(let n=1;n<=most;n++){
      this.every=n
      if(this.smooth&&this.cost(9)<.95*this.period)break
      if(n===most||this.rate/n<=61||(this.pixels(this.best(.88))>=(this.smooth?1.3e6:.64*this.native)))break
    }
  }
  prefer(smooth){this.smooth=smooth;this.failed.clear();if(!this.model)return;this.choose();this.want=this.best(.88);this.reset()}
  pace(gap){
    if(gap>250||gap<=1)return
    this.raw.push(gap);if(this.raw.length>=120)this.judge()
  }
  judge(){
    if(this.raw.length<12)return
    const a=sorted(this.raw),snap=ms=>RATES.find(r=>Math.abs(1000/r-ms)<ms*.05),fast=snap(a[a.length*.2|0]),floor=snap(a[a.length*.04|0])
    this.raw.length=0
    if(fast>this.rate*1.05){if(++this.quick>=(this.ready?3:1))this.screen(fast)}
    // Slower only when not one frame in many arrives at the old pace.
    else if(floor&&floor<this.rate*.95&&floor>=60){if(--this.quick<=-6)this.screen(floor)}
    else this.quick=0
  }
  screen(rate){
    this.rate=rate;this.quick=0;this.failed.clear()
    if(this.model){this.choose();this.want=this.best(.88);this.reset()}
  }
  reset(){this.gaps.length=this.busy.length=0;this.bad=0;if(this.few)this.few.length=0;this.clean=0;this.fall=null}
  /** Whether this refresh of the screen gets a new picture. */
  turn(now){
    if(devicePixelRatio!==this.density){if(this.density)this.window();this.density=devicePixelRatio}
    const gap=this.before?now-this.before:0;this.before=now;if(gap)this.pace(gap)
    if(this.every===1)return true
    this.since=(this.since||0)+gap
    if(this.since<this.period-500/this.rate)return false
    this.since=0;return true
  }
  /** After every drawn frame: the time since the last one, and what the
   * page itself spent on it. All in milliseconds. */
  frame(gap,busy,photo){
    this.now+=gap
    if(photo||this.hold||gap>1500||document.hidden){this.reset();return}
    if(this.now-this.changed<700)return
    this.gaps.push(gap);this.busy.push(busy)
    // A sustained run of missed refreshes needs relief well before a full
    // window. Ignore isolated jumps from asset loads or camera cuts.
    const urgent=this.gaps.length===12&&this.gaps.filter(x=>x>this.period*1.5).length>=4
    if(!urgent&&this.gaps.length<WINDOW&&!(this.gaps.length>=24&&this.gaps.reduce((a,b)=>a+b,0)>1400))return
    const p=this.period,late=this.gaps.filter(x=>x>p*1.5).length/this.gaps.length,kept=sorted(this.gaps).slice(0,Math.ceil(this.gaps.length*.9)),mean=kept.reduce((a,b)=>a+b,0)/kept.length // without the hitches
    // Some browsers let work pile up and then stand still for half a second.
    // One such stop is a hitch, windows full of them are too much work.
    const pace=this.gaps.reduce((a,b)=>a+b,0)/this.gaps.length/p,heavy=pace>1.15?this.stalls=(this.stalls||0)+1:this.stalls=0
    this.late=late;this.mean=Math.max(mean,heavy>1?pace*p:0);this.page=sorted(this.busy)[this.busy.length>>1];this.gaps.length=this.busy.length=0
    if((late>.05||heavy>1)&&this.now>this.rest){
      this.clean=0;this.bad++
      if(late>.25||this.bad>1||heavy>1)this.down(Math.max(mean/p,heavy>1?pace:1),late>.16||this.bad>2||heavy>2)
    }else if(late<.03&&!heavy){
      // It passed before there was a polite moment to go softer.
      if(this.want>this.i&&!this.urgent){this.failed.delete(this.i);this.want=null}
      this.bad=0;this.clean+=mean*WINDOW
      // Frames in time prove that this step fits. If the measurement at the
      // start says otherwise, the measurement caught a busy moment.
      const k=this.model&&.85*p/this.cost(this.i);if(k<1){this.model.a*=k;this.model.b*=k}
      this.up()}
    // When a resolution cut did not help, keep the full picture until
    // the cooldown expires. A second controller must not repeat the cut.
    if(this.now>=this.rest)this.linger(late)
  }
  /** A step that is a little late all the time never trips the rule above, yet
   * the eye sees it. Seven windows are remembered; two finer steps down at
   * most, and back again if they did not help. */
  linger(late){
    const L=this.few||=[];L.push(late);if(L.length>7)L.shift()
    if(L.length<4||this.want!==null||this.now<(this.spare||0))return
    const often=L.filter(x=>x>.012).length,mean=L.reduce((a,b)=>a+b,0)/L.length
    if(often<3||mean<.012)return
    const was=this.low
    if(was&&this.i>=was.from+2){this.low=null;this.spare=this.now+180e3;L.length=0;if(mean>was.mean*.7){this.failed.delete(was.from);this.want=was.from;this.urgent=true}return}
    if(this.i+1>=STEPS.length||STEPS[this.i+1][1])return
    this.low=was&&was.from<this.i?was:{from:this.i,mean};L.length=0
    for(let k=this.i;k>=this.top;k--)this.failed.set(k,{n:(this.failed.get(k)?.n||0)+1,until:this.now+240e3})
    this.want=Math.max(this.i,this.top)+1;this.urgent=true
  }
  down(over,now){
    // Already softer by a third and still as late: something else is using
    // the machine. Then rather sharp and late than soft and late.
    if(this.fall&&this.i<STEPS.length-1&&this.pixels(this.i)<.7*this.pixels(this.fall.from)&&this.mean>this.fall.mean*.95){
      this.want=this.fall.from;this.urgent=true;this.vain=(this.vain||0)+1;this.rest=this.now+Math.min(600e3,20e3*3**(this.vain-1));this.fall=null;this.failed.clear();return
    }
    if(this.sector&&this.bad>=2){
      this.slow||=new Map()
      this.slow.set(this.sector,Math.max(this.i,this.slow.get(this.sector)??0))
    }
    this.fall||={from:this.i,mean:this.mean}
    const n=this.failed.get(this.i)?.n||0;this.failed.set(this.i,{n:n+1,until:this.now+Math.min(600e3,15e3*2.5**n)})
    // A fast screen that asks too much gets an even half before a soft picture.
    if(this.every===1&&this.rate>=118&&this.pixels(this.i)<(this.smooth?1.2e6:this.native*.6)){
      this.every=2;this.want=this.fall.from;this.fall=null;this.urgent=now;return
    }
    if(this.i===STEPS.length-1){
      // Fewer pixels did not help, so pixels are not the problem.
      if(this.mean>this.fall.mean*.85){this.want=this.fall.from;this.urgent=true}
      if(this.mean>30&&this.mean<36)this.rate=30
      this.rest=this.now+120e3;this.fall=null;return
    }
    // One step too far: back to the one that was fine a moment ago.
    if(this.good>this.i&&this.fall.from===this.i){this.want=this.good;this.good=0;this.urgent=now;return}
    const target=this.pixels(this.i)/Math.min(3,Math.max(1.12,over));let i=Math.max(this.i,this.top)+1
    while(i<STEPS.length-1&&this.pixels(i)>target)i++
    // A one-off upload or camera cut must not jump past several good
    // output sizes. Require another sustained slow window before economy.
    if(this.stage.optics?.hdr&&this.native>=2073600&&this.i<10&&this.bad<3)i=Math.min(i,this.i+2,10)
    this.want=i;this.urgent=now
  }
  up(){
    if(this.now<this.rest||this.approach||this.clean<4000||this.want!==null)return
    // Once reconstruction already fills the display, spend longer proving
    // headroom before allocating a larger scene buffer, especially in the
    // cockpit where the rear mirror competes for the same frame.
    if(this.scale()>1&&this.pixels(this.i)*this.scale()**2>=this.native-1&&
       this.clean<(this.stage.view===2?12000:8000))return
    this.fall=null
    let i=this.model?Math.min(this.i,this.best(.96)):this.i
    // The measurement at the start may have caught a busy moment. A step that
    // never failed is worth a try after a few quiet seconds.
    if(i>=this.i)i=this.clean>(this.failed.get(this.i-1)?40e3:4500)?this.i-1:this.i
    i=Math.max(i,this.top)
    // Not back to a step that failed a short while ago, nor past it.
    for(let k=this.i-1;k>=i;k--)if((this.failed.get(k)?.until||0)>this.now){i=k+1;break}
    if(i<this.i){this.good=this.i;this.want=i;this.urgent=false;this.asked=this.now}
  }
  // The route profile peaks at the village, wooded hairpins and lower
  // galleries. Allow 2.5 seconds to change one step before entering them.
  // Learn extra slow sectors per direction from sustained misses this run.
  predict(c){
    this.approach=false;this.sector=0
    if(!this.ready||this.hold||!this.model||Math.abs(c.u)<8)return
    const dir=c.direction*Math.sign(c.u),ahead=c.s+dir*Math.min(160,Math.abs(c.u)*2.5)
    const sector=s=>dir*(1+Math.floor(s/200))
    const heavy=s=>s<1700||s>=3100&&s<3770||s>=4850&&s<5540||s>=7820&&s<8340||
      this.i<=(this.slow?.get(sector(s))??-1)
    this.sector=sector(c.s)
    if(!heavy(ahead)||this.cost(this.i)<.8*this.period)return
    // A conservative startup measurement must not lock a long section
    // of the route to a low resolution after sustained clean driving.
    this.approach=!heavy(c.s)||this.clean<9000
    if(this.approach&&this.want!==null&&this.want<this.i&&!this.urgent)this.want=null
    if(heavy(c.s)||this.want!==null||this.now<Math.max(this.changed+4000,this.rest)||
       this.i>=10||this.cost(this.i+1)>.96*this.cost(this.i))return
    this.want=this.i+1;this.urgent=true;this.clean=0
  }
  /** Before drawing. calm: a cut, a stop, a tunnel or a menu. */
  settle(calm){
    // Finer is hardly seen to come, so it does not wait long for such a moment.
    if(this.want===null||this.hold||!(calm||this.urgent||this.want<this.i&&this.now-this.asked>4000))return
    const i=this.want;this.want=null
    if(i!==this.i)this.put(i)
  }
  put(i){
    // Good frames at a cheaper resolution do not count towards the next promotion.
    this.clean=0;this.i=i;this.changed=this.now;this.urgent=false
    this.gaps.length=this.busy.length=0
    this.stage.resize();this.stage.economy(STEPS[i][1])
    this.log.push([Math.round(this.now/100)/10,this.stage.renderer.domElement.width+'×'+this.stage.renderer.domElement.height,STEPS[i][1]]);if(this.log.length>60)this.log.shift()
  }
  /** The window changed. The budget stays, the picture fills the new shape. */
  window(){
    if(this.hold)return
    this.stage.resize()
    if(this.model&&this.ready){this.failed.clear();this.i=Math.max(this.top,Math.min(this.i,STEPS.length-1));this.want=this.best(.88)
      // Wait until the hand has let go of the window.
      clearTimeout(this.later);this.later=setTimeout(()=>{this.urgent=true},350)}
    this.reset()
  }
}
