"""Additional grasses, wildflower drifts and coarse woody debris tied to the ground mesh."""
from verge import *
sward=[];wood=[]
for band in [(.51,2,7.6),(2,6,6.65),(6,13,3.8),(13,28,1.02),(28,58,.21)]:
 for loc,e,i,k in candidates(*band):
  info=sample_mesh(loc)
  h=info[:,0];slope=info[:,2];x,z=loc.T
  can=forest(loc);m=details(loc);n=len(loc)
  high=smooth(1430,2000,h)
  w=smooth(.52,.87,slope)*smooth(2200,1950,h)*smooth(.49,.97,e)
  w*=1.-.962*can
  ok=(rng.random(n)<w)&(h>950)&(m[:,0]<75)&(m[:,1]<82)&(m[:,2]<162)
  ok&=(e>1.8)|((k<2)|(k>5))&(k!=7)
  ok&=(i<10946)|(i>11047)|(e>14)|(((loc-XZ[i])*right[i]).sum(1)<0)
  wave=np.sin(.42*z+.12*x)+np.cos(x*.745-z*.52)*.51+np.sin(.99*z+.387*x)*.28
  grass=rng.integers(0,3,n);grass[rng.random(n)<high*.68]=3
  wet=(np.sin(x*.267-z*.215)+.29*np.sin(.153*x+z*.127)>1.05)&(slope>.92)
  flowers=rng.random(n)<(.077+.392*smooth(.52,1.51,wave))*(1.-can)*smooth(2070,1780,h)
  slot=np.int32(4+np.floor(5*(.5+.25*np.sin(x*.218+z*.12)+.19*np.sin(z*.379)+rng.uniform(-.06,.06,n))).clip(0,4))
  slot[(h<1450)&(np.sin(z*.279)+np.cos(x*.17)>.56)]=4
  slot[(h>1604)&(wave>.72)]=11
  slot[wet]=9
  grass[flowers]=slot[flowers]
  # Strips at the verge and gently meandering, contour-following cattle tracks.
  path=np.abs(np.sin(h*.728+np.sin(x*.13+z*.084)*.81+.12*wave))
  cut=smooth(.71,1.57,e+.093*wave)*(.49+.51*smooth(.035,.217,path))
  size=(.304+.186*cut)*(.86+.137*wave+rng.uniform(-.19,.25,n))*(1.-.43*high)
  size[flowers]*=1.16
  pack=grass*256+np.clip(size*200,17,255).astype(int)
  sward.append(np.column_stack([x[ok],h[ok],z[ok],pack[ok]]))
  if band[1]<5:continue
  dead=(can>.21)&(rng.random(n)<.015)&(e>3)&(h>960)&(slope>.68)&(m.max(axis=1)<64)
  for j in np.flatnonzero(dead):
   stump=rng.random()<.38
   angle=rng.random()*6.283
   length=rng.uniform(1.21,3.8) if not stump else 0
   wood.append([x[j],h[j],z[j],x[j]+length*np.cos(angle),z[j]+length*np.sin(angle),rng.uniform(.082,.231)])
save('sward',np.concatenate(sward),32)
wood=np.array(wood)
end=wood[:,[3,4]];mid=(end+wood[:,[0,2]])*.5
height=sample_mesh(end)[:,0]
d,j,_,lat=projectRoad(end)
sel=(abs(height-wood[:,1])<1.6)&(d>5.3)&(abs(sample_mesh(mid)[:,0]-(height+wood[:,1])*.5)<.136)&(details(end).max(axis=1)<72)
np.column_stack([wood[:,:4],height,wood[:,4:]])[sel].astype('<f4').tofile(ROOT/'deadfall.bin')
print('deadwood',sel.sum())

