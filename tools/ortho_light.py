"""Take the sun of the day out of the aerial photo: what stays is the colour
of the ground. Sun from the shape of the land, cast shadows marched over the
surface model, their edges fitted to the photo.  python ortho_light.py RAW B TILE..."""
import os,sys,glob,numpy as np,cv2 as cv
from concurrent.futures import ProcessPoolExecutor
RAW=os.environ['OUT']
def sun_of(E):return (202,45) if E<2676 else (150,50)
def load(kind,E,N):
 p=f'{RAW}/{kind}/{E}-{N}.npy'
 return np.load(p) if os.path.exists(p) else None
dem2=None
def wide(E,N,pad):
 """Heights at 0.5 m with a margin: fine where there is a tile, else from 2 m."""
 global dem2
 if dem2 is None:dem2=np.load('raw/a2.npy',mmap_mode='r')
 x0=(E-2673)*1000-pad;z0=(1175-N)*1000-pad;n=(1000+2*pad)
 i=int((z0+7000)//2);j=int((x0+10000)//2);m=n//2
 h=np.array(dem2[max(0,i):i+m,max(0,j):j+m],'f4')
 h=np.pad(h,((max(0,-i),0),(max(0,-j),0)),mode='edge');h=np.pad(h,((0,m-h.shape[0]),(0,m-h.shape[1])),mode='edge')
 h=cv.resize(h,(n*2,n*2),interpolation=cv.INTER_CUBIC)
 for e in (-1,0,1):
  for k in (-1,0,1):
   a=load('a05',E+e,N+k)
   if a is None:continue
   s=surface(E+e,N+k,a);oy=(pad*2)-k*2000;ox=(pad*2)+e*2000
   y0,y1=max(0,oy),min(n*2,oy+2000);xa,xb=max(0,ox),min(n*2,ox+2000)
   if y1>y0 and xb>xa:h[y0:y1,xa:xb]=s[y0-oy:y1-oy,xa-ox:xb-ox]
 return h
def surface(E,N,a):
 p=f'raw/h0.5/{E}-{N}.tif'
 if not os.path.exists(p):return a
 import rasterio
 with rasterio.open(p) as f:h=f.read(1)
 h=cv.resize(h,(2000,2000)) if h.shape!=(2000,2000) else h
 return np.where((h>a)&(h<a+60),h,a).astype('f4')
def cast(h,az,el):
 """1 in the sun, 0 in shadow, with a soft edge."""
 a=np.radians(az);dx,dz=np.sin(a),-np.cos(a);t=np.tan(np.radians(el));v=np.full(h.shape,9.,'f4');H,W=h.shape;d=1.
 while d<420:
  M=np.float32([[1,0,dx*d*2],[0,1,dz*d*2]])
  q=cv.warpAffine(h,M,(W,H),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderMode=cv.BORDER_REPLICATE)
  v=np.minimum(v,(h+d*t-q)/(d*.02+.35));d*=1.09 if d>8 else 1.25
 return np.clip(v*.5+.5,0,1)
def guided(I,p,r,eps):
 b=lambda x:cv.blur(x,(r,r));mI,mp=b(I),b(p);a=(b(I*p)-mI*mp)/(b(I*I)-mI*mI+eps);return b(a)*I+b(mp-a*mI)
W=np.array([.2126,.7152,.0722],'f4')
def spread(x,m,s):
 """Mean of x where m counts, reaching as far as it has to."""
 out=None
 for k in (s,s*3,s*9):
  f=max(1,int(k/6));sm=lambda a:cv.resize(a,(a.shape[1]//f,a.shape[0]//f),interpolation=cv.INTER_AREA)
  mm=cv.GaussianBlur(sm(m),(0,0),k/f);v=cv.GaussianBlur(sm(x*(m[...,None] if x.ndim>2 else m)),(0,0),k/f)
  q=v/(np.maximum(mm,1e-4)[...,None] if x.ndim>2 else np.maximum(mm,1e-4));q=cv.resize(q,(m.shape[1],m.shape[0]));w=np.clip(cv.resize(mm,(m.shape[1],m.shape[0]))*8,0,1)
  if x.ndim>2:w=w[...,None]
  if out is None:out=q*w;left=1-w
  else:out=out+q*left*w;left=left*(1-w)
 return out+q*left
def summer(A):
 """September to July: heath and dry grass turn green, rock stays rock."""
 y=np.maximum(A@W,1e-4)[...,None];c=A/y;r,g,b=c[...,0],c[...,1],c[...,2]
 plant=np.clip((.84-b)/.26,0,1)*np.clip((.42-y[...,0])/.16,0,1)      # little blue: something grows here
 brown=np.clip((r-g+.10)/.42,0,1)*plant
 r2=r*(1-.13*plant-.21*brown);g2=g*(1+.01*plant+.02*brown);b2=b*(1-.10*plant)
 c=np.stack((r2,g2,b2),-1);c/=np.maximum(c@W,1e-4)[...,None]
 return c*y*(1+.10*brown[...,None])
road=None
def one(key):
 global road
 cv.setNumThreads(2)
 from scipy.spatial import cKDTree
 E,N=key;c=load('o05',E,N).astype('f4')/255;L=np.power(c,2.2);az,el=sun_of(E);pad=250
 g=load('a05',E,N);top=surface(E,N,g);G=cv.GaussianBlur(np.pad(g,8,mode='edge'),(0,0),1.6);gz,gx=np.gradient(G,.5);gx=gx[8:-8,8:-8];gz=gz[8:-8,8:-8];l=1/np.sqrt(1+gx*gx+gz*gz)
 a,e=np.radians(az),np.radians(el);nd=np.maximum(0,(-gx*np.sin(a)*np.cos(e)+np.sin(e)+gz*np.cos(a)*np.cos(e))*l)
 vis=cast(wide(E,N,pad),az,el)[pad*2:-pad*2,pad*2:-pad*2]
 Y=L@W;lg=np.log(Y+.003);blue=np.log((L[...,2]+.003)/(L[...,0]+.003))
 # Shadow is what the photo shows as dark and blue. The model helps in doubt.
 dark=1/(1+np.exp((lg+4.0)*3.2-blue*2.2+(vis-.5)*1.6));S=np.clip(guided(lg,dark,9,.01),0,1);S=cv.GaussianBlur(S,(0,0),1.)
 S=np.clip((S-.25)/.5,0,1)
 shade=.30+.70*np.clip(nd/np.sin(e),0,1.35)**.75
 lit=L/shade[...,None]/1.0
 y=lit@W;lit*=np.minimum(1,.55/np.maximum(y,1e-3))[...,None]
 # What stands on the ground is built in three dimensions: not here too.
 tall=cv.GaussianBlur((top-g>1.6).astype('f4'),(0,0),1.5);tall=np.clip(tall*2.2,0,1)
 x0=(E-2673)*1000;z0=(1175-N)*1000
 if road is None:road=np.load('raw/road.npy')[:,[0,2]]
 near=road[(np.abs(road[:,0]-x0-500)<520)&(np.abs(road[:,1]-z0-500)<520)];R=np.zeros((2000,2000),'u1')
 if len(near):
  q=np.round((near-[x0,z0])*2*16).astype('i4');cut=np.where(np.abs(np.diff(near,axis=0)).sum(1)>5)[0]+1
  for part in np.split(q,cut):cv.polylines(R,[part.reshape(-1,1,2)],False,255,20,cv.LINE_AA,4)
 R=cv.GaussianBlur(R.astype('f4')/255,(0,0),1.5);R=np.clip(R*1.6,0,1)
 use=(1-S)*(1-tall)*(1-R)
 wideA=np.load(RAW+'/around.npy',mmap_mode='r')
 mx,mz=np.meshgrid((x0+10000+(np.arange(2000)+.5)/2)/8-.5,(z0+7000+(np.arange(2000)+.5)/2)/8-.5);far=cv.remap(np.asarray(wideA),mx.astype('f4'),mz.astype('f4'),cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
 # Close to lit ground its own colour, the wide one in between.
 mm=cv.GaussianBlur(use.astype('f4'),(0,0),14);own=cv.GaussianBlur(lit*use.astype('f4')[...,None],(0,0),14)/np.maximum(mm,1e-4)[...,None];kk=np.clip((mm-.05)*4,0,1)[...,None];kk=kk*.7;around=own*kk+far*(1-kk)
 own_=lit@W;low=cv.GaussianBlur(own_,(0,0),24);S=np.maximum(S,np.clip((.5-low/np.maximum(far@W,.01))/.2,0,1)*(1-tall))
 # In the shade: colour from the sunlit ground around, pattern from the photo.
 m=(S*(1-tall)*(1-R)+.002).astype('f4');ml=spread(lg,m,24);pattern=np.clip(np.exp((lg-ml)*.75),.35,2.4)
 mb=spread(blue,m,24);turn=np.clip((blue-mb)*.5,-.35,.35);tint=np.exp(np.stack((-turn*.6,0*turn,turn*.6),-1))
 shaded=around*pattern[...,None]*tint
 A=lit*(1-S[...,None])+shaded*S[...,None]
 ground=around*(.82+.18*np.clip(np.exp(lg-cv.GaussianBlur(lg,(0,0),8)),.4,1.6))[...,None]
 k=np.maximum(R,tall)[...,None];A=A*(1-k)+ground*k*(1-.25*tall[...,None])
 A=summer(np.clip(A,0,.7))
 np.save(f'{RAW}/alb/{E}-{N}.npy',np.clip(A*65535,0,65535).astype('u2'))
 return key,round(float(np.median(A@W)),3),round(float(S.mean()),2)
if __name__=='__main__':
 os.makedirs(RAW+'/alb',exist_ok=True)
 ks=[tuple(map(int,os.path.basename(p)[:-4].split('-'))) for p in sorted(glob.glob(RAW+'/o05/*.npy'))]
 if sys.argv[1:]:ks=[k for k in ks if f'{k[0]}-{k[1]}' in sys.argv[1:]]
 with ProcessPoolExecutor(5) as ex:
  for r in ex.map(one,ks):print(*r,flush=True)
