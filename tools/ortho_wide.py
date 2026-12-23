"""The same as ortho_light.py for the whole valley at 2 m a pixel, joined with
the fine tiles near the road. Writes wide.npy (8000x10000x3, reflectance)."""
import os,sys,glob;sys.path.insert(0,os.path.dirname(__file__))
from ortho_light import *
from concurrent.futures import ThreadPoolExecutor
RAW=os.environ['OUT'];cv.setNumThreads(4)
c=np.load('raw/c2.npy',mmap_mode='r');dem=np.load('raw/a2.npy').astype('f4')
gz,gx=np.gradient(cv.GaussianBlur(dem,(0,0),1.),2.);l=1/np.sqrt(1+gx*gx+gz*gz)
def cast2(h,az,el):
 a=np.radians(az);dx,dz=np.sin(a),-np.cos(a);t=np.tan(np.radians(el));v=np.full(h.shape,9.,'f4');d=2.
 while d<1500:
  q=cv.warpAffine(h,np.float32([[1,0,dx*d/2],[0,1,dz*d/2]]),h.shape[::-1],flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderMode=cv.BORDER_REPLICATE)
  v=np.minimum(v,(h+d*t-q)/(d*.03+1.5));d*=1.13
 return np.clip(v*.5+.5,0,1)
def part(box):
 y0,x0=box;P=128;H,Wd=2000,2000;ya,yb,xa,xb=max(0,y0-P),min(8000,y0+H+P),max(0,x0-P),min(10000,x0+Wd+P)
 s=np.s_[ya:yb,xa:xb];L=np.power(np.asarray(c[s],'f4')/255,2.2);az,el=(202,45) if x0+1000<4400*1 else (150,50)
 a,e=np.radians(az),np.radians(el);nd=np.maximum(0,(-gx[s]*np.sin(a)*np.cos(e)+np.sin(e)+gz[s]*np.cos(a)*np.cos(e))*l[s]);vis=cast2(dem[s],az,el)
 Y=L@W;lg=np.log(Y+.003);blue=np.log((L[...,2]+.003)/(L[...,0]+.003));y=dem[s]
 dark=1/(1+np.exp((lg+4.0)*3.2-blue*2.2+(vis-.5)*1.6));S=np.clip((np.clip(guided(lg,dark,7,.01),0,1)-.25)/.5,0,1)
 # Snow and ice: bright, or blue and not dark, high up.
 snow=np.clip((Y-.42)/.18,0,1)+np.clip((blue-.10)/.15,0,1)*np.clip((lg+3.4)/.6,0,1);snow=np.clip(snow,0,1)*np.clip((y-2050)/150,0,1);snow=cv.GaussianBlur(snow,(0,0),.8)
 S=S*(1-snow)
 shade=.30+.70*np.clip(nd/np.sin(e),0,1.35)**.75;lit=L/shade[...,None];q=lit@W;lit*=np.minimum(1,.55/np.maximum(q,1e-3))[...,None]
 use=(((1-S)*(1-snow))**3*(vis>.6)).astype('f4')
 if first:
  LIT[y0:y0+H,x0:x0+Wd]=lit[y0-ya:y0-ya+H,x0-xa:x0-xa+Wd];USE[y0:y0+H,x0:x0+Wd]=use[y0-ya:y0-ya+H,x0-xa:x0-xa+Wd];return
 around=np.asarray(AR[s])
 # Black without a reason is shade too.
 low=cv.GaussianBlur(lit@W,(0,0),7);S=np.maximum(S,np.clip((.55-low/np.maximum(around@W,.01))/.2,0,1)*(1-snow))
 m=(S+.002).astype('f4');ml=spread(lg,m,8);pattern=np.clip(np.exp((lg-ml)*.75),.35,2.4);mb=spread(blue,m,8);turn=np.clip((blue-mb)*.5,-.35,.35);tint=np.exp(np.stack((-turn*.6,0*turn,turn*.6),-1))
 A=lit*(1-S[...,None])+around*pattern[...,None]*tint*S[...,None];A=summer(np.clip(A,0,.7))
 fine=np.clip(np.exp((lg-cv.GaussianBlur(lg,(0,0),12))*.35),.75,1.15)
 A=A*(1-snow[...,None])+np.array([.74,.77,.80],'f4')*fine[...,None]*snow[...,None]
 out[y0:y0+H,x0:x0+Wd]=A[y0-ya:y0-ya+H,x0-xa:x0-xa+Wd]
out=np.zeros((8000,10000,3),'f4')
boxes=[(y,x) for y in range(0,8000,2000) for x in range(0,10000,2000)]
LIT=np.zeros((8000,10000,3),'f4');USE=np.zeros((8000,10000),'f4');first=True
with ThreadPoolExecutor(4) as ex:list(ex.map(part,boxes))
# Where no sun came near, the colour is known from space (ortho_s2.py), matched
# to what the sun shows of the same ground in this photo.
small=lambda a:cv.resize(a,(2500,2000),interpolation=cv.INTER_AREA)
u=small(USE);q=small(LIT*USE[...,None])/np.maximum(u,1e-4)[...,None];del LIT
z=np.load(RAW+'/s2.npy').astype('f4')/255;ice=np.clip((z.min(-1)-.78)/.16,0,1);y2=np.maximum(z@W,.01)
F=np.stack([z[...,0],z[...,1],z[...,2],np.sqrt(y2),y2*y2,np.ones_like(y2)],-1);k=(u>.8)&(ice<.05);k[::3]=False
C=np.linalg.lstsq(F[k],np.sqrt(np.clip(q[k],0,1)),rcond=None)[0];AR=np.clip(F@C,.12,.8)**2;print('fit',np.abs(np.sqrt(AR[k])-np.sqrt(np.clip(q[k],0,1))).mean((0)))
AR=AR*(1-ice[...,None])+np.array([.70,.73,.76],'f4')*ice[...,None];del q
np.save(RAW+'/around.npy',AR.astype('f4'));AR=cv.resize(AR,(10000,8000),interpolation=cv.INTER_LINEAR);first=False
with ThreadPoolExecutor(4) as ex:list(ex.map(part,boxes))
# Near the road the fine tiles know better; they come in over 400 m.
fine=np.zeros_like(out);M=np.zeros(out.shape[:2],'u1')
for p in glob.glob(RAW+'/alb/*.npy'):
 E,N=map(int,os.path.basename(p)[:-4].split('-'));j=((E-2673)*1000+10000)//2;i=((1175-N)*1000+7000)//2
 fine[i:i+500,j:j+500]=cv.resize(np.load(p).astype('f4')/65535,(500,500),interpolation=cv.INTER_AREA);M[i:i+500,j:j+500]=1
w=np.clip(cv.distanceTransform(np.pad(M,1),cv.DIST_L2,5)[1:-1,1:-1]/200,0,1);w=(w*w*(3-2*w))[...,None];np.save(RAW+'/feather.npy',np.uint8(w[...,0]*255));out=out*(1-w)+fine*w;del fine
np.save(RAW+'/wide.npy',np.clip(out*65535,0,65535).astype('u2'))
cv.imwrite(RAW+'/wide.jpg',np.uint8(255*np.clip(cv.resize(out,(2000,1600),interpolation=cv.INTER_AREA)*1.3,0,1)**(1/2.2))[...,::-1])
