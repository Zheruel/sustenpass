"""High-contrast night map for the dashboard display, using the same survey as the road."""
import cv2 as cv
import numpy as np
from pathlib import Path
import json
from PIL import Image
cv.setNumThreads(3)
a=np.load('raw/a2.npy',mmap_mode='r')
photo=np.load('raw/c2.npy',mmap_mode='r')
x,z=-4680,-2384
i=(z+7000)//2;j=(x+10000)//2
crop=np.s_[i:i+2048,j:j+5120]
h=cv.GaussianBlur(a[crop],(0,0),2)
q=photo[crop].astype(np.float32)
green=cv.GaussianBlur(q[:,:,1]-.46*q[:,:,0]-.54*q[:,:,2],(0,0),8)
woods=np.clip((green-5)/25,0,1)
dz,dx=np.gradient(h)
s=np.clip((.3*dx+dz)/np.hypot(np.hypot(dx,dz),1.5),-.7,.7)
width=np.clip(np.hypot(dx,dz)*1.25,1.5,3.8)
contours=.71*np.clip(width-np.abs(((h+20)%40)-20),0,1)+.46*np.clip(width*2-np.abs(((h+80)%160)-80),0,1)
img=np.array([25,34,41])+(s*11+contours*21)[:,:,None]+np.array([-2,10,5])*woods[:,:,None]
img=np.uint8(np.clip(img,0,255)).copy()
D=Path('public/data')
def read(k):return json.loads((D/(k+'.json')).read_text())
def project(pts):return np.int32((np.array(pts)-[x,z])*.5+.5)
for elev,coords in read('lakes'):
 cv.fillPoly(img,[project(coords)],(31,83,115),cv.LINE_AA)
for name,a in read('water')[0]:
 path=project(np.array(a)[:,[0,2]])
 cv.polylines(img,[path],False,(28,81,109) if name else (32,62,81),2 if name=='Gadmerwasser' else 1,cv.LINE_AA)
for name,a in read('paths'):
 path=project(np.array(a)[:,[0,2]])
 cv.polylines(img,[path],False,(83,91,99) if a[0][4]>1.35 else (61,68,72),2 if a[0][4]>1.35 else 1,cv.LINE_AA)
for centre,st,d,k,vertices,wall,roof,sections in read('buildings'):
 pts=project((np.array(vertices).reshape(-1,3)*.01+centre)[:,[0,2]])
 if roof:
    poly=cv.convexHull(pts[np.array(roof)])
    cv.fillConvexPoly(img,poly,(76,82,89),cv.LINE_AA)
Image.fromarray(img).save('public/art/atlas.jpg',quality=84,optimize=True)

