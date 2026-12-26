import {plantBox} from './windowFlowers.js'
import {louvres} from './shutters.js'
import {add,mult,obox,rand} from './graphics.js'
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
  // Flat garage roofs often run into the main house at first-floor
  // height. The survey's boundary there is flashing, not a row of rafters.
  if(Math.abs(unit(cross(v,add(c,a,-1)))[1])>.997){
    beam(b,down(a,.059,.009),down(d,.059,.009),.104,.126,encode(12,[.434,.417,.391]))
    beam(b,down(a,-.009,.028),down(d,-.009,.028),.132,.033,mult(tin,.72))
    beam(b,down(a,.025,.089),down(d,.025,.089),.017,.063,mult(tin,.81))
    continue
  }
  beam(b,down(a,.074),down(d,.074),.136,.186,oak)
  beam(b,down(a,.002,.048),down(d,.002,.048),.132,.058,mult(paint,1.29))
  if(span<1.6)continue
  if(Math.abs(v[1])<span*.145){
    // Paired snow rails on brackets along the lower edge of a pitched roof.
    // The third point gives the rise going back from this exact eave.
    const inset=-((c[0]-a[0])*edge[0]+(c[2]-a[2])*edge[2])
    const t=((c[0]-a[0])*v[0]+(c[2]-a[2])*v[2])/(v[0]*v[0]+v[2]*v[2])
    const slope=(c[1]-a[1]-t*v[1])/inset
    if(inset>.68&&span>3.1&&slope>.22&&slope<1.17){
      const on=(x,y)=>down(add(a,v,x/span),-.54*slope-y,-.54)
      for(const h of [.082,.183])beam(b,on(.38,h),on(span-.38,h),.037,.039,mult(tin,.67))
      const count=Math.ceil((span-.94)/1.28)
      for(let j=0;j<=count;j++){
        const x=.47+(span-.94)*j/count
        beam(b,on(x,-.018),on(x,.21),.056,.032,char)
        beam(b,on(x,.153),down(on(x,0),-.22*slope,-.23),.038,.029,char)
      }
    }
    // Rolled zinc gutter. A dark open channel, rounded lip and folded
    // seams catch the sun at separate angles along a long eave.
    beam(b,down(a,.109,.127),down(d,.109,.127),.14,.095,tin)
    beam(b,down(a,.059,.127),down(d,.059,.127),.119,.009,mult(tin,.34))
    for(let i=2.7;i<span-.24;i+=2.95){
      const x=add(a,v,i/span)
      beam(b,down(x,.069,.202),down(x,.151,.202),.039,.016,mult(tin,.62))
    }
    beam(b,down(a,.064,.209),down(d,.064,.209),.014,.042,bone)
    // Keep the rafter tops seated against the roof deck. A horizontal
    // timber under a deep overhang otherwise ends in mid-air.
    const pitch=inset>.01&&Math.abs(slope)<1.36?slope:0
    const seat=.096*Math.hypot(1,pitch)
    for(let i=.31;i<span;i+=.79){
     const x=add(a,v,i/span)
     beam(b,down(x,seat+.117*pitch,.117),down(x,seat-.963*pitch,-.963),.124,.186,pine)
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
// Steps from the street up to the west terrace at Gadmen. The landing
// sits on the low wing and the flight follows the slope of its street wall.
function terraceStair(b,point,box,trim,bar,landing,ground){
 const rail=[.153,.163,.161],stone=encode(12,[.473,.457,.432])
 const length=4.61,left=-5.04,edge=left+length,side=1.472
 const count=Math.ceil((landing-ground)/.18),tread=length/count,rise=(landing-ground)/count
 const wall=(a,ya,c,yc,z)=>{
   const base=ground-.41
   const col=encode(8,[.4,.4,.4]),corners=[[a,base],[c,base],[c,yc],[a,ya]]
   for(const tri of [[0,1,2],[0,2,3]]){
     const uv=tri.map(i=>corners[i])
     b.tri(...uv.map(([m,y])=>point(m,y,z)),col,uv)
   }
 }
 // Solid stringer and a cantilevered stone nosing on each tread.
 wall(left-1.24,landing-.114,left,landing-.114,side)
 wall(left,landing-.114,edge,ground-.114,side)
 // The terrain survey interpolates a bank between the lane and the
 // upper yard. Retain the bank on the inside of the stair.
 wall(left+.11,landing-.004,.013,landing-.004,.417)
 box(stone,-2.433,landing-.007,.259,4.918,.084,.359)
 box(stone,-.022,(landing+ground)/2,.218,.088,landing-ground,.393)
 box(stone,left-.62,landing-.074,.778,1.261,.149,1.482)
 for(let j=0;j<count;j++){
   const m=left+(j+.5)*tread,y=landing-j*rise
   box(mult(tin,.72),m,y-.186,.743,tread+.002,.245,1.438)
   box(stone,m+.018,y-.054,.833,tread+.046,.11,1.367)
 }
 box(stone,left-1.201,(landing+ground)/2,.758,.119,landing-ground,1.48)
 const z=side-.084
 // The rails and posts follow the centre of each tread.
 for(let j=0;j<count;j++){
   const m=left+(j+.5)*tread,y=landing-j*rise
   box(rail,m,y+.481,z,.043,.983,.043)
   if(j%4===0)trim(char,m,y+.016,z,.093,.033,.077)
 }
 for(let j=0;j<6;j++)box(rail,left-.12-.194*j,landing+.53,z,.033,1.077,.033)
 for(const y of [.22,.97]){
   const h=landing+y+rise*.5,w=y>.9?.061:.034
   bar(rail,[left-1.196,h,z],[left,h,z],w)
   bar(rail,[left,h,z],[edge,h-count*rise,z],w)
   bar(rail,[left-1.174,h,z],[left-1.174,h,-6.47],w)
   bar(rail,[left-1.185,h,.093],[left-.11,h,.093],w)
 }
 for(let j=0;j<=32;j++)box(rail,left-1.174,landing+.53,z-.24*j,.035,1.077,.035)
 for(let j=0;j<=5;j++)box(rail,left-.11-.205*j,landing+.53,.093,.033,1.077,.033)
 for(const h of [.265,.986]){
   bar(rail,[left+.177,landing+h,.263],[-.103,landing+h,.263],h>.9?.061:.035)
 }
 for(let j=0;j<=23;j++)box(rail,-.103-.207*j,landing+.493,.263,.035,.998,.035)
}

// Split firewood. Keep the end grain and broken edges visible even when
// the sun is behind the house, without adding one material per log.
export function firewood(b,point,box,m,base,rand){
 const width=2.14
 for(const side of [-1,1]){
  const u=m+side*width*.5
  for(const z of [.161,.627])box(pine,u,base+.468,z,.083,1.392,.081)
  for(const y of [.1,.61,1.094])box(oak,u,base+y,.396,.114,.065,.589)
 }
 box(char,m,base+.549,.083,width,.963,.069)
 box(pine,m,base-.037,.375,width,.307,.559)
 box(oak,m,base+1.153,.412,width+.272,.078,.764)
 box(mult(tin,.69),m,base+1.213,.412,width+.325,.045,.821)
 const rows=7,N=13,pitch=(width-.06)/N
 for(let i=0;i<rows;i++){
   for(let j=0;j<N-i%2;j++){
    if(i===rows-1&&(j===2||j>=9))continue
    const u=m+(j+.5*(i%2)-6)*pitch+.019*(rand()-.5),y=base+.202+i*pitch*.852+.019*(rand()-.5)
    const radius=pitch*(.443+.119*rand()),depth=.534+.181*rand()
    const bark=mult(pine,.51+.38*rand()),end=encode(14,mult([.487,.358,.253],.63+.59*rand()))
    const sides=5+(rand()*4|0),angle=rand()*6.28
    const points=Array.from({length:sides},(_,k)=>{
      const theta=angle+k*6.283185/sides,r=radius*(.73+.39*rand())
      return [Math.cos(theta)*r,Math.sin(theta)*r]
    })
    for(let k=0;k<sides;k++){
      const [x0,y0]=points[k],[x1,y1]=points[(k+1)%sides]
      const a=point(u+x0,y+y0,depth),c=point(u+x1,y+y1,depth)
      b.tri(point(u,y,depth),a,c,end,[[0,0],[x0/radius,y0/radius],[x1/radius,y1/radius]])
      b.quad(a,c,point(u+x1,y+y1,.11),point(u+x0,y+y0,.11),bark)
    }
   }
 }
}

// A swept zinc downpipe with an elbow below the gutter and a flared shoe.
// The bisector at each bend keeps the tube closed, including its shadow.
function drain(b,point,box,eave,low){
 const top=eave-.219
 const path=[[low+.027,.241,.061],[low+.1,.166,.053],[low+.17,.156,.051],
  [top-.486,.156,.051],[top-.393,.172,.051],[top-.336,.217,.051],
  [top-.079,.621,.051],[top-.025,.669,.051],[top+.045,.679,.051],[top+.088,.679,.079]]
 const pipe=mult(tin,.737)
 let ring
 for(let i=0;i<path.length;i++){
   const [y,z,r]=path[i],a=path[Math.max(0,i-1)],c=path[Math.min(path.length-1,i+1)]
   const angle=Math.atan2(c[1]-a[1],c[0]-a[0])
   const next=Array.from({length:9},(_,j)=>{
     const t=j*Math.PI*2/9,s=r*Math.sin(t)
     return point(.165+r*Math.cos(t),y-s*Math.sin(angle),z+s*Math.cos(angle))
   })
   if(ring)for(let k=0;k<9;k++){
    const m=(k+1)%9
    b.quad(ring[k],ring[m],next[m],next[k],pipe)
   }
   ring=next
 }
 for(let y=low+.55;y<eave-.44;y+=2){
   box(char,.165,y,.134,.116,.039,.159)
   box(pipe,.165,y-.121,.156,.107,.079,.104)
 }
}

export function facade(b,p,sec,kind,paint,rnd,s,near,land,plaster,full,stamp,fine=b){
 const [x,z,theta,width,lo,H]=sec
 const normal=[-Math.sin(theta),0,Math.cos(theta)],axis=[normal[2],0,-normal[0]]
 const point=(m,y,t)=>[x+axis[0]*m+normal[0]*t,p[1]+y,z+axis[2]*m+normal[2]*t]
 const front=normal[0]*(near.x-x)+normal[2]*(near.z-z)>0
 const church=kind===1,hotel=kind===2,high=s>15900
 const barn=kind===3||(width>20&&Math.max(...H)-p[1]<6.14&&!hotel)
 const at=(a,m)=>{
   const k=Math.max(0,Math.min(a.length-1,m*(a.length-1)/width))
   return a[Math.floor(k)]*(1-k%1)+a[Math.ceil(k)]*(k%1)
 }
 const top=m=>at(H,m)-p[1],ground=m=>land?at(land,m):0
 const rich=full&&(front||width>5)
 const build=batch=>(c,m,y,t,w,h,d)=>obox(batch,point(m,y,t),mult(axis,w*.5),[0,h*.5,0],mult(normal,d*.5),c)
 const box=build(b),trim=build(fine)
 const bar=(c,a,d,w,h=w)=>beam(b,point(...a),point(...d),w,h,c)
 function panel(k,c,m,y,t,w,h){
  b.quad(point(m-w*.5,y,t),point(m+w*.5,y,t),point(m+w*.5,y+h,t),point(m-w*.5,y+h,t),encode(k,c))
 }
 const floorH=church?4.2:hotel?2.77:2.495
 const n=Math.max(1,Math.floor(width/(church?4.08:hotel?2.2:barn?3.77:2.65)+.23))
 const step=width/n,door=front&&width>4.1&&lo<p[1]+.83?Math.floor(n/2):-1
 const height=Math.max(...H)-p[1]
 const garage=full&&front&&!church&&!hotel&&top(width*.5)<1.78&&width>4.5
 if(garage){
   // The lower extensions on sloping plots can open directly onto
   // the street a full floor below the windows of the main house.
   // A narrow return of the gable sometimes shares the same wall plane.
   const offset=top(.2)>1.78?.86:0,run=width-offset-(top(width-.2)>1.78?.86:0)
   const count=run>=5.45?2:1,span=Math.min(2.81,run/count-.284)
   let fitted=0
   for(let j=0;j<count;j++){
    const m=offset+run*(j+.5)/count,half=span*.5
    const base=ground(m),rise=Math.max(ground(m-half),ground(m+half))-base
    const head=Math.min(top(m),top(m-half),top(m+half))-.226
    if(head-base<1.92||rise>.34||base<lo-p[1])continue
    const bottom=Math.min(ground(m-half),base,ground(m+half))-.043
    const h=Math.min(head-bottom,2.52)
    if(h<1.9)continue
    fitted++
    stamp(m,bottom+.5*h,span+.18,h+.21,.38,.54)
    box(char,m,bottom+.5*h,.018,span+.11,h+.03,.062)
    panel(7,mult(oak,.92+.16*j),m,bottom,.057,span,h)
    for(const side of [-1,1]){
     box(pine,m+side*(half+.066),bottom+.5*h,.082,.107,h,.186)
     box(char,m+side*.038,bottom+.5*h,.076,.067,h,.054)
     for(const t of [.18,.8])box(oak,m+side*span*.25,bottom+t*h,.091,half-.078,.129,.072)
     bar(pine,[m+side*.089,bottom+h*.77,.091],[m+side*(half-.04),bottom+h*.21,.091],.066,.136)
     for(const y of [.18,.8])box(black,m+side*(half-.197),bottom+h*y,.136,.423,.047,.035)
    }
    box(encode(12,[.45,.429,.38]),m,bottom+h+.105,.068,span+.272,.194,.197)
    box(black,m+.093,bottom+.94,.122,.113,.211,.045)
    box(tin,m+.142,bottom+.99,.18,.146,.032,.069)
   }
   if(fitted)return
 }
 const terrace=s===391&&front&&height>7
 const balcony=!church&&!barn&&!terrace&&front&&width>7.5&&height>5.32&&(s===384||s===412||s===500||s===11019||s===16033||rnd()<.302)
 // Local choices must never move the openings of a neighbouring house.
 const detail=rand(Math.round(31*x+53*z+13*theta)+Math.imul(s,3767))
 const pair=!church&&!barn&&step>2.26&&(s===391||s===500||detail()<.36)
 const owner=detail(),broad=detail()>.51
 const frame=church||plaster?mult(bone,.86):s===391||s===500||rnd()<.54?bone:oak
 const shutters=!church&&!barn&&step>2.05&&(hotel||s===384||s===391||s===412||s===500||rnd()<.82)
 const foot=Math.max(0,Math.min(1.33,Math.round(ground(width*.5)*2)/2))
 const sillH=.685+.221*rnd()
 const fw=church?.926:hotel?1.034:barn?.89:Math.min(step*.47,.856+rnd()*.372)
 const fh=church?2.43:barn?.626:1.074+rnd()*.312
 const panes=church?4:rnd()<.42?2:1
 const flower=(m,y,t,w)=>{
  if(t<.6)stamp(m,y,w,.18,.43,.48)
  box(pine,m,y,t,w,.176,.23)
  box(oak,m,y+.077,t,w+.042,.041,.262)
  const col=rnd()<.7?[.838,.086,.084]:[.912,.246,.337]
  const shade=.9+detail()*.39
  const shoots=[]
  if(rich){
   for(let j=0;j<4;j++)shoots.push([rnd(),rnd(),j===1||detail()>.57])
   for(const side of [-1,1]){
    const u=m+side*w*.342
    trim(black,u,y-.033,t+.128,.038,.178,.028)
    trim(black,u,y-.099,t-.031,.043,.027,.338)
    trim(black,u,y-.026,t-.169,.041,.163,.022)
    trim(tin,u,y+.023,t+.144,.014,.014,.009)
   }
  }
  box([.127,.086,.061],m,y+.096,t,w-.035,.008,.214)
  plantBox(b,point(m-w*.48,y+.099,t),point(m+w*.48,y+.099,t),.23,mult(col,Math.min(1.05,shade)),{shoots:rich?shoots:null,mounted:t<.6})
 }
 const fittings=(m,bottom,wide,h)=>{
   const box=trim
   const brass=[.529,.443,.29],steel=mult(tin,.72)
   const left=m-wide*.708,right=m+wide*.624
   box(char,left,bottom+1.175,.095,.337,.366,.15)
   box(steel,left,bottom+1.177,.194,.319,.335,.043)
   box(black,left,bottom+1.236,.221,.247,.037,.023)
   box(tin,left,bottom+1.272,.228,.268,.025,.048)
   box(bone,left,bottom+1.123,.218,.113,.039,.017)
   box(black,right,bottom+1.174,.121,.092,.183,.059)
   box(brass,right,bottom+1.174,.16,.063,.133,.036)
   box(bone,right,bottom+1.197,.18,.042,.043,.018)
   // Lantern hanging under the rain hood.
   const y=bottom+Math.min(1.75,h-.22)
   box(black,right,y,.065,.104,.198,.136)
   box(black,right,y+.11,.189,.056,.046,.277)
   box(encode(13,[.724,.57,.316]),right,y-.016,.274,.14,.203,.151)
   for(const t of [-1,1]){
    box(char,right,y-.016+t*.117,.274,t>0?.222:.172,.037,t>0?.216:.171)
    box(black,right+t*.066,y-.016,.35,.014,.214,.018)
   }
   box(encode(12,[.47,.454,.427]),m,bottom-.041,.316,wide+.38,.083,.526)
   box([.152,.122,.091],m,bottom+.006,.335,wide*.69,.019,.36)
   for(const side of [-1,1]){
    box(oak,m+wide*.39*side,bottom+h*.49,.084,.093,h*.966,.063)
    box(oak,m+wide*.293*side,bottom+h*.719,.094,.048,h*.301,.047)
   }
   for(const u of [.071,.496,.574,.867])box(pine,m,bottom+h*u,.085,wide*.733,.074,.054)
   panel(4,[.109,.147,.175],m,bottom+h*.58,.078,wide*.55,h*.272)
   box(frame,m,bottom+h*.716,.092,.033,h*.28,.033)
   box(brass,m+wide*.354,bottom+.938,.104,.069,.214,.045)
   box(black,m+wide*.354,bottom+.891,.129,.025,.024,.016)
   box(char,m,bottom-.003,.112,wide,.049,.182)
 }
 // Pivot around the actual hinge, keeping the rail and hardware on
 // the correct side when a shutter is partly closed.
 const leaf=(edge,sign,sill,h,sw,bend)=>{
   const c=Math.cos(bend),t=Math.sin(bend)
   const here=(u,v,d)=>point(edge+sign*(u*c-d*t),sill+v,.082+u*t+d*c)
   const along=add(mult(axis,sign*c),normal,t),out=add(mult(normal,c),axis,-sign*t)
   const block=(col,u,v,d,w,l,z,batch=fine)=>obox(batch,here(u,v,d),mult(along,w/2),[0,l/2,0],mult(out,z/2),col)
   const hue=mult(paint,.925+.146*detail())
   stamp(edge+sign*sw*c*.5,sill+h*.5,sw*Math.abs(c),h,.18,.49-.27*t)
   block(encode(31,mult(hue,.76)),sw/2,h/2,0,sw,h,.052,b)
   for(const f of [1,-1]){
    if(f<0&&c>.29)continue
    const o=f*.028
    b.quad(here(0,0,o),here(sw,0,o),here(sw,h,o),here(0,h,o),encode(5,hue))
    if(!rich)continue
    louvres(b,(u,v,d)=>here(u,v,d*f),mult(out,f),sw,h,hue)
    const strap=encode(18,[.114,.105,.094])
    const pin=encode(18,[.276,.249,.211])
    for(const y of [.123,h-.124]){
     block(strap,sw*.19,y,.065*f,sw*.397,.028,.012)
     block(strap,sw*.367,y,.065*f,.041,.039,.013)
     block(strap,sw*.021,y,.045*f,.025,.117,.053)
     block(pin,sw*.021,y,.068*f,.019,.138,.021)
     for(const u of [.097,.268,.365])block(pin,sw*u,y,.074*f,.013,.013,.006)
    }
    const stile=Math.min(.062,sw*.124)
    for(const u of [stile/2,sw-stile/2])block(encode(31,hue),u,h*.5,.041*f,stile,h,.04)
    for(const v of [.0476,.9524])block(encode(31,mult(hue,v>.5?1:.86)),sw*.5,h*v,.042*f,sw-2*stile,h*.095,.038)
    block(strap,sw*.799,.053,.066*f,.037,.063,.017)
    block(pin,sw*.799,.054,.084*f,.016,.027,.028)
    block(strap,sw*.766,.054,.101*f,.064,.017,.013)
   }
 }
 for(let i=0;i<n;i++){
  const m=(i+.5)*step,cap=Math.min(top(m-fw*.52),top(m),top(m+fw*.52))-.14
  const groundY=ground(m),farmDoor=barn&&(i===door||n===1||n>4&&i===1)
  if(cap-groundY<1.32)continue
  if(terrace&&i===0){
    const y=groundY-.04
    stamp(m,y+.57,2.21,1.14,.91,.72)
    firewood(b,point,box,m,y,detail)
    terraceStair(b,point,box,trim,bar,1.108,ground(0)-.144)
    for(let k=0;k<3;k++)flower(-.838-k*1.6,1.855,.409,1.336)
  }else if(rich&&!church&&!barn&&!hotel&&i!==door&&width>6.1&&groundY<-.92&&lo<p[1]-1&&(terrace||owner>.48&&i%2===0)){
    // Grilled basement lights only where a full opening clears the soil.
    const y=-.354
    if(Math.max(ground(m-.56),ground(m+.56))<y-.415){
      stamp(m,y,1.108,.57,.34,.58)
      box(char,m,y,.022,1.05,.53,.056)
      panel(4,[.048,.084,.093],m,y-.215,.067,.948,.428)
      for(const side of [-1,1]){
        box(pine,m+side*.48,y,.089,.057,.447,.072)
        trim(oak,m,y+side*.214,.089,.928,.052,.054)
        box(encode(12,[.485,.471,.414]),m,y+side*.287,.072,1.181,.103,.188)
      }
      for(let j=-2;j<=2;j++)trim(black,m+j*.172,y,.136,.021,.484,.024)
      trim(black,m,y,.145,.975,.024,.021)
    }
  }
  for(let j=0;j<=4;j++){
   const y=foot+floorH*j
   if(y>cap-1.6||p[1]+y+.48<lo)continue
   if(j===0&&(i===door||farmDoor)){
     const wide=farmDoor?Math.min(step-.18,3.37):hotel?1.436:1.096
     const bottom=groundY+(farmDoor?.008:.197)
     const high=Math.min(cap-bottom-.05,farmDoor?2.876:2.143,balcony?2.266+foot-bottom:Infinity)
     if(high<1.4)continue
     stamp(m,bottom+high*.5,wide+.18,high+.12,.31,.52)
     if(farmDoor)box(tin,m,bottom-.246,.17,wide+.29,.51,.45)
     panel(farmDoor?7:6,mult(oak,.78+.43*owner),m,bottom,.061,wide,high)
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
       if(!balcony||bottom+high<foot+2.07){
        box(char,m,bottom+high+.155,.294,wide+.59,.109,.63)
        trim(tin,m,bottom+high+.215,.294,wide+.642,.026,.64)
       }
       fittings(m,bottom,wide,high)
      }
     }
     continue
   }
   if(barn&&rnd()<.39)continue
   const toDeck=balcony&&j===1&&i===Math.floor(n/2)&&cap>y+2.10
   const h=toDeck?2.013:Math.min(fh,cap-y-.466)
   // The flat garage at Gadmen shares its coping with the main house.
   const sill=toDeck?y+.047:Math.min(cap-h-.063,y+(terrace&&j===0?1.40:church?1.35:sillH))
   if(s===500&&width>14&&width<14.2&&j===1&&i===0)continue
   if(sill<groundY+.154||sill<lo-p[1]||(!toDeck&&sill<y+.299))continue
   // An open shutter extends beyond the window beneath a pitched roof.
   const paired=pair&&!toDeck&&cap>y+2.13
   const w=paired?Math.min(step*.566,fw*1.35):fw
   const end=i===0||i===n-1
   const sw=Math.min(.49*w,(step-w)*.5-(end?.316:balcony&&j===0?.194:.144)),reach=w*.5+.089+sw
   const fits=shutters&&sw>.24&&sill+h+.19<Math.min(top(m-reach),top(m+reach))
   const shut=fits&&!paired&&!toDeck&&j>0&&detail()<.078
   stamp(m,sill+h*.5,w+.132,h+.12,.29,.54)
   stamp(m,sill-.067,w+.22,.094,.36,.48)
   box(char,m,sill+h*.5,.02,w+.149,h+.158,.056)
   panel(4,[.025+rnd()*.11,.05+.18*rnd(),.06],m,sill,.055,w,h)
   const enamel=encode(31,frame)
   for(const side of [-1,1]){
    box(enamel,m+side*(w*.5-.031),sill+h*.5,.101,.071,h+.083,.114)
    box(enamel,m,sill+h*(.5+.5*side),.103,w,.068,.107)
    if(rich){
     trim(encode(31,mult(frame,.84)),m+side*(w*.5-.084),sill+h*.5,.082,.038,h-.08,.061)
     trim(encode(31,mult(frame,.82)),m,sill+h*.5+side*(h*.5-.059),.085,w-.127,.033,.062)
     if(paired)trim(enamel,m+side*w*.245,sill+h*.5,.098,.032,h,.058)
    }
    if(fits){
     const hinge=m+side*(w*.5+.086)
     const swing=shut?1.91+.49*detail():.012+.155*detail()+(detail()<.058?.54:0)
     leaf(hinge,side,sill,h,sw,swing)
    }
   }
   if(rich){
    box(enamel,m,sill+h*.5,.112,paired?.086:.052,h,.071)
    const rows=toDeck?3:paired?2:broad&&!church?1:panes
    for(let r=1;r<=rows;r++)trim(enamel,m,sill+h*r/(rows+1),.095,w,.025,.036)
    box(plaster?tin:oak,m,sill+h+.064,.115,w+.216,.052,.19)
    trim(mult(frame,.62),m,sill+h+.033,.176,w+.158,.019,.091)
    if(toDeck){
     box(pine,m,sill+.16,.109,w-.067,.266,.064)
     box(tin,m+w*.38,sill+.869,.168,.126,.035,.047)
    }
   }
   box(plaster?tin:oak,m,sill-.067,.124,w+.26,.088,.29)
   if(!barn&&!church&&(front||s===500)&&!(j===1&&balcony)&&s<1300&&rnd()<.527)flower(m,sill-.194,.294,w+.088)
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
   stamp(.165,(eave+low)*.5,.075,eave-low,.17,.39)
   drain(b,point,trim,eave,low)
 }
 if(!balcony||lo>p[1]+1.85)return
 const len=width-.525,mid=width*.5,deck=2.45+foot
 if(deck<ground(mid)||deck>top(mid)-1.22)return
 stamp(mid,deck-.13,len,.36,1.31,.64)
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
 // Bearing points are the piers between the windows, including
 // the end walls. A fixed brace spacing cuts across the lights.
 for(let i=0;i<=n;i++){
   const u=i===0?.372:i===n?width-.372:i*step
   stamp(u,deck-.5,.173,.7,.41,.38)
   bar(pine,[u,deck-.82,.054],[u,deck-.121,1.01],.135,.121)
   box(pine,u,deck-.144,.585,.143,.177,1.295)
   trim(oak,u,deck-.706,.088,.186,.347,.147)
   trim(char,u,deck-.698,.169,.049,.048,.036)
 }
 if(!hotel){
   const space=Math.floor(len/1.53)
   for(let j=0;j<space;j++){
     if(owner>.62&&j%3===1)continue
     flower(.2625+len*(j+.5)/space,deck+.79,1.262,Math.min(1.46,len/space-.22))
   }
 }
}

