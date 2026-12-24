import {add,mult,obox} from './graphics.js'
import {beam,encode} from './joinery.js'

const ivory=[.856,.852,.803],putty=[.641,.627,.596],zinc=[.408,.426,.44]
const bronze=[.36,.259,.188],dark=[.131,.111,.094],slate=[.198,.209,.216]
const black=[.076,.071,.061],silver=[.586,.6,.594]

// In plan the second horizontal axis runs back into the building. In an
// elevation it runs outwards, towards the drip edges and shutter hinges.
export function plan(base,[x,z,a]){
 const c=Math.cos(a),s=Math.sin(a)
 const at=(u,y,v)=>[x+c*u+s*v,base+y,z+s*u-c*v]
 const local=([i,h,j])=>[c*(i-x)+s*(j-z),h-base,s*(i-x)-c*(j-z)]
 return {at,local,across:[c,0,s],inward:[s,0,-c]}
}

export function elevation(b,f,p,sec,shade,random,room){
 const w=sec[3],{at,across:axis,inward}=plan(p[1],sec),out=mult(inward,-1)
 const point=(u,y,v)=>at(u,y,-v)
 const solid=batch=>(col,u,y,t,s,h,d)=>obox(batch,point(u,y,t),mult(axis,s*.5),[0,h*.5,0],mult(out,d*.5),col)
 const box=solid(b),trim=solid(f)
 function panel(m,y,t,width,h,col,scale=1){
  const u=m-width*.5,v=m+width*.5
  b.quad(point(u,y,t),point(v,y,t),point(v,y+h,t),point(u,y+h,t),col,scale,1)
 }
 const shadeHere=shade.stamp(sec)
 function window(m,sill,width,h,type='room',panes=2,finish=ivory){
  const top=sill+h,mid=sill+.5*h,dining=type==='dining',door=type==='door'
  const stone=dining||type==='room'
  const lining=stone?(dining ? .191 : .21):.079
  const side=stone?putty:finish
  const reveal=dining ? .214 : .143
  shadeHere(m,mid,width+2*lining,h+.19,.152,.338)
  shadeHere(m,sill-.067,width+.26,.12,.315,.374)
  // Recessed glazing and a deep, square plaster return. The inner sash
  // is a second frame, behind the drip edge of the stone surround.
  if(room&&dining){
   room.open(sec,m,p[1]+sill,width,h,point,sill)
   for(const sign of [-1,1]){
    box(putty,m+sign*width*.5,mid,-.097,.088,h+.121,.327)
    box(putty,m,mid+sign*h*.5,-.097,width,.081,.327)
    trim(finish,m+sign*(width-.058)*.5,mid,-.173,.062,h,.053)
   }
  }else{
   box(black,m,mid,.05,width+.052,h+.046,.069)
   panel(m,sill,.094,width,h,encode(4,[.025+random()*.103,.087+random()*.138,.06]))
  }
  for(const sign of [-1,1]){
   box(side,m+sign*(width+lining)*.5,mid,reveal*.5,lining,h+.047,reveal)
   box(finish,m+sign*(width-.058)*.5,mid,.128,.063,h,.061)
   box(finish,m,mid+sign*(h-.061)*.5,.128,width,.063,.071)
   trim(mult(finish,.804),m+sign*(width-.168)*.5,mid,.114,.039,h-.096,.036)
  }
  box(side,m,top+.069,reveal*.5,width+2*lining,.166,reveal)
  box(mult(side,.862),m,sill-.085,reveal*.58,width+2*lining+.028,.175,reveal*1.164)
  trim(dining?zinc:slate,m,sill-.013,reveal+.027,width+.118,.027,.077)
  for(let j=1;j<panes;j++)
   box(finish,m+width*(j/panes-.5),mid,.137,dining ? .089 : .052,h,.066)
  if(dining||door){
   box(finish,m,top-.517,.136,width,.096,.083)
   trim(mult(finish,.76),m,top-.567,.154,width,.021,.049)
  }else{
   for(const v of [.34,.666])trim(finish,m,sill+h*v,.129,width,.033,.052)
  }
  if(door){
   box(bronze,m,sill+.161,.139,width-.08,.288,.079)
   for(const sign of [-1,1]){
    const u=m+.11*sign
    trim(zinc,u,sill+1.079,.226,.025,.5,.031)
    for(const dy of [-.203,.203])trim(zinc,u,sill+1.079+dy,.19,.022,.031,.087)
   }
  }
 }
 function pipe(m,bottom,top){
  const h=top-bottom
  shadeHere(m,bottom+h*.5,.08,h,.15,.4)
  box(zinc,m,bottom+h*.5,.113,.091,h,.108)
  trim(silver,m-.034,bottom+h*.5,.16,.019,h,.022)
  for(let y=bottom+.83;y<top;y+=2.21)trim(slate,m,y,.109,.114,.053,.141)
 }
 // On the old lodges a bay may have several pairs of white painted
 // casements, but only one sill and one pair of boarded shutters.
 function sash(m,sill,width,h,count=1,rows=4,shutters=false,tone=bronze,curtains=true){
  const mid=sill+h*.5,top=sill+h,leaf=width/count
  shadeHere(m,mid,width+.186,h+.203,.223,.521)
  shadeHere(m,sill-.067,width+.25,.153,.186,.374)
  box(dark,m,mid,.037,width+.166,h+.183,.09)
  panel(m,sill,.095,width,h,encode(4,[.025+random()*.103,.087+random()*.138,curtains?.06:1]))
  for(const sign of [-1,1]){
   const at=m+(width+.076)*.5*sign
   box(tone,at,mid,.082,.078,h+.129,.163)
   box(tone,m,mid+sign*(h+.068)*.5,.088,width+.202,.086,.173)
   trim(ivory,m,mid+sign*(h-.039)*.5,.131,width,.044,.039)
   if(shutters){
    const sw=Math.min(.525,.5*width),x=at+sign*(sw*.5+.064)
    shadeHere(x,mid,sw,h,.132,.52)
    box(dark,x,mid,.06,sw,h,.064)
    // The hinges face the street when the leaves are swung back.
    panel(x,sill,.105,sw,h,encode(7,mult(tone,.864+.31*random())))
    for(const sy of [-1,1]){
     const y=mid+h*.391*sy
     trim(mult(tone,.923),x,y,.126,sw,.081,.043)
     trim(black,x-sign*sw*.219,y,.158,sw*.716,.027,.014)
     trim(slate,at+.049*sign,y,.164,.031,.128,.03)
    }
   }
  }
  for(let i=0;i<count;i++){
   const x=m-width*.5+leaf*(i+.5)
   for(const sign of [-1,1]){
    box(ivory,x+sign*(leaf*.5-.028),mid,.124,.045,h,.073)
    if(leaf>.611)trim(putty,x+sign*leaf*.24,mid,.111,.019,h,.024)
   }
   if(leaf>.477)box(ivory,x,mid,.136,.041,h,.048)
   for(let j=1;j<rows;j++)trim(ivory,x,sill+h*j/rows,.115,leaf,.026,.032)
   if(i<count-1)box(dark,x+leaf*.5,mid,.099,.085,h+.047,.175)
  }
  trim(slate,m,sill-.026,.172,width+.28,.035,.137)
  trim(zinc,m,sill-.041,.243,width+.306,.046,.017)
 }
 function door(m,y,width,height,glazed=false,finish=bronze){
  const mid=y+height*.5,head=y+height
  shadeHere(m,mid,width+.18,height+.19,.326,.577)
  box(dark,m,mid,.042,width+.174,height+.22,.106)
  panel(m,y,.104,width,height,encode(7,finish))
  box(finish,m,head+.06,.117,width+.264,.132,.239)
  for(const s of [-1,1]){
   box(finish,m+s*(width*.5+.054),mid,.105,.118,height,.212)
   trim(mult(finish,.87),m,mid+s*(height*.5-.121),.119,width-.06,.131,.044)
   for(const h of [.181,height-.191])trim(black,m+s*width*.411,y+h,.15,width*.131,.046,.027)
  }
  if(glazed){
   const w=width*.748,h=height*.51
   panel(m,head-.216-h,.126,w,h,encode(4,[.044,.073+random()*.132,.94]))
   for(const s of [-1,1]){
    trim(finish,m+s*w*.5,head-.216-h*.5,.144,.054,h+.04,.068)
    trim(finish,m,head-.216-h*(.5+s*.5),.144,w,.055,.068)
   }
   trim(finish,m,head-.216-h*.5,.152,.036,h,.057)
   for(const fraction of [.33,.67])trim(finish,m,head-.216-h*fraction,.139,w,.034,.044)
  }
  trim(slate,m+width*.395,y+.962,.164,.073,.262,.064)
  trim(silver,m+width*.341,y+1.018,.205,.152,.025,.044)
  box(encode(16,putty),m,y-.201,.232,width+.297,.384,.532)
 }
 function head(m){
  const values=sec[5],t=Math.min(values.length-1,Math.max(0,(m-.05)/(w-.1)*(values.length-1)))
  return values[Math.floor(t)]*(1-t%1)+values[Math.ceil(t)]*(t%1)-p[1]
 }
 // Uprights on these log walls project past successive courses. Their
 // exposed, squared end grain is visible in the shadow of the gable.
 function post(m,low,top=head(m)-.111,w=.185,depth=.224,colour=dark){
  const h=top-low
  if(h<=0)return
  shadeHere(m,low+h*.5,w,h,depth+.111,.469)
  box(colour,m,low+h*.5,depth*.487,w,h,depth)
  trim(mult(colour,1.31),m-w*.394,low+h*.5,depth,.021,h,.012)
  for(let y=low+.139;y<top-.057;y+=.392)trim(mult(colour,1.21),m,y,depth*.885,w+.014,.16,.089)
 }
 function spout(m,low,high,t){
  const a=point(m,high-.48,.16),end=point(m,high-.06,t)
  const bar=(start,end)=>beam(b,start,end,.098,.098,encode(18,zinc))
  bar(a,end);bar(end,add(end,[0,.167,0]))
  pipe(m,low,high-.46)
 }
 return {window,box,trim,panel,pipe,w,point,sash,door,head,post,spout,stamp:shadeHere}
}
