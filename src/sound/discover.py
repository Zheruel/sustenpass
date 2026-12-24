"""Identify full-load regions of an isolated GT3 pull with no telemetry."""
from pathlib import Path
import numpy as np
from scipy import signal,ndimage
import soundfile as sf

def passages(path,out,sr,source):
 x,rate=sf.read(path,dtype='float32',always_2d=True)
 if rate!=sr:x=signal.resample_poly(x,sr,rate,axis=0)
 y=x.mean(1);side=.5*(x[:,0]-x[:,-1])
 # Score each firing order against its neighbouring broadband floor.
 lo=sr//20;hop=sr//50;fft=sr//2
 frames=np.lib.stride_tricks.sliding_window_view(y,2*lo)[::hop]
 t=(lo+hop*np.arange(len(frames)))/sr
 hz=np.arange(80,459,2)
 scores=[]
 for start in range(0,len(t),80):
  a=abs(np.fft.rfft(frames[start:start+80]*np.hanning(2*lo),fft)[:,:1660])
  a=np.log1p(a/(.0001+np.mean(a,axis=1,keepdims=True)))
  peaks=a-ndimage.gaussian_filter1d(a,14,axis=1)
  scores.append(sum(weight*peaks[:,np.round(order*hz/2).astype(int)] for order,weight in
   [(1,1.35),(2,.87),(3,.54),(4,.32),(.5,.32),(1.5,.31),(2.5,.19),(3.5,.14)]))
 score=np.concatenate(scores)
 # Dynamic programming. A gear change or edit can restart the path.
 prev=score[0].copy()
 jumps=np.minimum(7,((hz[:,None]-hz[None,:])/6)**2)
 back=[]
 for row in score[1:]:
  cost=prev[:,None]-jumps
  back.append(cost.argmax(0))
  prev=row+cost.max(0)
 pathIndex=[prev.argmax()]
 for indices in reversed(back):pathIndex.append(indices[pathIndex[-1]])
 pathIndex=pathIndex[::-1]
 f=hz[pathIndex];quality=score[np.arange(len(t)),pathIndex]
 vel=np.gradient(ndimage.gaussian_filter1d(f.astype(float),3),.02)
 good=(quality>1.45)&(vel>4)&(vel<160)&(f>=110)&(f<456)
 good=ndimage.binary_closing(good,iterations=2)
 catalog=[];candidates={}
 for (sl,) in ndimage.find_objects(ndimage.label(good)[0]):
  indices=np.arange(len(t))[sl]
  if len(indices)<16 or np.ptp(f[sl])<6:continue
  start,end=t[sl.start],t[sl.stop-1]
  catalog.append([start,end,min(f[sl])*20,max(f[sl])*20,quality[sl].mean()])
  take=source((y,side),t,f,start,end,85)
  for rpm in range(4500,9001,250):
   ok=indices[6:-6]
   near=ok[abs(f[ok]*20-rpm)<230]
   if len(near)<3:continue
   q=quality[near]-abs(f[near]*20-rpm)/67
   if rpm not in candidates or q.mean()>candidates[rpm][0]:
    candidates[rpm]=(q.mean(),take,t[near[q.argsort()[::-1]]])
 np.savetxt(out/'passages.csv',catalog,delimiter=',',header='start,end,minRPM,maxRPM,score',fmt='%.3f')
 print('Passages',len(catalog),'external bins',sorted(candidates))
 if not candidates:raise ValueError('No confident pull in the 4500–9000 rpm range. Original bank preserved.')
 return {r:v[1:] for r,v in candidates.items()}
