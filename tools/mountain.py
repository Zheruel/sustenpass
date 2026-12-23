"""Adaptive terrain TIN. One connected surface, cut into local meshes after triangulation."""
from land import *
import struct,time,triangle
from collections import defaultdict
SUN_Z=0.56 # south / west
SUN_Y=1.09 # height / west
def shadowMap():
 # Trace rays across the actual DEM. A column sweep also catches peaks kilometres away.
 src=rasterAlt
 z=src.shape[0]
 dst=np.empty(src.shape,np.uint8)
 h=src[:,0]
 for x in range(src.shape[1]):
  diff=round(x*SUN_Z)-round((x-1)*SUN_Z)
  prev=np.roll(h,-diff)-2*SUN_Y
  h=np.maximum(src[:,x],prev)
  if diff:h[-1]=src[-1,x]
  dst[:,x]=np.clip(224+(src[:,x]-prev)*48,0,255)
 cv.imwrite('raw/sun.png',cv.GaussianBlur(dst,(5,5),.72))
def albedo():
 # The image informs land cover. Lift baked shadows and soften the captured summer light.
 src=raster('c2')
 H,W=4000,5000
 out=cv.resize(src,(W,H),interpolation=cv.INTER_AREA).astype(np.float32)/255
 luma=out.mean(2)
 shadow=smooth(.4,.075,cv.GaussianBlur(luma,(0,0),3))
 out=out*(1.+shadow[...,None]*.37)+shadow[...,None]*.045
 out=np.clip(out*1.1,0.,1.)
 out=np.uint8(out*255)
 Image.fromarray(out).save(ROOT/'valley.jpg',quality=92,optimize=True)
 # Refresh the directional light, visibility and horizon together.
 import runpy
 runpy.run_path(str(Path(__file__).with_name("daylight.py")))
def points():
 rng=np.random.default_rng(7443)
 points=[]
 # The four boundaries of the 44 km bowl deliberately sit past atmospheric extinction.
 for step,lower,upper,extent in [
   (86,8200,50000,21800),(38,3650,8200,13400),(19,1450,3650,8500),
   (11,440,1450,6150),(6,108,440,5100),(3.45,31,108,4710),(1.85,7.15,31,4550)]:
  # chop off empty polar rows in fine grained grids
  z0=max(-extent,-upper-1500);z1=min(extent,upper+680)
  for z in np.arange(z0,z1,step*37):
   v=np.mgrid[-extent:extent:step,z:min(z+37*step,z1):step].reshape(2,-1).T
   p=v.astype(np.float64)+rng.uniform(-.375,.375,v.shape)*step
   d=tree.query(p,distance_upper_bound=upper+2,workers=4)[0]
   points.append(p[(d>=lower)&(d<upper)])
  print('spacing',step,'n',sum(map(len,points)),flush=True)
 for side in (-1,1):
  for offset in (-.12,.48,.78,1.35,2.1,3.54):
   idx=S[::1 if offset in (.48,.78,1.35) else 2]
   margin=profile[0][idx]+offset
   pts=at(idx,side*margin)
   d,i=tree.query(pts)
   points.append(pts[d>margin-.28])
 for k in (-1.9,0,1.9):points.append(at(S[::3],k))
 # A row just outside each bore and one just inside give a well-defined
 # boundary that can be removed underneath the stone portal.
 for a,b,tag in marks:
  if tag!='Tunnel':continue
  for s in (a-1,a,b,b+1):
   points.append(at(np.full(9,s),np.linspace(-4.42,4.42,9)+.0132))
 return np.concatenate(points)
def save():
 t=time.time()
 sun=cv.imread('raw/sun.png',0)
 pt=points()
 print('points',len(pt),time.time()-t)
 h,d,i,l=ground(pt,True)
 # fine banks, broad mountain normals
 shade=sample(sun,pt)/255
 shade[np.maximum(abs(pt[:,0])*.0001,abs((pt[:,1]-1000)/8000))>.997]=1
 shade=mix(shade,1.,smooth(7,3,d)*(1-profile[3][i]))
 xyz=np.column_stack((pt[:,0],h,pt[:,1]))
 tri=triangle.triangulate({'vertices':pt},'Q')['triangles'].copy()
 print('triangles',len(tri),time.time()-t)
 tri[:,[1,2]]=tri[:,[2,1]]
 tri=tri[np.max(np.ptp(pt[tri],axis=1),axis=1)<340]
 # Omit triangles that would otherwise form a curtain across a tunnel entrance.
 covered=(depthInRock[i]>=0)
 across=(covered[tri].any(1)&~covered[tri].all(1))
 bad=np.flatnonzero(across)
 kill=bad[np.min(d[tri[bad]],axis=1)<4.59]
 tri=np.delete(tri,kill,axis=0)
 np.savez('raw/terrain.npz',xyz=np.rint(xyz*40)*.025,tri=tri,dist=d.astype('f'))
 xyz[d>1600]=np.round(xyz[d>1600]*10)/10
 # Area weighted normal on the actual triangulation.
 norm=np.zeros((len(pt),3),np.float32)
 for first in range(0,len(tri),200000):
  ids=tri[first:first+200000]
  a,b,c=np.transpose(xyz[ids],(1,0,2))
  f=np.cross(b-a,c-a)
  for j in range(3):np.add.at(norm,ids[:,j],f)
 norm/=np.linalg.norm(norm,axis=1)[:,None].clip(.00001)
 # Pack 10 bytes per vertex, 6 per face, with 1 cm vertical resolution relative to tile base.
 # Tiles far from the road are larger. All share exactly the same boundary vertices.
 size=np.select([d<210,d<2300,d<7000],[256,768,2048],4096).astype(int)
 size=size[tri].min(1)
 bucket=(np.floor((pt[tri[:,0],0]+24576)/size).astype(int)*256+np.floor((pt[tri[:,0],1]+24576)/size).astype(int))+size*65536
 order=np.argsort(bucket)
 labels,counts=np.unique(bucket,return_counts=True)
 offset=0
 temp=0;files=[];chunks=[]
 for label,n in zip(labels,counts):
  ids=order[offset:offset+n];offset+=n
  vertices,local=np.unique(tri[ids],return_inverse=True)
  nv=len(vertices)
  # Local quantization uses a common world lattice to avoid cracks. Coarse blocks use 10 cm steps.
  p=xyz[vertices]
  step=.025 if (np.ptp(p,axis=0)<1600).all() else .10
  origin=np.floor(p.min(0)/4)*4
  pos=np.rint((p-origin)/step).astype('<u2')
  assert nv<65536 and np.max(abs(p-pos.astype(float)*step-origin))<.101, (nv,np.ptp(p,axis=0),step)
  names=np.zeros((nv,10),np.uint8)
  names[:,:6]=pos.view(np.uint8)
  names[:,6:8]=(np.clip(norm[vertices][:,::2]*127+127.5,0,255)).astype('u1')
  names[:,8]=np.rint(shade[vertices]*255)
  names[:,9]=np.clip((d[vertices]-profile[0][i[vertices]])*14+16,0,255)
  names[covered[vertices],9]=255
  chunk=struct.pack('<IIIffff',int(nv),int(n),int(label//65536),*origin,step)+names.tobytes()+np.ravel(local).astype('<u2').tobytes()
  if temp+len(chunk)>22000000:
   files.append(b''.join(chunks));chunks=[];temp=0
  temp+=len(chunk)
  chunks.append(chunk)
 files.append(b''.join(chunks))
 print(len(labels),'tiles',sum(len(f) for f in files)/1.e6,'MB',len(files),'files',time.time()-t)
 for j,f in enumerate(files):(ROOT/f'land{j}.bin').write_bytes(f)
 (ROOT/'land.json').write_text(json.dumps({'files':len(files),'tiles':len(labels),'faces':len(tri)}))
if __name__=='__main__':
 import sys
 if not Path('raw/sun.png').exists() or '--sun' in sys.argv:shadowMap()
 if not Path('public/data/relief.jpg').exists() or '--sun' in sys.argv:albedo()
 if '--light-only' not in sys.argv:save()

