from pathlib import Path
import numpy as np,soundfile as sf
from scipy import signal
from scipy.ndimage import median_filter
import matplotlib.pyplot as plt
root=Path('reports/stage7')
db=lambda x:10*np.log10(x+1e-14)
for name in ['cockpit','highlights','press','chase','drive']:
 tags=['6','7'] if name=='drive' else ['real','6','7']
 fig,axes=plt.subplots(len(tags)*2,1,figsize=(14,3.8*len(tags)),height_ratios=[2,1]*len(tags),layout='constrained')
 for j,tag in enumerate(tags):
  filename=name+'-'+tag
  l,s=sf.read(root/(filename+'.wav'))
  x=l.mean(axis=1)
  if name!='cockpit':
   h=signal.sosfilt(signal.butter(4,200,'highpass',fs=s,output='sos'),x)
   sf.write(root/(filename+'-hp.wav'),h,s)
  f,t,z=signal.stft(x,s,nperseg=2880,noverlap=2400)
  p=abs(z[:481])**2
  def band(a,b):return db(p[(f[:481]>=a)&(f[:481]<b)].sum(0)*2/1.5)
  mid=band(500,1500);hi=band(3000,6000);total=band(20,8000)
  part=p[48:109,570:800]
  contrast=np.median(db(part.max(0))-db(np.median(part,axis=0)))
  low,high=np.percentile(hi,[5,95])
  print(filename,'peak',round(abs(l).max(),3),'rms',round(db(np.mean(x*x)),1),'mid step',round(np.abs(np.diff(mid[5:-5])).mean(),2),'crest/floor',round(contrast,1),'high P5 P95',round(low,1),round(high,1),'span',round(high-low,1))
  if name=='cockpit':print('shift 1 50ms means',np.round(hi[180:245].reshape(-1,5).mean(1)).astype(int),np.round(total[180:245].reshape(-1,5).mean(1)).astype(int))
  a,b=axes[2*j:2*j+2]
  a.imshow(db(p[:139]),origin='lower',extent=(0,t[-1],0,2300),aspect='auto',vmin=-77,vmax=-22,cmap='magma')
  a.set_title(filename+'    •    60 ms Hann, 10 ms step',loc='left');a.set_ylabel('Hz')
  for y,k in zip([total,mid,hi],['20–8000','500–1500','3000–6000']):b.plot(t,y,lw=1,label=k+' Hz')
  b.set(xlim=(0,t[-1]),ylim=(-77,0),ylabel='dBFS',xlabel='Seconds');b.grid(alpha=.21)
  if not j:b.legend(ncol=3,loc='lower right',fontsize=8)
 fig.savefig(root/(name+'.png'),dpi=120)
 plt.close(fig)
