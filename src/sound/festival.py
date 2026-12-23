"""Layer the spectator whoop from the supplied highlights with handclaps."""
import numpy as np,soundfile as sf,base64,io
from scipy import signal
rng=np.random.default_rng(42)
rate=16000
x,s=sf.read('raw/highlights.wav',start=int(77.94*48000),frames=24000)
x=signal.resample_poly(x.mean(1),1,3)
x=signal.sosfilt(signal.butter(4,620,fs=rate,btype='high',output='sos'),x)
x*=np.minimum(1,np.hanning(len(x))*5)
y=np.zeros(rate*3)
for i in range(148):
 start=int(rate*(rng.exponential(.36)%1.75))
 v=signal.resample(x,int(len(x)/rng.uniform(.44,1.3)))
 y[start:start+len(v)]+=v*rng.uniform(.25,1)
for i in range(340):
 start=int(rate*rng.uniform(.07,2.77))
 t=np.arange(900)/rate
 v=rng.normal(size=len(t))*np.exp(-t*142)
 y[start:start+len(t)]+=v*.13*rng.uniform(.2,1)*np.exp(-start/rate*.7)
y*=np.minimum(1,np.hanning(len(y))*8)
y=signal.sosfilt(signal.butter(2,340,fs=rate,btype='high',output='sos'),y)
buf=io.BytesIO();sf.write(buf,y/abs(y).max()*.96,rate,format='WAV')
open('src/sound/festival.js','w').write('export default "'+base64.b64encode(buf.getvalue()).decode()+'"\n')
sf.write('.tmp/cheer.wav',y/abs(y).max(),rate)
