"""Layer photoscanned leaves in patches for the close-range cover atlas."""
from foliage import *
rng=np.random.default_rng(4334)
size=384
def patch(choices,count,scale=(.46,.92),span=.59,tint=None,sat=1.):
 layers=[]
 for i in range(count):
  k,j=choices[int(rng.integers(len(choices)))]
  a=plant(k,j,size,size,.74,1,4)[0]
  sy=rng.uniform(*scale);sx=rng.uniform(.76,1.13)*sy*(1 if i%2 else -1)
  if i==0:sy=scale[1]
  pos=rng.uniform(-span,span)*.5
  ma=np.array([[sx,0,(.5+pos-sx*.5)*size],[0,sy,(1.-sy-rng.uniform(-.041,.051))*size]])
  q=cv.warpAffine(a,ma,(size,size),flags=cv.INTER_AREA)
  rgb=q[:,:,:3].astype(float)
  if tint is not None:
   m=(rgb[:,:,0]-rgb[:,:,1]>24)&(rgb[:,:,0]>80)&(rgb[:,:,0]>rgb[:,:,2]*1.3)
   rgb[m]=(rgb[m,0]/193.)[:,None]*np.array(tint)
  lum=rgb.mean(axis=2)
  rgb=lum[:,:,None]*(1.-sat)+rgb*sat
  q[:,:,:3]=np.clip(rgb*rng.uniform(.91,1.3),0,255).astype('uint8')
  layers.append(q)
 return merge(layers[::-1])
def build():
 grasses=[('grass_medium_01',v)for v in [0,1,2,4,7,9]]
 extra=[('grass_medium_02',v)for v in [2,3,4]]
 shrub=[('shrub_02',i)for i in [0,1,3]]
 flowers=[('flower_ursinia',i)for i in [0,1,2]]
 mats=[
  patch([grasses[0],grasses[1]],4,(.46,.97),.36),
  patch([grasses[1],grasses[4]],4,(.53,.95),.39),
  patch([grasses[2],grasses[4]],4,(.48,.91),.49),
  patch([('grass_medium_01',3)],3,(.76,1.),.6),
  patch(grasses[1:],5,(.63,.98),.29),
  patch([grasses[-1]],2,(.91,.996),.04),
  patch(extra,6,(.6,.982),.28),
  patch(grasses+extra,7,(.64,.971),.36),
  patch([('fern_02',i)for i in (0,1,3)],3,(.53,1.),.32),
  patch(shrub,12,(.53,1.),.43),
  patch([('fern_02',1),('flower_ursinia',4),('shrub_03',1)],7,(.6,1.),.38),
  patch([('shrub_03',1),('flower_heliophila',1)],4,(.36,.98),.48),
  patch([('dandelion_01',1),('dandelion_01',0)],3,(.34,.885),.53),
  patch(flowers,4,(.43,.952),.56,(255,254,248)),
  patch(flowers,3,(.51,.954),.38,(255,207,36)),
  patch(flowers,4,(.32,.948),.55,(192,129,223))
 ]
 im=np.vstack([np.concatenate(mats[i:i+4],axis=1) for i in range(0,len(mats),4)])
 out=Image.fromarray(im);preview=Image.new('RGB',out.size,(135,147,153))
 preview.paste(out,mask=out.getchannel('A'));preview.thumbnail((800,800));preview.save('reports/forbs.jpg',quality=93)
 save(im,'herbs',92)
if __name__=='__main__':build()

