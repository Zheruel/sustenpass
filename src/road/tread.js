import * as T from 'three'

/** Adds the four road layers of public/art/tread.jpg (tools/tread.py) to the
 * end of the soil array, which the pavement already samples: no new texture
 * unit. The atlas has a column per layer and a row per channel: brightness,
 * height, slope u, slope v. */
export function treadLayers(stage){
 const old=stage.u.soil.value,{width:n,depth,data:was}=old.image,atlas=stage.u.tread.value
 const data=new Uint8Array(n*n*4*(depth+4));data.set(was)
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n
 const c=canvas.getContext('2d',{willReadFrequently:true}),tile=atlas.image.width/4
 for(let channel=0;channel<4;channel++)for(let layer=0;layer<4;layer++){
  c.drawImage(atlas.image,layer*tile,channel*tile,tile,tile,0,0,n,n)
  const px=c.getImageData(0,0,n,n).data
  for(let i=0,o=(depth+layer)*n*n*4+channel;i<px.length;i+=4)data[o+i]=px[i]
 }
 const t=new T.DataArrayTexture(data,n,n,depth+4);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=old.anisotropy;t.needsUpdate=true
 old.dispose();stage.u.soil.value=t;stage.renderer.initTexture(t)
 atlas.dispose();delete stage.u.tread
}
