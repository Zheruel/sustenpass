"""Calibrate two views of the 992 dashboard against known wheel diameter,
screen size, cluster centres, visible exterior landmarks and cabin symmetry.
The fitted millimetre coordinates are drafting aids, not a factory CAD file.
"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['VECLIB_MAXIMUM_THREADS']='1'
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from pathlib import Path
from PIL import Image,ImageDraw
import json
from math import atan,degrees
out=Path('reports/comparisons')
maps={
  98:(751,[-315,1000,505,-4,-12,0,1015]),
  19:(833,[-415,929,603,-7,-9,-1,1364])}
marks={}
def point(name,p,t,m98,m19=None):marks[name]=(p,t,m98,m19)
point('hub',[-345,780,-296],[15,20,3],[552,423,2.1],[565,317,2.1])
point('clock',[0,857,-830],[6,22,18],[772,261,1.9],[1013,119,1.9])
point('meter',[-345,815,-576],[15,21,11],[551,326,1.3],[635,203,1.3])
point('pcm',[22,773,-568],[15,21,10],[847,364,4.2],[1071,257,3])
point('switch',[0,638,-553],[5,38,28],[829,439,2.4],[1036,368,2])
point('air',[0,628,-538],[7,38,24],[825,479,2.5],[1028,429,3])
point('vent',[-604,767,-553],[30,42,45],[333,375,5.1])
point('selector',[0,647,-378],[2,31,34],[855,501,2.4],[1049,469,2.1])
point('boot',[0,532,-249],[1,38,34],[879,644,4.1],[1043,649,4.8])
point('overhead',[0,1117,-450],[12,24,44],[885,86,3.8])
point('mirror',[-915,904,-304],[4,6,9],[1,297,18])
point('mirrorI',[-832,939,-307],[4,6,9],[72,252,11])
point('cowlL',[-633,865,-712],[21,16,15],[339,281,10])
point('cowlR',[632,865,-712],[21,16,15],[1141,273,16])
point('rail',[-502,1155,-248],[16,21,24],[329,47,19])
point('post',[-731,855,-543],[15,11,35],[212,316,10])
point('vent2',[604,767,-555],[45,44,55],[1224,369,8])
point('knobL',[-72,513,-423],[11,46,79],[776,536,2.6],[933,506,3])
point('knobR',[72,513,-423],[11,46,79],[896,534,2.7],[1128,511,3])
views=list(maps)
H=[c[0] for c in maps.values()]
p0=np.array([p[:2][0] for p in marks.values()])
s0=np.array([p[1] for p in marks.values()])
c0=np.array([c[1] for c in maps.values()])
camStd=[190,133,227,10,10,2.5,351]
def axes(c):
 return Rotation.from_euler('YXZ',c[3:6],degrees=True).as_matrix().T
def project(P,c,h):
 d=(np.array(P)-c[:3])@axes(c).T
 return d[...,:2]*np.array([-c[6],c[6]])/d[...,2:3]+np.array([625,h/2])
def unpack(x):
 cam=x[:14].reshape((2,7))
 pts=x[14:-2].reshape((-1,3))
 return cam,pts,dict(zip(marks,pts)),x[-2:]
def solve(x,prt=False):
 cams,pts,X,(a,b)=unpack(x)
 r=list(((cams-c0)/camStd).ravel())+list(((pts-p0)/s0).ravel())+[(a+.244)/.06,(b+.156)/.04]
 for j,(n,c) in enumerate(zip(views,cams)):
    def at(P):return project(P,c,H[j])
    def check(P,m,tag=''):
      v=at(P)
      for k in range(2):
        if m[k] is not None:r.append((v[k]-m[k])/m[2])
      if prt and tag:print(n,tag,np.round(v,1),m[:2])
    for key,p in X.items():
      m=marks[key][2+j]
      if m:check(p,m,key)
    right=np.array([1,0,0]);up=np.array([0,np.cos(a),np.sin(a)]);back=np.cross(right,up)
    A=np.linspace(0,2*np.pi,320)
    wheel=at(X['hub']+180*(right*np.cos(A[:,None])+up*np.sin(A[:,None])))
    gt=np.array([[363,230,740,611],[311,57,818,576]][j])
    ext=np.r_[wheel.min(0),wheel.max(0)]
    r+=list((ext-gt)/[2.7,2.8,2.7,2.8])
    if prt:print(n,'wheel',ext,gt)
    check(X['hub']+back*48,[[552,434,2.8],[549,337,2.7]][j],'crest')
    check(X['hub']+back*31-up*53+right*86,[[644,485,3.4],[673,419,3.3]][j],'mode')
    check(X['hub']+back*12+up*11+right*106,[[659,412,3.2],[704,315,3.2]][j],'right scroll')
    check(X['hub']+back*12+up*11-right*106,[[444,412,3.2],[417,301,3.2]][j],'left scroll')
    up=np.array([0,np.cos(b),np.sin(b)])
    for s in [-1,1]:
      check(X['meter']+right*s*53.5,[[551+45*s,None,2.8],[635+65*s,None,2.9]][j],'tach diameter')
      check(X['meter']+right*s*98+[0,-2,7],[[551+s*83,330,3.3],[635+116*s,209,3.7]][j],'inner rings')
      check(X['meter']+right*s*169+[0,-4,20],[[551+s*146,335,5.7],[635+197*s,214,3.9]][j],'outer rings')
      check(X['clock']+right*s*29,[[772+21*s,None,2.4],[1013+32*s,None,2.4]][j],'clock')
      check(X['switch']+right*s*62,[[829+48*s,439,3.1],[1036+s*81,368,3.2]][j],'toggle')
      check(X['pcm']+up*s*48,[[None,364-38*s,3.5],[None,257-57*s,3]][j],'display')
      check(X['pcm']+right*s*130,[[847+108*s,None,4],[1071+163*s,None,4]][j],'display')
      if j==0:check(X['overhead']+right*s*116,[885+110*s,86,4.3],'mirror')
 r+=list((X['vent2']-X['vent']*[-1,1,1])/[12,5,11])
 r+=list((X['knobL']-X['knobR'])[1:]/[4,3])+[(X['knobL'][0]+X['knobR'][0])/3]
 r+=[(X['hub'][0]-X['meter'][0])/5,(X['air'][0]-X['clock'][0])/7,(X['switch'][0]-X['selector'][0])/5]
 return np.array(r)
result=least_squares(solve,np.r_[c0.ravel(),p0.ravel(),-.244,-.156],loss='soft_l1',x_scale='jac',max_nfev=72)
cam,pts,X,(a,b)=unpack(result.x)
solve(result.x,True)
print('fitted',result.cost,'wheel tilt',a,'meter tilt',b)
print('camera',cam)
data={}
for n,h,c in zip(views,H,cam):
 data[n]=dict(pos=(c[:3]*.001).tolist(),R=axes(c).tolist(),fov=degrees(2*atan(h*.5/c[6])),size=[1250,h])
for tag,p in X.items():print(tag,*np.round(p,1))
(out/'interior.json').write_text(json.dumps(dict(views=data,points={k:v.tolist() for k,v in X.items()}),indent=2))

