from pathlib import Path
import cv2 as cv
import numpy as np
root=Path('.tmp/stage3/motion')
sheet=[]
for name in ['meadow','birch','spruce']:
 def read(key):
  img=cv.imread(str(root/(name+'-'+key+'.png')))
  assert img.shape==(1080,1920,3)
  return img
 base=read('still')
 row=[base]
 for state in ['repeat','wind','wake']:
  b=read(state)
  diff=cv.absdiff(base,b)
  fraction=(np.max(diff,axis=2)>12).mean()
  print(name,state,'mean RGB delta',round(diff.mean(),4),'fraction > 12/255',round(fraction,5))
  if state=='repeat':assert fraction<.012
  if state=='wind' or name=='meadow' and state=='wake':assert fraction>.0005
  if state!='repeat':row.append(cv.convertScaleAbs(diff,alpha=3.0))
 sheet.append(np.hstack([cv.resize(view,(512,288),interpolation=cv.INTER_AREA) for view in row]))
cv.imwrite('reports/stage3/wind.jpg',np.vstack(sheet),[cv.IMWRITE_JPEG_QUALITY,94])

