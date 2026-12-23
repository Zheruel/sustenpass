"""Aerial photo (0.5 m) and bare-ground heights (0.5 m) of every square
kilometre near the road, straight from swisstopo. Run in b/ with its .venv.
OUT is the folder for the raw tiles."""
import os,sys;sys.path.insert(0,'tools')
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
from tiles import *
import numpy as np,rasterio
from scipy.spatial import cKDTree
out=Path(os.environ['OUT']);road=np.load('raw/road.npy')[::20,[0,2]];tree=cKDTree(road)
R=float(os.environ.get('REACH','900'))
keys=[]
for E in range(2661,2684):
 for N in range(1167,1184):
  x0=(E-2673)*1000;z1=(1176-N)*1000;g=np.stack(np.meshgrid(x0+np.arange(25,1000,50),z1-np.arange(25,1000,50)),-1).reshape(-1,2)
  if tree.query(g)[0].min()<R:keys.append((E,N))
print(len(keys),'km2')
E0,E1=min(k[0]for k in keys),max(k[0]for k in keys)+1;N0,N1=min(k[1]for k in keys),max(k[1]for k in keys)+1
ic=index('c',E0,N0,E1,N1);ia=index('a',E0,N0,E1,N1)
def one(k):
 n=f'{k[0]}-{k[1]}'
 for idx,tag,res,to in ((ic,'_0.1_','o05',np.uint8),(ia,'_0.5_','a05',np.float32)):
  p=out/res/(n+'.npy')
  if p.exists():continue
  if n not in idx:print('none',res,n);continue
  u=[x for x in idx[n] if tag in x][0]
  for t in range(4):
   try:
    with rasterio.open('/vsicurl/'+u) as s:a=s.read(out_shape=(s.count,2000,2000),resampling=rasterio.enums.Resampling.average)
    np.save(p,a[:3].transpose(1,2,0) if res=='o05' else a[0].astype('f4'));break
   except Exception as e:print(n,e);time.sleep(3)
 return n
with ThreadPoolExecutor(6) as ex:
 for i,n in enumerate(ex.map(one,keys)):
  if i%10==0:print(i,n,flush=True)
