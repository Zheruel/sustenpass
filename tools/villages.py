"""Close inspection of hardscaping, access, snow sheds and hotel roofs on SWISSIMAGE."""
from tiles import *
import rasterio
from rasterio.windows import Window
from PIL import Image,ImageDraw
def view(name,x,z,w,h,dec=1):
 atlas=Image.new('RGB',(round(w*10/dec),round(h*10/dec)))
 for i in range((x-w//2)//1000,(x+w//2)//1000+1):
  for j in range((z-h//2)//1000,(z+h//2)//1000+1):
    t=f'{2673+i}-{1175-j}'
    xmin=max(x-w//2,i*1000);xmax=min(x+w//2,i*1000+1000)
    zmin=max(z-h//2,j*1000);zmax=min(z+h//2,j*1000+1000)
    if xmin>=xmax or zmin>=zmax:continue
    origin=(round((xmin-x+w//2)*10/dec),round((zmin-z+h//2)*10/dec))
    size=(round((xmax-xmin)*10/dec),round((zmax-zmin)*10/dec))
    path='raw/c0.1/'+t+'.tif'
    with rasterio.open(path)as src:
      a=src.read(window=Window((xmin-i*1000)*10,(zmin-j*1000)*10,(xmax-xmin)*10,(zmax-zmin)*10),out_shape=(3,size[1],size[0]))
      atlas.paste(Image.fromarray(a[:3].transpose(1,2,0)),origin)
 atlas.save('reports/'+name+'.jpg',quality=96)
if __name__=='__main__':
 keys={(2669,1176),(2675,1175),(2675,1176),(2676,1175),(2677,1175),(2677,1176)}
 fetch('c',2663,1167,2683,1183,lambda x,y:(x,y) in keys,'0.1')
 view('parking',-3376,-587,174,116,1)
 view('gadmen',-3191,-679,376,212,2)
 view('stein',2568,-30,352,320,2)
 view('pass',4027,165,362,288,2)
