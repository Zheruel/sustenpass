from land import *
from PIL import Image
forest=np.fromfile(ROOT/'forest.bin',dtype='<f4').reshape(-1,8)
# World mask with half-metre cells for diffuse shade and forest-floor color.
x0=-4096;z0=-2304
map=np.zeros((6144,12288),np.uint8)
shad=map.copy()
for x,y,z,h,r,leaf,d,g in forest:
 p=(int((x-x0)*2),int((z-z0)*2))
 if p[0]<0 or p[0]>=12288 or p[1]<0 or p[1]>=6144:continue
 cv.circle(map,p,int(r*2+.6),255,-1,cv.LINE_AA)
 v=(int((x-x0+h*.92)*2),int((z-z0-h*.513)*2))
 q=((v[0]+p[0])//2,(v[1]+p[1])//2)
 cv.ellipse(shad,q,(int(.92*h),int(r*2.35)),-29.3,0,360,234,-1,cv.LINE_AA)
small=cv.resize(map,(6144,3072),interpolation=cv.INTER_AREA)
shadow=cv.resize(cv.GaussianBlur(shad,(7,7),1.5),(6144,3072),interpolation=cv.INTER_AREA)
ao=cv.GaussianBlur(small,(23,23),4.4)
result=np.stack([small,ao,shadow],axis=-1)
Image.fromarray(result).save(ROOT/'canopy.jpg',quality=91,subsampling=0,optimize=True)
Image.open('raw/poly/fir_tree_01_bark_diff_2k.png').convert('RGB').resize((1024,1024)).save('public/art/bark.jpg',quality=90)

