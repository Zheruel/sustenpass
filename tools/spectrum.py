"""Audio QA. Read only audio files, no speaker device is opened."""
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d
import soundfile as sf
from pathlib import Path
import matplotlib
matplotlib.use('agg')
import matplotlib.pyplot as plt
def db(x):return 20*np.log10(np.maximum(abs(x),1e-8))
def rms(x):return np.sqrt((x*x).mean(axis=-1))
def levels(y,sr):
 n=sr//100
 z=y[:len(y)//n*n].reshape(-1,n)
 e=db(rms(z))
 diff=np.abs(np.diff(y))
 print('sample rate',sr,'seconds',len(y)/sr)
 print('peak, rms, 10ms p01/p50/p99, delta peak/p99.999 dB',np.round([db(y).max(),db(rms(y)),*np.percentile(e,[1,50,99]),db(diff.max()),db(np.percentile(diff,99.999))],2).tolist())
 print('clips',np.sum(np.abs(y)>=.9999),'quiet 10 ms',np.sum(e<-72))
def spec(filename,name,end=None,begin=0,limit=2800):
 y,sr=sf.read(filename)
 if y.ndim>1:y=y.mean(axis=1)
 y=y[int(begin*sr):int(end*sr)if end else None]
 levels(y,sr)
 n=4096
 f,t,x=signal.stft(y,fs=sr,nperseg=n,noverlap=n-432,nfft=n)
 spect=db(x)
 fig,axes=plt.subplots(2,1,figsize=(14,6),dpi=110,height_ratios=[3,1],facecolor='#11151c')
 for ax in axes:
  ax.tick_params(colors='#ccd5e2',labelsize=9)
  ax.set_facecolor('#11151c')
  for sp in ax.spines.values():sp.set_visible(False)
 axes[0].imshow(spect[:int(limit/f[1])],origin='lower',extent=(begin,t[-1]+begin,0,limit),aspect='auto',cmap='inferno',vmin=-88,vmax=-26,interpolation='bilinear')
 axes[0].set_ylabel('Hz',color='white')
 axes[0].set_title(name,color='white',loc='left')
 n=int(sr/80)
 z=y[:len(y)//n*n].reshape(-1,n)
 axes[1].plot(np.arange(len(z))*n/sr+begin,db(np.abs(z).max(1)),color='#fbb767',lw=.8)
 axes[1].plot(np.arange(len(z))*n/sr+begin,db(rms(z)),color='#62d7ea',lw=.8)
 axes[1].set_ylim(-65,2);axes[1].set_xlim(begin,t[-1]+begin)
 axes[1].set_ylabel('dBFS',color='white')
 axes[1].set_xlabel('seconds',color='white')
 fig.tight_layout()
 fig.savefig('reports/'+name+'.png');plt.close(fig)
 return y,sr
def bins(y,sr,intervals):
 for t in intervals:
  q=y[int((t-.05)*sr):int((t+.05)*sr)]
  mag=db(2*abs(np.fft.rfft(q*np.hanning(len(q)),sr))/(len(q)/2))
  peaks=signal.find_peaks(mag[:6000],height=-65,distance=30)[0]
  best=sorted(peaks,key=lambda f:-mag[f])[:9]
  print(f'{t:5.2f}',round(float(db(rms(q))),1),'dB',', '.join('%d/%d'%(f,mag[f])for f in best))
if __name__=='__main__':
 import sys
 fn=sys.argv[1]
 y,sr=spec(fn,Path(fn).stem,float(sys.argv[2])if len(sys.argv)>2 else None)
 bins(y,sr,np.arange(.4,len(y)/sr-.1,1.))

