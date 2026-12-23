"""Tiles of plants to two pictures: colour with cover, normal with flowers marked.
turf_pack.py ../v3raw/turf/t turf 8 | ../v3raw/shrub/b shrub 4"""
import cv2,numpy as np,sys
from PIL import Image
src,name,count=sys.argv[1],sys.argv[2],int(sys.argv[3]);W,H=1024,512;T=count//2*H
C=np.zeros((T,2048,4),np.float32);N=np.zeros((T,2048,3),np.float32);greens=[]
def small(a,al):
 k=cv2.resize(al,(W,H),interpolation=cv2.INTER_AREA);return cv2.resize(a*al[...,None],(W,H),interpolation=cv2.INTER_AREA)/np.maximum(k,1e-4)[...,None],k
def bleed(rgb,al):
 m=(al>.06).astype(np.float32);out=rgb*m[...,None];acc=m.copy()
 for k in (3,7,15,31,63,127):
  b=cv2.blur(out*acc[...,None],(k,k));w=cv2.blur(acc,(k,k));f=(acc<.5)&(w>1e-3);out[f]=(b/np.maximum(w,1e-6)[...,None])[f];acc=np.maximum(acc,(w>1e-3)*.51)
 return out
for i in range(count):
 c,n,o=[cv2.imread(f'{src}{i}_{q}.png',-1)[...,[2,1,0,3]].astype(np.float32)/65535 for q in 'cno']
 al=c[...,3];un=lambda a:a[...,:3]
 cc,k=small(un(c),al);nn,_=small(un(n),n[...,3]);oo,_=small(un(o),o[...,3])
 flower=np.clip(nn[...,2],0,1);ao=np.clip(oo[...,:1],0,1)**.35
 cc=cc*(ao*(1-flower[...,None])+flower[...,None]*ao**.4)
 g=(k>.5)&(flower<.3);greens.append(cc[g].mean(0));nn[...,2]=flower
 y,x=i//2*H,i%2*W
 # A flower is small: keep a little more of it than it covers.
 k=np.clip(k*(1.15+.5*flower),0,1);k[0]=0;k[:,0]=k[:,-1]=0
 C[y:y+H,x:x+W,:3]=bleed(cc,k);C[y:y+H,x:x+W,3]=k;N[y:y+H,x:x+W]=bleed(nn,k)
print('green',np.round(np.mean(greens,0),3),[np.round(g,2).tolist() for g in greens])
Image.fromarray((np.clip(C,0,1)*255+.5).astype('uint8'),'RGBA').save(f'public/art/{name}.webp',quality=90,method=5,exact=True)
Image.fromarray((np.clip(N,0,1)*255+.5).astype('uint8')).save(f'public/art/{name}N.webp',quality=86,method=5)
