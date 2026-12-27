import * as T from 'three'
import {shader,vec,rand} from './graphics.js'

import {fitApproaches} from './world/approaches.js'
import {Streams,underpass} from './world/streambed.js'
import {Ground} from './world/ground.js'
import {terrainShader,reflectedLand} from './world/land.js'
import {tones} from './world/tone.js'
import {meadow} from './world/meadow.js'
import {refineRidge} from './world/ridges.js'
import {visibility} from './world/visibility.js'
import {surveyPages} from './world/pages.js'
import {terrainStream} from './world/terrain-stream.js'
import {Ortho} from './world/ortho.js'
import {grimeCount,grimeLayers} from './road/grime.js'

/** Keep the surface scans and local relief in one texture unit. */
function soils(stage,geology){
 const n=1024,names=['leafy','needles','earth','gravelN','earthN','asphalt',null,'dry','gravel','stony','strata','talus','outcrops'],layers=names.length+2+grimeCount,data=new Uint8Array(n*n*4*layers),canvas=document.createElement('canvas');canvas.width=canvas.height=n
 const c=canvas.getContext('2d',{willReadFrequently:true})
 const pixels=k=>{c.drawImage(stage.u[k].value.image,0,0,n,n);return c.getImageData(0,0,n,n).data}
 names.forEach((k,i)=>{if(k)data.set(pixels(k),i*n*n*4)})
 // Heights go into the fourth channel: stones stick out of what covers them.
 const high=pixels('soilH');for(const [k,j] of [[7,0],[8,1],[9,2]])for(let i=0,o=k*n*n*4;i<n*n*4;i+=4)data[o+i+3]=high[i+j]
 // Value noise, 128 cells across, smooth between them.
 const cells=128,v=new Float32Array(cells*cells),r=rand(4711);for(let i=0;i<v.length;i++)v[i]=r()
 for(let y=0,o=6*n*n*4;y<n;y++)for(let x=0;x<n;x++,o+=4){
  const u=x*cells/n,w=y*cells/n,i=u|0,j=w|0;let f=u-i,g=w-j;f=f*f*(3-2*f);g=g*g*(3-2*g)
  const a=v[j*cells+i],b=v[j*cells+(i+1)%cells],c=v[(j+1)%cells*cells+i],d=v[(j+1)%cells*cells+(i+1)%cells];data[o]=255*((a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g);data[o+3]=255
 }
 stage.world.aprons.pack(data,6*n*n*4)
 // The two layers of the geology of the whole map: 13 and 14.
 data.set(new Uint8Array(geology),names.length*n*n*4)
 grimeLayers(data,(names.length+2)*n*n*4,stage)
 const t=new T.DataArrayTexture(data,n,n,layers);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
 stage.renderer.initTexture(t);stage.u.soil={value:t}
}
export function mountains(stage,data){
 const world=stage.world=new Ground(stage.road),near=[]
 // Kept for the planting: water flow and snow by place, see tools/geology.mjs.
 stage.geology=new Uint8Array(data.geology)
 soils(stage,data.geology);delete data.geology
 surveyPages(stage)
 stage.ortho=new Ortho(stage)
 for(const k in data)if(k.startsWith('survey')){stage.ortho.add(data[k]);delete data[k]}
 // High resolution tiles are fetched along the road, in either direction.
 meadow.prepare(stage)
 const material=shader(tones(stage),terrainShader,undefined,{side:T.FrontSide})
 const reflection=shader(tones(stage),reflectedLand,undefined,{side:T.FrontSide})
 const group=new T.Group(),tiles=[]
 stage.ridgeVertices=0
 const levels=new DataView(data.levels)
 const mids=data.mids&&new DataView(data.mids),stream=mids?null:terrainStream(stage),pairs=[],nearby=[]
 let secondaryOffset=0,midOffset=0
 stage.scene.add(group)
 const streams=world.streams=new Streams(data.streams)
 delete data.streams
 for(const key of ['land0','land1']){
  const buf=data[key],view=new DataView(buf),bytes=new Uint8Array(buf)
  let offset=0
  while(offset<buf.byteLength){
    const count=view.getUint32(offset,true),triangles=view.getUint32(offset+4,true)
    const size=view.getUint32(offset+8,true)
    const x=view.getFloat32(offset+12,true),y=view.getFloat32(offset+16,true),z=view.getFloat32(offset+20,true),step=view.getFloat32(offset+24,true)
    offset+=28
    const a=new Float32Array(count*3),n=new Int8Array(count*3),c=new Uint8Array(count*3)
    const bays=new Float32Array(count*2),local={}
    const src=new Uint16Array(buf,offset,count*5)
    for(let i=0,k=0,b=offset,j=0;i<count;i++,k+=5,j+=3,b+=10){
      a[j]=x+src[k]*step;a[j+1]=y+src[k+1]*step;a[j+2]=z+src[k+2]*step
      const u=bytes[b+6]-127,v=bytes[b+7]-127
      n[j]=u;n[j+1]=Math.round(Math.sqrt(Math.max(0,127*127-u*u-v*v)));n[j+2]=v
      if(size<=768)c[j]=Math.round(255*streams.cover(a[j],a[j+2]))
      c[j+1]=bytes[b+9]
      const summit=a[j]>3910&&a[j]<4145&&a[j+2]>91&&a[j+2]<250
      const hotel=a[j]>2480&&a[j]<2610&&a[j+2]>-70&&a[j+2]<41
      if(summit||hotel){
        const road=stage.road,origin=summit?15900:10930
        let min=1500,guess=origin
        for(let l=origin;l<origin+180;l+=8){
          const d=(a[j]-road.val(l,0))**2+(a[j+2]-road.val(l,2))**2
          if(d<min){min=d;guess=l}
        }
        road.locate(a[j],a[j+2],guess,local)
        if(min<900&&local.s>origin&&local.s<origin+173){
          bays[2*i]=local.s-origin
          bays[2*i+1]=local.lateral
        }
      }
    }
    underpass(stage.road,x,z,size,a,c)
    offset+=10*count
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(a,3))
    g.setAttribute('uv',new T.BufferAttribute(bays,2))
    g.setAttribute('normal',new T.BufferAttribute(n,3,true))
    g.setAttribute('color',new T.BufferAttribute(c,3,true))
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf,offset,triangles*3),1))
    fitApproaches(stage.road,x,z,size,a,bays,n,g.index.array)
    offset+=triangles*6
    if(size>=2048)stage.ridgeVertices+=refineRidge(g)
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    g.computeBoundingBox()
    const tile={full:m,box:g.boundingBox.clone().expandByScalar(2)}
    tiles.push(tile)
    m.userData.land=true;world.add(m,x,z,size)
    if(size<2000)near.push(m)
    // Share attributes between both meshes. Keep the primary survey intact.
    const coarse=new T.BufferGeometry()
    for(const name in g.attributes)coarse.setAttribute(name,g.attributes[name])
    const faces=levels.getUint32(secondaryOffset,true)
    coarse.setIndex(new T.BufferAttribute(new Uint16Array(data.levels,secondaryOffset+8,faces*3),1))
    const error=levels.getFloat32(secondaryOffset+4,true)
    secondaryOffset+=8+faces*6
    coarse.boundingSphere=g.boundingSphere
    const proxy=new T.Mesh(coarse,reflection)
    proxy.userData.land=true;proxy.layers.set(2);proxy.renderOrder=8
    group.add(proxy)
    if(size===256)m.layers.enable(1)
    if(size<2000){
      // From some hundred metres on, a third of the triangles say the same.
      const far=new T.BufferGeometry()
      for(const name in g.attributes)far.setAttribute(name,g.attributes[name])
      if(mids){
       const k=mids.getUint32(midOffset,true)*3
       far.setIndex(new T.BufferAttribute(new Uint16Array(data.mids,midOffset+4,k),1));midOffset+=4+k*2
      }else stream.add(x,far)
      far.boundingSphere=g.boundingSphere
      // Layer 3 is visible in the rear-view mirror. Leave this mesh on
      // layer 0 so it never renders over its own reflection proxy.
      const f=new T.Mesh(mids?far:coarse,material);f.userData.land=true;f.userData.landProxy=true;f.renderOrder=8;f.visible=false;group.add(f)
      tile.lod=f
      pairs.push({full:m,mid:f,far,coarse,box:tile.box,range:size===256?185:465,error})
      if(size===256){
        if(!g.boundingBox)g.computeBoundingBox()
        nearby.push([proxy,coarse,far,g,g.boundingBox])
      }
    }
    // After trees and grass: what they hide costs nothing.
    m.renderOrder=8
    group.add(m)
  }
  delete data[key]
 }
 group.updateMatrixWorld(true)
 stage.banks_?.survey(tiles.map(t=>t.full.geometry))
 world.obstacles(data)
 stage.cullLand=visibility(stage,tiles)
 ;(stage.alive||=[]).push((dt,c)=>{
  world.prepare(c.x,c.z)
  stream?.stream(c)
  const eye=stage.eye
  // The actual distance to the box keeps detailed ground under the car
  // without drawing a full tile through the mountainside across the gorge.
  const pixels=stage.optics.main.height*stage.camera.projectionMatrix.elements[5]*.5
  for(const tile of pairs){
    const {full,mid,far,coarse,box,range,error}=tile
    const distance=box.distanceToPoint(eye)
    const threshold=range*(stage.thrift?.76:1)*Math.max(.78,Math.min(1.7,pixels/1150))
    full.visible=!(mid.visible=distance>threshold*(mid.visible?.92:1))
    if(!mid.visible)continue
    // levels.bin carries the simplifier's error in metres. Only use the
    // proxy where that error projects to about a pixel, with hysteresis.
    const limit=stage.thrift?2.4:1.55
    mid.geometry=!far.index||distance>720&&error*pixels<distance*limit*(mid.geometry===coarse?1.18:1)?coarse:far
  }
  // The lowest level can bridge the cut between a pavement and its
  // uphill terrace, burying the garages in the rear-view mirror.
  for(const [proxy,coarse,far,full,{min,max}] of nearby){
    const dx=Math.max(0,min.x-c.x,c.x-max.x),dz=Math.max(0,min.z-c.z,c.z-max.z)
    const d2=dx*dx+dz*dz
    proxy.geometry=d2<39*39?full:d2<126*126&&far.index?far:coarse
  }
 })
 meadow.build(stage,near)
 group.matrixAutoUpdate=false
 return group
}

