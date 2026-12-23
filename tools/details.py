"""Sparse virtual texture for court yards, paths, runoff, shadows and spring water."""
from features import *
from collections import defaultdict
from shapely.geometry import Polygon,LineString,Point
from scipy.ndimage import maximum_filter1d
SIZE=64
TEXELS=2
PAD=8
SLOT=SIZE*TEXELS+PAD*2
COLS=32
BLOCK=(8200,3900)
def access():
 paths=json.loads((ROOT/'paths.json').read_text())
 markers=[]
 for name,q in paths:
  a=np.array(q)
  lt=a[:,[0,2]]
  w=a[0,4]
  if len(lt)<2:continue
  # The mapped side roads meet the main street. The mask is carried through the kerb.
  yield 0,int(255 if w>=1.45 else 171),LineString(lt).buffer(w*1.04,quad_segs=3)
  d,j,ds,b=projectRoad(lt)
  for valid in (b>0,b<0):
   close=valid&(d>3.5)&(d<5.2)
   if not close.any(): continue
   for segment in np.split(np.flatnonzero(close),np.flatnonzero(np.diff(np.flatnonzero(close))>1)+1):
    if not len(segment):continue
    ix=segment[len(segment)//2]
    s=int(j[ix]);side=int(np.sign(b[ix]))
    if profile[3][s] or s<4:continue
    markers.append((s,side,round(float(w),1)))
    yield 0,int(255 if w>=1.4 else 175),Point(XZ[s]+right[s]*side*3.4).buffer(w+1.03)
 # Measured location of flat aprons at the PostAuto stops and the hotels.
 for s0,s1,side,wd,kind in [
    (305,318,1,7.3,178),(361,377,1,10,205),(390,435,-1,8.7,242),
    (445,478,1,9.5,206),(476,501,-1,7.4,204),(506,524,1,7.4,229),
    (1104,1136,1,8.3,193),(1130,1153,-1,7.1,194),
    (10954,10998,1,13.8,235),(10978,11029,1,18.,239),(11026,11043,1,14.4,233),
    (15918,15962,-1,11.9,238),(15966,16057,1,11.4,238),(15970,16046,-1,10.3,247)]:
  st=S[s0:s1:1]
  scale=2.7+smooth(s0-3,s0+9,st)*smooth(s1+3,s1-10,st)*(wd-2.7)
  p=np.concatenate([at(st,side*2.9),at(st,scale*side)[::-1]])
  shape=Polygon(p).buffer(.4)
  yield 0,kind,shape
  if s0<1500:markers.extend([(s,side,2.)for s in range(s0,s1,4)])
 put('junctions',sorted(markers))
def housesDetail():
 for center,s,d,kind,vertices,wall,roof,sections in json.loads((ROOT/'buildings.json').read_text()):
  if d>172:continue
  points=np.array(vertices).reshape(-1,3)*.01+center
  projected=points[:,::2]+(points[:,1:2]-center[1]).clip(0,20)*np.array([.919,-.514])
  ids=np.array(roof+wall).reshape(-1,3)
  footprint=shapely.union_all(shapely.polygons(points[np.array(roof).reshape(-1,3)][:,:,::2])).buffer(.01)
  # Bake static ambient contact and cast shadow at distances beyond the live shadow map.
  shade=shapely.union_all(shapely.polygons(projected[ids])).buffer(.02)
  yield 2,167,shade
  yield 2,255,footprint
  if d<30 and kind!=3:
   yield 0,175,footprint.buffer(1.3,quad_segs=2)
def pools():
 edges=[toLocal(q['g'])for q in layer('stehendes_gewaesser')]
 result=[]
 for lake in shapely.get_parts(shapely.polygonize(edges)):
  outline=lake.exterior
  xy=to2D(outline);d,i=tree.query(xy)
  if min(d)>1260 or lake.area<130:continue
  elevation=float(np.median(np.asarray(outline.coords)[:,2]))
  out=lake.simplify(.53,preserve_topology=True)
  result.append([round(elevation,3),to2D(out.exterior)[:-1].round(2).tolist()])
  yield 1,255,out
 put('lakes',result)
 print('lakes',len(result))
def water():
 rivers,ls=json.loads((ROOT/'water.json').read_text())
 audio=np.zeros(N,np.float32)
 falls=[]
 for name,q in rivers:
  a=np.array(q);pts=a[:,[0,2]]
  if len(pts)<2:continue
  if height(pts[:1])[0]<height(pts[-1:])[0]:pts=pts[::-1]
  elev=height(pts)
  d,j,_,lat=projectRoad(pts)
  if min(d)>505:continue
  base=3.35 if name=='Gadmerwasser' else 2.85 if name in ('Wendenwasser','Steiwasser') else 1.21 if name else .492
  if name=='Wysse Bach':base=1.68
  width=base*1.14
  channel=LineString(pts).buffer(width,quad_segs=3)
  yield 1,255,channel
  length=np.linalg.norm(np.diff(pts,axis=0),axis=1).clip(.01)
  drop=-np.diff(elev)
  slope=drop/length
  for i in np.flatnonzero(d<80):
   dist=np.hypot(d[i],elev[i]-road[j[i],1])
   strength=min(1.,.51+base*.219+max(0,slope[min(len(slope)-1,i)])*.27)
   s=int(j[i])
   a0=max(0,s-80);a1=min(N,s+81)
   audio[a0:a1]=np.maximum(audio[a0:a1],strength*np.exp(-np.hypot(dist,S[a0:a1]-s)/27.))
  # A high step in the watercourse produces a tongue of broken water and mist below.
  for i in np.flatnonzero((slope>.48)&(d[:-1]<175)&(drop>.65)):
   if abs(lat[i])<5 and not profile[3][j[i]]:continue
   falls.append([*np.round(pts[i],3),*np.round(pts[i+1],3),round(float(width),3),int(j[i])])
 for j in range(len(audio)):
  if depthInRock[j]>1:audio[j]*=max(.02,1-depthInRock[j]*.25)
 (ROOT/'soundings.bin').write_bytes(np.uint8(255*blur(audio,3)).tobytes())
 np.save('raw/rapids.npy',np.array(falls))
 print('steps',len(falls),'strongest',np.max(audio),'above .7',sum(audio>.7))
def details():
 layers=[*access(),*water(),*pools(),*housesDetail()]
 mapping=defaultdict(list)
 span=PAD/TEXELS
 for dim,v,geom in layers:
  if geom.is_empty:continue
  x0,y0,x1,y1=geom.bounds
  for x in range(int(np.floor((x0-span)/SIZE)),1+int(np.floor((x1+span)/SIZE))):
   for y in range(int(np.floor((y0-span)/SIZE)),1+int(np.floor((y1+span)/SIZE))):
    if x<-80 or x>=80 or y<-32 or y>=32:continue
    rect=shapely.box(x*SIZE-span,y*SIZE-span,(x+1)*SIZE+span,(y+1)*SIZE+span)
    if not rect.intersects(geom):continue
    for ring in shapely.get_parts(geom.intersection(rect)):
     if ring.geom_type!='Polygon':continue
     xy=to2D(ring.exterior)
     local=np.rint((xy-[x*SIZE,y*SIZE])*TEXELS+PAD-.5).astype('int32')
     mapping[x,y].append((dim,v,local))
 rows=(len(mapping)+COLS+1)//COLS
 print('slots',len(mapping),COLS*SLOT,rows*SLOT)
 atlas=np.zeros((rows*SLOT,COLS*SLOT,3),np.uint8)
 for k,((x,y),items) in enumerate(mapping.items()):
  cell=np.zeros((3,SLOT,SLOT),np.uint8)
  for dim,v,ring in sorted(items,key=lambda q:q[1]):
   cv.fillPoly(cell[dim],[ring],v,lineType=cv.LINE_AA)
  cell[0]=cv.GaussianBlur(cell[0],(3,3),.57)
  cell[1]=cv.GaussianBlur(cell[1],(3,3),.57)
  cell[2]=cv.GaussianBlur(cell[2],(11,11),1.5)
  i=(k+2)%COLS;j=(k+2)//COLS
  atlas[(j*SLOT):((j+1)*SLOT),i*SLOT:(i+1)*SLOT]=cell.transpose((1,2,0))
  atlas[y+32,x+80]=[i,j,255]
 Image.fromarray(atlas).save(ROOT/'details.png',compress_level=7)
 np.save('raw/details.npy',atlas)
if __name__=='__main__':details()

