"""Private Porsche photographic reference only. Nothing here goes in the app."""
from pathlib import Path
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
import requests,sys
def get(i):
 p=Path('raw/refhi')/(str(i)+'.jpg')
 if not p.exists():
  try:
   u=urls[i]
   r=requests.get(u,timeout=30)
   if r.status_code==200 and r.content[:2]==b'\xff\xd8':p.write_bytes(r.content)
   else:print(i,r.status_code)
  except Exception as e: print(i,e)
 if p.exists():
  im=Image.open(p)
  im.thumbnail((244,158))
  return i,im
 return i,None
if __name__=='__main__':
 urls=Path('raw/photo-links.txt').read_text().splitlines()
 Path('raw/refhi').mkdir(exist_ok=True,parents=True)
 ids=list(map(int,sys.argv[1:]))
 sheet=Image.new('RGB',(246*5,174*((len(ids)+4)//5)),(25,27,30))
 draw=ImageDraw.Draw(sheet)
 with ThreadPoolExecutor(max_workers=4)as pool:
  for k,(i,im)in enumerate(pool.map(get,ids)):
   if im:
    sheet.paste(im,(k%5*246,k//5*174))
    draw.text((k%5*246,k//5*174+158),str(i))
 sheet.save('.tmp/photos.jpg',quality=92)

