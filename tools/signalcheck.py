"""Report levels, true peaks, discontinuities, order balance and microphone changes.

Run node tools/audio.mjs first. Local bench recordings, plots and reference
measurements are development tools. They are never packaged by Vite.
"""
from spectrum import *
from orderbench import analyze
from scipy.ndimage import maximum_filter1d,minimum_filter1d
import json
root=Path('reports')
def sanity(y,sr):
 assert np.isfinite(y).all()
 corr=np.corrcoef(y.T)[0,1]
 z=y.mean(1)
 d=abs(np.diff(y,axis=0)).max(1)
 # A two-sided isolated discontinuity test. Compare each delta against the
 # strongest neighbours outside the ±0.16 ms transient itself.
 n=round(.0017*sr)
 m=maximum_filter1d(d,n)
 near=np.maximum(np.roll(m,n//2+8),np.roll(m,-n//2-8))
 spikes=(d>.017)&(d>near*5.1)
 chunks=np.sqrt((z[:len(z)//480*480].reshape(-1,480)**2).mean(1))
 joins=[]
 for hop in [32,128,800]:
  j=d[hop-1::hop]
  joins.append(round(float(10*np.log10((j*j).mean()/(d*d).mean())),2))
 truePeak=max(map(lambda row:abs(signal.resample_poly(row,4,1,window=('kaiser',8.4))).max(),y.T))
 value={
  'peakDB':db(abs(y).max()),'truePeakDB':db(truePeak),'rmsDB':db(np.sqrt((y*y).mean())),
  'rms10p01':db(np.percentile(chunks,1)),'rms10p99':db(np.percentile(chunks,99)),
  'stereoCorrelation':corr,'silent10ms':int((chunks<.000125).sum()),'clipped':int((abs(y)>=.9999).sum()),
  'isolatedDiscontinuities':int(spikes.sum()),'peakDeltaDB':db(d.max()),'boundaryDB':joins}
 return {k:round(float(v),3) if isinstance(v,np.floating) else v for k,v in value.items()}
def report():
 result={}
 for n in ('launch','launchCab','nord','external','hairpin','tunnels','spaces','staged','transitions','light','orders','bench','idle'):
  if not (root/(n+'.wav')).exists():continue
  y,sr=sf.read(root/(n+'.wav'))
  result[n]=s=sanity(y,sr)
  print(n,*(s[k] for k in ('rmsDB','truePeakDB','stereoCorrelation','clipped','silent10ms','isolatedDiscontinuities','boundaryDB')),flush=True)
 with open(root/'audio-check.json','w')as f:json.dump(result,f,indent=2)
 for n,r in result.items():
  assert r['clipped']+r['silent10ms']+r['isolatedDiscontinuities']==0,n
  assert r['truePeakDB']<-.19
def compare():
 # A reference of the same model on a different road, with VBOX gear and
 # throttle bars read by tools/reference.py. Hand-authored acoustic curves
 # are measured here against that reference at matched engine speeds.
 names=['kern','baseline/nord','nord']
 if not Path('raw/kern.wav').exists() or not (root/'nord.wav').exists():return
 measures=[analyze(n,n!='kern')for n in names]
 stats=[]
 fig,axes=plt.subplots(2,2,figsize=(14,7),dpi=140,facecolor='#131822')
 for ax in axes.ravel():
  ax.set_facecolor('#131822')
  ax.tick_params(colors='#ccd5e2',labelsize=9)
  ax.grid(color='#424858',linewidth=.65,alpha=.72)
  for sp in ax.spines.values():sp.set_visible(False)
  ax.set_xlabel('rpm at full throttle',color='#e5edf6')
  ax.set_ylabel('dB relative to total RMS',color='#e5edf6')
 bins=np.arange(6300,9000,300)
 for k,d in enumerate(measures):
  t=d['t']-(24 if k==0 else 0)
  rr=(t>=.21)&(t<=23.95)&(d['g']>.87)
  z=[]
  for r in bins:
   ok=rr&(abs(d['rpm']-r)<150)
   data=np.column_stack([d['orders'][ok][:,[2,5,11,17]],d['band'][ok][:,[0,1,6,7,8,9]]])-d['level'][ok][:,None]
   z.append(np.median(data,0))
  stats.append(np.array(z))
  for ax,j,title in zip(axes.ravel(),(0,1,2,7),('Bank firing, 1.5× shaft speed','Six cylinders, 3× shaft speed','Second firing harmonic, 6× shaft speed','Upper midrange, 1.51–2.50 kHz')):
   ax.set_title(title,color='white',loc='left')
   ax.plot(bins,stats[-1][:,j],marker='o',ms=4,color=['#e6ecf1','#69788b','#f4ac52'][k],linewidth=2,ls=['-','--','-'][k],label=['Porsche onboard lap','Initial mix','New cockpit mix'][k])
 for ax in axes.ravel():ax.legend(loc='best',fontsize=8,ncol=1,facecolor='#171c21',labelcolor='white',edgecolor='#171c21')
 fig.tight_layout(pad=2)
 fig.savefig(root/'order-comparison.png')
 plt.close(fig)
 print('Mean absolute errors in dB. 1.5x, 3x, 6x, 9x, 20–62, 62–95, 990–1510, 1510–2500, 2500–4000, 4–7.4k')
 for k,n in enumerate(names[1:]):
  e=np.abs(stats[0]-stats[k+1]);print(n,'overall',round(float(np.nanmean(e)),2),np.round(np.nanmean(e,axis=0),1))
if __name__=='__main__':report();compare()
