import {store} from './store.js'

// What a drive leaves beside the road, from one visit to the next: the grass
// that was rolled flat, the rails that were bent and what was knocked over.
// Rubber on the road is kept by fx/skids.js.
const MOST=1600,STEP=.8,NEAR=104,FAR=124,GRASS='grass',BROKEN='broken'
const WHEELS=[[1.3,-.78],[1.3,.78],[-1.2,-.78],[-1.2,.78]]
export class Traces{
 constructor(game){
  this.game=game;const {stage,c}=game
  game.lasting=true
  // Every place where the car stood on the grass: x, z and which way it
  // looked. shown: pressed into the map the grass reads around the camera.
  this.list=[];this.shown=new Uint8Array(MOST);this.head=0;this.last=null;this.look=0;this.dirty=false
  this.read();const old=store.get(BROKEN);if(old&&c.field)try{c.edges.unpack(old,c.field);c.edges.older()}catch{c.edges.mend()}
  if(stage.meadow)stage.meadow.trail=c=>this.update(c)
  globalThis.addEventListener?.('pagehide',()=>this.save())
  globalThis.document?.addEventListener('visibilitychange',()=>{if(document.hidden)this.save()})
 }
 read(){
  const a=store.get(GRASS,[]);if(!Array.isArray(a))return
  // Whole numbers, each as the difference from the one before.
  let x=0,z=0;for(let i=0;i+2<a.length&&this.list.length<MOST;i+=3){x+=a[i];z+=a[i+1];this.list.push([x/20,z/20,a[i+2]/40])}
  if(!this.list.flat().every(Number.isFinite))this.list=[]
  this.head=this.list.length%MOST
 }
 save(){
  if(!this.game.lasting)return
  store.set(BROKEN,this.game.c.edges.pack())
  if(!this.dirty)return
  this.dirty=false;const out=[],n=this.list.length;let x=0,z=0
  for(let k=0;k<n;k++){const [a,b,yaw]=this.list[(this.head+k)%n],X=Math.round(a*20),Z=Math.round(b*20);out.push(X-x,Z-z,Math.round(Math.atan2(Math.sin(yaw),Math.cos(yaw))*40));x=X;z=Z}
  store.set(GRASS,out)
 }
 clear(){this.list=[];this.shown.fill(0);this.head=0;this.last=null;this.dirty=true;this.game.c.edges.mend();this.game.stage.fauna?.forget();this.save()}
 update(c){
  if(!this.game.lasting)return
  const {list,shown}=this,l=this.last
  if(c.away&&!c.playback&&!(c.hop>.05)&&(!l||Math.hypot(c.x-l[0],c.z-l[1])>STEP)){
   this.last=[c.x,c.z];const i=list.length<MOST?list.length:this.head;list[i]=[c.x,c.z,c.yaw];shown[i]=1;this.head=(i+1)%MOST;this.dirty=true
  }
  if(!list.length)return
  // Grass that comes into sight again is laid down again, a little each frame.
  const {camera,world}=this.game.stage,{x,z}=this.game.stage.eye,n=Math.min(260,list.length);let left=5
  for(let k=0;k<n&&left;k++){
   const i=this.look=(this.look+1)%list.length,[a,b,yaw]=list[i],d=Math.max(Math.abs(a-x),Math.abs(b-z))
   if(d>FAR)shown[i]=0
   else if(d<NEAR&&!shown[i]){
    shown[i]=1;left--;const cs=Math.cos(yaw),sn=Math.sin(yaw)
    for(const [f,r] of WHEELS)world.press(a+cs*f-sn*r,b+sn*f+cs*r,yaw,.2,.55)
   }
  }
 }
}
