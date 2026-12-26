self.onmessage=({data:{key,image}})=>{
 try{
  const mipmaps=[]
  let source=image
  for(let n=image.width;n>=1;n>>=1){
   const canvas=new OffscreenCanvas(n,n)
   const context=canvas.getContext('2d',{willReadFrequently:true})
   context.drawImage(source,0,0,n,n)
   mipmaps.push({width:n,height:n,data:encode(context.getImageData(0,0,n,n).data,n)})
   source=canvas
  }
  self.postMessage({key,mipmaps},mipmaps.map(m=>m.data.buffer))
 }catch{self.postMessage({key})}
 finally{image.close()}
}
