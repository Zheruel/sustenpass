"""Slope and hollows of the whole valley, 4 m a pixel, for light from any side.
Red and green: normal x and z. Blue: 0.5 is even ground, below it a hollow.
Run in the project folder with SRC pointing to the survey cache."""
import os,sys,cv2 as cv,numpy as np
from PIL import Image
dem=np.load(os.environ['SRC']+'/a2.npy',mmap_mode='r').astype('f4')
dz,dx=np.gradient(dem,2.)
l=1/np.sqrt(1+dx*dx+dz*dz)
nx,nz=[cv.resize(v,(5000,4000),interpolation=cv.INTER_AREA) for v in (-dx*l,-dz*l)]
h=cv.resize(dem,(5000,4000),interpolation=cv.INTER_AREA);del dem
b=lambda s:cv.GaussianBlur(h,(0,0),s)
hollow=np.tanh((h-b(2.2))/1.6)*.5+np.tanh((h-b(7))/6)*.55+np.tanh((h-b(24))/26)*.4
img=np.dstack((nx*.5+.5,nz*.5+.5,hollow*.42+.5))
Image.fromarray(np.uint8(255*np.clip(img,0,1)+.5)).save('public/data/slopes.jpg',quality=int(os.environ.get('Q','86')),subsampling=0,optimize=True)
print(os.path.getsize('public/data/slopes.jpg')/1e6,'MB')
for f in ['rock','cliff','earth','meadow','needles','grit']:print(f,(np.array(Image.open('public/art/'+f+'.jpg').convert('RGB')).mean((0,1))/255).round(3))
