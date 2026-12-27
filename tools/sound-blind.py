"""Build a new randomized comparison from the R3 snapshot and current reels."""
from pathlib import Path
import random,json,subprocess,re
scenes=[
 ('Grass','surfaces',6.06,1.9),
 ('Snow','surfaces',8.07,1.88),
 ('Posts','materials',9,2.95),
 ('Fence','materials',12,2.9),
 ('Hold low','holds',5,4.2),
 ('Hold high','holds',61,5),
 ('Brakes','brakes',2.25,4.7),
 ('Limiter','coast',.08,1.91),
 ('Rail','materials',0,2.93),
 ('Rock','materials',6,2.95),
 ('Kerb','surfaces',2,1.98),
 ('Start and idle','ignition',0,4.96),
 ('Meadow insects','pasture',4.8,5),
 ('Gravel','surfaces',4,1.98),
 ('Crash','hits',3.91,2.35),
 ('Bridge joints and landing','hits',0,3.8),
 ('Pull and upshift','gears',1.22,4),
 ('Lift and downshift','paddles',.93,4.9),
 ('Cabin','cabin',.4,4.4),
 ('Hood','hood',2,3.8),
 ('Pass','pass',1.47,4.6),
 ('Tunnel and walls','spaces',2.8,4.1),
 ('Slip','tyres',3.05,3.8),
 ('Asphalt and wind','wind',2,4.3),
 ('Birds','pasture',.72,4),
 ('Brook','water',.35,3.4),
 ('Best','best',0,1.7),
 ('Rewind','back',0,1.15),
 ('Bells','pasture',.04,3),
 ('Waterfall','water',3.82,3.7),
 ('Crowd','crowd',0,3),
 ('Marmot','marmot',0,3),
 ('Hold mid','holds',25,4),
 ('Hold upper','holds',48,4)]
root=Path('.tmp/sound')
folder=root/'blind'
folder.mkdir(exist_ok=True)
a=root/'r3/reports/sound'
b=Path('reports/sound')
key={};names=[]
def info(file,t,d):
 args=['ffmpeg','-nostdin','-hide_banner','-v','info','-ss',str(t),'-t',str(d),'-i',str(file)]
 meta=subprocess.run(args+['-af','ebur128=peak=sample','-f','null','-'],capture_output=True).stderr.decode()
 loud=float(re.findall('I:\\s+([-0-9.]+) LUFS',meta)[-1]);peak=float(re.findall('Peak:\\s+([-0-9.]+) dBFS',meta)[-1])
 return args,loud,peak
for i,(label,n,t,d) in enumerate(scenes,1):
 x,y=[info(f/(n+'.wav'),t,d) for f in [a,b]]
 target=min(-20,x[1]-x[2]-1,y[1]-y[2]-1)
 flip=random.SystemRandom().randrange(2)
 names.append(f'{i:02} {label}')
 for j,(args,loud,peak) in enumerate([x,y]):
  file=f'{i:02}{"AB"[flip^j]}.wav'
  key[file]='R4' if j else 'R3'
  subprocess.run(args+['-v','error','-y','-af',f'volume={target-loud:.2f}dB,afade=in:d=0.005,afade=out:st={d-.008}:d=0.008','-map_metadata','-1',str(folder/file)],check=True)
(folder/'list.txt').write_text('\n'.join(names)+'\n')
(root/'blind-key.json').write_text(json.dumps(key,indent=2))
