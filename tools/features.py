"""Chalet footprints, tree crowns, meltwater and access roads. Source ©swisstopo."""
from land import *
from shapely import affinity
import shapely
from functools import lru_cache
import sys
rng=np.random.default_rng(3581)
def toLocal(g):
 return affinity.affine_transform(g,[1,0,0,-1,-2673000,1176000])
def to2D(g):
 return np.array(g.coords)[:,:2]
def put(name,data):
 (ROOT/(name+'.json')).write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
@lru_cache(maxsize=4)
def surface(x,y):
 p=Path('raw/h0.5')/(str(int(x))+'-'+str(int(y))+'.tif')
 if not p.exists():return None
 with rasterio.open(p)as src:return src.read(1)
def roofTop(pts):
 x=int(np.floor(pts[:,0].mean()/1000.))+2673
 y=1175-int(np.floor(pts[:,1].mean()/1000.))
 q=surface(x,y)
 if q is None:return None
 return sample(q,pts,(x-2673)*1000,(1175-y)*1000,.5)
def houses():
 regions=[];data=[]
 for feat in layer('gebaeude_footprint_ost'):
  g=toLocal(feat['g'])
  if g.area<7:continue
  regions.append(g.buffer(.65))
  rect=g.minimum_rotated_rectangle
  pts=to2D(rect.exterior)[:4]
  pt=pts.mean(axis=0)
  d,i=tree.query(pt)
  if d>920:continue
  h=ground(pts)
  lens=np.linalg.norm(np.diff(pts,axis=0),axis=1)
  if min(lens)<2:continue
  if lens[1]>lens[0]:
   pts=np.roll(pts,1,axis=0);lens=lens[::-1]
   lens=np.linalg.norm(np.diff(pts,axis=0),axis=1)
  u=pts[1]-pts[0]
  theta=np.arctan2(u[1],u[0])
  if theta<0:theta+=np.pi
  width,depth=lens[:2]
  diff=max(.68,np.sqrt(g.area/rect.area))
  kind=1 if feat['OBJEKTART']=='Sakrales Gebaeude' else 0
  if i>10600 and d<90 and g.area>125:kind=2
  if g.area<56:kind=3
  heightAbove=h.max()-h.mean()
  span=pts[2]-pts[1]
  probes=pts[0]+rng.uniform(.09,.91,(60,1))*u+rng.uniform(.09,.91,(60,1))*span
  sampleRoof=roofTop(probes)
  top=np.percentile(sampleRoof,85)-np.mean(h) if sampleRoof is not None else (4 if kind==3 else 8.5)
  top=np.clip(top,3.8,14.)
  if kind==1:print('church',i,pt,width,depth,top);top=12.8
  if kind==2:print('landmark',i,pt,width,depth,top,feat['NAME'])
  data.append([round(float(x),3) for x in (pt[0],h.mean(),pt[1],width*diff,depth*diff,theta,top,kind,d,i)])
 put('chalets',data)
 print('houses',len(data))
 return regions

def vegetation(regions):
 candidates=[]
 kernel=cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11))
 for p in Path('raw/h0.5').glob('*.tif'):
  x,y=map(int,p.stem.split('-'))
  x0=(x-2673)*1000;z0=(1175-y)*1000
  dem=rasterAlt[(z0+7000)//2:(z0+8000)//2,(x0+10000)//2:(x0+11000)//2]
  h=surface(x,y)-cv.resize(np.array(dem),(2000,2000),interpolation=cv.INTER_LINEAR)
  tops=cv.GaussianBlur(h,(5,5),.95)
  j,i=np.nonzero((cv.dilate(tops,kernel)==tops)&(tops>2.65)&(tops<39.0))
  pts=np.stack([x0+.25+.5*i,z0+.25+.5*j],axis=-1)
  if not len(pts):continue
  d,s,_,lat=projectRoad(pts)
  base=height(pts)
  ix=(d<916)&(d>5.14)&(base<2040)&(np.abs(h[j,i]-tops[j,i])<3)
  pts=pts[ix]
  if not len(pts):continue
  tp=tops[j,i][ix]
  g=ground(pts)
  dx=(height(pts+[1,0])-height(pts-[1,0]))*.5
  dz=(height(pts+[0,1])-height(pts-[0,1]))*.5
  color=raster('c2')[((pts[:,1]+7000)*.5).astype(int),((pts[:,0]+10000)*.5).astype(int)].astype(np.float32)
  woods=(color[:,1]>color[:,0]-6)&(color[:,1]>color[:,2]-5)
  grade=np.sqrt(dx**2+dz**2)
  nearWalls=(d[ix]<8)&((profile[-1][0][0][s[ix]]>=3)|(profile[-1][1][0][s[ix]]>=3))
  valid=(grade<1.6)&(g<1955-tp*1.8)&(g>950)&(woods|(tp>6.))&(tp>=2.7+.55*grade)&~nearWalls
  candidates.append(np.stack([pts[:,0],g,pts[:,1],tp,d[ix],s[ix],grade],axis=-1)[valid])
 a=np.vstack(candidates)
 polys=shapely.STRtree(regions)
 hits=polys.query(shapely.points(a[:,0],a[:,2]),predicate='intersects')
 a=np.delete(a,np.unique(hits[0]),axis=0)
 # Remove stunted returns at the margins of taller tree crowns.
 a=a[np.argsort(-a[:,3])]
 near=cKDTree(a[:,[0,2]])
 alive=np.ones(len(a),bool)
 for idx in range(len(a)):
  if not alive[idx]:continue
  r=min(6,.175*a[idx,3]+.67)
  neighbours=near.query_ball_point(a[idx,[0,2]],r)
  for n in neighbours:
   if n>idx:alive[n]=False
 a=a[alive]
 print('trees',len(a),np.percentile(a[:,3],[0,33,66,100]))
 print('near trees',[(s,int(((abs(a[:,5]-s)<250)&(a[:,4]<80)).sum()))for s in range(250,13700,500)])
 np.save('raw/trees.npy',a)
 x,y,z,h,d,s,grade=a.T
 broadleaf=(rng.random(len(a))<mix(.58,.035,smooth(1210.,1480.,y)))&(h<21)
 width=np.clip(h*rng.uniform(.118,.192,len(a))+.42,1,5.4)
 width[broadleaf]*=1.62
 width=np.minimum(width,(d-3.38)*1.08)
 data=np.column_stack([x,y,z,h,width,broadleaf.astype(float),d,grade]).astype('<f4')
 data.tofile(ROOT/'forest.bin')

def flows():
 rivers=[];lakes=[];paths=[]
 for k in ('fliessgewaesser','stehendes_gewaesser','strasse'):
  for feat in layer(k):
   kind=feat['OBJEKTART']
   if k=='fliessgewaesser' and (kind!='Fliessgewaesser' or feat['VERLAUF']!='Oberirdisch'):continue
   if k=='strasse' and kind not in ['3m Strasse','4m Strasse','2m Weg','6m Strasse']:continue
   g=toLocal(feat['g'])
   if g.length<5:continue
   isPath=k=='strasse'
   step=1.6 if isPath else 2.45
   data=to2D(g.segmentize(step))
   d,j=tree.query(data)
   if k=='stehendes_gewaesser':
    if np.min(d)>1200:continue
    ht=np.mean([v[2] for v in g.coords])
    pts=to2D(g.simplify(1.6))
    if g.length<52:continue
    lakes.append([round(float(ht),2),feat['NAME'],np.round(pts,2).tolist()])
    continue
   if isPath and kind=='6m Strasse' and np.median(d)<5:continue
   if d.min()>(160 if isPath else 380):continue
   idx=np.where(d<(250 if isPath else 600))[0]
   data=data[idx[0]:idx[-1]+1]
   d=d[idx[0]:idx[-1]+1]
   if len(data)<3:continue
   h=ground(data)
   dx=np.gradient(data[:,0]);dz=np.gradient(data[:,1])
   t=np.arctan2(dz,dx)
   w=float(kind[0])*.5 if isPath else (5.3 if feat['NAME']=='Gadmerwasser' else 2.05 if feat['NAME'] else .72)
   w=w*np.ones(len(h))
   off=np.stack([-np.sin(t)*w,np.cos(t)*w],axis=-1)
   hh1=ground(data-off);hh2=ground(data+off)
   val=np.column_stack([data[:,0],h,data[:,1],t,w,hh1,hh2,d])
   row=[feat.get('NAME'),np.round(val,3).tolist()]
   if isPath:paths.append(row)
   else:rivers.append(row)
 print(len(rivers),'rivers',len(lakes),'lakes',len(paths),'paths')
 print([(q[0],q[1]) for q in lakes if q[1]])
 put('water',[rivers,lakes]);put('paths',paths)
if __name__=='__main__':
 regions=houses()
 if '--no-forest' not in sys.argv:vegetation(regions)
 if '--forest-only' not in sys.argv:flows()

