"""The valley under a low sun from the west-south-west: public/data/evening.jpg.

Same layout as relief.jpg (see daylight.py): direct light, sun visibility, open
sky. Usage: python tools/evening.py <folder with a2.npy>. The direction has to
match MOODS in src/fx/mood.js."""
import sys
import cv2 as cv,numpy as np
from PIL import Image
X,Y,Z=-.914,.231,.407 # towards the sun: east, up, south
W,H=3600,2880;cell=20000/W
dem=np.load(sys.argv[1]+'/a2.npy',mmap_mode='r')
height=cv.resize(np.asarray(dem),(W,H),interpolation=cv.INTER_AREA)
# March every column of the picture towards the sun, one column a step.
y,z=Y/-X,Z/-X
h=height[:,0].copy();sun=np.empty_like(height);rows=np.arange(H,dtype='f4');at=0.
for x in range(W):
    # Sub-cell shift between two columns keeps long shadows straight.
    prev=np.interp(rows+z,rows,h)-cell*y
    sun[:,x]=np.clip(.80+(height[:,x]-prev)*.095,0,1)
    h=np.maximum(prev,height[:,x])
sun=cv.GaussianBlur(sun,(7,7),1.1)
dz,dx=np.gradient(height,cell)
light=np.clip((Y-X*dx-Z*dz)/np.sqrt((1+dx*dx+dz*dz)*(X*X+Y*Y+Z*Z)),0,1)
sky=np.asarray(Image.open('public/data/relief.jpg'))[...,2]
sky=cv.resize(sky,(W,H),interpolation=cv.INTER_AREA)
img=np.dstack((np.uint8(255*light),np.uint8(255*sun),sky))
Image.fromarray(img).save('public/data/evening.jpg',quality=84,subsampling=0,optimize=True)
