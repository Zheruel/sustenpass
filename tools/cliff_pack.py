"""The scanned cut to the maps of the game: crag.jpg (normal x, y, hollow),
cragT.jpg (tone, rust, height) and crag.bin (height every 10 cm for the mesh)."""
import cv2,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
rd=lambda q:cv2.imread(f'../v3raw/cliff/cliff_{q}.png',-1)[...,[2,1,0]].astype(np.float32)/65535
c,n,o,z=(rd(q) for q in 'cnoz');W,H=2048,1024;px=c.shape[1]/24
z=(.5-z[...,0])/-.2;z-=np.median(z) # metres, forward is positive
blur=lambda a,m:gaussian_filter(a,m*px,mode='wrap')
# Long swells belong to the wall itself: keep what is smaller than a few metres.
z=z-blur(z,2.2);z=np.clip(z,-.75,.75)
hollow=np.clip(1.05-2.2*np.maximum(0,blur(z,.05)-z)-1.1*np.maximum(0,blur(z,.2)-z)-.55*np.maximum(0,blur(z,.7)-z),.2,1)*np.clip(o[...,0],0,1)**.6
r=c*c;lum=r@np.float32([.2126,.7152,.0722]);t=np.sqrt(lum);t=t/np.maximum(blur(t,1.6),.05)*.5
warm=np.clip((r[...,0]-r[...,2])/np.maximum(lum,.01)-1.0,0,1.5)/1.5
small=lambda a,s=(W,H):cv2.resize(a,s,interpolation=cv2.INTER_AREA);enc=lambda a:(np.clip(a,0,1)*255+.5).astype('uint8')
Image.fromarray(np.dstack([enc(small(n[...,0])),enc(small(n[...,1])),enc(small(hollow))])).save('public/art/crag.jpg',quality=90,subsampling=0)
Image.fromarray(np.dstack([enc(small(t)),enc(small(warm)),enc(small(.5+z*.6))])).save('public/art/cragT.jpg',quality=88,subsampling=0)
s=small(blur(z,.05),(240,120))[::-1];np.clip((s+.8)/1.6*255+.5,0,255).astype('uint8').tofile('public/data/crag.bin')
print('z',np.percentile(z,(1,50,99)).round(2),'tone',np.percentile(t,(1,50,99)).round(2),'warm',warm.mean().round(3))
Image.fromarray(np.vstack([np.hstack([enc(cv2.resize(x,(1000,500),interpolation=cv2.INTER_AREA)) for x in p]) for p in ((np.dstack([t]*3),np.dstack([hollow]*3)),(c,np.dstack([.5+z*.6]*3)))])).save('.tmp/v3/cliff.jpg')
