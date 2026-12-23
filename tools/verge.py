"""Roadside cover, scattered rock and corrected roots. Positions are sampled from the final TIN."""
from surface import *
import struct
rng=np.random.default_rng(41123)
canopy=cv.imread('public/data/canopy.jpg')
def forest(pts):
 x=np.clip(np.int32(pts[:,0]+4096),0,6143)
 z=np.clip(np.int32(pts[:,1]+2304),0,3071)
 return canopy[z,x,1]/255.*smooth(2280.,1940.,pts[:,0])
def roots():
 source=Path('raw/roots.bin')
 if not source.exists(): source.write_bytes((ROOT/'forest.bin').read_bytes())
 a=np.fromfile(source,'<f4').reshape(-1,8)
 loc=a[:,[0,2]]
 raw=sample_mesh(loc)
 surf=raw[:,0]
 groundcover=details(loc)
 # Reject any canopy return above a paved surface, wall, chalet or the high bare alps.
 ok=(surf>910)&(surf<1940-a[:,3])&(raw[:,2]>.425)&(groundcover[:,0]<143)&(groundcover[:,1]<130)&(groundcover[:,2]<199)
 a[:,1]=surf
 a[ok].tofile(ROOT/'forest.bin')
 print('trees',ok.sum())
def candidates(lo,hi,n):
 for start in range(0,N,3100):
  ix=S[start:start+3100]
  size=int(2*len(ix)*(hi-lo)*n)
  s=rng.choice(ix,size)
  delta=rng.uniform(-.5,.5,size)
  side=rng.choice([-1,1],size=size)
  lat=(profile[0][s]+rng.uniform(lo,hi,size))*side
  loc=at(s,lat)+tangent[s]*delta[:,None]
  d,i,_,lat=projectRoad(loc)
  edge=d-profile[0][i]
  kind=np.where(lat>0,profile[-1][1][0][i],profile[-1][0][0][i])
  # Include undergrowth on the rim above the bores, avoid scree on bridge decks.
  ok=(edge>lo-.058)&(edge<hi+.34)&((depthInRock[i]<-.7)|(d>9))&(i>2)&(i<N-2)
  yield loc[ok],edge[ok],i[ok],kind[ok]
def save(name,points,size=48):
 # Header per group. Centimetre coordinates have just one millimetre of rounding error at the roots.
 cells=np.floor(points[:,::2][:,:2]/size)
 keys=cells[:,0]*2000+cells[:,1]
 order=np.argsort(keys)
 offsets=np.r_[0,np.flatnonzero(np.diff(keys[order]))+1,len(order)]
 dst=(ROOT/(name+'.bin')).open('wb')
 for a,b in zip(offsets[:-1],offsets[1:]):
  p=points[order[a:b]]
  o=np.floor(p[:,:3].min(0))
  q=np.round((p[:,:3]-o)*256).astype('<u2')
  assert np.max(np.ptp(p[:,:3],axis=0))<255
  payload=np.empty((len(q),4),'<u2');payload[:,:3]=q;payload[:,3]=p[:,3]
  dst.write(struct.pack('<Ifff',int(b-a),*o))
  dst.write(payload.tobytes())
 dst.close()
 print(name,len(points),'entries',len(offsets)-1,'cells',round((ROOT/(name+'.bin')).stat().st_size/1e6,2),'MB',flush=True)
def herbs():
 fields=[]
 for band in ((.575,1.56,12.7),(1.56,4.45,7.44),(4.45,11.1,2.52),(11.1,24,.87),(24,49,.197)):
  for pt,edge,i,k in candidates(*band):
   valid=(i<14910)&((edge>1.91)|(k!=7))&((edge>2.65)|(k<2)|(k>5))
   loc=pt[valid];edge=edge[valid];i=i[valid];k=k[valid]
   info=sample_mesh(loc)
   h=info[:,0];slope=info[:,2];x,z=loc.T
   green=forest(loc)
   cov=details(loc)
   weight=smooth(.43,.88,slope)*smooth(2050.,1840.,h)
   weight*=.94-.27*green
   weight*=.68+.26*np.sin(x*.671+z*.271)+.096*np.cos(x*1.67-z*1.887)+.22*smooth(11,1.,edge)
   density=weight*smooth(.52,1.15,edge)
   mask=(rng.random(len(x))<density)&(h>910)&(cov[:,0]<90)&(cov[:,1]<104)&(cov[:,2]<201)
   x=x[mask];h=h[mask];z=z[mask];edge=edge[mask];green=green[mask]
   n=len(x)
   herb=rng.choice(8,n,p=[.182,.135,.133,.035,.184,.128,.09,.113])
   scale=rng.uniform(.251,.523,n)*(.68+.32*smooth(.6,1.21,edge))
   scale*=1.+.62*smooth(3.,21.,edge)+.24*np.sin(z*1.082+x*.48)
   bloom=np.sin(x*.326+z*.26)+.764*np.sin(1.717*x-z*.133)+.618*np.cos(x*.067-z*.57)
   rnd=rng.random(n)
   wild=(rnd<(.035+.235*smooth(.42,1.93,bloom))*(1.-.72*green))&(h<1837)
   shade=(rnd>.77-.44*green)&(green>.36)&(edge>1.028)
   flower=rng.choice([12,13,14,15],n,p=[.38,.29,.225,.105])
   herb[wild]=flower[wild]
   scale[wild]*=.847
   tall=rng.random(n)<.081*smooth(1630,1944,h)+.02
   herb[shade]=rng.choice([8,10,9],shade.sum(),p=[.65,.25,.10])
   herb[tall]=rng.choice([3,6,9,10,11],tall.sum())
   scale[shade]*=1.38
   scale*=rng.uniform(.82,1.14,n)
   pack=herb*256+np.clip(np.rint(scale*200),6,255)
   fields.append(np.column_stack([x,h,z,pack]))
 save('flowers',np.concatenate(fields))
def bushes():
 fields=[]
 for pt,edge,i,k in candidates(1.17,92,.157):
  info=sample_mesh(pt)
  h=info[:,0];slope=info[:,2];x,z=pt.T
  green=forest(pt)
  cov=details(pt)
  noise=np.sin(x*.274-z*.16)+.49*np.sin(x*.766+z*.424)
  shade=smooth(-.62,1.43,noise)*smooth(1990,1780,h)
  density=shade*(.31+.3*green)*smooth(.24,.76,slope)
  density*=.26+.73*smooth(470.,1520.,i)
  ok=(rng.random(len(x))<density)&(h>910)&(cov[:,0]<31)&(cov[:,1]<20)&(cov[:,2]<139)&(edge>2.)
  herb=rng.choice([8,9,10,11],len(x),p=[.191,.32,.412,.077])
  scale=rng.uniform(.5,2.4,len(x))*smooth(1.,5.,edge)*(.8+green*.56)
  pack=herb*256+np.clip(np.rint(scale*80),18,255)
  fields.append(np.column_stack([x[ok],h[ok],z[ok],pack[ok]]))
 save('brush',np.concatenate(fields),64)
def stones():
 rock=[]
 def append(loc,r):
  h=sample_mesh(loc)[:,0]
  m=details(loc)
  d,j,_,lat=projectRoad(loc)
  slope=sample_mesh(loc)[:,2]
  gap=d-profile[0][j]
  kind=np.where(lat>=0,profile[-1][1][0][j],profile[-1][0][0][j])
  ok=(h>925)&(m[:,0]<55)&(m[:,2]<127)&(gap>.35+r*.526)&(slope>.12)&((kind!=7)|(gap>1.88+r*.5))
  ok&=(d>9)|((depthInRock[j]<-1.6)&(profile[2][j]<1))
  ok&=((kind!=5)|(gap>2.7))&((kind!=4)|(gap>.61+r*.49)|(r>.51))
  # Suppress the visual carpet of stones on groomed lawns.
  ok&=(j>1220)|(gap<1.17)|(m[:,1]>7)
  ok&=(h<2100)|(rng.random(len(h))<np.maximum(.17,.18+slope*.1))
  rock.append(np.column_stack([loc[ok,0],h[ok],loc[ok,1],r[ok]]))
 for band in ((.25,1.21,3.8),(1.21,4.8,.51),(4.8,31.,.119),(31.,94.,.023)):
  for loc,edge,i,k in candidates(*band):
   r=rng.lognormal(-2.919+.49*np.log(np.maximum(1.,edge))*1.56,.773,len(edge)).clip(.028,4.45)
   if band[0]>.4:
    r*=1.+.96*smooth(1240.,1920.,road[i,1])
    r=r.clip(.142,4.73)
   weight=smooth(.13,1.56,np.sin(loc[:,0]*.589+loc[:,1]*.221)+np.cos(loc[:,1]*.183))
   density=.16+weight*.69+((k==4)|(k==3))*.22
   keep=rng.random(len(r))<density
   append(loc[keep],r[keep])
 # Each cascade is bordered by granular moraine; scatter some into the foaming current.
 for name,q in json.loads((ROOT/'water.json').read_text())[0]:
  a=np.array(q);a=a[a[:,7]<174]
  if not len(a):continue
  p=np.repeat(a[:,[0,2]],5,axis=0)
  t=np.repeat(a[:,3],5)
  width=3.82 if name=='Gadmerwasser' else 2.98 if name in ('Wendenwasser','Steiwasser') else 1.77 if name else .742
  side=rng.choice([-1,1],len(t))
  off=side*rng.uniform(.267,1.97,len(t))*width
  p+=np.column_stack([-np.sin(t)*off,np.cos(t)*off])+rng.normal(0,.51,p.shape)
  append(p,rng.lognormal(-.784,.7,len(t)).clip(.081,2.41))
 rocks=np.concatenate(rock)
 for lo,hi,name,cell in ((0,.259,'scree',48),(.259,100,'boulders',96)):
  part=rocks[(rocks[:,3]>=lo)&(rocks[:,3]<hi)]
  # Store diameter, 2 variant bits and an independent 6-bit rotation seed.
  size=np.clip(np.round(part[:,3]*(1000 if lo==0 else 51)),1,255)
  part[:,3]=size+256*rng.integers(0,256,len(part))
  save(name,part,cell)
if __name__=='__main__':roots();herbs();bushes();stones()

