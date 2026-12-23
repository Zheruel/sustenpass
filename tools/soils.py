"""Ground scans (Poly Haven, CC0, raw/ph) for the layers of the land shader.
Every layer is brought to a measured mean reflectance; files hold its square
root, which is how the game stores colour. soilH.jpg: heights of three layers."""
import numpy as np,cv2 as cv
from PIL import Image
S=1024;H=[]
# name, source, square root of the mean reflectance, contrast
for name,src,mean,con in (('needles','forrest_ground_03',(.265,.215,.16),.85),('dry','withered_grass',(.40,.365,.255),.8),('gravel','gravel_floor_02',(.45,.44,.415),1.),('stony','rocky_trail',(.40,.375,.33),.9),('leafy','forrest_ground_01',(.30,.315,.185),.8)):
    a=np.asarray(Image.open(f'raw/ph/{src}_diff.jpg').convert('RGB').resize((S,S),Image.LANCZOS))/255.;a=np.sqrt(np.clip(a,0,1)**2.2)
    # Broad stains would show the repeat: take them out, keep the detail.
    low=cv.GaussianBlur(np.tile(a,(3,3,1)),(0,0),S*.11)[S:2*S,S:2*S];a=a/np.maximum(low,.02)*a.mean((0,1));a=(a/a.mean((0,1))-1)*con+1;a=a*np.float32(mean)
    Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(f'public/art/{name}.jpg',quality=88);print(name,a.mean((0,1)).round(3),a.std().round(3))
    if name in('dry','gravel','stony'):
        h=np.asarray(Image.open(f'raw/ph/{src}_disp.jpg').convert('L').resize((S,S),Image.LANCZOS)).astype('f4');lo,hi=np.percentile(h,[1,99]);H.append(np.clip((h-lo)/(hi-lo),0,1))
Image.fromarray((np.dstack(H)*255).astype('u1')).save('public/art/soilH.jpg',quality=86,subsampling=0)
for name,src in (('gravelN','gravel_floor_02'),):
    Image.open(f'raw/ph/{src}_nor.jpg').convert('RGB').resize((S,S),Image.LANCZOS).save(f'public/art/{name}.jpg',quality=86,subsampling=0)
