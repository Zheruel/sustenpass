"""Fetch and prepare LoD2 alpine buildings. swissBUILDINGS3D 3.0 ©swisstopo."""
from land import *
import xml.etree.ElementTree as ET
def download():
 index=Path('raw/buildings-3_0.json')
 if not index.exists():
  url='https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0/items?bbox=8.325,46.722,8.474,46.753&limit=100'
  index.write_text(json.dumps(request(url).json()['features']))
 urls={f['id'][-7:]:a['href'] for f in json.loads(index.read_text()) if f['id'].split('_')[-2] in ('2021','2025') for k,a in f['assets'].items() if k.endswith('citygml.zip')}
 def read(k):
  p=Path('raw')/(k+'.gml')
  if not p.exists():
   z=zipfile.ZipFile(io.BytesIO(request(urls[k]).content))
   p.write_bytes(z.read(next(l for l in z.namelist() if l.lower().endswith(('.gml','.xml')))))
  return p
 with ThreadPoolExecutor(max_workers=5) as pool:
  return list(pool.map(read,['1210-24','1210-42','1211-13','1211-31','1211-14','1211-32']))
def facets(b,part):
 out=[]
 for p in b.findall('.//{*}'+part+'Surface//{*}posList'):
  pts=np.fromstring(p.text,sep=' ').reshape(-1,3)[:-1]
  # Map LV95 east/north/height to east/height/south
  pts=(pts-[2673000,1176000,0])[:,[0,2,1]]*[1,1,-1]
  for j in range(2,len(pts)):out.append(pts[[0,j-1,j]])
 return np.array(out)
def normals(triangles):
 f=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
 return f/np.maximum(np.linalg.norm(f,axis=1)[:,None],1e-8)
def facades(wall):
 # CityGML encodes triangulated faces. Reconstruct uninterrupted vertical planes for windows.
 n=normals(wall)
 ok=(abs(n[:,1])<.025)&(np.linalg.norm(n,axis=1)>.9)
 planes=[]
 for axis,tri in zip(n[ok,::2],wall[ok]):
  mid=tri[:,::2].mean(0)
  for direction,origin,tris in planes:
   if direction@axis>.99989 and abs((mid-origin)@direction)<.048:
    tris.append(tri)
    break
  else:planes.append((axis,mid,[tri]))
 sections=[]
 for normal,origin,tris in planes:
  direction=normal[::-1]*[1,-1]
  faces=np.array(tris)
  u=(faces[:,:,::2]-origin)@direction
  if np.ptp(u)<1.9 or np.ptp(faces[:,:,1])<1.6: continue
  geom=shapely.union_all(shapely.buffer(shapely.polygons(np.stack([u,faces[:,:,1]],axis=-1)),.025,quad_segs=1))
  for region in shapely.get_parts(geom):
   a,b,c,d=region.bounds
   if c-a<1.85 or d-b<1.8:continue
   span=c-a
   steps=np.linspace(a+.075,c-.075,max(4,round(span*2.)))
   scan=shapely.intersection(region,shapely.linestrings(np.stack([np.column_stack((steps,steps*0+d+1)),np.column_stack((steps,steps*0+b-1))],axis=1)))
   dims=shapely.bounds(scan)
   if not np.all(np.isfinite(dims)):continue
   top=np.minimum(dims[:,3],d)
   bottom=np.maximum(dims[:,1],b)
   if np.median(top-bottom)<2.05:continue
   start=origin+direction*(a+.025)
   sections.append([*[round(float(e),3) for e in start],round(float(np.arctan2(direction[1],direction[0])),5),round(float(span-.05),2),round(float(np.median(bottom)),2),np.round(top,2).tolist()])
 return sections
def build():
 records=[]
 for file in download():
  for b in ET.parse(file).findall('.//{*}Building'):
   attr={m.attrib.get('name'):m[0].text for m in b if len(m) and 'name' in m.attrib}
   roof=facets(b,'Roof')
   if not len(roof):continue
   xy=roof[:,:,::2].reshape(-1,2)
   center=(xy.min(0)+xy.max(0))*.5
   d,s=tree.query(center)
   if d>1000:continue
   wall=facets(b,'Wall')
   if not len(wall):continue
   ht=float(attr.get('GELAENDEPUNKT',0)or 0)
   if abs(ht-height(center[None])[0])>15:ht=float(height(center[None])[0])
   top=roof[:,:,1].max()
   if top-ht<1.1:continue
   h=float(max(ht,wall[:,:,1].min()))
   p0=np.array([center[0],h,center[1]]).round(2)
   indices=np.round((np.concatenate((wall,roof),axis=0).reshape(-1,3)-p0)*100).astype(int)
   vertices,index=np.unique(indices,axis=0,return_inverse=True)
   fl=index.ravel()
   sections=facades(wall) if d<153 else []
   sz=np.prod(np.ptp(xy,axis=0))
   name=attr.get('OBJEKTART')
   code=int(name=='Sakrales Gebaeude')
   if not code and (sz<52 or top-ht<4.2 or name=='Offenes Gebaeude'):code=3
   if s>10600 and d<90 and sz>88:code=2
   data=[p0.tolist(),int(s),round(float(d),1),code,vertices.ravel().tolist(),fl[:len(wall)*3].tolist(),fl[len(wall)*3:].tolist(),sections]
   records.append(data)
   if d<23 or code in (1,2):
    print(int(s),'%4dm'%d,str(code),name,'world',p0,'dim',np.round(np.ptp(xy,0),1),'h=%.1f'%(top-h),'f',len(sections),'roof',len(roof),'up',round(float(np.mean(normals(roof)[:,1])),2))
 print('num',len(records),'faces',sum((len(r[5])+len(r[6]))//3 for r in records))
 (ROOT/'buildings.json').write_text(json.dumps(records,separators=(',',':')))
if __name__=='__main__':build()
