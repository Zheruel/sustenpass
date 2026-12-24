// The single-lane access across the Steinwasser. Local coordinates in
// metres, X east and Z south. Keep the deck and riverbed separate. A wheel
// in the water must still see the stream when the span is above the car.
export class DairyBridge {
 constructor(){
  const dx=-15.2,dz=30
  this.x=2568;this.z=35
  this.length=Math.hypot(dx,dz)
  this.c=dx/this.length;this.sn=dz/this.length
  this.half=1.644
  // Chainage, crown and edge heights above 1865 m. The outer two
  // intervals roll from a convex deck to the camber on the two banks.
  this.sections=[
   [-3.6,.674,.643,.669],[-2.15,.795,.795,.758],[-.65,.892,.886,.817],
   [1.32,.964,.943,.934],[3.73,.956,.933,.933],[5.3,.921,.898,.898],
   [30.59,.204,.181,.181],[32.31,.172,.149,.149],[33.83,.141,.118,.126],
   [34.94,.104,.081,.099],[36.47,-.021,-.043,-.043]
  ]
  this.start=this.sections[0][0];this.end=this.sections.at(-1)[0]
 }
 point(s,l=0,above=0){
  return [this.x+s*this.c-l*this.sn,this.level(s,l)+above,this.z+s*this.sn+l*this.c]
 }
 level(s,l=0){
  let j=1
  const lines=this.sections
  while(j<lines.length-1&&lines[j][0]<s)j++
  const a=lines[j-1],b=lines[j],u=(s-a[0])/(b[0]-a[0])
  const v=Math.abs(l)/this.half,k=l<0?2:3
  // The mesh shares this diagonal. Bilinear interpolation would leave the
  // tyres a few millimetres off the concrete at the changing crossfall.
  const y=u>v?a[1]*(1-u)+b[1]*(u-v)+b[k]*v:a[1]*(1-v)+a[k]*(v-u)+b[k]*u
  return 1865+y
 }
 height(x,z,y=Infinity){
  if(x<2549||x>2572||z<30||z>69)return -1e4
  const dx=x-this.x,dz=z-this.z,l=dz*this.c-dx*this.sn
  if(Math.abs(l)>this.half)return -1e4
  const s=dx*this.c+dz*this.sn
  if(s<this.start||s>this.end)return -1e4
  const top=this.level(s,l)
  return y>=top-.61?top:-1e4
 }
 rails(mark){
  const n=176,start=1.756,end=33.116
  for(const sign of [-1,1])for(let i=0;i<=n;i++){
   const [x,y,z]=this.point(start+(end-start)*i/n,sign*1.52)
   mark(x,z,y,.109)
  }
 }
}
