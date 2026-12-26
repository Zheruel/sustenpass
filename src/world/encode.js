// Opaque stone and timber only. Encode BC1 on a worker from the JPEG we
// already ship, including every mip, without a second set of downloads.
export function encode(p,n){
 const blocks=Math.max(1,n>>2),data=new Uint32Array(2*blocks*blocks)
 const stride=n*4
 let write=0
 for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
  let low=1e5,high=-1,a=0,b=0
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   const k=Math.min(n-1,y+j)*stride+4*Math.min(n-1,x+i)
   const l=p[k]*3+p[k+1]*6+p[k+2]
   if(l<low){low=l;a=k}
   if(l>high){high=l;b=k}
  }
  let color0=rgb565(p,b),color1=rgb565(p,a)
  if(color0<color1){const temp=color1;color1=color0;color0=temp}
  data[write++]=color0|(color1<<16)
  const r=(color0>>11)*255/31,g=((color0>>5)&63)*255/63,blue=(color0&31)*255/31
  const dr=(color1>>11)*255/31-r,dg=((color1>>5)&63)*255/63-g,db=(color1&31)*255/31-blue
  const scale=3/Math.max(1,dr*dr+dg*dg+db*db)
  let bits=0
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   const k=Math.min(n-1,y+j)*stride+4*Math.min(n-1,x+i)
   const t=((p[k]-r)*dr+(p[k+1]-g)*dg+(p[k+2]-blue)*db)*scale
   bits|=(t<.5?0:t<1.5?2:t<2.5?3:1)<<(8*j+2*i)
  }
  data[write++]=bits
 }
 return new Uint8Array(data.buffer)
}
function rgb565(p,k){
 return (Math.round(p[k]*31/255)<<11)|(Math.round(p[k+1]*63/255)<<5)|Math.round(p[k+2]*31/255)
}
