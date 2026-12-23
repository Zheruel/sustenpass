"""Furniture with surveyed foundations and clear intervals at junctions."""
from surface import *
from scipy.signal import find_peaks
rng=np.random.default_rng(411)
# Garden pickets and stone bases. Elsewhere rough posts and two runs of wire.
runs=[]
for a,b,side,off,kind in (
 (16,63,-1,1.48,0),(103,254,-1,1.47,0),(121,242,1,1.77,0),
 (278,316,-1,1.76,1),(323,355,-1,1.63,1),(320,351,1,1.37,1),
 (367,381,-1,1.73,1),(445,475,-1,1.63,1),(478,514,1,1.87,1),
 (554,655,-1,1.77,0),(579,713,1,1.32,0),(738,821,-1,1.6,0),
 (956,1058,-1,1.42,0),(1169,1410,-1,1.43,0),(1207,1463,1,1.3,0),
 (1509,1833,1,1.06,0),(1631,1870,-1,2.38,0),(2026,2177,1,1.61,0),
 (2778,2820,1,2.13,0),(3653,3736,1,2.1,0),(7344,7421,-1,2.08,0),
 (7412,7492,1,3.83,0),(10668,10819,1,2.85,0),(10825,10961,-1,1.61,0),
 (11063,11108,1,2.52,0),(11406,11499,-1,1.21,0)):
 count=round((b-a)/(1.65 if kind else 2.85))
 s=np.linspace(a,b,count+1)
 idx=np.int32(s)
 lateral=(np.interp(s,S,profile[0])+off+rng.uniform(-.046,.046,len(s)))*side
 pt=at(idx,lateral)+tangent[idx]*(s-idx)[:,None]
 elev=sample_mesh(pt)
 cov=details(pt)
 ok=(cov[:,0]<120)&(cov[:,2]<199)&(elev[:,2]>.442)&(np.abs(road[idx,1]-elev[:,0])<1.53)
 cur=[]
 for k in range(len(idx)):
  if ok[k]:
   cur.append([round(float(pt[k,0]),3),round(float(elev[k,0]),3),round(float(pt[k,1]),3)])
  if not ok[k] or k==len(idx)-1:
   if len(cur)>1:runs.append([kind,cur])
   cur=[]
# Mount flags on the actual downhill side of the pass and outside the two hotels.
flags=[]
for i,l,ht in [(288,-6.8,6.45),(371,6.28,7.36),(464,6.16,7.32),(516,-6.92,5.47),(1125,6.7,6.4),(10895,6.85,6.48),(10971,7.71,7.5),(10975,8.29,7.37),(11017,-9.41,6.7),(15979,9.,8.26),(16037,14.,8.5),(16080,-7.2,6.6)]:
 p=at(i,l).reshape(1,-1)
 y=sample_mesh(p)[0,0]
 print('flag',i,'grade',round(y-road[i,1],2),details(p)[0])
 flags.append([round(float(p[0,0]),3),round(float(y),3),round(float(p[0,1]),3),ht])
(ROOT/'furniture.json').write_text(json.dumps([runs,flags],separators=(',',':')))
print(len(runs),'runs of fence')
