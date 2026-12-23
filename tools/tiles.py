"""SWISSIMAGE / swissALTI3D / swissSURFACE3D COG fetch, latest available year."""
from swiss import *
from pyproj import Transformer
import json
t=Transformer.from_crs(2056,4326,always_xy=True)
sets={'a':'swissalti3d','c':'swissimage-dop10','h':'swisssurface3d-raster'}
def request(url):
 for i in range(6):
  try:
   r=requests.get(url,timeout=60)
   if r.ok:return r
   if r.status_code==404:raise RuntimeError('No tile at '+url)
   print(url,r.status_code)
  except requests.RequestException as e: print(e)
  time.sleep(2**i)
 raise IOError(url)
def index(k,x0,y0,x1,y1):
 p=Path('raw')/f'index_{k}_{x0}_{y0}_{x1}_{y1}.json'
 if p.exists():return json.load(p.open())
 ext=[*t.transform_bounds(x0*1000,y0*1000,x1*1000,y1*1000)]
 url=f"https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.{sets[k]}/items?bbox="+','.join(format(s,'.6f') for s in ext)+'&limit=100'
 result={}
 while url:
  r=request(url).json()
  for f in r['features']:
   key=f['id'].split('_')[-1]
   result[key]=[a['href'] for a in f['assets'].values() if a['href'].endswith('.tif')]
  url=next((it['href'] for it in r['links'] if it['rel']=='next'),None)
 p.write_text(json.dumps(result,indent=2))
 return result
def fetch(k,x0,y0,x1,y1,filter=lambda x,y:True,res=None):
 res=res or ('0.5' if k=='h' else '2')
 idx=index(k,x0,y0,x1,y1)
 dest=Path('raw')/(k+res)
 dest.mkdir(exist_ok=True)
 def download(key):
  p=dest/(key+'.tif')
  if not p.exists() or not p.stat().st_size:
   url=next(u for u in idx[key] if f'_{res}_2056' in u)
   p.write_bytes(request(url).content)
  return p.stat().st_size
 keys=[f'{x}-{y}' for x in range(x0,x1) for y in range(y0,y1) if filter(x,y)]
 print(k,len(keys),flush=True)
 with ThreadPoolExecutor(max_workers=5) as pool:
  size=0
  for i,s in enumerate(pool.map(download,keys)):
   size+=s
   if i%50==0:print(k,i+1,round(size/1e6,1),'MB',flush=True)
if __name__=='__main__':
 for k in ('a','c'):fetch(k,2663,1167,2683,1183)
