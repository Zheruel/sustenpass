from materials import *
from scipy.ndimage import gaussian_filter
dest=Path('public/art')
dest.mkdir(exist_ok=True)
mats={
 'asphalt':('clean_asphalt',2048,'both'),
 'cracks':('asphalt_02',1024,'plain'),
 'rock':('rock_face_04',2048,'both'),
 'cliff':('rock_face_03',2048,'both'),
 'earth':('rocks_ground_09',1024,'both'),
 'meadow':('leafy_grass',1024,'plain'),
 'wall':('stone_wall_04',1024,'both'),
 'concrete':('concrete_wall_007',1024,'both'),
 'wood':('wood_planks_grey',1024,'plain'),
 'roof':('roof_slates_02',1024,'plain'),
 'needles':('forest_leaves_03',1024,'plain'),
 'grit':('gray_rocks',1024,'plain'),
}
sky='sunflowers_puresky'
def process(item):
 name,(k,w,mode)=item
 res='2k' if w==2048 else '1k'
 for typ,suf in [('Diffuse',''),('nor_gl','N')][:2 if mode=='both' else 1]:
  try:
   img=Image.open(get(k,typ,res)).convert('RGB')
   if img.width!=w or img.height!=w:img=img.resize((w,w),Image.Resampling.LANCZOS)
   img.save(dest/(name+suf+'.jpg'),quality=92 if name in ['asphalt','rock','wall'] else 88,subsampling=0 if suf else 2,optimize=True)
  except Exception as e:print(e)
def makeSky():
 im=cv.imread(str(get(sky,'hdri','4k','hdr')),cv.IMREAD_UNCHANGED)[:1024,:,::-1]
 rad=np.max(im,2)
 y,x=np.unravel_index(rad.argmax(),rad.shape)
 print('sun position',x,y,'median',np.median(im,(0,1)),'luminance',np.percentile(rad,[20,50,80,95,99]))
 im=np.roll(im,im.shape[1]//2-x,axis=1)
 np.save('raw/sky.npy',im)
 im=im/(im+1.6)
 Image.fromarray((np.power(im,1/2.2)*255).astype('uint8')).save(dest/'sky.jpg',quality=95,subsampling=0)
 Image.open(dest/'sky.jpg').resize((1200,300)).save('reports/sky.jpg',quality=92)
if __name__=='__main__':
 with ThreadPoolExecutor(max_workers=4)as pool:
  list(pool.map(process,mats.items()))
 makeSky()
