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
