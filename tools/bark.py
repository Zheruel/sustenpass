"""Bark used by the roadside forest. Run from play with tools/bark.py.

Sources (CC0)
  Dimitrios Savva, Pine Bark, https://polyhaven.com/a/pine_bark
  https://polyhaven.com/a/bark_brown_02
  WiseMan42, https://commons.wikimedia.org/wiki/File:Birch_bark_from_Denmark.jpg
  Poly Haven Tree Small 02 retained for the fallen timber.
"""
import os
from pathlib import Path
import cv2 as cv
import numpy as np
from PIL import Image
import requests
from materials import get,cache

SIZE=768
BORDER=9
N=SIZE-2*BORDER

def read(path):
    return np.asarray(Image.open(path).convert('RGB'),dtype='f4')/255.

def smooth(a,s):
    return cv.GaussianBlur(a,(0,0),s)

def tile(c):
    """Wrap a narrow overlap. Splice opposite edges inside a feather
    strip so both colour and slope remain continuous across the join."""
    for axis in (0,1):
        m=c.shape[axis]//8
        c=np.swapaxes(c,0,axis)
        t=(.5-.5*np.cos(np.linspace(0,np.pi,m,dtype='f4')))[:,None,None]
        c=np.concatenate([c[-m:]*(1-t)+c[:m]*t,c[m:-m]])
        c=np.swapaxes(c,0,axis)
    return cv.resize(c,(N,N),interpolation=cv.INTER_AREA)

def paper():
    path=cache/'Birch_bark_from_Denmark.jpg'
    if not path.exists():
        r=requests.get('https://upload.wikimedia.org/wikipedia/commons/4/4b/'+path.name,timeout=60)
        r.raise_for_status()
        path.write_bytes(r.content)
    a=read(path)
    # Estimate the photograph's light across the cylinder using the white
    # paper layer. Also remove the blue cast on the shaded half.
    white=np.percentile(a[475:1420],93,axis=0).astype('f4')
    white=cv.GaussianBlur(white[None,:,:],(255,1),44)[0]
    a=np.clip(a/np.maximum(.17,white)*np.float32([.775,.76,.716]),.04,.96)
    # The upper patch is clean paper. The lower includes fissures on
    # mature bark. Keep both layers for blending on the trunk.
    fine=tile(a[515:1362,631:1750])
    older=tile(a[878:2612,196:2425])
    return fine,older

def relief(c):
    # Small edges of peeling paper as a shallow relief map. The larger
    # brightness variation is colour, so leave it out of the relief.
    g=np.mean(c,axis=-1)
    h=smooth(g,.74)*1.5+smooth(g,2.2)*.85-smooth(g,14)*.92
    y,x=np.gradient(h)
    v=np.dstack([-x*2.,y*2.,np.ones_like(h)])
    return .5+.5*v/np.linalg.norm(v,axis=-1,keepdims=True)

def scan(name):
    resize=lambda a:cv.resize(a,(N,N),interpolation=cv.INTER_AREA)
    c=resize(read(get(name)))
    n=resize(read(get(name,'nor_gl')))
    h=resize(read(get(name,'Displacement'))[...,0].copy())
    # Enclose shadow only in the deeper cracks between plates.
    return c*np.clip(.997+2.25*(h-smooth(h,7)),.68,1.08)[...,None],n

def main():
    c=np.empty((2*SIZE,2*SIZE,3),'f4')
    normal=np.empty_like(c)
    def slot(i,col,n):
        j,k=divmod(i,2)
        for out,a in [(c,col),(normal,n)]:
            out[j*SIZE:(j+1)*SIZE,k*SIZE:(k+1)*SIZE]=np.pad(a,((BORDER,BORDER),(BORDER,BORDER),(0,0)),mode='wrap')
    slot(0,*scan('pine_bark'))
    slot(1,*scan('bark_brown_02'))
    young,old=paper()
    slot(2,young,relief(young))
    # The fourth diffuse quadrant is still used by deadfall. Its
    # unused normal slot can carry the coarser silver birch layer.
    folder=Path(os.environ.get('SCANS',cache))
    fallen=folder/'tree_small_02_diff_2k.png'
    sheet=np.asarray(Image.open(fallen).convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS))
    c[SIZE:,SIZE:]=sheet/255.
    normal[SIZE:,SIZE:]=np.pad(old,((BORDER,BORDER),(BORDER,BORDER),(0,0)),mode='wrap')
    def image(a):return Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1'))
    image(c).save('public/art/bark.jpg',quality=91,optimize=True)
    image(normal).save('public/art/barkN.webp',quality=87,method=6)

if __name__=='__main__':main()
