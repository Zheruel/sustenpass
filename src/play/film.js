import {boundary,bridgePipes,guideAt,linkedGuide} from '../margin.js'
import {clamp,mix,smooth,angle} from '../route.js'
import {Land} from './land.js'
import {Rig,Spring,Hands} from './camera.js'
import {CHAPTERS,chapterAt} from './chapters.js'
import {clock} from './hud.js'
import {SCENES} from './scenes.js'
import {Vector3} from 'three'

const DEG=180/Math.PI
/** Vertical field of view of a lens on a 36 × 24 frame. */
export const lens=mm=>2*Math.atan(12/mm)*DEG
export const millimetres=fov=>12/Math.tan(fov/2/DEG)
// Route stations with open sight lines over the valley or glacier.
// The preferred side is in survey space, independent of travel direction.
const VISTAS=[
 [840,1,7,3],[2140,-1,12,5],[4745,1,8,4],[6030,-1,12,5],
 [9760,1,14,4],[11020,-1,8,3],[11230,1,13,5],[12430,-1,10,4],
 [14390,1,9,3],[14520,-1,12,4],[15930,1,12,5]
]
const NAMES={scene:'Viewpoint',road:'Roadside',tele:'Long lens',hill:'Hillside',heli:'Helicopter',drone:'Drone',track:'Alongside',board:'On the car',seat:'Driver'}
export const CREWS=['Director','Roadside','Helicopter','Alongside','On the car','Driver']
const ONLY=[null,['road','tele','hill'],['heli','drone'],['track'],['board'],['seat']]
// How wide a picture is. A cut from one size to the same size looks like a mistake.
const SIZE={scene:3,heli:2.2,hill:1.8,drone:1.6,track:1,road:1.1,tele:.7,board:.2,seat:0}
/** Mounts: forward, right, up in the car's own frame, then the look point. */
const MOUNTS=[
  {at:[-.35,-1.62,1.12],to:[4.6,-.72,.52],mm:21,name:'mirror and front wing'},
  {at:[-.35,1.62,1.12],to:[4.6,.72,.52],mm:21,name:'mirror and front wing'},
  {at:[2.75,-1.55,.42],to:[-.3,-.75,.5],mm:22,name:'front wheel'},
  {at:[2.75,1.55,.42],to:[-.3,.75,.5],mm:22,name:'front wheel'},
  {at:[-2.45,.0,1.52],to:[8,0,.75],mm:19,name:'over the wing'},
  {at:[3.5,.95,.72],to:[-.6,-.12,.66],mm:24,name:'nose'},
  {at:[-3.9,-1.75,.5],to:[1.5,-.35,.72],mm:24,name:'rear lamps'},
  {at:[-3.9,1.75,.5],to:[1.5,.35,.72],mm:24,name:'rear lamps'}
]
const RIDES=[
  {at:[6.6,2.0,.62],to:[.4,0,.55],mm:38},{at:[6.6,-2.0,.62],to:[.4,0,.55],mm:38},
  {at:[-6.4,2.1,.75],to:[1.2,0,.6],mm:36},{at:[-6.4,-2.1,.75],to:[1.2,0,.6],mm:36},
  {at:[2.6,5.2,.85],to:[.15,0,.58],mm:27},{at:[2.6,-5.2,.85],to:[.15,0,.58],mm:27},
  {at:[9.8,.6,1.5],to:[0,0,.5],mm:58},{at:[5.4,3.1,1.9],to:[0,0,.5],mm:30},
  // On the tarmac: a wheel fills the frame, or the whole flank slides by.
  {at:[4.3,2.5,.36],to:[1.1,.6,.42],mm:32},{at:[4.3,-2.5,.36],to:[1.1,-.6,.42],mm:32},
  {at:[-1.2,5.6,.5],to:[.5,0,.6],mm:35,slide:4.2},{at:[-1.2,-5.6,.5],to:[.5,0,.6],mm:35,slide:4.2},
  {at:[-11.5,.8,1.25],to:[2,0,.65],mm:62}
]
export class Director{
  static MOUNTS=MOUNTS
  constructor(game,data){
    this.g=game;this.road=game.road;this.land=new Land(game.stage,game.road,data)
    this.crew=0;this.shots=[];this.last='';this.side=0;this.seed=17
    this.rig=new Rig(game.stage,game.road)
    this.yaw=new Spring(.9,1);this.zoom=new Spring(.55,1);this.p={}
    this.look={orbit:0,tilt:0,rear:false}
  }
  rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)|0;return (this.seed>>>0)/4294967296}
  reset(){this.shots.length=0;this.shot=null;this.last='';this.side=0;this.slowed=-1e9}
  /** Where the car will be, for as long as a shot could last. */
  track(t){
    const {tape}=this.g,a=this.stand||(this.stand=tape.actor(this.road)),out=[]
    const cut=tape.value(tape.find(t),'cut')
    for(let k=0;k<=26;k++){
      const at=t+k*.36;if(at>tape.end)break
      tape.read(at,a);if(a.cutId!==cut)break
      out.push({t:at,x:a.x,y:a.y,z:a.z,s:a.s,yaw:a.yaw,u:Math.abs(a.u),v:Math.abs(a.v),hop:a.hop||0,l:a.lateral,dir:a.direction,dark:a.shelter>-3})
    }
    return out
  }
  still(track,kind){
    const {land,road}=this,list=[],n=track.length
    const ahead=kind==='tele'?[n*.62|0,n*.8|0,n-1]:kind==='hill'?[n*.3|0,n*.5|0,n*.7|0]:[n*.24|0,n*.36|0,n*.5|0]
    for(const i of ahead)for(const side of [-1,1])for(let v=0;v<3;v++){
      const c=track[clamp(i,0,n-1)],s=clamp(c.s+(this.rand()-.3)*16*c.dir,4,road.end-4),p=road.at(s,this.p)
      if(p.tunnel||road.shelter(s)>-4)continue
      const edge=side<0?p.left:p.right,tall=side<0?p.lh:p.rh,wall=edge>=3&&edge<=5
      // On the edge line in front of a barrier, or clearly above and behind it.
      const front=wall||edge!==0&&this.rand()<.55
      if(wall&&kind==='hill'&&tall>5)continue
      const reach=kind==='hill'?9+this.rand()*26:front?.05+this.rand()*.1:kind==='tele'?.6+this.rand()*3:.5+this.rand()*2.6
      const l=side*(p.width+reach),x=p.x-p.sn*l,z=p.z+p.c*l
      const near=reach<1.3,base=near?p.y+p.bank*l:land.height(x,z)
      if(!near&&Math.abs(base-p.y)>26)continue
      // Not inside a wall, a rock or a tree.
      const up=kind==='hill'?1.7+this.rand()*5:kind==='tele'?.9+this.rand()*2.2:near?.34+this.rand()*.55:.6+this.rand()*1.2
      const y=Math.max(base+up,p.y+(kind==='tele'?.8:.3),edge!==0&&!wall&&!front&&reach<8?p.y+1.3+this.rand()*.6:-1e4)
      if(land.cover(x,z)>y-.12&&!near)continue
      // Some of them stand on a crane, and some first show what grows in front.
      list.push({x,y,z,side:side*c.dir,kind,rise:kind==='hill'&&this.rand()<.4?2.5+this.rand()*4:0})
    }
    // Give the director a fixed, reproducible overlook if the recorded
    // route approaches one. Run the same wall, horizon and fence tests
    // as every other tripod before committing to the shot.
    if(kind==='hill'&&this.crew===0){
      const car=track[0]
      for(const [s,side,reach,lift] of VISTAS){
        const ahead=(s-car.s)*car.dir
        if(ahead<8||ahead>Math.min(103,car.u*5+12)||road.shelter(s)>-5)continue
        const p=road.at(s,this.p),l=side*(p.width+reach)
        const x=p.x-p.sn*l,z=p.z+p.c*l,ground=land.height(x,z)
        const y=Math.max(ground+1.6,p.y+lift)
        if(Math.abs(ground-p.y)>19||land.cover(x,z)>y-.4)continue
        list.push({x,y,z,side:side*car.dir,kind,vista:s})
      }
    }
    // Build an inside overlook from the recorded approach and exit. It
    // must keep both legs in view, even on a downhill run in reverse.
    if(kind==='hill'&&this.crew===0&&n>8){
      const a=track[0],b=track[n-1],swing=angle(b.yaw-a.yaw)
      if(Math.abs(swing)>1.38){
        const apex=track.reduce((best,c)=>Math.abs(angle(c.yaw-a.yaw-swing*.5))<Math.abs(angle(best.yaw-a.yaw-swing*.5))?c:best)
        const p=road.at(apex.s,this.p),side=Math.sign(swing)*apex.dir
        if(!p.tunnel&&road.shelter(apex.s)<-5)for(const reach of [8,15,23]){
          const l=side*(p.width+reach),x=p.x-p.sn*l,z=p.z+p.c*l,ground=land.height(x,z)
          const y=Math.max(ground+3,p.y+reach*.57)
          if(Math.abs(ground-p.y)<17&&land.cover(x,z)<y-.4)
            list.push({x,y,z,side:side*apex.dir,kind,hairpin:true})
        }
      }
    }
    const good=[]
    for(const q of list){
      let end=0,close=1e9,at=0,size=0,flank=0,turn=0
      for(let k=0;k<n;k++){
        const c=track[k],d=Math.hypot(c.x-q.x,c.y-q.y,c.z-q.z)
        // Cut before the car is too close to be a car any more.
        if(c.dark||d<4.4+c.u*.035||!land.clear(q.x,q.y,q.z,c.x,c.y+.85,c.z))break
        if(d<close){close=d;at=k}
        // A short look after it, then cut away.
        else if(k>at&&(d>(kind==='road'?60:110)||(k-at)*.36>2.9))break
        if(c.u<2&&k>10)break
        size+=clamp(1-Math.abs(Math.log(d/(kind==='tele'?95:kind==='hill'?40:16)))*.36,0,1)
        const a=Math.abs(angle(Math.atan2(q.z-c.z,q.x-c.x)-c.yaw))
        flank+=smooth(1.9,.5,a)*smooth(.02,.3,a)
        turn=Math.max(turn,Math.abs(angle(c.yaw-track[0].yaw)))
        end=k
      }
      const time=end*.36
      if(time<2.9||q.hairpin&&turn<1.38)continue
      const first=track[0],start=Math.hypot(first.x-q.x,first.y-q.y,first.z-q.z)
      if(kind==='tele'&&(start<55||start>185)||kind==='road'&&start>82||kind==='hill'&&start>120)continue
      let score=size/(end+1)*1.1+flank/(end+1)*1.2+smooth(2.4,5.5,time)*.9+turn*.24
      if(kind==='road')score+=smooth(14,4,close)*.7
      if(this.side&&q.side!==this.side)score-=.55
      score+=this.rand()*.35+(q.vista?2.6:q.hairpin?2.7:0)
      good.push({...q,score,t1:first.t+Math.min(time,kind==='road'?6.5:8.2),close,start})
    }
    // The height map is coarse. Check the winners against the real walls.
    good.sort((a,b)=>b.score-a.score)
    for(const q of good.slice(0,7)){
      let end=0
      for(const c of track){if(c.t>q.t1)break;if(!this.sight(q,c))break;end=c.t-track[0].t}
      if(end<2.9)continue
      q.t1=Math.min(q.t1,track[0].t+end)
      const seen=track.filter(c=>c.t<=q.t1)
      // Neither a little all the time nor a lot for part of it.
      let sum=0,bad=0;for(const c of seen){const f=this.fence(q,c);sum+=f;if(f>.3)bad++}
      if(sum<.22*seen.length&&bad<.2*seen.length)return q
    }
    return null
  }
  /** Exact test against walls, cuttings and snow beside the road. */
  sight(q,c){
    const d=Math.hypot(c.x-q.x,c.z-q.z),n=Math.ceil(d/1.1),p=this.w||(this.w={})
    let s=c.s
    for(let i=n-1;i>0;i--){
      const f=i/n,x=mix(q.x,c.x,f),y=mix(q.y,c.y+.8,f),z=mix(q.z,c.z,f)
      this.road.locate(x,z,s,p);s=p.s
      const side=Math.sign(p.lateral),a=Math.abs(p.lateral)-p.width,kind=boundary(this.road,p.s,side),tall=side<0?p.lh:p.rh
      if(a<.22||a>4||p.tunnel)continue
      // The drawn faces are rougher than the table, so keep well clear.
      if(kind>=3&&kind<=5&&y<p.y+tall*Math.min(1.08,.5+a)+.4)return false
      if(kind===2&&a<.95&&y<p.y+1.12)return false
      if(kind===8&&a<.95&&y<p.y+.8&&d>9&&guideAt(this.road,Math.round(p.s),side))return false
    }
    return true
  }
  /** How much of the car a rail, a fence or a parapet hides from here. */
  fence(q,c){
    const p=this.w2||(this.w2={}),cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);let hidden=0
    for(const f of [-1.8,0,1.8])for(const h of [.4,.75,1.1]){
      const x=c.x+cs*f,z=c.z+sn*f,y=c.y+h,n=Math.min(14,Math.ceil(Math.hypot(q.x-x,q.z-z)/1.2))
      let s=c.s,was=-1,wh=h
      for(let i=0;i<=n;i++){
        // The rail stands close to the car's side of the line.
        const k=(i/n)**1.5
        this.road.locate(x+(q.x-x)*k,z+(q.z-z)*k,s,p);s=p.s
        const over=Math.abs(p.lateral)-p.width-.47,up=y+(q.y-y)*k-p.y-p.bank*p.lateral
        if(i&&was<0&&over>=0&&!p.tunnel){
          const m=was/(was-over),at=wh+(up-wh)*m,side=Math.sign(p.lateral),kind=boundary(this.road,p.s,side)
          const across=kind===8&&(at<.68&&guideAt(this.road,Math.round(p.s),side)||linkedGuide(p.s,side)&&Math.abs(at-.76)<.06)
          const parapet=kind===2&&(p.bridge?at<.13||bridgePipes.some(h=>Math.abs(at-h)<.042):at<.78)
          const guard=kind===1&&at>.28&&at<.85||kind===6&&at>.4&&at<.82
          if(guard||parapet||across||kind>=3&&kind<=5&&at<(side<0?p.lh:p.rh))hidden++
          break
        }
        was=over;wh=up
      }
    }
    return hidden/9
  }
  /** Where a camera car would be, held on the tarmac side of every wall. */
  beside(r,c,yaw,out){
    const cs=Math.cos(yaw),sn=Math.sin(yaw),x=c.x+cs*r.at[0]-sn*r.at[1],z=c.z+sn*r.at[0]+cs*r.at[1]
    const l=this.road.locate(x,z,c.s,this.p),room=l.tunnel?l.width+.1:l.width+((l.lateral<0?l.left:l.right)===0?1.6:-.05)
    const over=l.lateral-clamp(l.lateral,-room,room)
    out.x=x+l.sn*over;out.z=z-l.c*over;out.floor=l.y+l.bank*(l.lateral-over)+.34
    return out
  }
  /** Rides that keep their distance for as long as they last. */
  rides(track,secs){
    const good=[],o={}
    RIDES.forEach((r,i)=>{
      const want=Math.hypot(r.at[0],r.at[1]);let ok=true,yaw=track[0].yaw
      for(const c of track){
        if(c.t>track[0].t+secs)break
        yaw+=angle(c.yaw-yaw)*.55
        const q=this.beside(r,c,yaw,o),d=Math.hypot(q.x-c.x,q.z-c.z)
        if(d<want*.8||d<4.6){ok=false;break}
      }
      if(ok)good.push(i)
    })
    return good
  }
  /** One step of the helicopter's flight, with its lag behind the car. */
  fly(shot,a,age,dt,fresh){
    const k=shot.around+shot.spin*age,yaw=fresh||shot.yaw===undefined?a.yaw:shot.yaw+angle(a.yaw-shot.yaw)*(1-Math.exp(-dt*.55))
    shot.yaw=yaw
    const x=a.x-Math.cos(yaw+k)*shot.off,z=a.z-Math.sin(yaw+k)*shot.off
    const y=Math.max(a.y+shot.high,this.land.cover(x,z)+(shot.low?1.8:7),this.land.height(x,z)+(shot.low?2.4:9))
    if(shot.x!==null&&shot.x!==undefined){
      const f=1-Math.exp(-dt*1.6),g=1-Math.exp(-dt*(shot.low?1.7:.9))
      shot.x+=(x-shot.x)*f+(a.x-shot.ax)*(1-f);shot.z+=(z-shot.z)*f+(a.z-shot.az)*(1-f);shot.y+=(y-shot.y)*g+(a.y-shot.ay)*(1-g)
    }else Object.assign(shot,{x,y,z})
    shot.ax=a.x;shot.ay=a.y;shot.az=a.z
  }
  /** The helicopter looks for a side where the trees let it see the car. */
  air(track,low=false){
    const {land}=this,turn=this.rand()*6.283,good=[]
    // A drone stays over the road, close behind the car or ahead of it.
    for(let k=0;k<10;k++)for(const [off,high] of low?[[9,2.6],[12,3.8],[15,5.6]]:[[34,15],[30,22],[24,30]]){
      const around=low?(k&1)*Math.PI+(k/9-.5)*1.1:turn+k*.628;let seen=0,total=0,steep=0
      for(let i=0;i<track.length&&i<=20;i+=2){
        const c=track[i],w=track[Math.max(0,i-3)].yaw+around,x=c.x-Math.cos(w)*off,z=c.z-Math.sin(w)*off
        const y=Math.max(c.y+high,land.height(x,z)+(low?2.4:9),land.cover(x,z)+(low?1.6:6))
        steep+=smooth(.75,1.5,(y-c.y)/off);total++;if(!c.dark&&land.clear(x,y,z,c.x,c.y+.7,c.z))seen++
        else if(i<5)seen-=2
      }
      const f=seen/total,score=f-high*.004-steep/total*.5+Math.cos(around)*.03+this.rand()*.05
      if(f>.8)good.push({score,around,off,high,low})
    }
    // Cuttings are too narrow for the height map, so test the best few exactly.
    good.sort((a,b)=>b.score-a.score)
    for(const q of good.slice(0,10)){
      let lost=0,veiled=0,count=0;q.spin=(this.rand()*2-1)*(low?.11:.03)
      const f={...q,x:null,yaw:undefined}
      for(let i=0;i<track.length&&i<=20;i++){
        const c=track[i]
        // Fly it, in the same small steps as the shot itself.
        for(let k=i?5:1;k>0;k--){const b=track[Math.max(0,i-1)],w=1-(k-1)/5;this.fly(f,{x:mix(b.x,c.x,w),y:mix(b.y,c.y,w),z:mix(b.z,c.z,w),yaw:b.yaw+angle(c.yaw-b.yaw)*w},c.t-track[0].t,i?.072:0,!i)}
        if(c.dark||!this.sight(f,c))lost+=i<5?1:.5
        else if(this.fence(f,c)>.2)veiled+=i<5?2:1
        count++
      }
      if(lost<2&&veiled<count*.2)return q
    }
    return null
  }
  /** Which chosen place shows the car now, and how long it stays in view. */
  scene(track,from=0){
    let best=null
    for(const q of SCENES){
      const a=track[from];if(a.s<q.a||a.s>q.b||this.shots.some(o=>o.place===q&&Math.abs(o.t0-a.t)<100))continue
      let k=from;while(k+1<track.length&&!track[k+1].dark&&track[k+1].s>=q.a&&track[k+1].s<=q.b)k++
      const secs=track[k].t-a.t;if(secs<3.3)continue
      const score=Math.min(1,secs/7)+this.rand()*.3
      if(!best||score>best.score)best={score,place:q,secs}
    }
    return best
  }
  /** Seconds until the next such place, so that the cut falls on the entry. */
  cue(track){
    for(let k=5;k<track.length-9;k++)if(!track[k].dark&&this.scene(track,k))return track[k].t-track[0].t
    return Infinity
  }
  /** Begin on the flowers in front of the lens, if any stand low in the frame,
   * and pull the focus to the car. */
  rack(shot,a){
    const {land}=this,dx=a.x-shot.x,dy=a.y+.6-shot.y,dz=a.z-shot.z,d=Math.hypot(dx,dz),drop=dy/d-.55*Math.tan(Math.atan(4.4/(2*.36*d)))
    for(let r=2.5;r<Math.min(26,d*.35);r+=.8)if(land.cover(shot.x+dx/d*r,shot.z+dz/d*r)>shot.y+drop*r){shot.pull=[r,1];return}
  }
  /** The moment of a shot that deserves more time: a slide, a jump, a close pass. */
  peak(track,shot){
    if(this.crew||shot.t0-this.slowed<22||!['road','track','hill','tele'].includes(shot.kind))return
    let best=.75,at=null
    for(const c of track){
      if(c.t<shot.t0+1.2||c.t>shot.t1-1)continue
      const f=Math.max(c.u>9?smooth(1.2,3.2,c.v):0,smooth(.08,.3,c.hop),shot.kind==='road'&&c.u>15&&shot.close<8?smooth(9,6,Math.hypot(c.x-shot.x,c.y-shot.y,c.z-shot.z)):0)
      if(f>best){best=f;at=c.t}
    }
    if(at!==null){shot.slow=at;this.slowed=shot.t0}
  }
  /** Shots from the air, from a car or from the car itself. */
  get moving(){return this.shot?.kind!=='scene'&&this.shot?.kind!=='road'&&this.shot?.kind!=='tele'&&this.shot?.kind!=='hill'}
  plan(t){
    const track=this.track(t),t0=t
    if(track.length<4)return this.shot={kind:'track',ride:RIDES[2],t0,t1:Math.max(this.g.tape.end,t+1),fresh:true}
    const a=track[0],dark=track.slice(0,9).filter(c=>c.dark).length,only=ONLY[this.crew],u=a.u
    const bend=Math.abs(angle(track[Math.min(10,track.length-1)].yaw-a.yaw))
    const options=[]
    // What the last three cuts showed. Nothing comes twice in a row if it can
    // be helped, and each cut changes the size of the picture.
    const past=this.shots.filter(q=>q.t0<t-.01).sort((x,y)=>y.t0-x.t0).slice(0,4).map(q=>q.kind)
    if(!past.length&&this.last)past.push(this.last)
    const want=(kind,base)=>{
      if(only&&!only.includes(kind))return 0
      if(only)return .75+this.rand()*.5
      const seen=past.indexOf(kind),jump=past.length?Math.abs(SIZE[kind]-SIZE[past[0]]):SIZE[kind]*.6
      return base*(seen===0?.2:seen===1?.5:seen===2?.75:seen===3?.9:1)*(.6+.5*Math.min(1,jump/.8))*(.75+this.rand()*.5)
    }
    const pace=clamp(1.2-(u-12)*.016,.78,1.2)
    const length=x=>{
      if(!only)x*=pace
      // Leave before the road goes dark, or stay until it is light again.
      const end=t+x,clip=this.g.tape.end
      return Math.min(end,Math.max(clip,t+.5))
    }
    if(a.dark||dark>4){
      options.push({kind:'board',score:want('board',1.2),t1:length(4.6)},{kind:'track',score:want('track',1),t1:length(4.4)},{kind:'seat',score:want('seat',.5),t1:length(4)})
      let k=0;while(k<track.length&&track[k].dark)k++
      if(!a.dark)for(const o of options)o.t1=Math.min(o.t1,t+5)
    }else{
      for(const kind of ['road','tele','hill']){
        const w=want(kind,kind==='road'?1.2:kind==='tele'?(u>19?1.05:.7):bend>.7?1.25:.85)
        if(!w)continue
        const q=this.still(track,kind)
        if(q)options.push({...q,score:w*(.35+q.score*.36)})
      }
      const w=want('heli',bend>1?.9:.6),sky=w&&this.air(track)
      if(sky)options.push({kind:'heli',...sky,score:w,t1:length(6.8)})
      const d=want('drone',bend>.6?.95:.8),near=d&&this.air(track,true)
      if(near)options.push({kind:'drone',...near,score:d,t1:length(6)})
      const place=!only&&this.scene(track)
      if(place)options.push({kind:'scene',place:place.place,score:1.35+place.score*1.2,side:0,t1:t+Math.min(place.secs-.15,7.5*pace)})
      const rides=this.rides(track,4.6)
      if(rides.length||only)options.push({kind:'track',score:want('track',.72),t1:length(4.6)})
      options.push({kind:'board',score:want('board',bend>.6?.62:.42),t1:length(3.6)})
      if(only?.[0]==='seat')options.push({kind:'seat',score:1,t1:length(20)})
    }
    options.sort((x,y)=>y.score-x.score)
    const shot=options.find(o=>o.score>0)||{kind:'track',t1:length(4.6)}
    shot.t0=t0;shot.fresh=true
    // Cut away in time for the next chosen place, not in the middle of it.
    if(!only&&shot.kind!=='scene'&&!a.dark){const wait=this.cue(track);if(wait>2.3&&t+wait<shot.t1+1.2)shot.t1=t+wait}
    if(shot.kind==='board'){
      // A mount that reaches past the car must not reach into a wall.
      const o={},free=MOUNTS.filter(m=>track.every(c=>{
        if(c.t>shot.t1)return true
        const q=this.beside(m,c,c.yaw,o),x=c.x+Math.cos(c.yaw)*m.at[0]-Math.sin(c.yaw)*m.at[1],z=c.z+Math.sin(c.yaw)*m.at[0]+Math.cos(c.yaw)*m.at[1]
        return Math.hypot(q.x-x,q.z-z)<.05}))
      const list=free.length?free:[MOUNTS[4]];let pick=list[this.rand()*list.length|0]
      if(pick===this.mount)pick=list[this.rand()*list.length|0]
      shot.mount=this.mount=pick
    }
    if(shot.kind==='track'){
      const list=this.rides(track,4.6);let pick=list.length?list[this.rand()*list.length|0]:6
      if(pick===this.ridden&&list.length>1)pick=list[(list.indexOf(pick)+1+(this.rand()*(list.length-1)|0))%list.length]
      this.ridden=pick;shot.ride=RIDES[pick]
    }
    if(shot.side)this.side=shot.side
    if(!shot.side)this.side=0
    this.peak(track,shot)
    if((shot.kind==='tele'||shot.kind==='hill')&&this.rand()<.3)this.rack(shot,a)
    this.last=shot.kind
    const keep=this.shots.filter(q=>q.t1<=t0+.01||q.t0>=shot.t1)
    keep.push(shot);if(keep.length>400)keep.shift()
    this.shots=keep
    return this.shot=shot
  }
  next(t){
    const kind=this.shot?.kind
    this.shots=this.shots.filter(q=>q!==this.shot);this.shot=null;this.last=kind;this.plan(t)
  }
  set(cam,x,y,z,tx,ty,tz,mm,roll=0){
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz)
    if(roll)cam.rotateZ(roll)
    const tall=cam.aspect<1.3?1.3/cam.aspect:1
    cam.fov=Math.min(80,lens(mm)*tall);cam.updateProjectionMatrix()
  }
  /** Point the camera for time t. Returns the view the car model should use. */
  frame(a,t,dt){
    const cam=this.g.stage.camera
    let shot=this.shot
    if(!shot||t<shot.t0-.001||t>shot.t1||a.cutId!==shot.cut&&!shot.fresh){
      shot=this.shots.find(q=>t>=q.t0&&t<q.t1)
      if(shot){shot.fresh=true;this.shot=shot}else shot=this.plan(t)
    }
    const fresh=shot.fresh;shot.fresh=false;shot.cut=a.cutId;this.isCut=fresh
    const cs=Math.cos(a.yaw),sn=Math.sin(a.yaw),u=Math.abs(a.u)
    const put=(f,r,h,yaw=a.yaw)=>{
      const c=Math.cos(yaw),s=Math.sin(yaw)
      return [a.x+c*f-s*r,a.y+h+f*a.grade+r*a.bank,a.z+s*f+c*r]
    }
    cam.near=.4
    if(shot.kind==='seat'){
      if(fresh)this.rig.cut(a)
      this.rig.update(a,dt,2,this.look,0)
      return 2
    }
    if(shot.kind==='board'){
      const m=shot.mount,b=[...m.at],sway=a.roll*.8,shake=(.0011+.02*a.rough)*smooth(4,45,u)
      const p=put(b[0],b[1],b[2]+a.bob+b[1]*sway+shake*Math.sin(a.travel*2.7)),q=put(m.to[0],m.to[1],m.to[2]+a.bob+shake*Math.sin(a.travel*3.9+1))
      cam.near=.06
      this.set(cam,...p,...q,m.mm,a.bank+a.roll*.8)
      return 0
    }
    if(shot.kind==='track'){
      const r=shot.ride
      if(fresh){this.yaw.set(0);this.base=a.yaw}
      this.base+=angle(a.yaw-this.base);const yaw=this.yaw
      if(fresh)yaw.set(this.base)
      yaw.to(this.base,dt)
      const age=t-shot.t0,drift=1+.05*Math.sin(age*.5),slide=(r.slide||0)*smooth(0,1,age/Math.max(1,shot.t1-shot.t0))
      let [x,y,z]=put(r.at[0]*drift+slide,r.at[1]*drift,r.at[2],mix(this.base,yaw.x,.75))
      const l=this.road.locate(x,z,a.s,this.p),room=l.tunnel?l.width+.1:l.width+((l.lateral<0?l.left:l.right)===0?1.6:-.05)
      const over=l.lateral-clamp(l.lateral,-room,room)
      // Once the car has left the road for good, go down there with it.
      if(!l.tunnel&&Math.abs(a.lateral)>l.width+2.5)y=Math.max(y,this.land.height(x,z)+.5)
      else{x+=l.sn*over;z-=l.c*over;y=Math.max(y,l.y+l.bank*(l.lateral-over)+.34)}
      const q=put(...r.to),w=smooth(4,45,u)*.012
      this.set(cam,x,y+w*Math.sin(t*3.1)*.5,z,q[0],q[1]+w*Math.sin(t*2.3+1),q[2],r.mm)
      return 0
    }
    if(shot.kind==='scene'){
      // A heavy head on a short rail: the frame breathes, the car crosses it.
      const q=shot.place,k=smooth(0,1,(t-shot.t0)/Math.max(1,shot.t1-shot.t0))-.5,c=Math.cos(q.yaw),n=Math.sin(q.yaw),d=Math.hypot(a.x-q.x,a.z-q.z)
      const way=Math.sign((a.x-q.x)*-n+(a.z-q.z)*c)||1,rail=(shot.way??=-way)*k*Math.min(2.4,.5+d*.012)
      const x=q.x-n*rail,z=q.z+c*rail,y=q.y+(k+.5)*.7
      const to=angle(Math.atan2(a.z-z,a.x-x)-q.yaw),up=Math.atan2(a.y+.6-y,d)-q.pitch,yaw=q.yaw+clamp(to,-.5,.5)*.14,pitch=q.pitch+clamp(up,-.3,.3)*.07
      cam.near=.5
      this.set(cam,x,y,z,x+Math.cos(yaw)*Math.cos(pitch)*50,y+Math.sin(pitch)*50,z+Math.sin(yaw)*Math.cos(pitch)*50,q.mm*(1+.05*(k+.5)))
      return 0
    }
    if(shot.kind==='heli'||shot.kind==='drone'){
      if(fresh)shot.x=null
      this.fly(shot,a,t-shot.t0,dt,fresh)
      const sway=shot.low?.04:.16
      this.set(cam,shot.x+Math.sin(t*.7)*sway,shot.y+Math.sin(t*.53+1)*sway,shot.z,a.x+cs*1.5,a.y+.4,a.z+sn*1.5,shot.low?clamp(Math.hypot(shot.x-a.x,shot.y-a.y,shot.z-a.z)*2.1,24,40):clamp(Math.hypot(shot.x-a.x,shot.y-a.y,shot.z-a.z)*1.95,48,105))
      return 0
    }
    // A person with a tripod. They lead the car a little, zoom slowly, and
    // are never perfectly steady on a long lens.
    const high=shot.y+(shot.rise?shot.rise*smooth(0,1,(t-shot.t0)/Math.max(1,shot.t1-shot.t0)):0)
    const d=Math.hypot(a.x-shot.x,a.y-high,a.z-shot.z)
    cam.near=clamp(d*.08,.3,3)
    // Establish the ridge in a wider frame, then gather the car into
    // the centre of the composition as it reaches the viewpoint.
    const reveal=shot.vista?1-smooth(0,2.7,t-shot.t0):0
    const fill=shot.vista?.30-.14*reveal:shot.kind==='tele'?.36:shot.kind==='hill'?.24:.32
    // The hand on the zoom knows the car is coming.
    const vx=cs*a.u-sn*a.v,vz=sn*a.u+cs*a.v,soon=Math.min(d,Math.hypot(a.x+vx*.4-shot.x,a.y-high,a.z+vz*.4-shot.z))
    const wide=2*Math.atan(4.4/(2*fill*Math.max(3,soon)*1.06))*DEG/Math.max(1,cam.aspect)*1.0
    const target=Math.log(clamp(wide,lens(shot.kind==='tele'?400:280),lens(shot.kind==='road'?24:30)))
    if(fresh)this.zoom.set(target)
    this.zoom.w=2*Math.PI*(target>this.zoom.x?1.5:.55)
    const fov=Math.exp(this.zoom.to(target,dt)),side=(-sn*(shot.x-a.x)+cs*(shot.z-a.z))
    const lead=.075*fov/DEG*cam.aspect*d*Math.min(1,Math.abs(side)/8),n=fov/DEG*d*.011
    const hx=Math.sin(t*1.9)+.6*Math.sin(t*4.3+1),hy=Math.sin(t*1.6+2)+.6*Math.sin(t*3.7)
    this.set(cam,shot.x,high,shot.z,a.x+cs*(.1+lead)+n*hx*-sn,a.y+.62+n*hy+reveal*d*.036,a.z+sn*(.1+lead)+n*hx*cs,millimetres(fov))
    return 0
  }
}
const SPEEDS=[1,.5,.25,2]
const STOP={scene:5.6,drone:4,road:2,tele:2.8,hill:4,heli:4,track:2.8,board:5.6}
export class Film{
  constructor(g,data){
    this.g=g;this.director=new Director(g,data)
    this.actor=g.tape.actor(g.road);this.cabin=Object.create(this.actor);this.hands=new Hands()
    this.focus=new Spring(1.7,.86);this.way=new Vector3()
    this.t=0;this.playing=true;this.rate=0;this.quiet=0
    const idle=()=>{if(this.director.land.ready)return;if(g.state==='drive')this.director.land.step(1.5);setTimeout(idle,30)}
    setTimeout(idle,1800)
  }
  get seconds(){return this.g.tape.end-this.g.tape.start}
  open(arg){
    const {g}=this,{tape}=g
    if(this.seconds<3){g.hud.say('Drive a little first. Everything is being filmed.');g.state='drive';document.getElementById('overlay').classList.remove('away');return}
    this.director.land.step(Infinity);this.director.reset()
    if(!this.resume)this.t=Math.max(tape.start,Math.min(tape.end-2.5,(arg?.from??tape.end-60)-2))
    this.resume=false
    this.playing=true;this.rate=0;g.veil();this.draw();this.wake()
  }
  close(){
    this.g.stage.shadows=this.g.stage.constructor.prototype.shadows
    this.g.stage.lens=null
    this.ui?.remove();this.ui=null
  }
  draw(){
    const panel=document.getElementById('panel'),{tape}=this.g
    this.ui?.remove()
    const ui=this.ui=document.createElement('div');ui.id='film'
    ui.innerHTML=`<div class="line"><i class="fill"></i><i class="knob"></i></div>
      <div class="bar"><button data-k="play"></button><button data-k="rate"></button><span class="time"></span><span class="where"></span>
      <span class="space"></span><button data-k="crew"></button><button data-k="angle">Next angle</button><button data-k="photo">Photo</button><button data-k="leave">Drive on</button></div>`
    panel.append(ui)
    const q=s=>ui.querySelector(s)
    this.nodes={fill:q('.fill'),knob:q('.knob'),time:q('.time'),where:q('.where'),play:q('[data-k=play]'),rate:q('[data-k=rate]'),crew:q('[data-k=crew]')}
    const line=q('.line'),span=()=>Math.max(1,tape.end-tape.start)
    // A tick wherever a chapter gate was crossed.
    let was=null
    for(let i=0;i<tape.count;i+=20){
      const c=chapterAt(tape.value(i,'s'))
      if(c!==was&&i){const m=document.createElement('u');m.style.left=(tape.clock[tape.slot(i)]-tape.start)/span()*100+'%';line.append(m)}
      was=c
    }
    const seek=e=>{const r=line.getBoundingClientRect();this.seek(tape.start+clamp((e.clientX-r.left)/r.width,0,1)*span())}
    line.onpointerdown=e=>{try{line.setPointerCapture(e.pointerId)}catch{};this.drag=true;seek(e)}
    line.onpointermove=e=>{if(this.drag)seek(e)}
    line.onpointerup=line.onpointercancel=()=>{this.drag=false}
    ui.onpointermove=()=>this.wake()
    ui.onclick=e=>{const k=e.target.dataset?.k;if(k)this.act(k)}
  }
  wake(){this.quiet=performance.now()+3200}
  seek(t){const {tape}=this.g;this.t=clamp(t,tape.start,tape.end-.05);this.jumped=true;this.wake()}
  act(k){
    const {g,director}=this
    this.wake()
    if(k==='play'){if(this.t>=g.tape.end-.1)this.seek(g.tape.start);this.playing=!this.playing}
    else if(k==='rate')this.rate=(this.rate+1)%SPEEDS.length
    else if(k==='crew'){director.crew=(director.crew+1)%CREWS.length;director.reset()}
    else if(k==='angle')director.next(this.t)
    else if(k==='photo'){this.resume=true;g.open('photo',{t:this.t,from:'film'})}
    else if(k==='leave')g.open('drive')
  }
  key(code){
    const k={Space:'play',Enter:'play',KeyC:'angle',KeyV:'crew',KeyX:'photo',KeyF:'leave',Escape:'leave',KeyZ:'rate',Tab:'crew'}[code]
    if(k)this.act(k)
    else if(code==='Home')this.seek(this.g.tape.start)
    else if(code==='End')this.seek(this.g.tape.end-3)
    return true
  }
  pad(b){
    const k={0:'play',1:'leave',2:'angle',3:'photo',9:'leave',12:'crew',13:'rate'}[b]
    if(k)this.act(k)
    return true
  }
  frame(dt,now){
    const {g,actor,director}=this,{tape,stage,inputs}=g
    inputs.sample(dt)
    const keys=inputs.keys,axis=inputs.axes
    const scrub=(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0)+(inputs.padActive?axis[0]:0)
    if(inputs.drag!==null){inputs.orbit=0;inputs.tilt=0}
    const before=this.t
    if(Math.abs(scrub)>.1)this.seek(this.t+scrub*dt*9)
    else if(this.playing&&!this.drag){
      // The director gives a slide or a close pass a little more time.
      const at=director.shot?.slow,f=at&&!this.rate?smooth(.62,.2,Math.abs(this.t-at)):0
      this.pace=1-.62*f;this.t+=dt*SPEEDS[this.rate]*this.pace
    }
    if(this.t>=tape.end-.05){this.t=tape.end-.05;this.playing=false;this.wake()}
    const step=clamp(this.t-before,0,.1)
    tape.read(this.t,actor)
    const view=director.frame(actor,this.t,step)
    const cam=stage.camera,far=Math.hypot(cam.position.x-actor.x,cam.position.y-actor.y,cam.position.z-actor.z)
    // Let the fine shadow map follow the subject instead of the lens.
    const own=stage.constructor.prototype.shadows
    stage.shadows=function(c,target,matrix,reach){own.call(this,c,target,matrix,Math.max(reach,c===this.shadowCamera?far:Math.min(far,130)))}
    if(director.isCut||this.jumped)stage.optics.clock=Infinity
    stage.view=view
    this.cabin.steer=director.isCut||this.jumped?this.hands.set(actor.steer):this.hands.to(actor.steer,step)
    g.car.update(view===2?this.cabin:actor,view)
    g.guide.mesh.visible=false
    const still=!this.playing&&!scrub
    const cut=director.isCut||this.jumped,speed=SPEEDS[this.rate]*(this.playing?this.pace||1:1)
    g.hearing.update(actor,view,step,still||document.hidden||speed>1,{at:view===2?null:g.hearing.microphone(cam,actor,step,cut),cut,rate:speed})
    this.jumped=false
    stage.lens=view===2?null:this.lens(cam,actor,step,cut)
    stage.render(actor,step)
    this.show(now)
  }
  /** The camera assistant: opens the iris for the shot and pulls the focus.
   * A hand on a ring follows the car a moment late, never perfectly. */
  lens(cam,a,dt,cut){
    const shot=this.director.shot,mm=millimetres(cam.fov),f=cam.getWorldDirection(this.way),at=cam.position
    const car=Math.max(.6,(a.x-at.x)*f.x+(a.y+.6-at.y)*f.y+(a.z-at.z)*f.z)
    // The nearest part of the body, not its middle.
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw),near=Math.min(2,Math.abs(f.x*c+f.z*s)*2+Math.abs(f.z*c-f.x*s)*.8)*.7
    let want=Math.max(car*.5,car-near)
    if(shot.kind==='board')want=3.2
    const pull=shot.pull&&this.t-shot.t0<shot.pull[1]?Math.log(shot.pull[0]):Math.log(want)
    if(cut)this.focus.set(pull)
    this.focus.w=2*Math.PI*(shot.pull&&this.t-shot.t0<shot.pull[1]+1.6?.55:1.7)
    const focus=Math.exp(this.focus.to(pull,dt))
    return {mm,stop:shot.stop||STOP[shot.kind]||4,focus,grain:.9,spot:{x:a.x,y:a.y+.6,z:a.z}}
  }
  show(now){
    const {nodes,g}=this,{tape}=g
    if(!this.ui)return
    if(!this.playing||this.drag||this.ui.matches(':hover'))this.wake()
    const on=now<this.quiet
    if(on!==this.on){this.on=on;this.ui.classList.toggle('idle',!on);document.body.style.cursor=on?'':'none'}
    if(!on)return
    const f=(this.t-tape.start)/Math.max(1,tape.end-tape.start)
    nodes.fill.style.transform='scaleX('+f+')';nodes.knob.style.left=f*100+'%'
    const set=(n,v)=>{if(n.textContent!==v)n.textContent=v}
    set(nodes.time,clock(this.t-tape.start,0)+' / '+clock(tape.end-tape.start,0))
    set(nodes.where,(chapterAt(this.actor.s)?.name||(this.actor.s<2000?'Gadmen':'Sustenpass'))+'   ·   '+NAMES[this.director.shot?.kind||'road'])
    set(nodes.play,this.playing?'Pause':'Play');set(nodes.rate,'×'+SPEEDS[this.rate]);set(nodes.crew,CREWS[this.director.crew])
  }
}
export {CHAPTERS,NAMES}
