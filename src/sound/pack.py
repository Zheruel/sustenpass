"""Private GT3 recordings to crank-synchronous grains. Run in project root."""
import numpy as np, soundfile as sf, json,base64,io
from scipy import signal

from pathlib import Path
out=Path('reports/v2-sound-2')
out.mkdir(parents=True,exist_ok=True)
Path('public/sound').mkdir(parents=True,exist_ok=True)
import sys
sr=48000
index={}; chunks=[];cursor=0
def add(x):
 global cursor
 pos=cursor;chunks.append(x);cursor+=len(x);return pos
def read(name):
 x,rate=sf.read('raw/'+name+'.wav',always_2d=True,dtype='float32')
 if rate!=sr:x=signal.resample_poly(x,sr,rate,axis=0)
 return (x.mean(1),(x[:,0]-x[:,-1])*.5 if name in ['highlights','onboard'] else None)
ext,hi,cab,lap=map(read,['gt3','highlights','onboard','kern'])
T,R,G,B,H=np.load('.tmp/kern.npy').T;T-=.12
z=np.load('.tmp/levels/kern.npz');K=z['t'];F=z['rpm']/20
z=np.load('.tmp/levels/onboard.npz')
def hp(x,hz):return signal.sosfilt(signal.butter(4,hz,'high',output='sos',fs=sr),x)
def rms(x):return np.sqrt(np.mean(x*x))
def source(x,t,f,lo,hi,hz=80):
 a,b=int(lo*sr),int(hi*sr)
 y=hp(x[0][a:b],hz)
 q=np.arange(a,b)/sr
 # Refine the instantaneous third order by heterodyning and removing a
 # smoothed phase residual. Unvoiced sections fall back to the prior.
 phase=np.cumsum(np.interp(q,t,f))/sr
 dem=y*np.exp(-2j*np.pi*phase)
 c=signal.fftconvolve(dem,signal.windows.gaussian(4801,690),mode='same')
 d=np.diff(np.unwrap(np.angle(c)))/(2*np.pi)*sr
 phase[1:]+=np.cumsum(np.clip(d,-13,13))/sr
 return y,phase/6,q,None if x[1] is None else hp(x[1][a:b],hz)
def manual(x,start,step,f,end,hz):
 return source(x,start+step*np.arange(len(f)),f,start,end,hz)
ex=manual(ext,13.7,.2,[101,126,155,167,179,197,218,244,270,295,316,335],15.95,62)
ex2=manual(ext,16.1,.2,[227,242,255,265,276,288,298],17.34,105)
top=manual(hi,25.75,.25,[313,325,340,356,376,388,404,420,434,448],27.93,155)
top2=manual(hi,30.98,.25,[391,395,398,401,406,407,411,417,419,423,428,431,435,439],34.34,170)
idle=manual(hi,21.32,.2,[55,52,51,50,48,46,44],22.61,38)
on=source(cab,z['t'],z['rpm']/20,0,17,100)
# Catalogue the gear runs and the clean spans for each load.
with open(out/'lap.csv','w') as f:
 print('start,end,gear,throttle,low_rpm,high_rpm',file=f)
 mode=np.where(G>.89,'power',np.where(G<.035,'coast','part'))
 idx=np.r_[0,np.flatnonzero((mode[1:]!=mode[:-1])|(H[1:]!=H[:-1]))+1,len(T)]
 for a,b in zip(idx,idx[1:]):
  valid=np.flatnonzero((R[a:b]>800)&(H[a:b]>=1)&(T[a:b]<444))+a
  if T[a]>8 and len(valid)>=3:print('%.2f,%.2f,%d,%s,%d,%d'%(T[valid[0]],T[valid[-1]],H[a],mode[a],min(R[valid]),max(R[valid])),file=f)
nord=source(lap,K,F,22,438,110)
def choose(src,lo,hi,rpm,n):
 _,phi,q,_=src
 t=np.arange(lo,hi,.014)
 f=np.interp(t+.02,q,phi)-np.interp(t-.02,q,phi)
 return t[np.argsort(abs(f*3000-rpm))[:n]]
def lapTimes(rpm,gas,n):
 m=(K>27)&(K<397)&((K<265)|(K>271))&((K<111)|(K>118))&((K<236)|(K>252))
 for off in [-.11,0,.11]:
  g=np.interp(K+off,T,G)
  m&=(g>.89 if gas else g<.03)&(abs(np.interp(K+off,K,F)-F)<24)
 d=abs(F*20-rpm)+np.where(m,0,1e6)
 return K[np.argsort(d)[:n]]
def capture(src,ts):
 y,phase,q,s=src
 u=np.arange(-points*hop,points*hop)/points
 result=[]
 for t in ts:
  centre=phase[int((t-q[0])*sr)]
  grid=u+centre
  a=np.interp(grid,phase,y)
  side=np.interp(grid,phase,s) if s is not None else np.zeros_like(a)
  norm=.175/max(.0001,rms(a))
  result.append(np.array([a,side])*norm)
 return np.array(result)
def align(x,r,drive):
 # Extract the phase-coherent combustion orders separately from road noise.
 # At the block boundaries each take has exactly the same reference phase.
 # Preserve the measured stereo transfer at each order.
 f=np.fft.rfft(x,axis=-1);freq=np.fft.rfftfreq(x.shape[-1],120/r/points)
 stride=2*hop
 stable=.94 if drive else .56
 if r<=1250:stable=.75
 low=np.exp(-(freq/880)**4)
 noise=f*(1-stable*low)
 for h in range(1,38):
  i=h*stride
  amp=np.abs(f[:,0,i])
  z=np.exp(1j*(.61*h+.004*h*h-np.angle(f[:,0,i])))
  q=stable*low[i]
  norm=np.clip(np.median(amp)/np.maximum(amp,1e-6),.25,4)
  # Blend low-order amplitudes in the bank. Leave valve and air energy free.
  noise[:,:,i]=f[:,:,i]*z[:,None]*((1-q)+q*norm[:,None])
  if h%3 and h<12:noise[:,:,i]*=.38 if r<5000 else .70
  if r<=1250 and h in (6,12,18,24,30,36):noise[:,:,i]*=1.36
  if h==3 and r>5000:noise[:,:,i]*=.67
  if h==6 and drive:noise[:,:,i]*=1.18
 if drive:
  hardness=np.interp(r,[1000,3700,4450,5400,6500,7500,8450,9000],[.92,.93,.62,.81,1.12,1.18,1.45,1.54])
  noise*=1+(hardness-1)*np.minimum(1,freq/1400)
 y=np.fft.irfft(noise,axis=-1)
 return y*(.175/rms(y[:,0]))
def store(x):
 m,s=x
 p=add(np.r_[m,m[-1],0])
 side=add(np.r_[s,s[-1],0]) if rms(s)>.00001 else -1
 return [p,side]
def shots(name,x,ranges,hz=110,bright=0):
 bank=index.setdefault(name,[])
 for a,b,rpm in ranges:
  sl=slice(round(a*sr),round(b*sr))
  y=hp(x[0][sl],hz)
  side=hp(x[1][sl],hz) if x[1] is not None else np.zeros_like(y)
  v=np.stack([y,side]);v+=bright*hp(v,1450)
  v*=.14/rms(v[0])
  v[:,:240]*=np.linspace(0,1,240)**2
  end=min(len(y)//3,4400);v[:,-end:]*=np.linspace(1,0,end)**2
  bank.append([*store(v),len(y),rpm])
shots('down',lap,[(t,t+.265,r) for t,r in [(24.916,6600),(42.108,7300),(43.424,7200),(95.744,7200),(119.41,7800),(152.654,6900),(171.54,7300),(206.36,7400),(207.256,7150),(240.49,8010)]],126,.85)
shots('bark',cab,[(10.98,11.36,7950),(11.88,12.22,8150)],150,.32)
shots('up',ext,[(15.953,16.072,6900),(17.69,17.79,6400)],610,.5)
shots('up',hi,[(27.893,28.035,8900)],610,.52)
shots('up',cab,[(4.965,5.094,8500),(8.44,8.576,8400)],590,.6)
shots('snap',hi,[(47.932,48.023,7000),(48.05,48.19,7000),(48.21,48.335,7000),(48.36,48.54,7000),(48.57,48.662,7000)],265,.75)
shots('tyre',ext,[(37.12,37.54,7000),(38.16,38.69,7000),(38.49,39.06,7000)],690,.17)
shots('start',hi,[(19.48,20.44,1000)],62)
shots('lift',hi,[(34.31,34.6,8900)],265)
shots('lift',ext,[(21.54,21.88,6700),(20.36,20.64,6000)],185)
shots('cut',cab,[(12.85,13.06,8500),(12.97,13.17,8500)],155)
shots('tail',lap,[(t,t+.54,r) for t,r in [(25.16,6400),(42.35,7380),(43.62,6840),(95.98,7160),(96.8,7350),(152.93,6900),(207.52,6900)]],67,.46)
shots('down',lap,[(t,t+.32,r) for t,r in [(26.13,6900),(72.04,7360),(90.73,7070),(96.65,7800),(116.32,7200),(139.91,7600),(253.64,7650),(254.83,7380)]],96,.56)
# Continuous rising passages retain the original air and resonance changes.
# Positions are stored at fixed RPM intervals and interpolate in the worklet.
index['runs']=[]
def sweep(x,src,a,b,hz):
 y,phase,q,_=src
 t=np.arange(a,b,.005)
 f=(np.interp(t+.035,q,phase)-np.interp(t-.035,q,phase))*120/.07
 f=np.maximum.accumulate(f)
 if f[-1]-f[0]<400:return
 sl=slice(round(a*sr),round(b*sr))
 mid=hp(x[0][sl],hz);side=hp(x[1][sl],hz) if x[1] is not None else np.zeros_like(mid)
 amp=.173/rms(mid)
 ids=store([mid*amp,side*amp])
 start=int(np.ceil(f[0]/25))*25
 positions=np.interp(np.arange(start,f[-1],25),f,t)
 index['runs'].append([*ids,len(mid),start,np.round((positions-a)*sr).astype(int).tolist()])
sweep(ext,ex,13.84,15.92,53)
sweep(cab,on,2.84,4.91,65)
sweep(cab,on,5.25,8.28,64)
sweep(hi,top,25.89,27.83,91)
sweep(cab,on,8.85,10.89,67)
custom=None
if len(sys.argv)>1:
 from discover import passages
 custom=passages(sys.argv[1],out,sr,source)
cache={}
for mode in ['out','in','coast','closed']:
 bank=index[mode]=[]
 for r in range(1000,9001,250):
  drive=mode in ['out','in']
  hop=5 if r>=6000 else 3 if r>=3500 else 2 if r>=2250 else 1
  points=round(120*(48000 if r>=4500 else 32000)/r)
  n=4 if r<=1250 else 2
  if r<=1250:src=idle;ts=np.linspace(21.57,22.32,n)
  elif r<=4250 or (r<5750 and mode=='out'):
   src=ex;ts=choose(src,13.89,15.83,r,n)
  elif mode=='out':
   src=on;ts=choose(on,2.77,4.84,r,n)
  elif mode=='in':
   src=nord;ts=lapTimes(r,True,n)
   if r<5500:src=on;ts=choose(on,2.77,3.55,r,n)
  elif mode=='coast' and r<6250:
   src=on;ts=choose(on,.4,1.58,r,n)
  else:src=nord;ts=lapTimes(r,False,n)
  key=(id(src),r,points,tuple(ts),mode if r>=4500 and drive else '')
  if key not in cache:
   x=capture(src,ts)
   if mode=='out' and r>=5750:
    mic=top if r<7950 else top2
    alt=capture(mic,choose(mic,25.89 if mic is top else 31.12,27.80 if mic is top else 34.21,r,n))
    # Align both microphones before mixing the two perspectives.
    w=np.interp(r,[5750,6600,7800,8400,9000],[.05,.29,.26,.38,.54])
    x=align(x,r,True)*(1-w)+align(alt,r,True)*w
   if mode=='out' and r>=6250:
    # Take the sustained high-load order balance from the longer third-gear pass.
    long=capture(on,choose(on,5.29,8.24,r,n))
    x=.52*align(x,r,True)+.48*align(long,r,True)
   if mode=='in' and r>=5500:
    x=.65*align(x,r,True)+.35*align(capture(on,choose(on,5.32,8.24,r,n)),r,True)
   if custom and mode=='out' and r in custom:
    new,times=custom[r];x=capture(new,times[:n])
   cache[key]=[points,hop,[store(v) for v in align(x,r,drive)]]
  bank.append(cache[key])
buf=io.BytesIO();sf.write(buf,np.tanh(np.concatenate(chunks)),sr,format='WAV',subtype='PCM_16')
dest=Path(sys.argv[2]) if len(sys.argv)>2 else Path('public/sound/gt3.js')
payload=('window.sustenGT3('+json.dumps(index,separators=(',',':'))+',"'+base64.b64encode(buf.getvalue()).decode()+'")')
print(cursor,len(payload))
if len(payload)>9950000:raise ValueError('Recording bank too large')
dest.write_text(payload)
