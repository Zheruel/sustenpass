import {add,mult,obox} from './graphics.js'
const pine=[.300,.222,.160],oak=[.368,.272,.192],char=[.125,.107,.099],tin=[.448,.471,.475],black=[.077,.081,.084],bone=[.848,.837,.762]
const up=[0,1,0],cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>mult(v,1/(Math.hypot(...v)||1))
export const encode=(k,c)=>[k*2+c[0],c[1],c[2]]
export function beam(b,a,end,w,h,col){
 const axis=add(end,a,-1),left=unit(cross(axis,Math.abs(axis[1])>.96*Math.hypot(...axis)?[1,0,0]:up))
 obox(b,add(a,axis,.5),mult(axis,.5),mult(unit(cross(axis,left)),h*.5),mult(left,w*.5),col)
}
export function roofs(b,p,verts,roof,paint){
 const edges=new Map()
 for(let j=0;j<roof.length;j+=3){
  for(let i=0;i<3;i++){
   const k=roof[j+i],l=roof[j+(i+1)%3]
   const key=Math.min(k,l)*65536+Math.max(k,l)
   const arr=edges.get(key)||[]
   arr.push([verts[k],verts[l],verts[roof[j+(i+2)%3]]]);edges.set(key,arr)
  }
 }
 for(const tris of edges.values()){
  const [a,d,c]=tris[0],v=add(d,a,-1),span=Math.hypot(...v)
  if(span<.27)continue
  if(tris.length>1){
   if(Math.min(a[1],d[1])>Math.max(c[1],tris[1][2][1])+.18){
    beam(b,a,d,.214,.153,mult(paint,1.15))
    const n=Math.ceil(span/.452)
    for(let i=0;i<n;i++)beam(b,add(a,v,i/n),add(a,v,(i+.16)/n),.222,.167,mult(paint,.849))
   }
   continue
  }
  const edge=unit(cross(v,up))
  if(edge[0]*(c[0]-a[0])+edge[2]*(c[2]-a[2])>0)for(let k=0;k<3;k++)edge[k]*=-1
  const down=(pt,y,z=0)=>add(add(pt,up,-y),edge,z)
  beam(b,down(a,.074),down(d,.074),.136,.186,oak)
  beam(b,down(a,.002,.048),down(d,.002,.048),.132,.058,mult(paint,1.29))
  if(span<1.6)continue
  if(Math.abs(v[1])<span*.145){
    beam(b,down(a,.109,.127),down(d,.109,.127),.14,.095,tin)
    beam(b,down(a,.064,.209),down(d,.064,.209),.014,.042,bone)
    for(let i=.31;i<span;i+=.79){
     const x=add(a,v,i/span)
     beam(b,down(x,.191,.117),down(x,.151,-.848),.124,.142,pine)
     beam(b,down(x,.06,.207),down(x,.162,.209),.038,.021,char)
    }
  }else if(Math.abs(v[1])<span*.86){
    for(let i=.26;i<span;i+=1.55){
     const x=add(a,v,i/span)
     beam(b,down(x,.201,.039),down(x,.205,-.87),.187,.193,pine)
    }
  }
 }
}
export function facade(b,p,sec,kind,paint,rnd,s,near,land,plaster,full){
 const [x,z,theta,width,lo,H]=sec
 const normal=[-Math.sin(theta),0,Math.cos(theta)],axis=[normal[2],0,-normal[0]]
 const point=(m,y,t)=>[x+axis[0]*m+normal[0]*t,p[1]+y,z+axis[2]*m+normal[2]*t]
 const front=normal[0]*(near.x-x)+normal[2]*(near.z-z)>0
 const church=kind===1,hotel=kind===2,store=s===10986,high=s>15900
 const barn=kind===3||(width>20&&Math.max(...H)-p[1]<6.14&&!hotel)
 const at=(a,m)=>a[Math.max(0,Math.min(a.length-1,Math.round(m*(a.length-1)/width)))]
 const top=m=>at(H,m)-p[1],ground=m=>land?at(land,m):0
 const rich=full&&(front||width>5)
 const box=(c,m,y,t,w,h,d)=>obox(b,point(m,y,t),mult(axis,w*.5),[0,h*.5,0],mult(normal,d*.5),c)
 const bar=(c,a,d,w,h=w)=>beam(b,point(...a),point(...d),w,h,c)
 function panel(k,c,m,y,t,w,h){
  b.quad(point(m-w*.5,y,t),point(m+w*.5,y,t),point(m+w*.5,y+h,t),point(m-w*.5,y+h,t),encode(k,c))
 }
 const floorH=church?4.2:hotel?2.77:2.495
 const n=Math.max(1,Math.floor(width/(church?4.08:store?2.71:hotel?2.2:barn?3.77:2.65)+.23))
 const step=width/n,door=front&&width>4.1&&lo<p[1]+.83?Math.floor(n/2):-1
 const height=Math.max(...H)-p[1]
 const balcony=!church&&!barn&&!store&&front&&width>7.5&&height>5.32&&(s===384||s===412||s===500||s===11019||s===16033||rnd()<.302)
 const frame=church||plaster?mult(bone,.86):rnd()<.54?bone:oak
 const shutters=!church&&!barn&&step>2.05&&(hotel||rnd()<.86)
 const foot=Math.max(0,Math.min(1.33,Math.round(ground(width*.5)*2)/2))
 const sillH=.685+.221*rnd()
 const fw=church?.926:store?1.32:hotel?1.034:barn?.89:Math.min(step*.47,.856+rnd()*.372)
 const fh=church?2.43:store?1.82:barn?.626:1.074+rnd()*.312
 const panes=church?4:store?3:rnd()<.42?2:1
 const flower=(m,y,t,w)=>{
  box(pine,m,y,t,w,.176,.23)
  box(oak,m,y+.077,t,w+.042,.041,.262)
  const col=rnd()<.7?[.852,.096,.1]:[.93,.273,.388]
  panel(9,col,m,y+.031,t+.131,w+.092,.279)
  if(rich){for(let j=0;j<16;j++)rnd();panel(9,mult(col,.86),m+.03,y+.09,t+.05,w+.02,.27)}
 }
 for(let i=0;i<n;i++){
  const m=(i+.5)*step,cap=Math.min(top(m-fw*.52),top(m),top(m+fw*.52))-.14
  const groundY=ground(m),farmDoor=barn&&(i===door||n===1||n>4&&i===1)
  if(cap-groundY<1.32)continue
  for(let j=0;j<=4;j++){
   const y=foot+floorH*j
   if(y>cap-1.6||p[1]+y+.48<lo)continue
   if(j===0&&(i===door||farmDoor)){
     const wide=farmDoor?Math.min(step-.18,3.37):hotel?1.436:1.096
     const bottom=groundY+(farmDoor?.008:.197)
     const high=Math.min(cap-bottom-.05,farmDoor?2.876:2.143)
     if(high<1.4)continue
     if(farmDoor)box(tin,m,bottom-.246,.17,wide+.29,.51,.45)
     panel(farmDoor?7:6,mult(pine,.88),m,bottom,.061,wide,high)
     box(oak,m,bottom+high+.073,.081,wide+.295,.164,.211)
     for(const side of [-1,1]){
      box(char,m+side*(wide*.5+.042),bottom+high*.5,.076,.109,high,.172)
      if(farmDoor){
       bar(oak,[m+side*wide*.46,bottom+.184,.113],[m+side*.04,bottom+high-.184,.113],.081,.131)
       for(const y of [.29,high-.39])box(black,m+side*wide*.376,bottom+y,.18,.52,.057,.024)
      }
     }
     box(tin,m+wide*(farmDoor?.066:.29),bottom+.924,.131,.152,.04,.063)
     if(!farmDoor){
      for(let j=0;j<3;j++)box(mult(tin,1.24-j*.058),m,bottom-.52-j*.062,.26+j*.282,wide+.364,1.04-j*.146,.3)
      if(rich){
       box(char,m,bottom+high+.155,.294,wide+.59,.109,.63)
       box(tin,m,bottom+high+.215,.294,wide+.642,.026,.64)
       box([.354,.37,.354],m-wide*.72,bottom+1.231,.124,.23,.294,.165)
      }
     }
     continue
   }
   if(barn&&rnd()<.39)continue
   const h=Math.min(fh,cap-y-.466)
   const sill=Math.min(cap-h-.063,y+(church?1.35:store?.481:sillH))
   if(s===500&&width>14&&width<14.2&&j===1&&i===0)continue
   if(sill<groundY+.154||sill<lo-p[1]||sill<y+.299)continue
   const w=fw
   box(char,m,sill+h*.5,.047,w+.149,h+.162,.083)
   panel(4,[.025+rnd()*.11,.05+.18*rnd(),.06],m,sill,.098,w,h)
   for(const side of [-1,1]){
    box(frame,m+side*(w*.5-.032),sill+h*.5,.129,.072,h+.065,.079)
    box(frame,m,sill+h*(.5+.5*side),.133,w,.073,.069)
    if(shutters){
     const sw=Math.min(.49*w,(step-w)*.5-.091),mid=m+side*(w*.5+.089+sw*.5)
     box(mult(paint,.71),mid,sill+h*.5,.042,sw,h,.091)
     panel(5,paint,mid,sill,.096,sw,h)
     if(rich)for(const y of [.127,h-.128]){
      box(black,mid-side*sw*.278,sill+y,.112,sw*.39,.026,.039)
      box(tin,mid-side*sw*.472,sill+y,.114,.035,.086,.049)
     }
    }
   }
   if(rich){
    box(frame,m,sill+h*.5,.126,.041,h,.048)
    for(let j=1;j<=panes;j++)box(frame,m,sill+h*j/(panes+1),.124,w,.032,.045)
   }
   box(plaster?tin:oak,m,sill-.067,.124,w+.26,.088,.29)
   if(!barn&&!church&&front&&!(j===1&&balcony)&&s<1300&&rnd()<.527)flower(m,sill-.194,.198,w+.088)
  }
 }
 if(!rich)return
 const low=Math.max(ground(.1),lo-p[1])
 if(!church&&!plaster&&!high){
   for(let j=0;j<2;j++){
    const m=j?width-.04:.04
    for(let y=Math.max(barn?-.33:2.312,lo-p[1],ground(m));y<top(m)-.18;y+=.385)
     box(mult(oak,.76+rnd()*.344),m,y+.095,.105,.23,.172,.291)
   }
   for(let y=2.308+foot;y<Math.min(top(.3),top(width-.3));y+=floorH)
     if(y>=lo-p[1])box(pine,width*.5,y,.021,width+.055,.087,.07)
 }
 const eave=top(.137)
 if(eave>low+1.48){
   const pipe=mult(tin,.72)
   box(pipe,.165,(eave+low)*.5-.158,.157,.084,eave-low+.46,.088)
   bar(pipe,[.165,eave-.544,.163],[.165,eave-.195,.728],.086)
   for(let y=low+.55;y<eave-.44;y+=2)box(char,.165,y,.163,.098,.039,.096)
 }
 if(!balcony||lo>p[1]+1.85)return
 const len=width-.525,mid=width*.5,deck=2.45+foot
 if(deck<ground(mid)||deck>top(mid)-1.22)return
 box(pine,mid,deck,.592,len,.182,1.238)
 box(oak,mid,deck+.986,1.181,len,.089,.147)
 box(char,mid,deck+.207,1.181,len,.077,.086)
 const count=Math.floor(len/.169)
 for(let j=0;j<count;j++){
  const m=mid-len*.5+len*(j+.5)/count,c=mult(oak,.744+.338*rnd())
  box(c,m,deck+.513,1.183,.074,.858,.057)
  box(c,m,deck+.733,1.183,.134,.304,.063)
  box(c,m,deck+.295,1.183,.121,.216,.063)
 }
 for(const side of [-1,1]){
   const m=mid+side*(len*.5-.036)
   box(oak,m,deck+.986,.599,.108,.103,1.204)
   for(let i=0;i<7;i++)box(pine,m,deck+.515,.124+i*.165,.07,.852,.118)
 }
 for(let u=.642;u<width-.37;u+=1.7){
   bar(pine,[u,deck-.82,.054],[u,deck-.121,1.01],.135,.121)
   box(pine,u,deck-.144,.585,.143,.177,1.295)
   if(!hotel&&u>1.3)flower(u-.55,deck+.769,1.262,1.23)
 }
}

