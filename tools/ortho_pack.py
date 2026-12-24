"""Tiles for src/world/survey.js. Colour is the square root of reflectance.
near: 512 px for 256 m, colour and relief (normal x, z, hollow).
mid: 512 px for 1024 m, colour. valley.jpg: everything at 2.5 m.
Use --valley-only to rebuild the wide survey without touching streamed tiles."""
import os,sys,glob,json,struct,io,numpy as np,cv2 as cv
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
from scipy.spatial import cKDTree
from PIL import Image
RAW=os.environ['OUT'];DST=os.environ['DST'];cv.setNumThreads(1)
REACH=float(os.environ.get('NEAR','480'))
SRC=os.environ.get('SRC','raw')
dem=np.load(os.path.join(SRC,'a2.npy'),mmap_mode='r');FE=np.load(RAW+'/feather.npy',mmap_mode='r');WI=np.load(RAW+'/wide.npy',mmap_mode='r')
def tidy(A,h):
 """Snow in a blue shade is still white."""
 k=np.clip((h-1965)/20,0,1);y=np.maximum(A.mean(-1),1e-4);b=A[...,2]/y;s=np.clip((b-1.13)/.12,0,1)*k*np.clip((y-.05)/.08,0,1)
 white=np.clip(y*2.2,.42,.72)[...,None]*np.array([.97,1.,1.03],'f4');A=A*(1-s[...,None])+white*s[...,None]
 # Slopes that never see the sun came out brown or violet. Alder, heath and
 # grass grow there: as dark, but green.
 L=np.maximum(A@np.array([.2126,.7152,.0722],'f4'),1e-4);dim=np.clip((.115-L)/.05,0,1)*np.clip((2250-h)/250,0,1)*np.clip((A[...,0]/np.maximum(A[...,1],1e-4)-.86)/.14,0,1)*.85
 G=L[...,None]*np.array([.86,1.09,.52],'f4')*1.12;return A*(1-dim[...,None])+G*dim[...,None]
def jpg(a,q):
 f=io.BytesIO();Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5)).save(f,'JPEG',quality=q,subsampling=0 if q>84 else 2,optimize=True);return f.getvalue()
def valley():
 """Reduce the 2 m linear survey once. Keep the colour of the wide aerial,
 but recover local changes smaller than a 10 m shelf before JPEG encoding.
 Work across strip borders so they never draw a line through a mountain."""
 size=(8000,6400)
 rgb=np.empty((size[1],size[0],3),'u1')
 for z in range(0,8000,400):
  lo,hi=max(0,z-20),min(8000,z+420)
  h=np.asarray(dem[lo:hi],'f4')
  a=tidy(np.asarray(WI[lo:hi],'f4')/65535,h)
  # In deep shade the aerial fill interprets some bare gneiss as grass.
  # Keep moss on ledges, taper it away on sheer rock and above the snow.
  dz,dx=np.gradient(h,2.)
  cliff=np.clip((dx*dx+dz*dz-.75)*.32,0,1)
  bare=np.maximum(cliff*np.clip((h-1480)/680,0,1),np.clip((h-2210)/460,0,1))
  l=a@np.array([.2126,.7152,.0722],'f4')
  mask=bare*np.clip((a[...,1]-a[...,2])/(l+.005)*2,0,1)
  a+=(l[...,None]*np.array([1.028,.998,.945],'f4')-a)*mask[...,None]*.89
  # Apply a bounded relative adjustment only to middle values. This
  # leaves both snow highlights and the shade under firs intact.
  low=cv.GaussianBlur(l,(0,0),2.3)
  finer=(l-cv.GaussianBlur(l,(0,0),.78))*.79+(l-low)*.24
  a*=1+np.clip(finer/(low+.045),-.27,.34)[...,None]
  part=cv.resize(a[z-lo:z-lo+400],(size[0],320),interpolation=cv.INTER_AREA)
  rgb[z*4//5:z*4//5+320]=np.uint8(np.sqrt(np.clip(part,0,1))*255+.5)
 out=os.path.join(DST,'valley.jpg')
 Image.fromarray(rgb).save(out,quality=83,subsampling=2,optimize=True)
 print('Valley',size,os.path.getsize(out)/1e6,'MB')
def block(kind,x0,z0,n=544):
 """n pixels of 0.5 m from x0,z0, across the borders of the raw tiles."""
 out=np.zeros((n,n,3) if kind=='alb' else (n,n),'f4');got=np.zeros((n,n),bool)
 for E in range(int((x0+2673000)//1000),int((x0+n/2+2673000-.1)//1000)+1):
  for N in range(int((1176000-z0-n/2)//1000),int((1176000-z0-.1)//1000)+1):
   p=f'{RAW}/{kind}/{E}-{N}.npy'
   ox=int(((E-2673)*1000-x0)*2);oz=int(((1175-N)*1000-z0)*2);a,b,c,d=max(0,oz),min(n,oz+2000),max(0,ox),min(n,ox+2000)
   if a>=b or c>=d:continue
   if not os.path.exists(p):return None
   out[a:b,c:d]=np.load(p,mmap_mode='r')[a-oz:b-oz,c-ox:d-ox];got[a:b,c:d]=True
 if not got.all():return None
 if kind=='alb':
  # Towards the edge of the fine survey its colours give way to the wide one.
  j,i=int((x0+10000)//2),int((z0+7000)//2);m=n//4;sm=np.s_[i:i+m,j:j+m];w=np.asarray(FE[sm],'f4')/255
  if w.min()<1:
   up=lambda a:cv.resize(a,(n,n),interpolation=cv.INTER_LINEAR);w=up(w)[...,None];wide=np.asarray(WI[sm],'f4');low=cv.resize(out,(m,m),interpolation=cv.INTER_AREA)
   near=out*up(np.clip(wide/np.maximum(low,1),.4,2.5));out=out*w+near*(1-w)
 return out
def near1(k):
 x0,z0=k[0]*512-16,k[1]*512-16;A=block('alb',x0,z0,1088);h=block('a05',x0,z0,1088)
 if A is None or h is None:return k,None
 half=lambda a:cv.resize(a,(544,544),interpolation=cv.INTER_AREA);A=half(tidy(A/65535,h));h=half(h);gz,gx=np.gradient(h,1.);l=1/np.sqrt(1+gx*gx+gz*gz)
 B=lambda s:cv.GaussianBlur(h,(0,0),s);H=np.tanh((h-B(2))/.6)*.5+np.tanh((h-B(6))/2.2)*.6
 R=np.dstack((-gx*l*.5+.5,-gz*l*.5+.5,H*.42+.5));s=np.s_[16:528,16:528]
 return k,(jpg(np.sqrt(A[s]),84),jpg(R[s],86))
def near(k):
 x0,z0=k[0]*256-8,k[1]*256-8;A=block('alb',x0,z0);h=block('a05',x0,z0)
 if A is None or h is None:return k,None
 A=tidy(A/65535,h);g=cv.GaussianBlur(h,(0,0),.8);gz,gx=np.gradient(g,.5);l=1/np.sqrt(1+gx*gx+gz*gz)
 B=lambda s:cv.GaussianBlur(h,(0,0),s);H=np.tanh((h-B(2.4))/.35)*.5+np.tanh((h-B(8))/1.6)*.6
 R=np.dstack((-gx*l*.5+.5,-gz*l*.5+.5,H*.42+.5));s=np.s_[16:528,16:528]
 return k,(jpg(np.sqrt(A[s]),88),jpg(R[s],86))
if __name__=='__main__':
 if '--valley-only' in sys.argv:
  valley()
  sys.exit()
 road=np.load(os.path.join(SRC,'road.npy'))[:,[0,2]];t=cKDTree(road[::5]);W=WI
 ks=[]
 for i in range(-22,24):
  for j in range(-12,12):
   d,q=t.query([i*256+128,j*256+128])
   if d<REACH+128:ks.append((q*5,i,j))
 ks.sort()
 with ProcessPoolExecutor(10) as ex:tiles=[(k,v) for k,v in ex.map(near,[k[1:] for k in ks],chunksize=4) if v]
 print(len(tiles),'near',sum(len(a)for _,(a,b)in tiles)/1e6,sum(len(b)for _,(a,b)in tiles)/1e6,'MB')
 with ProcessPoolExecutor(10) as ex:one=[(k,v) for k,v in ex.map(near1,sorted({(i//2,j//2) for i in range(-24,26) for j in range(-14,14) if t.query([(i//2)*512+256,(j//2)*512+256])[0]<1150}),chunksize=2) if v]
 print(len(one),'1 m',sum(len(a)for _,(a,b)in one)/1e6,sum(len(b)for _,(a,b)in one)/1e6,'MB')
 tiles=[(0,1,k,v) for k,v in tiles]+[(3,4,k,v) for k,v in one]
 tiles.sort(key=lambda q:t.query([(q[2][0]+.5)*(256 if q[0]==0 else 512),(q[2][1]+.5)*(256 if q[0]==0 else 512)])[1]-(200 if q[0] else 0))
 packs=[];cur=[];size=0
 for ka,kb,k,(a,b) in tiles:
  if size>13e6:packs.append(cur);cur=[];size=0
  cur+=[(ka,*k,a),(kb,*k,b)];size+=len(a)+len(b)
 packs.append(cur)
 def mid(k):
  i,j=k;x=(i*1024+10000)//2;z=(j*1024+7000)//2
  if x<0 or z<0 or x+512>10000 or z+512>8000:return None
  A=np.asarray(W[z:z+512,x:x+512],'f4')/65535;return (2,i,j,jpg(np.sqrt(tidy(A,np.asarray(dem[z:z+512,x:x+512],'f4'))),82))
 ms=[(i,j) for i in range(-9,10) for j in range(-6,8) if t.query([i*1024+512,j*1024+512])[0]<3000]
 with ThreadPoolExecutor(8) as ex:m=[q for q in ex.map(mid,ms) if q]
 print(len(m),'mid',sum(len(q[3])for q in m)/1e6,'MB');packs.insert(0,m)
 for p in glob.glob(DST+'/survey*.bin'):os.remove(p)
 for n,p in enumerate(packs):
  head=struct.pack('<I',len(p));at=0
  for kind,i,j,b in p:head+=struct.pack('<iiiII',kind,i,j,at,len(b));at+=len(b)
  open(f'{DST}/survey{n}.bin','wb').write(head+b''.join(q[3] for q in p))
 valley()
 print(len(packs),'packs',[round(os.path.getsize(f)/1e6,1) for f in sorted(glob.glob(DST+'/survey*.bin'))])
