"""Light that the land gives back, and how far up its shadow reaches:
public/data/air-morning.bin and air-evening.bin.

440 by 352 cells over the whole map (20 by 16 km). For each cell: colour of the
light thrown back by the slopes around it (3 bytes, square root, 1 = .5), and
the height above which the air is in the sun (uint16, decimetres).
Usage: python tools/air.py <folder with a2.npy>. The directions have to match
MOODS in src/fx/mood.js."""
import sys
import cv2 as cv,numpy as np
from PIL import Image
W,H=440,352
dem=np.asarray(np.load(sys.argv[1]+'/a2.npy',mmap_mode='r'),dtype='f4')
aerial=np.asarray(Image.open('public/data/valley.jpg').convert('RGB').resize((1760,1408),Image.LANCZOS),dtype='f4')/255
def ceiling(d):
    """Sweep the height field away from the sun, on a turned picture."""
    w,h=1760,1408;cell=20000/w
    z=cv.resize(dem,(w,h),interpolation=cv.INTER_AREA)
    X,Y,Z=d
    flip=X<0
    if flip:z=z[:,::-1]
    X=abs(X);rows=np.arange(h,dtype='f4');out=np.empty_like(z);c=z[:,-1].copy()
    for x in reversed(range(w)):
        c=np.maximum(np.interp(rows+Z/X,rows,c)-cell*Y/X,z[:,x]);out[:,x]=c
    if flip:out=out[:,::-1];z=z[:,::-1]
    return out,z
def bake(name,d,sun,sky):
    d=np.array(d,'f4');d/=np.linalg.norm(d)
    top,z=ceiling(d);cell=20000/z.shape[1]
    lit=np.clip(1-(top-z)/6,0,1)
    gz,gx=np.gradient(z,cell);n=1/np.sqrt(1+gx*gx+gz*gz)
    nl=np.clip((d[1]-gx*d[0]-gz*d[2])*n,0,1)
    albedo=(aerial*np.array([.92,1.,.8]))**2.2*.75
    out=albedo*(np.array(sun)*(nl*lit)[...,None]+np.array(sky))
    # What a place sees of its surroundings: much of what is near, some of
    # what is far, and more of it the deeper it lies between slopes.
    near=cv.GaussianBlur(out,(0,0),4.5);far=cv.GaussianBlur(out,(0,0),26)
    deep=np.clip((cv.GaussianBlur(z,(0,0),22)-z)/220+.45,.25,1)[...,None]
    glow=.62*near+.38*far*(.6+.8*deep)
    glow=cv.resize(glow,(W,H),interpolation=cv.INTER_AREA);top=cv.resize(top,(W,H),interpolation=cv.INTER_AREA)
    a=np.uint8(255*np.sqrt(np.clip(glow/.5,0,1)));b=np.uint16(np.clip(top*10,0,65535))
    with open(f'public/data/air-{name}.bin','wb') as f:f.write(b.tobytes());f.write(a.tobytes())
    Image.fromarray(a).save(f'/tmp/air-{name}.png');Image.fromarray(np.uint8(np.clip((top-1000)/2500*255,0,255))).save(f'/tmp/top-{name}.png')
    print(name,'glow',np.median(glow.reshape(-1,3),0).round(3),'lit',lit.mean().round(2),'top',np.percentile(top,[5,50,95]).round())
bake('morning',(1,.729,.179),(1.64,1.55,1.36),(.19,.25,.34))
bake('evening',(-.914,.231,.407),(2.1,1.4,.75),(.15,.22,.36))
