from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
import matplotlib.pyplot as plt
root=Path('reports/stage6')
def inspect(name):
 y,s=sf.read(root/(name+'.wav'))
 x=y.mean(axis=1)
 rms=10*np.log10(1e-12+np.mean(x.reshape(-1,2400)**2,axis=1))
 f,t,X=signal.stft(x,s,nperseg=1920,noverlap=1440)
 Z=np.abs(X[:321])**2
 def db(x):return 10*np.log10(x+1e-14)
 edges=[40,120,300,700,1500,3000,6000,8001]
 bands=np.array([db(2*Z[(f[:321]>=l)&(f[:321]<h)].sum(axis=0)/1.5) for l,h in zip(edges,edges[1:])])
 print(name,'peak',round(abs(y).max(),3),'Δmax',round(abs(np.diff(y,axis=0)).max(),3),'rms',round(db(np.mean(x*x)),1),'range',round(np.diff(np.percentile(rms,[10,95]))[0],1),'quiet',sum(rms<-70),'bands',np.round(db(np.mean(10**(bands/10),axis=1))-db(np.mean(x*x))).astype(int))
 if name.startswith('match') or name=='real':
  print('0.5s RMS',np.round(rms.reshape(-1,10).mean(axis=1)).astype(int))
  print('3–6k peaks',np.round([bands[5,i:i+50].max() for i in range(0,800,50)]).astype(int))
 if name in ['rate','flyby']:
  for sec in ([1,4,7] if name=='rate' else [3,6]):
   x0=x[sec*s:(sec+1)*s]
   print(sec,np.argmax(abs(np.fft.rfft(x0*np.hanning(s)))))
 return t,db(Z),bands,rms
data={p.stem:inspect(p.stem) for p in sorted(root.glob('*.wav'))}
def plot(names,file):
 fig,axes=plt.subplots(len(names)*2,1,figsize=(14,3.8*len(names)),height_ratios=[2,1]*len(names),layout='constrained')
 for j,name in enumerate(names):
  a,b=axes[2*j:2*j+2];t,z,bands,rms=data[name]
  a.imshow(z,origin='lower',extent=(0,t[-1],0,8000),aspect='auto',cmap='inferno',vmin=-87,vmax=-22,interpolation='none')
  a.set_title(name+'   /   40 ms Hann   •   −87 to −22 dBFS',loc='left')
  a.set_ylabel('Hz')
  b.plot(np.arange(len(rms))*.05+.025,rms,label='RMS',color='#182139')
  for i,key in enumerate(['1.5 – 3 kHz','3 – 6 kHz','6 – 8 kHz']):b.plot(t,bands[i+4],lw=.9,label=key)
  b.set(xlim=(0,t[-1]),ylim=(-90,0),ylabel='dBFS',xlabel='seconds');b.grid(alpha=.21)
  if not j:b.legend(ncol=4,loc='lower right',fontsize=8)
 fig.savefig(root/(file+'.png'),dpi=120)
if 'after' in data:
 plot(['real','match-before','match-after'],'matched')
 plot(['before','after'],'drive')
 plot(['flyby','rate'],'listener')

