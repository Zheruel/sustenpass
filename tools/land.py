"""Raster mosaics in local LV95 coordinates. All source data ©swisstopo."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
from route import *
from scipy.ndimage import map_coordinates, gaussian_filter
import rasterio, cv2 as cv
from tiles import request,ThreadPoolExecutor
import io,zipfile
from PIL import Image,ImageDraw

ROOT=Path('public/data')
ROOT.mkdir(exist_ok=True,parents=True)
road=np.load('raw/road.npy')
marks=json.loads(Path('raw/mark.json').read_text())
N=len(road)
S=np.arange(N)
depthInRock=np.maximum.reduce([np.minimum(S-a,b-S) for a,b,k in marks if k=='Tunnel'])
XZ=road[:,::2]
head,curve,grade=coordinates(road)
tangent=np.stack((np.cos(head),np.sin(head)),axis=-1)
right=np.stack((-np.sin(head),np.cos(head)),axis=-1)
tree=cKDTree(XZ)
def at(s,l):
 return XZ[s]+right[s]*np.expand_dims(l,-1)
def raster(k):
 cache=Path('raw')/(k+'.npy')
 if cache.exists():return np.load(cache,mmap_mode='r')
 nc=3 if k=='c2' else 1
 a=np.zeros((8000,10000,nc),dtype='uint8' if nc==3 else 'float32')
 for y in range(16):
  for x in range(20):
   with rasterio.open('raw/'+k+f'/{2663+x}-{1182-y}.tif')as src:
    a[y*500:y*500+500,x*500:x*500+500]=src.read()[:nc].transpose(1,2,0)
 np.save(cache,a.squeeze())
 return a.squeeze()
def far():
 if Path('raw/outer.npy').exists():return
 # 50 km square with the mountainous skyline all the way around the saddle
 def load(xy):
  x,y=xy
  name='swissaltiregio_'+str(x)+'-'+str(y)
  p=Path('raw')/(name+'.npy')
  if not p.exists():
   url='https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/'+name+'/'+name+'_2056_5728.xyz.zip'
   buf=zipfile.ZipFile(io.BytesIO(request(url).content))
   a=np.fromstring(buf.read(buf.namelist()[0]).split(b'\n',1)[1],sep=' ',dtype=np.float32)
   np.save(p,a.reshape(1000,1000,3)[:,:,2])
  return np.load(p)
 with ThreadPoolExecutor(max_workers=4)as pool:
  q=list(pool.map(load,[(x,y)for y in range(1194,1153,-10)for x in range(2645,2686,10)]))
 out=np.stack(q).reshape(5,5,1000,1000).transpose(0,2,1,3).reshape(5000,5000)
 print('outer',out.min(),out.max())
 np.save('raw/outer.npy',out)
def sample(arr,pt,x0=-10000,z0=-7000,m=2,order=1):
 return map_coordinates(arr,[(pt[...,1]-z0)/m-.5,(pt[...,0]-x0)/m-.5],order=order,mode='nearest',output=np.float32)
def height(pt):
 return sample(rasterAlt,pt)
def dem(pt):
 a=height(pt)
 w=smooth(0.,240.,np.minimum(10000-np.abs(pt[:,0]),8000-np.abs(pt[:,1]-1000)))
 b=w<1
 if b.any():
  far=np.load('raw/outer.npy',mmap_mode='r')
  a[b]=mix(sample(far,pt[b],-28000,-28000,10),a[b],w[b])
 return a
def projectRoad(pt):
 d,i=tree.query(pt)
 dot=np.einsum('ij,ij->i',pt-XZ[i],tangent[i])
 lat=np.einsum('ij,ij->i',pt-XZ[i],right[i])
 return d,i,dot,lat
def buildRoad():
 # Widen on ramps into the narrowest hairpins. Retain the measured crossfall where reliable.
 dist=np.arange(N)
 width=3.28+.18*smooth(.008,.04,blur(np.abs(curve),7))+.54*smooth(.03,.07,blur(np.abs(curve),8))
 village=smooth(0,240,dist)*smooth(1300,950,dist)
 width+=.18*village
 tunnel=np.zeros(N); bridge=np.zeros(N);portal=np.zeros(N)
 for a,b,k in marks:
  if k=='Tunnel':
   tunnel[a:b+1]=1;portal=np.maximum(portal,smooth(0,6,np.minimum(dist-a,b-dist)))
  else:bridge[a:b+1]=1
 h=road[:,1]
 rawBank=(height(at(S,1.8))-height(at(S,-1.8)))/3.6
 bank=np.clip(blur(np.clip(rawBank,-.075,.075),8),-.06,.06)
 bank=mix(bank,np.clip(-curve*1.55,-.055,.055),.37+tunnel*.52)
 bank=blur(bank,5)
 width=blur(mix(width,3.32,tunnel),4)
 # Edge treatment codes 0 turf, 1 guardrail, 2 parapet, 3 stone retaining wall,
 # 4 rock cutting, 5 ploughed snow, 6 timber posts & cables, 7 village pavement, 8 granite blocks.
 sides=[]
 for side in (-1,1):
  delta=height(at(S,(width+3.1)*side))-h
  farther=height(at(S,(width+6.6)*side))-h
  delta=blur(delta,2);farther=blur(farther,3)
  rise=blur(np.maximum(delta,farther*.47),4)
  direction=(delta+.36*farther)
  drop=blur(direction,7)<-.65
  kind=np.zeros(N)
  kind[drop]=1
  kind[drop&(h>1370)&(np.sin(S*.017)+np.cos(S*.007)>.3)]=2
  # The characteristic isolated granite parapet blocks on the west ramp.
  kind[drop&(h>1500)&(np.cos(S*.013)+np.sin(S*.0055)>-.31)]=8
  kind[drop&(h<1540)&(S%463<205)]=6
  kind[(rise>.67)]=3
  kind[(rise>2.65)&(h>1280)]=4
  # Gadmen has a raised footway on the uphill side. The other verge runs into the gardens.
  kind[(dist<724)]=0
  if side==-1:kind[(dist>275)&(dist<549)]=7
  if side==1:kind[(dist>367)&(dist<455)]=7
  kind[(dist>1046)&(dist<1190)]=0
  kind[(dist>10860)&(dist<11150)]=0
  snow=np.sin(dist*.029+side)+.6*np.cos(dist*.072)+.5*np.sin(dist*.0131)
  kind[(h>2110-47*snow)&(rise>.44)&(snow>-.86)]=5
  kind[(h>2126)&(rise>.0)&(snow>.58)]=5
  kind[(h>2182)&(rise>-.87)&(snow>-.64)]=5
  kind[(dist>15938)&(dist<16086)&(side==1)]=0
  kind[(dist>15901)&(dist<16064)&(side==-1)]=0
  kind[(dist>10824)&(dist<11146)]=0
  from scipy.ndimage import median_filter,maximum_filter1d
  kind=median_filter(kind,23)
  kind[(bridge>0)]=2
  kind[maximum_filter1d(tunnel,5)>0]=0
  heightWall=np.clip(rise*.88+.21,.56,4.8)
  heightWall=np.where(kind==4,np.clip(rise+.55,2.1,10.),heightWall)
  heightWall=np.where(kind==5,np.clip((h-2000)*.0053+snow*.295+rise*.19,.39,2.38),heightWall)
  heightWall=np.where((kind>=3)&(kind<=5),heightWall,0.)
  heightWall=blur(heightWall,1.75)
  sides.append((kind,heightWall))
 columns=[*road.T,head,curve,grade,bank,width,tunnel,bridge,*sides[0],*sides[1]]
 # Analysis scripts can import the survey without causing live browser reloads.
 if __name__=='__main__' or not (ROOT/'line.bin').exists():
  np.column_stack(columns).astype('<f4').tofile(ROOT/'line.bin')
  (ROOT/'spans.json').write_text(json.dumps(marks,separators=(',',':')))
 return width,bank,bridge,tunnel,portal,sides
def ground(pt,info=False):
 d,i,ds,lat=projectRoad(pt)
 w,b,bridge,tun,portal,sides=profile
 edge=np.abs(lat)-w[i]
 center=road[i,1]+ds*grade[i]+np.clip(lat,-4.5,4.5)*b[i]-.018
 surf=dem(pt)
 onBridge=(bridge[i]>0)&(d<9.5)
 if onBridge.any():
  cut=np.minimum(center[onBridge]-1.23,surf[onBridge])
  surf[onBridge]=mix(surf[onBridge],cut,smooth(9.25,4.07,d[onBridge]))
 # Feather a bench into the measured terrain. A road shoulder mesh seals the join.
 g=np.minimum(d-w[i],edge+.15)
 g=np.where((i==0)|(i==N-1),d-w[i],g)
 kind=np.where(lat>=0,sides[1][0][i],sides[0][0][i])
 wh=np.where(lat>=0,sides[1][1][i],sides[0][1][i])
 sleeve=smooth(-4,-.3,depthInRock[i])
 slope=smooth(.63+.55*sleeve,2.43+.06*sleeve,g)
 banked=center-.10-.075*np.clip(g,0,1.2)
 banked=mix(banked,np.minimum(surf,banked),onBridge*smooth(-.4,.4,g))
 surf=mix(surf,np.maximum(surf,center+wh*.61),smooth(.8,2,g)*smooth(5.,1.4,g)*((kind==3)|(kind==4)))
 v=mix(banked,surf,slope)
 v=mix(surf,v,1.-smooth(2.,6.,g))
 v[onBridge]=np.minimum(v[onBridge],surf[onBridge])
 # The tunnel lives under the surveyed hillside. At either mouth join its
 # level stone cap to the hillside with a short, bounded transition.
 cover=depthInRock[i]>=0
 inside=cover&(g<6)
 if inside.any():
  rock=inside
  deck=road[i[rock],1]+grade[i[rock]]*ds[rock]+6.32
  ramp=smooth(0.,5.,depthInRock[i[rock]])
  cap=deck+ramp*(np.maximum(surf[rock],deck)-deck)
  v[rock]=mix(cap,surf[rock],smooth(1.34,3.8,g[rock]))
 if info:return v,d,i,lat
 return v
def overview():
 src=raster('c2')
 map=Image.fromarray(src[2800:3800,2900:7500]).resize((2300,500))
 dr=ImageDraw.Draw(map)
 def xy(p):return ((p[0]+4200)/4,(p[1]+1400)/4)
 dr.line([xy(p) for p in XZ],fill=(248,170,25),width=2)
 for a,b,k in marks:dr.line([xy(p)for p in XZ[a:b]],fill='#ff2e52' if k=='Tunnel'else '#20eafe',width=3)
 for i in range(0,len(XZ),500):
  x,y=xy(XZ[i]);dr.text((x,y),str(i),stroke_width=2,stroke_fill='black',fill='white')
 map.save('reports/map.jpg',quality=95)
if __name__=='__main__':
 rasterAlt=raster('a2')
 profile=buildRoad()
 overview()
 far()
else:
 rasterAlt=raster('a2')
 profile=buildRoad()

