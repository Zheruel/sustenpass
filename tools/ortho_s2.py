"""Summer colours from space (Sentinel-2 cloudless, EOX) on the 8 m grid of the
valley: no deep shadows, so they know what lies where the aerial photo is black."""
import numpy as np,urllib.request as U,io,os,cv2 as cv
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
RAW=os.environ['OUT']
def wgs(E,N):
 y=(E-2600000)/1e6;x=(N-1200000)/1e6
 lon=2.6779094+4.728982*y+.791484*y*x+.1306*y*x*x-.0436*y**3;lat=16.9023892+3.238272*x-.270978*y*y-.002528*x*x-.0447*y*y*x-.0140*x**3
 return lon*100/36,lat*100/36
xs=-10000+(np.arange(2500)+.5)*8;zs=-7000+(np.arange(2000)+.5)*8;X,Z=np.meshgrid(xs,zs);lon,lat=wgs(2673000+X,1176000-Z)
z=14;n=2**z;tx=(lon+180)/360*n*256;ty=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n*256
i0,i1,j0,j1=int(tx.min()//256),int(tx.max()//256),int(ty.min()//256),int(ty.max()//256);full=np.zeros(((j1-j0+1)*256,(i1-i0+1)*256,3),'u1')
def get(q):
 i,j=q;u=f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{j}/{i}.jpg'
 return q,np.asarray(Image.open(io.BytesIO(U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read())).convert('RGB'))
with ThreadPoolExecutor(6) as e:
 for (i,j),a in e.map(get,[(i,j) for i in range(i0,i1+1) for j in range(j0,j1+1)]):full[(j-j0)*256:(j-j0+1)*256,(i-i0)*256:(i-i0+1)*256]=a
o=cv.remap(full,(tx-i0*256-.5).astype('f4'),(ty-j0*256-.5).astype('f4'),cv.INTER_LINEAR);np.save(RAW+'/s2.npy',o);print(full.shape,o.mean((0,1)))
Image.fromarray(o).resize((1500,1200)).save('../play/.tmp/v3/s2.jpg')
