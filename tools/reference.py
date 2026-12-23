"""Private measurement of the Porsche Newsroom onboard lap. No media used by game."""
import cv2, numpy as np
from pathlib import Path
import soundfile as sf
from scipy import signal
from scipy.ndimage import median_filter,gaussian_filter1d
p=Path('raw')
def read_overlay():
 v=cv2.VideoCapture('raw/kern.mp4')
 n=int(v.get(cv2.CAP_PROP_FRAME_COUNT)); fps=v.get(cv2.CAP_PROP_FPS)
 assert fps==25
 gears=[]
 for t in (29.3,30.5,35,110,407):
  v.set(cv2.CAP_PROP_POS_MSEC,t*1000)
  ok,f=v.read()
  gears.append(f[528:559,308:336,1].astype(float)/255)
 cv2.imwrite('.tmp/gear.png',np.hstack(gears)*255)
 v.set(cv2.CAP_PROP_POS_FRAMES,0)
 values=[]
 for i in range(n):
  ok,f=v.read()
  if not ok:break
  rpm=f[566:655,300:443,:]
  column=np.where((rpm[:,:,1:].max(axis=2).astype(float)-rpm[:,:,0]>42).sum(axis=0)>=4)[0]
  r=((column[-1] if len(column) else -2)+.4)*65.5
  g=(f[512:710,561,1].astype(float)-f[512:710,561,0]>145).sum()/197
  b=(f[512:710,519,2].astype(float)-f[512:710,519,0]>112).sum()/197
  gear=np.argmin(np.sum(abs(np.array(gears)-f[528:559,308:336,1].astype(float)/255),axis=(1,2)))+2
  values.append([i/fps,r,g,b,gear])
 np.save('.tmp/kern.npy',values)
def analyze():
 t,r,g,b,h=np.load('.tmp/kern.npy').T
 y,sr=sf.read('raw/kern.wav')
 if y.ndim>1:y=y.mean(axis=1)
 mask=(t>=22)&(t<435)
 t,r,g,b,h=(a[mask]for a in [t,r,g,b,h])
 print('rpm floor, quantiles',np.percentile(r,[0,1,25,50,80,95,100]))
 print('gears',np.unique(h,return_counts=True))
 sr2=sr//6
 y=signal.resample_poly(y,1,6)
 windows=np.lib.stride_tricks.sliding_window_view(y,640)[np.round(t*sr2-320).astype(int)]
 fft=abs(np.fft.rfft(windows*np.hanning(640),n=2048,axis=1))
 s=np.log1p(fft[:,:560])
 hz=np.arange(206,474,.5)
 w=s[:,np.round(hz*2048/sr2).astype(int)]
 u=s[:,np.round(hz*1024/sr2).astype(int)]
 v=s[:,np.round(hz*4096/sr2).astype(int)]
 peaks=(w+.69*u+.42*v)
 fs=np.argmax(peaks-((hz[None,:]-r[:,None]/20)/65)**2,axis=1)*.5+206
 for i in range(-9,10):
  print(i, np.round(np.percentile(abs(np.roll(r,i)/20-fs),[20,50,70,80,90]),1))
 for j in range(75,465,5):
  print('%5.2f %5d %d %.2f %.2f f0. %.1f expect %.1f '%(t[j],r[j],h[j],g[j],b[j],fs[j],r[j]/20))
if __name__=='__main__':
 read_overlay()
 analyze()
def make_trace(start=24,end=48):
 from orderbench import analyze
 import json
 trace=analyze('kern')
 tt,r,g,b,h=np.load('.tmp/kern.npy').T
 # Overlay lags combustion in this edit. Recover continuous rpm from the ridge.
 t=trace['t']
 r=trace['rpm'].copy()
 slope=abs(np.gradient(r))
 for i in range(2,len(r)-2):
  if abs(r[i]-.5*(r[i+1]+r[i-1]))>435 and abs(r[i-1]-r[i+1])<320:r[i]=.5*(r[i+1]+r[i-1])
 r=gaussian_filter1d(r,.72)
 z=np.arange(start,end,1/60)
 gear=np.round(np.interp(z,tt-.12,h)).astype(int)
 gear=median_filter(gear,5)
 # The gearbox indicator leads the rise in revs during the downshifts.
 for idx in np.where(np.diff(gear)<0)[0]:
  gear[idx+1:idx+11]=gear[idx]
 rpm=np.interp(z,t,r)
 speed=gaussian_filter1d(rpm/np.array([3.42,3.75,2.38,1.72,1.34,1.11,.96,.84])[gear]*np.pi*.351/30/4.19,7)
 shift=np.cumsum(np.diff(gear,prepend=gear[0])!=0)
 data=np.column_stack([rpm,np.interp(z,tt-.12,g),np.interp(z,tt-.12,b),gear,speed,shift])
 Path('.tmp/laptrace.json').write_text(json.dumps(data.round(3).tolist()))
if __name__=='__main__':make_trace()
