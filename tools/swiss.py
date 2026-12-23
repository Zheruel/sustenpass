"""Fetch subsets of swisstopo's open geodata (© swisstopo)."""
import io, os, sys, re, requests, time, zipfile, shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

class Range(io.RawIOBase):
 def __init__(self,url):
  self.url=url
  self.http=requests.Session()
  self.length=int(self.http.head(url).headers['content-length'])
  self.pos=0
 def tell(self):
  return self.pos
 def seekable(self):
  return True
 def seek(self,offset,mode=0):
  self.pos=[0,self.pos,self.length][mode]+offset
  return self.pos
 def read(self,n=-1):
  size=min(self.length-self.pos,n if n>=0 else self.length)
  if size<=0: return b''
  r=bytearray()
  while len(r)<size:
   block=self.pos//(8*1024**2)
   b=self.readblock(block)[self.pos-block*8*1024**2:]
   b=b[:size-len(r)]
   r.extend(b)
   self.pos+=len(b)
  return r
 @lru_cache(maxsize=3)
 def readblock(self,i):
  a=i*8*1024**2
  b=min(self.length,a+8*1024**2)
  for attempt in range(6):
   try:
    r=self.http.get(self.url,headers={'Range':f'bytes={a}-{b-1}'},timeout=60)
    if r.status_code==206 and len(r.content)==b-a:return r.content
    print(r.status_code,len(r.content),a,b)
   except requests.RequestException as e: print(e)
   time.sleep(2**attempt)
  raise IOError('Range unavailable')
def tlm(what):
 url='https://data.geo.admin.ch/ch.swisstopo.swisstlm3d/swisstlm3d_2026-02/swisstlm3d_2026-02_2056_5728.shp.zip'
 dest=Path('raw/tlm')
 dest.mkdir(exist_ok=True)
 with zipfile.ZipFile(Range(url)) as z:
  for entry in z.infolist():
   name=entry.filename.split(chr(92))[-1].lower()
   if not what:
    if name.endswith('.shp') or name.endswith('.zip'): print(name,round(entry.compress_size/1e6,2))
    continue
   if not re.search(what,name) or not re.search(r'.(dbf|shp|shx|zip)$',name):continue
   p=dest/name
   if p.exists() and p.stat().st_size==entry.file_size:continue
   print('fetch',name,round(entry.compress_size/1e6,2),flush=True)
   with z.open(entry) as inp,p.open('wb') as out:shutil.copyfileobj(inp,out,1024*1024)
if __name__=="__main__":tlm(sys.argv[1] if len(sys.argv)>1 else '')
