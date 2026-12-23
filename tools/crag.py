"""Jointed gneiss for the road cuts: public/art/crag.jpg (normal x, y, hollows),
cragT.jpg (tone of the block, rust, height) and public/data/crag.bin (height in
10 cm cells, for the mesh). One tile is 24 m along the road and 12 m up, and
repeats both ways. Shape and surface use the same map, so an edge you see is an
edge that is there. Photographs of the pass were only looked at."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
W,H,LX,LY=2048,1024,24.,12.
rng=np.random.default_rng(2224)
X,Y=np.meshgrid((np.arange(W)+.5)*LX/W,(np.arange(H)+.5)*LY/H)
fx,fy=np.meshgrid(np.fft.fftfreq(W,LX/W),np.fft.fftfreq(H,LY/H))
def noise(lx,ly,p=None):
    """Periodic noise. lx, ly: size of its features in metres; p: falls as f^-p below that size."""
    f=np.sqrt((fx*lx)**2+(fy*ly)**2);k=np.exp(-f*f*2) if p is None else 1/(1+f**2)**(p/2)
    v=np.fft.ifft2(np.fft.fft2(rng.standard_normal((H,W)))*k).real;v-=v.mean();return v/v.std()
blur0=lambda a:gaussian_filter(a,.25*W/LX,mode='wrap')
wrap=lambda a,l:(a+l/2)%l-l/2
rag=[noise(.22,.26,2.7)*.012 for _ in 'xy']
U=X+.05*noise(2.5,3)+.02*noise(.7,1.2)+rag[0];V=Y+.05*noise(2.5,3)+.02*noise(.9,.7)+rag[1]
# Three families of joints: two steep ones and one that dips. Big bodies first,
# each split again by straight lines until the blocks have their size. A crack
# ends where it meets an older one, as in the real rock.
bodies=[(x*LX/4+rng.uniform(-1.2,1.2),(y+.5*(x%2))*LY/2+rng.uniform(-1.3,1.3)) for x in range(4) for y in range(2)]
near=np.full((H,W),1e9);second=near.copy();body=np.zeros((H,W),int)
for i,(x,y) in enumerate(bodies):
    ex,ey=wrap(U-x,LX),wrap(V-y,LY);d=np.hypot(ex+.25*ey,ey*.6);c=d<near;second=np.where(c,near,np.minimum(second,d));body=np.where(c,i,body);near=np.where(c,d,near)
joint=((second-near)/1.3).ravel();crack=np.full(W*H,9.);z=np.zeros(W*H);tone=np.zeros(W*H);rusty=np.zeros(W*H);area=LX/W*LY/H
# Most of the wall is calm: slabs of two to five square metres. In a few
# zones the rock is broken small.
broken=np.clip(noise(3.2,2.6)*1.1-.75,0,1).ravel()
def split(k,x,y,depth,open_):
    w,h=np.ptp(np.percentile(x,(4,96))),np.ptp(np.percentile(y,(4,96)));size=len(k)*area
    if size<np.exp(rng.normal(1.05,.55)-3.1*broken[k].mean()) or min(w,h)<.2 or depth>7:
        z[k]+=np.clip(rng.normal(0,.06),-.12,.12)+np.clip(rng.normal(0,.13),-.28,.28)*(x-x.mean())+np.clip(rng.normal(0,.10),-.2,.2)*(y-y.mean())
        tone[k]+=rng.normal(0,.13);rusty[k]+=max(0,rng.normal(-.12,.3));return
    a=rng.normal(1.45,.16)if h>w*rng.uniform(1.1,2.2)else rng.choice([rng.normal(.13,.07),rng.normal(-.3,.1)],p=[.86,.14])
    e=np.cos(a)*x+np.sin(a)*y;o=np.quantile(e,rng.uniform(.28,.72));e=e-o;s=e>0
    wide=open_*rng.random()**1.6
    if wide>.3:joint[k]=np.minimum(joint[k],np.abs(e)/min(1,wide+.25))
    else:crack[k]=np.minimum(crack[k],np.abs(e))
    step=rng.normal(0,.15)*open_**.5
    for m,g in((s,1),(~s,-1)):
        z[k[m]]+=g*step;split(k[m],x[m],y[m],depth+1,open_*.74)
for i,(x,y) in enumerate(bodies):
    k=np.flatnonzero(body==i);z[k]+=rng.uniform(-.13,.13);tone[k]+=rng.uniform(.3,.6)
    split(k,wrap(U.ravel()[k]-x,LX),wrap(V.ravel()[k]-y,LY),0,1.)
joint,crack,z,tone,rusty=[v.reshape(H,W) for v in(joint,crack,z,tone,rusty)]
U%=LX;V%=LY
# Where blasting crushed the face: small flat chips.
G=.42;gx,gy=int(LX/G),int(LY/G);pt=rng.random((gy,gx,2));tilt=rng.normal(0,.24,(gy,gx,2));lift=rng.normal(0,.022,(gy,gx))
u,v=U/LX*gx,V/LY*gy;iu,iv=u.astype(int),v.astype(int);best=np.full((H,W),9.);second=best.copy();chip=np.zeros((H,W))
for dj in(-1,0,1):
    for di in(-1,0,1):
        a,b_=(iv+dj)%gy,(iu+di)%gx;ex=(u-iu-di-pt[a,b_,0])*G*1.5;ey=(v-iv-dj-pt[a,b_,1])*G*.75;d=np.hypot(ex,ey)
        h=lift[a,b_]+tilt[a,b_,0]*ex+tilt[a,b_,1]*ey;c=d<best;second=np.where(c,best,np.minimum(second,d));chip=np.where(c,h,chip);best=np.where(c,d,best)
crushed=np.clip(noise(2.2,2.6)*.4-.1,0,.6)+.75*broken.reshape(H,W);crushed=np.clip(blur0(crushed),0,1)
z+=chip*(.06+.9*crushed)
# Joints open and close along their way: a gap here, a hairline there, then
# grown shut. Edges are worn first, then sharp.
gape=np.clip(noise(.9,1.1)*.5+.12,0,1)**1.3;thin=np.clip(noise(.5,.7)*.5+.45,.06,1);w0=.008+.016*np.clip(noise(1.3,1.3)*.4+.4,0,1)
z-=gape*(.08*np.exp(-(joint/w0)**1.5)+.03*np.exp(-joint/.10))+.012*thin*np.exp(-(joint/.007)**1.5)+gape*.02*np.exp(-(crack/.010)**1.5)+.007*thin*np.exp(-(crack/.007)**1.5)+.006*np.exp(-crack/.06)
z-=.010*crushed*np.exp(-(second-best)/.02)
z+=.011*noise(.6,.8,2.5)+.0021*noise(.05,.8,2.)*(1-.6*crushed)+.0016*noise(.06,.06)
z-=z.mean();print('height',z.min(),z.max(),z.std())
dx=LX/W;gx_=np.clip((np.roll(z,-1,1)-np.roll(z,1,1))/2/dx,-2.6,2.6);gy_=np.clip((np.roll(z,-1,0)-np.roll(z,1,0))/2/dx,-2.6,2.6);l=np.sqrt(1+gx_**2+gy_**2)
blur=lambda a,m:gaussian_filter(a,m/dx,mode='wrap')
hollow=np.clip(1.02-3.4*np.maximum(0,blur(z,.03)-z)-1.5*np.maximum(0,blur(z,.14)-z)-.75*np.maximum(0,blur(z,.5)-z),.16,1)
rusty=np.clip(rusty+.3*noise(1.5,2.5)-.12,0,1)
# Rust runs down from where water leaves the joints.
run=np.clip(noise(.13,1.9)*.5+.25,0,1)*np.clip(noise(1.1,1.8)*.6,0,1)
rust=np.clip(rusty*(.55+.45*np.clip(.5+.4*noise(.12,.4),0,1))+.6*run,0,1)
enc=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)[::-1]
Image.fromarray(np.dstack([enc(.5-.5*gx_/l),enc(.5-.5*gy_/l),enc(hollow)])).save('public/art/crag.jpg',quality=88,subsampling=0)
t=Image.fromarray(np.dstack([enc(.05+tone),enc(rust),enc(.5+z)]))
t.resize((1024,512),Image.BOX).save('public/art/cragT.jpg',quality=90,subsampling=0)
# For the mesh: smoothed to what its triangles can carry. Row 0 is the bottom.
s=blur(z,.085);cell=s.reshape(120,H//120,-1)if H%120==0 else np.asarray(Image.fromarray(s.astype(np.float32)).resize((240,120),Image.BOX))
np.clip((cell+.8)/1.6*255+.5,0,255).astype(np.uint8).tofile('public/data/crag.bin')
sun=np.array([-.5,.55,.67]);sh=np.clip(-gx_/l*sun[0]-gy_/l*sun[1]+sun[2]/l,0,1);g=(.22*hollow+.85*sh*np.clip(hollow*1.3,0,1))[...,None]*(np.array([.62,.61,.59])*(.75+.5*tone[...,None])*(1-rust[...,None])+rust[...,None]*np.array([.6,.4,.22]))
Image.fromarray((np.clip(g,0,1)**.8*255).astype(np.uint8)[::-1]).save('.tmp/crag.png')
