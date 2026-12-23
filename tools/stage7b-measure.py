from pathlib import Path
import numpy as np
from PIL import Image
root=Path('reports/stage7b')
def luma(x):return x@np.array([.2126,.7152,.0722])
def load(f,w):
 im=Image.open(f).convert('RGB')
 return np.array(im.resize((w,round(im.height*w/im.width)),Image.Resampling.LANCZOS)).astype(float)
def report(label,img,body,road,plate,stripe):
 def sample(rect,q=50):
  if not rect:return np.nan
  x,y,u,v=rect
  return np.percentile(luma(img[y:v,x:u]),q)
 p=sample(body);a=sample(road);l=sample(plate,80);m=sample(stripe,90)
 print(f'{label:15s}',*(f'{v:6.1f}' for v in [p,a,l,m]),'   ',*(f'{v:5.2f}' for v in [p/a,p/l,p/m]))
print('Sample             body   road  plate   line   body/road plate line')
for i,name,body,road,plate,line in [
 (2,'Porsche trees',(381,380,472,390),(133,385,190,420),(390,401,455,413),(540,420,565,435)),
 (3,'MT backlight',(314,205,391,217),(136,260,197,302),(412,229,466,249),(631,247,671,276)),
 (4,'webCG dapple',(267,293,302,300),(398,376,453,395),(244,316,279,332),(549,406,585,427)),
 (6,'Shark sun',(264,216,330,227),(64,206,137,261),(330,251,390,275),None),
 (0,'Forest gravel',(410,242,479,254),(552,231,624,272),(447,266,499,275),None)]:
 report(name,load('.tmp/stage7b/forest%d.img'%i,720),body,road,plate,line)
for rev in ['before','after']:
 for s,y,road,line in [
 (840,283,(396,311,454,340),(473,300,489,309)),
 (2600,287,(177,274,216,313),(455,298,472,307)),
 (2849,285,(104,267,159,308),(186,294,204,304)),
 (3480,287,(72,289,122,336),(154,328,174,339)),
 (5400,286,(85,274,153,314),(444,299,461,308)),
 (14592,287,(85,274,153,314),(192,287,210,302)),
 (15960,286,(85,271,151,309),(444,299,467,308)),
 (16200,282,(85,271,151,309),(447,299,465,308))]:
  f=root/rev/f'rear{s}.jpg'
  if f.exists():report(rev+str(s),load(f,640),(274,y-24,358,y-17),road,(297,y-4,339,y+4),line)
print('Detail checks, median display luma')
for name in ['cab840','cab2600','cab3480','shade','busShade','ploughShade']:
 for rev in ['before','after']:
  a=luma(load(root/rev/(name+'.jpg'),640))
  if name.startswith('cab'):samples={'dash':a[226:243,489:566],'glove':a[329:350,138:169]}
  elif name=='shade':samples={'wheel':a[255:329,347:416]}
  else:samples={'side':a[192:218,192:270]}
  print(name,rev,{k:round(np.median(c)) for k,c in samples.items()})
