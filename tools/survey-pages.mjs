import sharp from 'sharp'

// Pair colour and laser relief in one JPEG. Each projection has an 8-pixel
// border from the adjacent page to keep bilinear footprints continuous.
export async function makePages(){
 const source=await Promise.all(['valley','slopes'].map(async name=>{
  const {data,info:{width,height}}=await sharp('public/data/'+name+'.jpg')
    .extend({top:8,bottom:8,left:8,right:8,extendWith:'copy'}).raw().toBuffer({resolveWithObject:true})
  return {data,width,height}
 }))
 return async id=>{
  const raw={width:816,height:1184,channels:3},page=Buffer.alloc(raw.width*raw.height*3)
  for(const [i,{data,width,height}] of source.entries()){
   const w=(width-16)/10,h=(height-16)/10
   if(w!==(i?640:800)||h!==(i?512:640))throw Error('Survey dimensions changed')
   const offset=(Math.floor(id/10)*h*width+id%10*w)*3
   for(let y=0;y<h+16;y++){
    const start=offset+y*width*3
    data.copy(page,((i?656:0)+y)*raw.width*3,start,start+(w+16)*3)
   }
  }
  return sharp(page,{raw}).jpeg({quality:70,chromaSubsampling:'4:4:4'}).toBuffer()
 }
}
