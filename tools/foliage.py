"""Project the CC0 Poly Haven plants into crossed depth slices, with separate crowns for the horizon."""
import os,ctypes as ct,subprocess
from pathlib import Path
import numpy as np,json
from functools import lru_cache
import cv2 as cv
from PIL import Image,ImageDraw
D=Path('public/art')
src=Path('raw/poly')
subprocess.run(['clang++','-O3','-std=c++17','-dynamiclib','tools/bake.cpp','-o','raw/bake.dylib'],check=True)
lib=ct.CDLL(str(Path.cwd()/'raw/bake.dylib'))
draw=lib.drawPlant
draw.restype=None
draw.argtypes=[ct.c_int]+[ct.c_void_p]*5+[ct.c_int]*5+[ct.c_void_p]*2+[ct.c_float]*7
def ptr(a):return a.ctypes.data_as(ct.c_void_p)
@lru_cache(maxsize=7)
def source(k):
 return json.loads((src/(k+'.gltf')).read_text()),json.loads((src/(k+'.assets')).read_text()),np.memmap(src/(k+'.bin'),dtype='uint8',mode='r')
def attrib(g,data,i):
 acc=g['accessors'][i];v=g['bufferViews'][acc['bufferView']]
 dtype={5121:'uint8',5123:'uint16',5125:'uint32',5126:'float32'}[acc['componentType']]
 stride={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[acc['type']]
 return np.frombuffer(data,dtype=dtype,offset=v.get('byteOffset',0)+acc.get('byteOffset',0),count=acc['count']*stride).reshape(-1,stride)
def texName(k,m):
 if k=='fir_tree_01':return ['bark_diff','trunk_a_diff','twig_diff','bark_diff','trunk_b_diff','trunk_c_diff'][m]
 if k=='fir_sapling':return ['branches_diff','twigs_diff'][m]
 if k=='tree_small_02':return ['branch_diff','leaves_diff','Diffuse'][m]
 return 'Diffuse'
@lru_cache(maxsize=8)
def img(k,m):
 g,paths,_=source(k)
 name=texName(k,m)
 rgba=np.array(Image.open(paths[name]).convert('RGBA'))
 alpha=name.replace('_diff','_alpha') if name.endswith('_diff') else 'Alpha'
 if alpha in paths:rgba[:,:,3]=np.asarray(Image.open(paths[alpha]).convert('L'))
 return np.ascontiguousarray(rgba)
def plant(k,j,w,h,ang=0,layers=1,scale=2,part="whole"):
 dest=Path('raw')/f'{k}_{j}_{w}_{h}_{ang}_{layers}_{part}_c.npz' if part!='whole' else Path('raw')/f'{k}_{j}_{w}_{h}_{ang}_{layers}_b.npz'
 if dest.exists():return np.load(dest)['slices']
 print('bake',dest,flush=True)
 g,paths,data=source(k)
 mesh=g['meshes'][j]
 rmin=[];rmax=[]
 for p in mesh['primitives']:
  b=g['accessors'][p['attributes']['POSITION']]
  rmin.append(b['min']);rmax.append(b['max'])
 mins=np.min(rmin,0);mxs=np.max(rmax,0)
 center=(mins+mxs)/2.
 if k in ('fir_tree_01','fir_sapling') or part!='whole':center=np.zeros(3)
 radius=np.max(np.abs(np.stack([mins-center,mxs-center])[:,::2]))*1.07
 y0=mins[1];y1=mxs[1]*1.008
 W=w*scale;H=h*scale
 image=np.zeros((layers,H,W,4),np.uint8)
 depth=np.full((layers,H,W),-10.,np.float32)
 for p in mesh['primitives']:
  id=p['material']
  is_trunk='trunk' in g['materials'][id]['name']
  if part=='canopy' and is_trunk:continue
  if part=='base' and not is_trunk:continue
  index=attrib(g,data,p['indices']).astype(np.uint32,copy=False)
  xyz=attrib(g,data,p['attributes']['POSITION'])
  normal=attrib(g,data,p['attributes']['NORMAL'])
  mat=g['materials'][id]['pbrMetallicRoughness']['baseColorTexture']
  texcoord='TEXCOORD_'+str(mat.get('texCoord',0))
  uv=attrib(g,data,p['attributes'][texcoord]) if texcoord in p['attributes'] else np.ascontiguousarray(xyz[:,0:2]*np.float32(.25))
  tr=mat.get('extensions',{}).get('KHR_texture_transform')
  if tr:uv=np.ascontiguousarray(uv*np.float32(tr['scale'])+np.float32(tr['offset']))
  color=img(k,id)
  draw(index.size,ptr(index),ptr(xyz),ptr(normal),ptr(uv),ptr(color),color.shape[1],color.shape[0],W,H,layers,ptr(image),ptr(depth),np.cos(ang),np.sin(ang),center[0],center[2],radius,y0,y1)
 result=[]
 for im in image:
  sm=cv.resize(im,(w,h),interpolation=cv.INTER_AREA).astype(np.float32)
  sm[:,:,:3]*=255/np.maximum(sm[:,:,3:4],1)
  sm[:,:,3]=np.clip(sm[:,:,3]*1.15,0,255)
  result.append(np.uint8(np.clip(sm,0,255)))
 out=np.stack(result)
 np.savez_compressed(dest,slices=out)
 return out
def bleed(sm):
 # Expand color through transparent edges, keeping correct far mip colors.
 mask=sm[:,:,3]>14
 rgb=sm[:,:,:3].copy()
 for i in [3,5,11,23,47]:
  blur=cv.blur(rgb,(i,i))
  alpha=cv.blur(np.uint8(mask)*255,(i,i))
  d=np.minimum(255,blur.astype(np.float32)*255/np.maximum(1,alpha[:,:,None]))
  rgb[~mask]=d[~mask]
  mask=mask|(alpha>2)
 sm[:,:,:3]=rgb
 return sm
def merge(layers):
 image=np.zeros_like(layers[0],dtype=np.float32)
 for layer in layers:
  rgb=layer[:,:,:3]
  alpha=layer[:,:,3:4].astype(np.float32)/255
  image[:,:,:3]=image[:,:,:3]*(1-alpha)+rgb*alpha
  image[:,:,3:4]=image[:,:,3:4]*(1-alpha)+255*alpha
 image[:,:,:3]*=255/np.maximum(1,image[:,:,3:4])
 return np.clip(image,0,255).astype('uint8')
def save(data,name,quality=90):
 Image.fromarray(bleed(data)).save(D/(name+'.webp'),quality=quality,method=5,exact=True)
def forest():
 trees=[('fir_tree_01',0),('fir_tree_01',1),('fir_tree_01',2),('fir_sapling',0),('tree_small_02',0),('shrub_03',0)]
 atlas=np.zeros((6*768,2*3*448,4),np.uint8)
 impostors=np.zeros((768,6*448,4),np.uint8)
 for i,(k,j) in enumerate(trees):
  for axis in range(2):
   part='canopy' if i in (0,1,2,4) else 'whole'
   sections=plant(k,j,448,768,round(np.pi*.5*axis,4),3,3,part)
   if i in (0,1,2,4):
    # Interleave crown whorls to give the firs the denser alpine growth habit.
    for layer in range(3):
     sources=[sections[layer]]
     if i==4:
      variants=[(.79,.88,57,0),(.71,.81,97,-19)]
     else:
      variants=[(.79,1.08,131,0),(.74,1.02,191,0),(.54,.91,315,2)] if i==0 else [(.87,.86,86,0)] if i==1 else [(.81,.98,111,0)]
     for m,(sy,sx,dy,dx) in enumerate(variants):
      source=sections[layer] if i!=2 else plant('fir_tree_01',1,448,768,round(np.pi*.5*axis,4),3,3,'canopy')[layer]
      M=cv.getRotationMatrix2D((224,0),0,1.);M[0,0]=sx*(-1 if m%2==0 else 1);M[1,1]=sy;M[0,2]=224*(1-M[0,0])+dx;M[1,2]=dy
      extra=cv.warpAffine(source,M,(448,768))
      extra[:,:,:3]=(extra[:,:,:3]*.87).astype(np.uint8)
      extra[522 if i==4 else 604:]=0
      sources.insert(0,extra)
     sections[layer]=merge(sources)
   atlas[768*i:768*(i+1),axis*1344:(axis+1)*1344]=np.concatenate(sections,axis=1)
   if not axis:
    # Full distant tree. The six near layers instead meet a true 3D trunk.
    trunk=plant(k,j,448,768,0.,1,3,'base') if part=='canopy' else []
    impostors[:,i*448:(i+1)*448]=merge([*trunk,*sections])
 p=Image.fromarray(impostors)
 test=Image.new('RGB',p.size,(150,163,167))
 test.paste(p,mask=p.getchannel('A'));test.resize((1400,400)).save('reports/trees.jpg',quality=93)
 save(atlas,'crown',91);save(impostors,'forest',88)
def herb():
 plants=[('grass_medium_01',i)for i in [0,1,2,3,7,9]]+[('shrub_03',1),('flower_heliophila',1)]
 grass=np.concatenate([plant(k,j,384,384,.74,1,4)[0]for k,j in plants],axis=1)
 p=Image.fromarray(grass)
 test=Image.new('RGB',p.size,(150,163,167));test.paste(p,mask=p.getchannel('A'));test.resize((1500,190)).save('reports/herb.jpg',quality=93)
 save(grass,'herbs',92)
if __name__=='__main__':herb();forest()

