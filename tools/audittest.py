from spectrum import *
import csv
root=Path('reports')
def contrast(y,sr,pivot):
 # Calibrate with the same broad frequency bands for each engine speed.
 f,s=signal.welch(y,fs=sr,nperseg=3072,noverlap=2560)
 def level(a,b):
  return db(np.sqrt(s[(f>=a)&(f<b)].sum()*(f[1]-f[0])))
 parts=[(25,150),(150,500),(500,1200),(1200,2400),(2400,4800),(4800,10000),(10000,16000)]
 base=db(rms(y))
 print(pivot,round(base,1),np.round([level(a,b)-base for a,b in parts],1))
def metrics(name):
 y,sr=sf.read(root/(name+'.wav'))
 table=np.genfromtxt(root/(name+'.csv'),names=True,delimiter=',')
 print(name)
 levels(y.mean(1),sr)
 print('stereo corr',round(np.corrcoef(y.T)[0,1],3))
 if name in ['bench','spaces','launch']:
  y=y.mean(1)
  if name=='bench':
   for i in range(12):
    q=y[int((i*2+.48)*sr):int((i*2+1.93)*sr)]
    f,s=signal.welch(q,fs=sr,nperseg=24000)
    rpm=table['rpm'][120*i];f0=rpm/20
    ix=np.argmax(s)
    contrast(q,sr,'rpm %d gas %.2f f0 %.2f max %.1f'%(rpm,table['gas'][i*120],f0,f[ix]))
  if name=='spaces':
   for t,k in [(1,'forest'),(4,'wall'),(7,'tunnel'),(11,'valley'),(14,'interior')]:
    q=y[sr*t:sr*(t+1)]
    contrast(q,sr,k)
  if name=='launch':
   for t in (1.5,2.9,3.8,5.1,7,9,10.8,13.2):
    q=y[int(t*sr):int((t+.20)*sr)]
    contrast(q,sr,t)
 if name in ['tunnels','orders','launch','spaces']:spec(root/(name+'.wav'),name)
if __name__=='__main__':
 for name in ['bench','spaces','launch','tunnels','orders']:metrics(name)
 if Path('raw/gt3.wav').exists():
  print('reference bands')
  y,sr=sf.read('raw/gt3.wav')
  if y.ndim>1:y=y.mean(1)
  for t in (.4,1.3,1.9,3.4,6.4,7.4,14.4,15.4,21.4,24.3,25.4,27.4,31.4):
   q=y[int((t-.1)*sr):int((t+.1)*sr)]
   contrast(q,sr,t)

