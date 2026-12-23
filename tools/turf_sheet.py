import sys,cv2,numpy as np,os
from PIL import Image
src,out,cols,n=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);W=None
for i in range(n):
 a=cv2.imread(f'{src}{i}_c.png',-1);im=Image.fromarray((a[:,:,[2,1,0,3]]/257).astype('uint8'),'RGBA');w=1600//cols;h=w*im.size[1]//im.size[0];im=im.resize((w,h))
 W=W or Image.new('RGB',(1600,h*-(-n//cols)),(150,155,160));W.paste(im,(i%cols*w,i//cols*h),im)
W.save(out)
