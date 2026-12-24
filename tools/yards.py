"""Sample foundations, outdoor furniture and parking bays on the surveyed terrain."""
from surface import *
import json
buildings=json.loads((ROOT/'buildings.json').read_text())
walls=[]
for p,s,d,k,vs,w,t,ss in buildings:
 row=[]
 for x,z,th,l,b,h in ss:
  uv=np.linspace(.09,l-.09,max(4,round(2*l)))
  pts=np.array([x,z])+uv[:,None]*[np.cos(th),np.sin(th)]+np.array([-np.sin(th),np.cos(th)])*.47
  ground=sample_mesh(pts)[:,0]-p[1]
  row.append(np.clip(ground,-3.3,4).round(2).tolist())
 walls.append(row)
places=[]
def spot(kind,s,l,a=0,w=1,d=1,extra=0):
 x,z=at(s,l);theta=head[s]+a
 u=np.array([np.cos(theta),np.sin(theta)])
 v=np.array([-u[1],u[0]])
 h,h1,h2,h3,h4=sample_mesh(np.array([[x,z],[x,z]+u*d*.43,[x,z]-u*d*.43,[x,z]+v*w*.43,[x,z]-v*w*.43]))[:,0]
 slope=(h1-h2)/(.86*d);cross=(h3-h4)/(.86*w)
 if 10954<s<11042 and l>0 or 15917<s<16058 and l>0:
  h=road[s,1]+np.clip(l,-4.5,4.5)*profile[1][s]-.077-.015*max(0,abs(l)-profile[0][s])
  slope=grade[s];cross=-.015
  slope,cross=np.cos(a)*slope+np.sin(a)*cross,np.cos(a)*cross-np.sin(a)*slope
 places.append([kind,*[round(float(x),4)for x in [s,l,x,h,z,theta,slope,cross,extra]]])
 print(kind,s,l,round(h-road[s,1],2),round(slope,2),round(cross,2))
# Outdoor objects are specified in road stations and offsets. All face away from the carriageway.
for s,l,ang,i in [(327,8.35,.057,2),(370,7.7,.065,1),(427,-8.7,.12,3),(478,-7.75,.083,0),(11000,8.7,1.57,2),(11007,8.8,-1.57,3),(11015,8.7,-1.57,1),(11018,8.7,1.57,0),(15994,9.3,1.57,0),(15997,9.4,-1.57,2),(15986,9.4,1.57,1)]:
 spot('car',s,l,ang,1.81,4.33,i)
for kind,s,l in [('logs',296,10.4),('garden',331,13),('trailer',359,9.18),('bench',362,-6),('laundry',367,11),('bin',375,-5.7),('mail',386,-5.9),('bike',393,5.7),('fountain',436,-8.8),('bench',440,-8.7),('garden',464,-8.1),('mail',485,-6),('logs',525,9),('trailer',614,-7),('terrace',10979,12.58),('bike',10976,12.21),('terrace',10982,12.43),('bench',16021,8.52)]:
 spot(kind,s,l,0,1.4,2.4)
(ROOT/'yards.json').write_text(json.dumps([walls,places],separators=(',',':')))

