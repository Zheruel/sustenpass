"""Acquire CC0 surface scans and sky photographs, then package the game textures."""
from pathlib import Path
import cv2 as cv
import requests,sys,json,os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image,ImageDraw
from functools import lru_cache
cache=Path('raw/poly')
cache.mkdir(exist_ok=True)
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
@lru_cache(None)
def meta(k):
 p=cache/(k+'.json')
 if not p.exists():p.write_text(json.dumps(requests.get('https://api.polyhaven.com/files/'+k,headers={'User-Agent':'SustenPassRoad/1.0 offline study'}).json()))
 return json.loads(p.read_text())
def get(k,channel='Diffuse',res='2k',fmt='jpg'):
 f=meta(k)[channel][res][fmt]
 p=cache/Path(f['url']).name
 if not p.exists() or p.stat().st_size!=f['size']:
  r=requests.get(f['url'],timeout=60)
  r.raise_for_status()
  p.write_bytes(r.content)
 return p
def sheet():
 mats='asphalt_02 asphalt_03 asphalt_04 asphalt_06 asphalt_07 asphalt_floor worn_asphalt clean_asphalt asphalt_track rock_face rock_face_03 rock_face_04 cliff_side granite_wall rock_wall_06 rock_wall_11 rock_wall_13 gravel_ground_01 gravel_road gray_rocks rocky_terrain grassy_cobblestone grass_ground leafy_grass sparse_grass forest_leaves_03 rocks_ground_09 snow_01 snow_03 snow_05 mossy_stone_wall old_stone_wall stone_wall_04 stone_wall_05 stone_wall rustic_stone_wall rustic_stone_wall_02 rock_wall rock_wall_02 concrete_wall_003 concrete_wall_005 concrete_wall_007 concrete_wall_008 concrete_wall_009 concrete_moss rough_concrete concrete_panels wood_planks_grey wood_planks_dirt grey_roof_tiles roof_slates_02'.split()
 skies='kloofendal_38d_partly_cloudy_puresky kloofendal_48d_partly_cloudy_puresky kloppenheim_03_puresky kloppenheim_05_puresky mud_road_puresky pizzo_pernice_puresky qwantani_noon_puresky sunflowers_puresky farm_field_puresky aristea_wreck_puresky'.split()
 def prep(k):
  try:
   if k in skies:
    hdr=cv.imread(str(get(k,'hdri','1k','hdr')),cv.IMREAD_UNCHANGED)[:256]
    img=np.clip((hdr*0.50)**.45,0,1)*255
    return Image.fromarray(img[:,:,::-1].astype(np.uint8))
   return Image.open(get(k,'Diffuse','1k')).convert('RGB')
  except Exception as e:print(k,e,flush=True)
 with ThreadPoolExecutor(max_workers=5) as pool:
  for names,w,h,cols,name in [(skies,620,148,2,'skies'),(mats,175,145,7,'materials')]:
   board=Image.new('RGB',(cols*w,((len(names)+cols-1)//cols)*(h+18)))
   dr=ImageDraw.Draw(board)
   for i,img in enumerate(pool.map(prep,names)):
    x,y=i%cols*w,i//cols*(h+18)
    if img: board.paste(img.resize((w,h)),(x,y))
    dr.text((x+4,y+h+1),names[i],fill='white')
   board.save('reports/'+name+'.jpg',quality=90)
if __name__=='__main__':sheet()

