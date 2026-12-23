from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
root=Path('reports/stage7b')
for name in ['wall','trees','rock','snow','bore']:
 files=sorted((root/'motion').glob(name+'-*.jpg'))
 rows=[]
 for f in files:
  x=np.asarray(Image.open(f),dtype=np.int16)
  r,g,b=x[204:274,160:480].transpose(2,0,1)
  mask=(r-g>42)&(r-b>24)
  ix,iy=np.where(mask)
  if len(ix)<8:cx,cy=rows[-1][:2]
  else:cx,cy=int(np.median(iy))+160,int(np.median(ix))+204
  def y(a):return np.mean(a@np.array([.2126,.7152,.0722]))
  rows.append([cx,cy,y(x[cy+6:cy+14,cx-37:cx+37]),y(x[cy+27:cy+33,cx-18:cx+18]),y(x[cy-2:cy+18,cx-144:cx-96])])
 arr=np.array(rows)
 np.savetxt(root/(name+'.csv'),arr,fmt='%.2f',delimiter=',',header='lampX,lampY,paint,plate,roadLeft')
 diff=np.abs(np.diff(arr[:,2]))
 print(name,len(files),'paint p10/90',np.round(np.percentile(arr[:,2],[10,90]),1),'change/frame p95/max',round(np.percentile(diff,95),1),round(diff.max(),1),'frame',diff.argmax())
 selected=np.clip(np.arange(-3,5)+diff.argmax(),0,len(files)-1)
 im=Image.new('RGB',(1280,2*180))
 for j,i in enumerate(selected):im.paste(Image.open(files[i]).resize((320,180)),(320*(j%4),180*(j//4)))
 im.save(root/(name+'-edge.jpg'),quality=94)
