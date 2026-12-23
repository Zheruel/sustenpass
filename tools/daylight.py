"""Directional visibility and diffuse horizon, west ramp in morning sun.

Usage: python tools/daylight.py <folder with a2.npy>, then tools/evening.py."""
import sys
import cv2 as cv,numpy as np
from PIL import Image
dem=np.load(sys.argv[1]+'/a2.npy',mmap_mode='r')
Y,Z=.729,.179
height=cv.resize(dem,(5000,4000),interpolation=cv.INTER_AREA)
h=height[:,-1].copy()
sun=np.empty_like(height)
for x in reversed(range(height.shape[1])):
    step=round(x*Z)-round((x-1)*Z)
    h=np.roll(h,-step)-4*Y
    if step:h[-1 if step>0 else 0]=height[-1 if step>0 else 0,x]
    sun[:,x]=np.clip(.85+(height[:,x]-h)*.124,0,1)
    h=np.maximum(h,height[:,x])
sun=cv.GaussianBlur(sun,(5,5),.86)
dz,dx=np.gradient(height,4)
light=np.clip((Y-dx-Z*dz)/np.sqrt((1+dx*dx+dz*dz)*(1+Y*Y+Z*Z)),0,1)
def openness(z,cell,ways=24):
    """How much of the sky a slope gets, of what it would get if nothing but
    its own plane stood in the way. The shaders know which way it faces; this
    only holds what gorges, walls and mountains take away."""
    r,c=z.shape;flat=cv.GaussianBlur(z,(0,0),1.)
    gz,gx=np.gradient(flat,cell);ny=1/np.sqrt(1+gx*gx+gz*gz)
    got=np.zeros_like(z);whole=np.zeros_like(z)
    for k in range(ways):
        a=(k+.5)*2*np.pi/ways;ca,sa=np.cos(a),np.sin(a)
        rise=np.zeros_like(z)
        for step in np.geomspace(1.,2400/cell,15):
            m=np.float32([[1,0,ca*step],[0,1,sa*step]])
            b=cv.warpAffine(z,m,(c,r),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderMode=cv.BORDER_REPLICATE)
            np.maximum(rise,(b-flat)/(step*cell),out=rise)
        nh=-(gx*ca+gz*sa)*ny
        F=lambda t:nh*(t/2+np.sin(2*t)/4)+ny*np.sin(t)**2/2
        own=np.maximum(np.arctan2(-nh,ny),0);end=F(np.float32(np.pi/2))
        whole+=end-F(own);got+=end-F(np.maximum(own,np.arctan(rise)))
    return np.clip(got/np.maximum(whole,1e-4),0,1)
sky=openness(cv.resize(height,(2500,2000),interpolation=cv.INTER_AREA),8.)
sky=cv.resize(cv.GaussianBlur(sky,(0,0),.7),(5000,4000),interpolation=cv.INTER_LINEAR)
img=np.dstack((light,sun,sky))
Image.fromarray(np.uint8(255*np.clip(img,0,1))).save('public/data/relief.jpg',quality=93,subsampling=0)
road=np.fromfile('public/data/line.bin','f4').reshape(-1,14)
for i in [241,1700,2600,3480,5400,7426,8600,10602,10942,12500,14592,15960]:
 x,y,z=road[i,:3];print(i,img[round((z+7000)/4),round((x+10000)/4)].round(2))

