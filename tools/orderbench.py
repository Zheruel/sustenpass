"""Spectral measurements. Eulerian frequency bands and rotating order tracking.

Only aggregate levels & distributions are compared. No recorded waveforms or
sample parameters enter the browser. 'kern' expects tools/reference.py.
"""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import gaussian_filter1d
import sys
ROOT=Path('reports')
path=Path('.tmp/levels')
path.mkdir(exist_ok=True,parents=True)
def dbpow(p):
 return 10*np.log10(np.maximum(p,1e-12))
def analyze(fn='kern',redo=False):
 name=fn.replace('/','-')
 yy=path/(name+'.npz')
 if yy.exists() and not redo:return dict(np.load(yy))
 if fn=='kern':
  tt,r,g,b,h=np.load('.tmp/kern.npy').T
  sel=(tt>22)&(tt<438)
  t=tt[sel]-.12
  g=g[sel];ref=r[sel]/20
  fpath=Path('raw/kern.wav')
 elif fn in ('onboard','cup','gt3','press','highlights'):
  fpath=Path('raw/'+fn+('.wav' if fn!='cup' else '.mp3'))
  t=np.arange(.125,sf.info(fpath).duration-.125,.020)
  g=np.ones(len(t))
  # Approximate fundamental read from spectrogram to reject octave errors.
  if fn=='onboard':
   anchors=[(0,200),(.4,311),(.74,282),(1,207),(1.4,235),(1.7,170),(2,240),(2.4,241),(2.86,245),(3.4,325),(4.4,392),(4.93,425),(5.14,298),(5.4,317),(6.4,357),(7.4,392),(8.4,414),(8.83,330),(9.4,346),(10.4,365),(11.3,372),(12.4,362),(12.79,330),(13.1,368),(13.4,400),(13.85,284),(14.4,262),(15,260),(15.4,395),(16.4,301),(17.4,356)]
   ref=np.interp(t,*np.array(anchors).T)
  else:ref=np.ones(len(t))*300
 else:
  fpath=(ROOT/fn).with_suffix('.wav')
  state=np.genfromtxt(fpath.with_suffix('.csv'),names=True,delimiter=',')
  t=state['time'][5:-5:2]+.006;g=state['gas'][5:-5:2];ref=state['rpm'][5:-5:2]/20
 y,sr=sf.read(fpath)
 if y.ndim>1:y=y.mean(axis=1)
 if sr!=48000:y=signal.resample_poly(y,48000,sr);sr=48000
 # Detect the pitch ridge. A single bank fires at 1.5 shaft order, both banks at 3.
 n=4800; fftlen=16384
 frames=np.lib.stride_tricks.sliding_window_view(y,n)[(t*sr-n/2).astype(int)]
 w=np.hanning(n)
 nfft=fftlen//2+1
 hz=np.arange(nfft)*sr/fftlen
 edges=np.array([20,62,95,156,243,488,990,1510,2500,4000,7400,14000])
 bandpos=[(hz>=l)&(hz<h) for l,h in zip(edges,edges[1:])]
 allP=[]
 for start in range(0,len(t),320):
  sub=frames[start:start+320]
  P=2*abs(np.fft.rfft(sub*w,n=fftlen,axis=1))**2/(fftlen*np.sum(w*w))
  pred=ref[start:start+len(sub)]
  test=pred[:,None]+np.arange(-43,44)/2
  bins=np.rint(test*fftlen/sr).astype(int)
  idx=np.arange(len(sub))[:,None]
  rangeA=(pred>150)
  def score(x):
   return np.log(P[idx,(x*test*fftlen/sr).round().astype(int)]+1e-7)
  weight=score(1)+.67*score(.5)+.37*score(2)+.18*score(1.5)-((test-pred[:,None])/20)**2
  best=weight.argmax(axis=1)
  pitch=np.where(rangeA,test[np.arange(len(sub)),best],pred)
  # Integrate energy within ±17Hz about each order. Estimate the overlapping
  # stochastic background at midway frequencies, not at a moving FFT peak.
  f0=pitch[:,None]*np.arange(1,37)[None,:]/6
  def energy(x,halfwidth):
   l=np.maximum(0,(x-halfwidth)*fftlen/sr).round().astype(int)
   h=np.maximum(0,(x+halfwidth)*fftlen/sr).round().astype(int)
   return tot[idx,h]-tot[idx,l]
  tot=np.concatenate((np.zeros((len(P),1)),np.cumsum(P,axis=1)),axis=1)
  amps=energy(f0,17)
  background=(energy(f0+pitch[:,None]/12,9)+energy(f0-pitch[:,None]/12,9))*.945
  # Local maxima in short windows for gross flutter/crest.
  short=sub.reshape(-1,n//240,240)
  rms=np.mean(short**2,axis=-1)
  crest=np.percentile(abs(sub),99.96,axis=1)
  bands=np.stack([P[:,i].sum(1)for i in bandpos],1)
  allP.append(np.column_stack([pitch,np.mean(rms,1),crest,rms.std(1)/np.mean(rms+1e-9,1),bands,amps,background]))
 data=np.vstack(allP)
 out=dict(t=t,g=g,rpm=data[:,0]*20,level=dbpow(data[:,1]),crest=dbpow(data[:,2]**2)-dbpow(data[:,1]),flutter=data[:,3],band=dbpow(data[:,4:4+len(bandpos)]),orders=dbpow(data[:,-72:-36]),noise=dbpow(data[:,-36:]),bands=edges)
 np.savez(yy,**out)
 return out
def table(d,mask):
 i=mask
 if i.sum()<2:return
 rt=d['rpm'][i].mean()
 print('%4d %4d'%(int(round(rt)),i.sum()),' '.join('%3d'%x for x in np.round([np.median(d['level'][i]),np.median(d['crest'][i]),np.median(d['flutter'][i])*100])),end=' ')
 def show(a):return ' '.join('%3d'%x for x in np.round(np.median(a[i],axis=0)))
 print(show(d['orders'][:,[0,1,2,3,4,5,6,7,8,11,14,17,23,29,35]]-d['level'][:,None]),' | ',show(d['band']-d['level'][:,None]),' | ',show(np.clip(d['noise'][:,[2,5,11]]-d['level'][:,None],-80,80)))
def report(fn,d):
 print(fn,'      RMS crs var 0.5  1 1.5   2 2.5   3 3.5   4 4.5   6 7.5   9  12  15  18   | 20 62 95 156 243 488 990 1.5k 2.5k 4k 7.4k | 1.5N 3N 6N')
 r=d['rpm'];g=d['g'];t=d['t']
 if fn=='onboard':
  for a,b in [(0,2.7),(3,4.2),(4.2,4.86),(5.25,5.9),(5.9,6.6),(6.6,7.4),(7.4,8.4),(8.9,10.94),(11.3,12.6),(13.1,13.7),(14,14.95),(15.15,16.9)]:
   print('%5.2f'%a,end=' ');table(d,(t>=a)&(t<b))
  return
 for a,b in [(.88,1.01),(.24,.79),(-.01,.18)]:
  print('gas',a,b)
  for th in [1000,2500,3700,4450,5000,*np.arange(5400,9040,300)]:
   table(d,(g>a)&(g<b)&(abs(r-th)<(540 if th<4000 else 210 if th<5400 else 150)))
if __name__=='__main__':
 for fn in sys.argv[1:]:
  d=analyze(fn,fn not in ('kern','onboard'))
  report(fn,d)
