import * as T from 'three'
import {rand} from './graphics.js'
import {canvasTexture} from './model.js'

// Three strips, each eight metres across. Painting them once lets the texture
// filter integrate the narrow poured lines when seen almost edge-on.
export function sealMap(){
  const r=rand(45363),signed=()=>r()*2-1
  const ppm=80
  const map=canvasTexture(8*ppm,32*ppm,(g,w,h)=>{
    g.fillStyle='black'
    g.fillRect(0,0,w,h)
    g.scale(ppm,ppm)
    g.translate(4,0)
    g.globalCompositeOperation='lighter'
    g.lineJoin=g.lineCap='round'
    // The finer fractures turn more sharply than the longitudinal joints.
    function crack([x,y],[u,v],rough){
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
      if(len<.077){g.lineTo(u,v);return}
      const t=.5+signed()*.12,k=rough*signed()*Math.min(1,1.31/len)
      const mid=[x+dx*t+dy*k,y+dy*t-dx*k]
      crack([x,y],mid,rough)
      crack(mid,[u,v],rough)
    }
    function pour(path,width,rough){
      g.lineWidth=width
      g.globalAlpha=.72+.28*r()
      g.beginPath()
      g.moveTo(...path[0])
      for(let i=1;i<path.length;i++)crack(path[i-1],path[i],rough)
      g.stroke()
    }
    function joint(x,y,end,rough,density){
      const points=[[x,y]]
      for(let s=y+.2+r();s<end;s+=.44+r()*1.5)
        points.push([x+signed()*rough,s])
      points.push([x+signed()*rough,end])
      pour(points,.021+.015*r(),rough*.47)
      // Frost wedges split the edges away from the seam. Some cracks
      // meet it again, others travel all the way to the verge.
      for(let i=1;i<points.length-1;i++){
        if(r()>density)continue
        const a=points[i],side=signed()<0?-1:1,span=.18+r()*.94
        const b=[a[0]+span*side,a[1]+signed()*.48]
        const c=points[i+1],tip=[b[0]+signed()*.27,c[1]+signed()*.3]
        const path=[a,b]
        if(r()<.59){
          path.push(tip)
          if(r()<.73)path.push(c)
        }
        pour(path,.014+.02*r(),.124)
        if(r()<.28)pour([b,[b[0]+side*(.21+r()*.7),b[1]+signed()*.69]],.021,.18)
      }
    }
    g.strokeStyle='#f00'
    joint(.22,.31,31.42,.057,.21)
    joint(-1.07,6.41,23.5,.148,.64)
    joint(-2.87,.69,14.07,.15,.57)
    joint(2.42,19.36,30.23,.134,.53)
    g.strokeStyle='#0f0'
    joint(-.41,3,28.46,.096,.34)
    joint(1.24,2.1,11.38,.134,.67)
    joint(-2.04,18.3,31.49,.136,.74)
    joint(3.2,12.41,27.7,.117,.55)
    g.strokeStyle='#00f'
    joint(.53,.19,8.29,.155,.38)
    joint(-2.42,1.23,12.77,.091,.76)
    joint(1.98,9.3,31.75,.142,.54)
    joint(-.21,19.21,30.7,.061,.14)
    for(const [a,b,y] of [[-3.8,2,6.3],[-.47,3.8,14.2],[-3.8,3.8,19.79],[-3.8,-1.2,27.4]]){
      const m=[(a+b)*.5,y+signed()*.4]
      pour([[a,y],m,[b,y+signed()*.28]],.024,.117)
      pour([m,[m[0]+signed()*.74,y-.86]],.016,.16)
    }
  })
  map.colorSpace=T.NoColorSpace
  map.wrapT=T.RepeatWrapping
  map.flipY=false
  map.anisotropy=8
  return map
}

/** One tile, 0.8 m square and seamless, for the road seen close. Red: the
 * film of thermoplastic paint, dark in its cracks and pits. Green: the height
 * of laid stone. Blue: each stone's tone. Alpha: loose crumbs, each with its
 * own level so that more or fewer of them can be shown. */
export function wearMap(size=512){
  let seed=9173
  const next=()=>(seed=(seed*16807)%2147483647)/2147483647
  const grid=n=>Array.from({length:n*n},()=>[next(),next(),next()])
  // Distances to the two nearest of one jittered point per square.
  const near=(points,n,x,y)=>{
    const u=x/size*n,v=y/size*n,i=Math.floor(u),j=Math.floor(v)
    let a=9,b=9,cell
    for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){
      const p=points[(j+dy+n)%n*n+(i+dx+n)%n]
      const d=Math.hypot(i+dx+.1+.8*p[0]-u,j+dy+.1+.8*p[1]-v)
      if(d<a){b=a;a=d;cell=p}else if(d<b)b=d
    }
    return [b-a,cell[2]]
  }
  const stones=grid(72),plates=grid(14),patchy=grid(9)
  const data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4
    // Cracks meander: bend the lookup by a second, finer field.
    const wx=x+4*Math.sin(y*.19+2*Math.sin(x*.049)),wy=y+4*Math.sin(x*.23+2*Math.sin(y*.061))
    const [gap,tone]=near(stones,72,(x+2.2*Math.sin(y*.43+3*Math.sin(x*.11))+size)%size,(y+2.2*Math.sin(x*.37+3*Math.sin(y*.13))+size)%size)
    const [seam]=near(plates,14,(wx+size)%size,(wy+size)%size)
    const [,open]=near(patchy,9,x,y)
    const split=open>.34?Math.min(1,Math.max(0,(seam-.02)/.07)):1
    const pit=next()<.006?.25:1
    data[i]=255*Math.min(split,pit)
    const height=Math.min(1,gap*3.4)
    data[i+1]=255*Math.min(1,Math.max(0,.18+height*(.4+.4*tone)+.34*(next()-.5)))
    data[i+2]=255*Math.min(1,Math.max(0,.5+(tone-.5)*Math.min(1,gap*5)+.3*(next()-.5)))
  }
  for(let k=0;k<2300;k++){
    const cx=next()*size,cy=next()*size,turn=next()*Math.PI
    const long=1.6+4.4*next()**2,short=.9+1.5*next(),level=.25+.75*next()
    const c=Math.cos(turn),s=Math.sin(turn),r=Math.ceil(long)+1
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      const px=Math.floor(cx)+dx,py=Math.floor(cy)+dy,u=px-cx,v=py-cy
      const d=Math.hypot((u*c+v*s)/long,(v*c-u*s)/short)
      const value=255*level*Math.min(1,Math.max(0,(1.2-d)*2.5))
      const i=(((py%size+size)%size)*size+(px%size+size)%size)*4+3
      if(value>data[i])data[i]=value
    }
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=2;map.needsUpdate=true
  return map
}
