"""Fetch scanned models from Poly Haven: gltf, bin and their pictures.  poly_get.py res name..."""
import json,sys,os,urllib.request as U
from concurrent.futures import ThreadPoolExecutor
res=sys.argv[1];out=os.environ.get('OUT','raw/scan')
def get(url):return U.urlopen(U.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
def one(n):
 d=json.loads(get('https://api.polyhaven.com/files/'+n));os.makedirs(f'{out}/{n}/textures',exist_ok=True);g=d['gltf'][res]['gltf']
 jobs=[(g['url'],f'{n}.gltf')]+[(v['url'],k) for k,v in g['include'].items()]
 for k in d:
  if 'lpha' in k or 'acity' in k:
   jobs.append((d[k][res]['png' if 'png' in d[k][res] else 'jpg']['url'],'textures/alpha.'+('png' if 'png' in d[k][res] else 'jpg')))
 for u,k in jobs:
  p=f'{out}/{n}/{k}'
  if not os.path.exists(p):open(p,'wb').write(get(u))
 return n,[k for _,k in jobs],list(d)
with ThreadPoolExecutor(6) as e:
 for r in e.map(one,sys.argv[2:]):print(*r)
