"""Shared point queries into the quantized terrain mesh and virtual texture."""
from land import *
import subprocess,ctypes
from functools import lru_cache
@lru_cache(maxsize=1)
def grid():
 p=Path('raw/ground.dylib')
 if not p.exists() or p.stat().st_mtime<Path('tools/ground.cpp').stat().st_mtime:
  subprocess.run(['clang++','-std=c++17','-O3','-fPIC','-shared','tools/ground.cpp','-o',str(p)],check=True)
 data=np.load('raw/terrain.npz')
 v=np.ascontiguousarray(data['xyz'],np.float64)
 faces=np.ascontiguousarray(data['tri'],np.int32)
 lib=ctypes.CDLL(str(p.resolve()))
 args=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_int]
 lib.grid_init.argtypes=args;lib.grid_init.restype=None
 lib.grid_init(v.ctypes.data,faces.ctypes.data,len(faces))
 lib.sample_ground.argtypes=args;lib.sample_ground.restype=None
 return lib,v,faces
def sample_mesh(pts):
 lib=grid()[0]
 pts=np.ascontiguousarray(pts,np.float64)
 out=np.empty((len(pts),4),'f')
 lib.sample_ground(pts.ctypes.data,out.ctypes.data,len(pts))
 return out
@lru_cache(maxsize=1)
def detail_mask():return np.load('raw/details.npy',mmap_mode='r')
def details(pts):
 xy=np.floor(pts/64).astype('int32')
 mask=detail_mask()
 valid=(abs(xy[:,0])<80)&(abs(xy[:,1])<32)
 out=np.zeros((len(pts),3),np.uint8)
 xy=xy[valid]
 slots=mask[xy[:,1]+32,xy[:,0]+80]
 px=(pts[valid]*2-xy*128).astype('int32')+8+slots[:,:2].astype(int)*144
 vals=mask[px[:,1],px[:,0]]
 vals[slots[:,2]==0]=0
 out[valid]=vals
 return out
def rapids():
 stream=np.load('raw/rapids.npy')
 start=stream[:,:2];end=stream[:,2:4]
 source=sample_mesh(start)
 tail=sample_mesh(end)
 f=source[:,0];h=tail[:,0]
 drift=np.linalg.norm(start-end,axis=1)
 ok=(f>0)&(h>0)&((f-h)>.27)&((f-h)<drift*4.)
 verts=np.column_stack([start[:,0],f,start[:,1],end[:,0],h,end[:,1],stream[:,4:]])
 (ROOT/'rapids.json').write_text(json.dumps(np.round(verts[ok],3).tolist(),separators=(',',':')))
 print('rapids',ok.sum(),'max fall',np.max((f-h)[ok]))
if __name__=='__main__':rapids()

