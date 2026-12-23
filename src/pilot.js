import {clamp,smooth,mix,angle} from './route.js'

function pace(road,dir) {
  const N=road.end+1, speed=new Float32Array(N),line=new Float32Array(N)
  // Look both ways through each bend. The target follows the right-hand lane,
  // moving out for turn-in and clipping the inside as curvature builds.
  for(let i=0;i<N;i++){
    const a=road.val(i-4,3),b=road.val(i+4,3)
    const curvature=(b-a)/8
    const load=Math.abs(curvature)
    const edge=road.val(i,7)
    const superelev=-Math.sign(curvature)*road.val(i,6)
    const lateral=7.65+superelev*9.81
    const v=Math.sqrt(lateral/(load+.00012))
    speed[i]=Math.min(v,46,22+26*smooth(0,125,Math.min(i,N-1-i)),i<900?31:50)
    line[i]=dir*mix(1.38,.29,smooth(.006,.036,load))+.54*Math.tanh(curvature*58)
  }
  for(let pass=0;pass<2;pass++){
    let filtered=new Float32Array(N)
    for(let i=0;i<N;i++){
      let total=0
      for(let j=-13;j<=13;j++)total+=line[clamp(i+j,0,N-1)]*(14-Math.abs(j))
      filtered[i]=total/196
    }
    line.set(filtered)
  }
  // Integrate an energy envelope backwards for braking and forwards for exit speed.
  for(let j=1;j<N;j++){
    const i=dir===1?N-j-1:j
    const brake=6.9+9.81*road.val(i,5)*dir
    speed[i]=Math.min(speed[i],Math.sqrt(speed[i+dir]**2+2*brake))
  }
  for(let j=1;j<N;j++){
    const i=dir===1?j:N-j-1
    speed[i]=Math.min(speed[i],Math.sqrt(speed[i-dir]**2+2*5.6))
  }
  return {speed,line}
}
function at(values,s) {
  s=clamp(s,0,values.length-1.0001)
  return mix(values[s|0],values[(s|0)+1],s%1)
}
export class Pilot {
  constructor(road){
    this.road=road
    this.up=pace(road,1)
    this.down=pace(road,-1)
    this.next={}
    this.input={pilot:true,gas:0,brake:0,rack:0}
  }
  command(c) {
    const dir=c.direction,f=dir===1?this.up:this.down,s=c.s
    const speed=Math.max(c.u,0)
    const input=this.input
    const look=clamp(3.6+.38*speed,4.7,20.5)
    const target=this.road.position(s+dir*look,at(f.line,s+dir*look),0,this.next)
    const dx=target.x-c.x,dz=target.z-c.z
    const slip=Math.atan2(c.v,Math.max(3,c.u))
    const h=c.yaw+slip*.10
    const cross=dz*Math.cos(h)-dx*Math.sin(h)
    const curvature=2*cross/Math.max(4,dx*dx+dz*dz)
    let rack=Math.atan(2.457*curvature)*(1+speed*speed*.00038)
    const err=angle(c.yaw-c.path.h-(dir<0?Math.PI:0))
    if(Math.abs(err)>1.16)rack=-Math.sign(err)*.55
    input.rack=clamp(rack,-.545,.545)
    let targetSpeed=at(f.speed,s+dir*Math.max(1.6,speed*.18))
    const overshoot=Math.abs(c.lateral-at(f.line,s))
    targetSpeed*=Math.sqrt(c.wetGrip??1)*(1-(1-(c.wetGrip??1))*.35);targetSpeed*=1-.14*smooth(1.1,2.1,overshoot)-.42*smooth(.28,.65,Math.abs(err))
    const error=targetSpeed-speed
    const future=at(f.speed,s+dir*(speed*.33+2.7))*Math.sqrt(c.wetGrip??1)
    const decel=Math.min(0,(future-targetSpeed)*1.6)
    const ref=error*3.35+decel+9.8*c.grade+.17+.00030*speed*speed
    input.brake=clamp(-ref/12.6,0,1)
    input.gas=clamp(ref/Math.min(8.7,180/Math.max(10,speed)),0,1)
    if(c.gear===0)input.gas=1
    return input
  }
}

