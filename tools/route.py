"""Build the surveyed driving line, with station measured along grade."""
from geo import *
from scipy.ndimage import gaussian_filter1d as blur
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree
import networkx as nx
import json
def mix(a, b, t):return a+(b-a)*t
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
def smooth_max(a,b,k):
 h=np.maximum(k-np.abs(a-b),0)/k
 return np.maximum(a,b)+h*h*h*k/6
def length(p):
 return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
def chain():
 net=nx.Graph()
 for v in layer('strasse'):
  if v['OBJEKTART']!='6m Strasse':continue
  g=v['g']
  net.add_edge(g.coords[0],g.coords[-1],weight=g.length,feature=v)
 pts=[]; marks=[]
 nodes=nx.shortest_path(net,min(net,key=lambda n:n[2]),max(net,key=lambda n:n[0]))
 for start,end in zip(nodes,nodes[1:]):
  f=net[start][end]['feature']
  g=list(f['g'].coords)
  if g[0]!=start:g.reverse()
  if not pts:pts=[project(g[0])]
  a=len(pts)-1
  pts.extend(project(c)for c in g[1:])
  typ=f['KUNSTBAUTE']
  if typ!='Keine':
   if marks and marks[-1][1]==a and marks[-1][2]==typ:marks[-1][1]=len(pts)-1
   else:marks.append([a,len(pts)-1,typ])
 pts=np.array(pts)
 s=length(pts)
 i=np.argmin((pts[:,0]+3580)**2 + (pts[:,2]+510)**2)
 offset=s[i]
 stop=s[next(m[1] for m in marks if s[m[1]]-s[m[0]]>280)]+275
 # Spline through control points in survey space. Suppress centimetre-scale vertical noise.
 d=np.arange(0,s[-1],.25)
 g=CubicSpline(s,pts)(d)
 g[:,1]=blur(PchipInterpolator(s,pts[:,1])(d),5.4/.25)
 for k in (0,2):g[:,k]=blur(g[:,k],1.45/.25)
 st=length(g)
 base=np.interp(offset,d,st)
 finish=np.interp(stop,d,st)
 mark=[[int(round(np.interp(s[a],d,st)-base)),int(round(np.interp(s[b],d,st)-base)),kind]for a,b,kind in marks if s[a]>offset and s[b]<stop]
 new=np.arange(0,finish-base,1.)
 road=CubicSpline(st-base,g)(new)
 return road,mark
def coordinates(p):
 a=np.unwrap(np.arctan2(np.gradient(p[:,2]),np.gradient(p[:,0])))
 return a,np.gradient(a),np.gradient(p[:,1])
def features(road,mark):
 d=np.arange(len(road))
 head,curve,grade=coordinates(road)
 for f in layer('haltestelle'):
  x,y,z=project(f['g'].coords[0]);i=np.argmin(((road-[x,y,z])**2).sum(axis=1))
  if np.linalg.norm(road[i]-[x,y,z])<40:print(f['NAME'],i,np.round(road[i],1))
 print('road start, end, length',road[0],road[-1],len(road))
 from scipy.signal import find_peaks
 ix=find_peaks(abs(curve),distance=50,height=.028)[0]
 print('tight turns',[(int(i),round(1./float(curve[i]),1))for i in ix]);print('grade limits',grade.min(),grade.max())
 print('spans',mark)
 # Local coordinates centred on LV95 2,673,000 / 1,176,000. X east, Y elevation, Z south.
 np.save('raw/road.npy',road)
 Path('raw/mark.json').write_text(json.dumps(mark))
 tre=cKDTree(road[:,::2])
 if '--surface' in sys.argv:
  import tiles
  tiles.fetch('h',2668,1174,2679,1178,lambda x,y:tre.query([(x-2673)*1000+500,(1176-y)*1000-500])[0]<1170)
if __name__=='__main__':
 import sys
 features(*chain())

