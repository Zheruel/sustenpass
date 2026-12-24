"""Reproject scatter onto the road TIN, then bake snow melt and apron coverage.
Run after mountain.py, details.py and verge.py. Keep raw/margin as source."""
from verge import *
from land import at as roadside
from shutil import copyfile
raw=Path('raw/margin');raw.mkdir(exist_ok=True)
def source(name):
 p=raw/name
 if not p.exists():copyfile(ROOT/name,p)
 return p
# Smooth the interpolated slope over the small digits left by triangulation.
# Area-weight the contribution of every adjacent triangle and keep boundaries
# unified between batches. Regrade the two parking aprons to the roadside.
xyz,tri=grid()[1:]
elig=np.flatnonzero((xyz[:,1]>1850)&(np.load('raw/terrain.npz')['dist']<265))
xy=xyz[elig][:,::2].copy()
d,i,ds,lat=projectRoad(xy)
st=i+ds;edge=d-profile[0][i]
offset=np.zeros(len(i));blend=np.zeros(len(i))
for a,b,side,width in [(10954,10998,1,13.8),(10978,11029,1,18),(11026,11043,1,14.4),(15918,15962,-1,11.9),(15966,16057,1,11.4),(15970,16046,-1,10.3)]:
 weight=smooth(a-3,a+3,st)*smooth(b+3,b-3,st)*smooth(width+2,width-1,d)*(side*lat>0)*smooth(0,.68,edge)
 blend=np.maximum(weight,blend)
 offset=np.where(weight>0,side,offset)
base=road[i,1]+ds*grade[i]+np.clip(lat,-4.5,4.5)*profile[1][i]
base-=.077+.015*np.maximum(0,edge)
xyz[elig,1]=np.round(mix(xyz[elig,1],base,blend)*40)/40
# Smooth only the normals of the high snowfields. Keep the same survey vertices.
sub=tri[(xyz[:,1][tri[:,0]]>1780)]
a,b,c=xyz[sub].transpose(1,0,2)
f=np.cross(b-a,c-a)
f/=np.sqrt(np.linalg.norm(f,axis=1).clip(.01))[:,None]
norm=np.zeros_like(xyz)
for k in range(3):np.add.at(norm,sub[:,k],f)
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),.001)
norm=unit(norm)
for j in range(3):
 avg=np.zeros_like(norm)
 for k in range(3):np.add.at(avg,sub[:,k],norm[sub].sum(1))
 norm=unit(norm*.54+unit(avg)*.46)
index=cKDTree(xy)
for name in ['land0.bin','land1.bin']:
 buf=bytearray(source(name).read_bytes());at=0
 while at<len(buf):
  n,nf,size,x,y,z,step=struct.unpack_from('<IIIffff',buf,at);at+=28
  if size<=768:
   packed=np.ndarray((n,3),'<u2',buffer=buf,offset=at,strides=(10,2))
   info=np.ndarray((n,4),'u1',buffer=buf,offset=at+6,strides=(10,1))
   pos=packed*step+[x,y,z]
   delta,indices=index.query(pos[:,::2],distance_upper_bound=.003)
   keep=delta<.003
   idx=elig[indices[keep]]
   packed[keep,1]=np.round((xyz[idx,1]-y)/step)
   factor=smooth(1940,2100,xyz[idx,1])*smooth(.36,.8,norm[idx,1])*.94
   info[keep,:2]=np.rint(mix(info[keep,:2].astype(float),127+127*norm[idx,::2],factor[:,None]))
  at+=10*n+6*nf
 (ROOT/name).write_bytes(buf)
# Existing stones are candidates. Keep scattered islands, then fill their
# margins with related angular fragments; submerge each at its true height.
buf=source('boulders.bin').read_bytes();at=0;points=[]
while at<len(buf):
 n,x,y,z=struct.unpack_from('<Ifff',buf,at);at+=16
 p=np.frombuffer(buf,'<u2',n*4,at).reshape(-1,4);at+=8*n
 points.append(np.c_[p[:,0]/256+x,p[:,2]/256+z,(p[:,3]%256)/51])
q=np.concatenate(points)
loc=q[:,:2];h=sample_mesh(loc)[:,0]
wet=details(loc)[:,1]>3
x,z=loc.T
island=.5*np.sin(.137*x+.16*z)+.27*np.cos(.082*z-.21*x)+.23*np.sin(.411*z+.227*x)
sel=(rng.random(len(x))<np.where(wet,.78,.024+.37*smooth(.25,.79,island)*smooth(2330,1900,h)))&(q[:,2]>.37)
seeds=q[sel]
# Concentrated talus at glacial debris fans, never on a bare apron.
fans=[]
for s,l,r in [(10626,-14,2.38),(10636,-19,2.92),(10642,17,3.54),(10666,15,2.83),
              (13517,-19,2.42),(14621,-11,2.83),(14665,-18,3.61),(14658,14,2.37),
              (15729,-14,2.7),(15759,-21,3.83),(15814,18,3.26),(15995,21,2.81)]:
 centre=roadside(s,l)
 fans.append([*centre,r])
 for j in range(10):
  a=rng.uniform(-np.pi,np.pi)
  fans.append([*(centre+np.array([np.sin(a),np.cos(a)])*r*rng.uniform(.36,1.52)),r*rng.uniform(.13,.62)])
parts=[seeds,np.array(fans)]
for j in range(4):
 group=seeds[seeds[:,2]>.83+j*.21]
 angle=rng.random(len(group))*6.28
 parts.append(np.c_[group[:,:2]+np.column_stack([np.cos(angle),np.sin(angle)])*group[:,2:]*rng.uniform(.43,1.34,(len(group),1)),group[:,2]*rng.uniform(.16,.51,len(group))])
x,z,r=np.concatenate(parts).T;loc=np.c_[x,z];g=sample_mesh(loc);h=g[:,0]
d,i,_,lat=projectRoad(loc);side=d-profile[0][i]
m=details(loc)
valid=(g[:,2]>.66)&(m[:,0]<47)&(m[:,2]<73)&(side>1.45+r*.84)&(h>925)&(r>.228)
valid&=(d>12)|((depthInRock[i]<-3)&(profile[2][i]<1))
x,z,h,r=[v[valid] for v in (x,z,h,r)]
save('boulders',np.c_[x,h,z,np.rint(r*51)+256*rng.integers(0,256,len(r))],96)
# Add ground contact at both the rock toe and the wet thaw line. Texture
# page addressing and colours are preserved, alpha carries the distance.
base=detail_mask()
slots=base[:64,:160].copy();cols=base.shape[1]//144
end=np.max((slots[:,:,0].astype(int)+cols*slots[:,:,1].astype(int)))
needed=[]
for X,Z,H,R in zip(x,z,h,r):
 if R<.57 or H<1910:continue
 tx,tz=int(np.floor(X/64)),int(np.floor(Z/64))
 for j in range(tz-1,tz+2):
  for i in range(tx-1,tx+2):
   if not(-80<=i<80 and -32<=j<32):continue
   u,v=2*(X-64*i)+7.5,2*(Z-64*j)+7.5
   if min(u,v)<-9 or max(u,v)>153:continue
   entry=slots[j+32,i+80]
   if not entry[2]:
    end+=1;entry[:]=[end%cols,end//cols,255]
   needed.append((int(entry[0])*144,int(entry[1])*144,u,v,R))
a=np.zeros((max(base.shape[0],(1+end//cols)*144),base.shape[1],4),'u1')
a[:base.shape[0],:,:3]=base;a[:64,:160,:3]=slots;a[:,:,3]=255
for i,j,u,v,r in needed:
 x0=max(0,int(u-2*r-2));x1=min(144,int(u+2*r+3))
 z0=max(0,int(v-2*r-2));z1=min(144,int(v+2*r+3))
 if x1<=x0 or z1<=z0:continue
 Z,X=np.mgrid[z0:z1,x0:x1]
 cell=a[j+z0:j+z1,i+x0:i+x1,3]
 cell[:]=np.minimum(cell,255*smooth(.55*r,1.54*r+.87,np.hypot(X-u,Z-v)))
print(a.shape,len(needed))
from foundations import foundations
foundations(a,json.loads((ROOT/'buildings.json').read_text()))
Image.fromarray(a).save(ROOT/'details.png',compress_level=6)

# Additional cliff behind a snow cut or a short retaining wall, sampled
# from the triangulated survey at 4.1 m past the edge of the pavement.
def escarpments():
 out=[]
 for side in (-1,1):
  h=sample_mesh(roadside(S,(profile[0]+4.1)*side))[:,0]-road[:,1]
  out.append(np.uint8(np.clip(blur(h,1.04)*16,0,254)))
 np.stack(out,axis=-1).tofile(ROOT/'shoulder.bin')
escarpments()

