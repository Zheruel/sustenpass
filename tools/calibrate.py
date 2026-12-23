"""Private reference-photo measurements for the custom bodywork.

Bundle adjustment of hand-picked, corresponding landmarks. Coordinates in
metres, +Z to the rear, +X passenger side. Focal length and camera extrinsics
are solved independently for each photograph. No images are used at runtime.
"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['VECLIB_MAXIMUM_THREADS']='1'
import numpy as np
from scipy.optimize import least_squares
from pathlib import Path
from PIL import Image,ImageDraw
import json
from math import atan,degrees
out=Path('reports/comparisons')
out.mkdir(exist_ok=True,parents=True)
# For each item, initial (x, y, z) and the standard deviation of that estimate (mm).
# The brochure fixes the axle and track centres and overall package. The outer
# rim face sits outside of the wheel centre by the edge width less the inset.
pt={
 'fh':(.894,.328,-1.296,12,6,1),'rh':(.905,.345,1.161,12,6,1),
 'ft':(.916,.591,-1.296,12,9,3),'rt':(.923,.623,1.161,12,9,3),
 'fu':(.923,.065,-1.296,12,9,3),'ru':(.933,.067,1.161,12,9,3),
 'fc':(.833,.004,-1.296,64,5,12),'rc':(.815,.004,1.161,76,5,12),
 'a1':(.915,.681,-1.296,12,26,23),'a2':(.92,.713,1.161,11,26,23),
 'fuel':(.863,.751,-.999,50,45,95),'handle':(.854,.679,.325,54,55,110),
 'turn':(.885,.562,-1.668,48,53,60),
 'toe':(0,.098,-2.35,.2,25,2),'nose':(0,.384,-2.336,.2,50,19),
 'tail':(0,.603,2.218,.2,50,8),
 'roof':(0,1.279,.13,.2,1.6,220),
 'mirror':(1.0135,.927,-.466,2,40,68),
 'lamp':(.699,.656,-1.941,52,54,96),
 'lampT':(.688,.773,-1.807,52,55,79),
 'lampB':(.709,.518,-2.082,54,61,97),
 'shield':(0,.544,-2.212,.1,51,70),
 'outlet':(.372,.531,-2.162,66,73,71),
 'inlet':(.112,.522,-2.183,46,74,67),
 'seam':(.387,.487,-2.221,62,47,51),
 'fhp':(.259,.377,-2.327,3,41,20),
 'rfp':(.259,.422,2.201,3,43,43),
 'pipe':(.061,.209,2.195,16,42,41),
 'wing':(.703,1.092,2.115,53,49,61),
 'wingL':(.699,1.093,1.804,53,60,78),
 'wingB':(.704,.994,1.838,53,55,70),
 'upright':(.481,1.132,1.897,50,58,98),
 'lip':(.472,.929,2.135,130,61,65),
 'lipC':(0,.929,2.145,1,55,65),
 'tailL':(.831,.759,1.747,54,58,71),
 'tailE':(.736,.749,2.035,65,57,79),
 'tailC':(0,.767,2.145,.2,60,58),
 'tailI':(.466,.676,2.139,32,55,92),
 'rearL':(.758,.353,2.098,58,55,61),
 'rearI':(.564,.361,2.139,70,55,60),
 'spoiler':(.874,.219,1.901,44,74,71),
 'rearAir':(.394,.856,2.113,79,71,77),
 'cowl':(0,.843,-.992,.2,56,70),
 'cowlS':(.663,.838,-.739,52,47,81),
 'wsT':(0,1.237,-.218,.2,34,98),
 'ws':(.523,1.207,-.203,50,54,106),
 'roofS':(.502,1.198,.867,61,54,94),
 'roofB':(0,1.203,.869,.2,44,94),
 'glassS':(.553,.968,1.527,43,43,106),
 'glassB':(0,.968,1.541,.2,50,106),
 'brake':(.216,.954,1.635,52,48,125),
 'rearWindow':(.612,.959,1.760,52,52,96),
 'windowF':(.733,.843,-.64,43,44,67),
 'windowR':(.737,.914,1.214,48,53,88),
 'postB':(.76,.863,.436,55,44,96),
 'postT':(.606,1.17,.54,52,53,94),
 'railF':(.598,1.194,-.167,58,40,114),
 'rail':(.597,1.207,.11,55,38,151),
 'doorB':(.84,.229,.214,62,42,93),
 'doorF':(.845,.219,-.764,58,44,67),
 'skirt':(.843,.143,.7,61,52,73),
 'drl':(.698,.373,-2.176,61,63,94),
 'drlI':(.51,.369,-2.272,51,54,92),
 'bumper':(.824,.174,-2.065,54,42,111),
 'grille':(.491,.286,-2.309,65,46,63),
}
# Pixel positions at width 1250. A minus prefix indicates the driver's side.
# A negative coordinate leaves that axis unconstrained for a silhouette tangent.
cams={}
marks={}
def ref(n,c,d):
 cams[n]=c;marks[n]=d
ref(2,[90,3,0,.068,229,642,598],{
 'fh':(970,666,1.6),'rh':(368,664,1.5),'ft':(970,601,2.5),'rt':(368,595,2.5),
 'fu':(969,733,3),'ru':(368,737,3),'fc':(972,746,3),'rc':(368,752,3),
 'a1':(969,578,3),'a2':(368,572,3),'fuel':(893,561,3),'handle':(574,578,2.2),
 'turn':(1055,605),'toe':(1172,700,4),'nose':(1170,626),'tail':(121,586),
 'roof':(-1,429,1.5),'mirror':(724,529,3),
 'lampT':(1040,548),'lampB':(1109,599),'lamp':(1075,572),
 'wing':(160,477,2.5),'wingL':(236,477,3),'wingB':(247,508,3),'upright':(222,456,5),
 'lip':(146,518),'tailL':(264,563,2.4),'tailE':(205,557,7),'rearL':(193,655,5),
 'spoiler':(198,685),'cowl':(883,518,4),'cowlS':(822,536,3),
 'wsT':(701,446,4),'roofS':(450,451),'glassS':(276,503),
 'windowF':(800,536,3),'windowR':(376,511,2.5),'postB':(547,529,2.4),'postT':(526,463,2.7),
 'railF':(658,456),'rail':(-1,453,2.5),'doorB':(612,683,4),'doorF':(835,690,2.8),
 'skirt':(475,714),'bumper':(1136,703)
})
ref(123,[-90,1,-1,.026,234,642,360],{
 '-fh':(352,426,2),'-rh':(947,433,2),'-ft':(350,361,2),'-rt':(945,365,2),
 '-fu':(350,491,2.3),'-ru':(948,501,2.2),'-fc':(353,508,3),'-rc':(948,519,3),
 '-a1':(350,341,3),'-a2':(945,343,3),'-handle':(747,346,2.5),
 '-turn':(265,367,2.3),'toe':(111,467,4),'nose':(111,391,4),'tail':(1199,368,4),
 'roof':(-1,200,1.5),'-mirror':(595,293,3.8),
 '-lampT':(275,311,2.7),'-lampB':(198,366,2.6),'-lamp':(237,338),
 '-wing':(1154,251,2),'-wingL':(1085,251,2.7),'-wingB':(1064,280,2.6),'-upright':(1096,236),
 '-lip':(1176,300,3),'-tailL':(1049,336,2),'-tailE':(1101,332,6),'-rearL':(1119,428,6),
 '-spoiler':(1124,458),'cowl':(415,291),'-cowlS':(503,302,3),'wsT':(611,214),
 '-roofS':(867,224),'-glassS':(1035,275),'-windowF':(524,302,3),'-windowR':(943,284,2.1),
 '-postB':(775,299,2),'-postT':(794,234,2),'-railF':(647,231,3),'-rail':(-1,224,1.8),
 '-doorB':(712,449,7),'-doorF':(485,453,2),'-skirt':(847,484),'-bumper':(175,466,3)
})
def pair(d,side):
 return {name if side>0 else '-'+name:xy for name,xy in d.items()}
def both(d):
 r={}
 for k,q in d.items():
  r[k]=q[:2];r['-'+k]=q[2:4]
 return r
ref(3,[180,1,0,.158,345,627,412],{
 **both({'fhp':(484,558,772,558),'mirror':(236,289,1025,293),'lamp':(279,391,978,393),
 'lampT':(281,328,977,331),'lampB':(271,449,987,452),'drl':(259,539,998,541),
 'drlI':(348,547,908,549),'turn':(191,433,1065,435),'bumper':(221,667,1032,669),
 'seam':(423,469,834,470),'inlet':(567,453,689,454),'outlet':(436,451,820,453),
 'cowlS':(339,308,923,309),'ws':(432,187,834,188),'grille':(371,593,888,595)}),
 'shield':(629,443,2),'wsT':(630,170),'roof':(-1,160,2),'toe':(627,706,2),
 'nose':(628,527,11)
})
ref(38,[0,-1,0,.108,263,624,550],{
 **both({'rc':(860,709,388,709),'mirror':(869,455,378,455),'wing':(840,375,406,375),
 'wingL':(839,370,409,370),'upright':(771,360,476,359),'roofS':(747,366,496,366),
 'rearWindow':(771,439,477,439),'brake':(690,428,558,428),'tailL':(871,484,376,483),
 'tailE':(847,485,400,484),'tailI':(775,498,470,498),'rearAir':(743,461,505,461),
 'rfp':(708,568,539,568),'pipe':(641,640,602,640),'rearL':(863,596,382,595),
 'rearI':(807,592,438,592),'spoiler':(887,647,356,647)}),
 'lipC':(624,434),'tailC':(624,476),'tail':(624,535,9),'roof':(-1,357,2)
})
ref(34,[-2,5,-.4,.062,244,549,477],{
 **both({'rc':(760,634,335,631),'mirror':(795,365,342,360),'wing':(751,358,338,355),
 'upright':(683,333,406,331),'roofS':(679,314,437,312),'rearWindow':(682,410,407,407),
 'brake':(611,385,478,385),'tailL':(777,442,317,438),'tailE':(753,451,338,447),
 'tailI':(681,471,400,468),'rearAir':(656,437,426,436),'rfp':(614,540,458,538),
 'pipe':(555,609,517,608),'rearL':(768,559,314,554),'rearI':(712,560,366,557),
 'spoiler':(779,594,309,592)}),
 'lipC':(541,413),'tailC':(540,451),'tail':(539,502,10),'roof':(-1,283,2)
})
ref(8,[-57,5,0,.098,214,566,410],{
 **pair({'fh':(195,440,2.4),'rh':(643,488,2.4),'ft':(194,380),'rt':(635,417),
 'fu':(197,498),'ru':(641,563),'fc':(196,514),'rc':(643,580),'a1':(187,355),'a2':(637,394),
 'handle':(485,386),'turn':(144,381),'mirror':(333,326,7),
 'windowF':(346,334,9),'windowR':(678,329),'postB':(527,340),'postT':(560,276),
 'cowlS':(324,331),'rail':(-1,263),'roofS':(638,275),'glassS':(771,331),
 'doorB':(449,485),'doorF':(290,473),'skirt':(551,527),
 'wing':(864,307),'wingL':(797,308),'wingB':(773,335),'upright':(825,293),
 'tailL':(744,393),'tailE':(800,396),'tailI':(899,411),
 'rfp':(946,465),'pipe':(975,518),'rearL':(811,494),'rearI':(893,490),
 'spoiler':(790,526),'rearAir':(902,383),'bumper':(107,466,8)},-1),
 'wing':(1021,302),'upright':(951,291),'tailC':(962,394),'rfp':(1006,456),'pipe':(989,515),
 'roof':(-1,242,2),'tail':(-1,425,8)
})
ref(26,[-23,13,4,.121,216,677,356],{
 **pair({'fh':(398,381,6),'rh':(534,447,3.8),'ft':(392,325,6),'rt':(523,371,5),
 'fc':(404,454,5),'rc':(542,549,5),'a2':(518,346,5),'handle':(486,334,4),
 'mirror':(410,271),'windowR':(596,263),'postB':(524,280),'postT':(558,214),
 'roofS':(603,211),'rearWindow':(693,300),'glassS':(675,268,6),
 'doorF':(433,418),'skirt':(503,486),'wing':(654,241),'wingL':(621,241),
 'wingB':(610,275),'upright':(692,223),'tailL':(579,344),'tailE':(624,350),
 'tailI':(730,364),'rfp':(805,430),'pipe':(871,496),'rearL':(625,463),'rearI':(705,462),
 'spoiler':(589,509),'rearAir':(752,327),'brake':(750,272)},-1),
 'wing':(1038,219),'wingL':(1007,219),'upright':(953,207),
 'roofS':(840,195),'rearWindow':(952,284),'brake':(875,264),'tailC':(877,337),
 'tailE':(1019,320),'tailI':(988,342),'rfp':(954,418),'pipe':(905,493),
 'rearL':(1047,428),'rearI':(1029,432),'rearAir':(963,310),
 'lipC':(872,298),'roof':(-1,171,2)
})
ref(44,[135,4,0,.068,224,621,534],{
 'fh':(715,624,2.2),'rh':(311,595,2.3),'ft':(708,558),'rt':(305,537),
 'fu':(718,691),'ru':(313,655),'fc':(715,706),'rc':(311,670),
 'a1':(707,533),'a2':(296,513),'fuel':(662,515),'handle':(437,523),
 'turn':(785,564),'toe':(1034,674,25),'roof':(-1,386,2),'mirror':(508,480,4),
 'lampT':(799,506),'lampB':(882,565),'lamp':(841,536),'-lamp':(1035,504),
 'shield':(1013,548),'outlet':(961,557),'inlet':(1006,557),'seam':(964,570,4.7),
 'fhp':(1023,606),'-fhp':(1095,595),'drl':(909,608),'drlI':(965,609),'bumper':(884,676),
 'wing':(224,432),'wingL':(252,432),'wingB':(265,455),'upright':(282,419,5),
 'lip':(249,474),'tailL':(263,504),'cowl':(-1,477,7),'cowlS':(624,489),
 'wsT':(631,399,11),'ws':(569,409),'roofS':(440,409,12),
 'windowF':(607,489),'windowR':(352,458),'postB':(444,479),'postT':(448,418),
 'railF':(528,413,6),'rail':(-1,409),'doorB':(474,625),'doorF':(621,641),
 'skirt':(365,644)
})
ref(1,[148,1,1,.144,197,648,462],{
 'fh':(613,576,2.1),'rh':(398,556,2.3),'ft':(605,498),'rt':(385,495),
 'fu':(614,651),'ru':(398,615),'fc':(615,674),'rc':(396,628),
 'a1':(599,472),'a2':(389,479),'fuel':(588,459),'handle':(463,485),
 'turn':(662,505),'roof':(-1,355,2),'mirror':(476,429),'lampT':(687,439),
 'lampB':(764,501,6),'lamp':(729,472),'-lamp':(1051,468),'shield':(963,495),
 'outlet':(874,501),'inlet':(945,502),'seam':(874,512),
 'fhp':(943,559),'-fhp':(1070,554),'drl':(786,555),'drlI':(849,560),
 'bumper':(751,638),'wing':(384,416),'wingB':(395,438),'upright':(430,408),
 'cowlS':(578,435),'wsT':(-1,359,5),'ws':(565,368),
 'windowF':(570,439),'windowR':(445,436),'postB':(486,442),'postT':(496,389),
 'railF':(540,373,6),'rail':(-1,370),'doorB':(477,581),'doorF':(563,596),'skirt':(423,595)
})
ref(25,[142,9,20,.135,211,623,457],{
 'fh':(594,557,2.4),'rh':(284,578,3),'fc':(631,656,6),'rc':(312,648,7),
 'fuel':(513,436),'handle':(347,484),'turn':(639,481),'mirror':(363,427),
 'lamp':(698,421),'-lamp':(1003,297),'lampT':(655,390),'lampB':(746,454),
 'shield':(945,370),'outlet':(856,409),'inlet':(930,389),
 '-inlet':(978,364),'-outlet':(1020,345),'seam':(878,421),'-seam':(1040,344),
 'fhp':(954,451),'-fhp':(1064,404),'drl':(801,505),'drlI':(868,484),'bumper':(784,598),
 'wing':(201,415),'upright':(245,397),'cowlS':(488,407),'-cowlS':(786,294),
 'ws':(432,331),'-ws':(658,251),'windowF':(470,412),'windowR':(293,424),
 'postB':(350,430),'postT':(348,355),'railF':(399,337),'doorB':(421,585),
 'doorF':(521,589),'skirt':(343,618)
})
ref(90,[90,89,16,.061,153,684,439],{
 **both({'mirror':(764,585,684,269),'lamp':(987,475,930,259),'seam':(1026,410,996,297),
 'outlet':(1011,408,995,302),'inlet':(1013,371,1003,337),
 'cowlS':(818,524,752,295),'ws':(737,524,688,336),
 'roofS':(562,553,518,393),'glassS':(458,574,421,428),'rearWindow':(411,590,375,438),
 'wing':(385,632,333,416),'wingL':(434,624,374,399),'upright':(405,593,368,440)}),
 'shield':(1008,354,2),'nose':(1036,350,7),'wsT':(717,428,7),'cowl':(860,390,5),
 'roofB':(540,475,5),'glassB':(439,498,6),'lipC':(347,519,14)
})
ref(111,[90,75,-1,.064,102,580,358],{
 'fh':(711,457,5),'rh':(445,454,4),'handle':(534,434,7),
 'windowF':(642,418),'windowR':(446,395),'postB':(524,415),
 **both({'mirror':(605,443,606,248),'lamp':(769,422,758,288),'seam':(799,395,792,320),
 'cowlS':(649,416,651,277),'ws':(600,384,600,273),
 'roofS':(478,379,486,277),'glassS':(407,383,407,291),
 'rearWindow':(375,385,385,285),'wing':(344,394,365,265),
 'wingL':(388,400,399,263),'upright':(363,372,379,284)}),
 'shield':(796,358),'nose':(811,365),'cowl':(693,348),'wsT':(605,327),
 'roofB':(482,329),'glassB':(406,339),
})

def photo(n):
 im=Image.open('raw/refhi/'+str(n)+'.jpg')
 return im.resize((1250,round(im.height*1250/im.width)),Image.Resampling.LANCZOS)
ids=list(cams)
land=list(pt)
dims=np.array([photo(n).size for n in ids])
offset=np.array([0,.6,-.064])
def frame(cam):
 th,el,rot=np.radians(cam.T[:3])
 co=np.cos;si=np.sin
 bz=np.stack([si(th)*co(el),si(el),co(th)*co(el)],1)
 rx=np.stack([co(th),np.zeros_like(th),-si(th)],1)
 uy=np.cross(bz,rx)
 a=rx*co(rot)[:,None]-uy*si(rot)[:,None]
 b=uy*co(rot)[:,None]+rx*si(rot)[:,None]
 return np.stack([a,b,bz],1)
def projection(world,cc,wh):
 basis=frame(cc)
 q=np.einsum('ijk,ik->ij',basis,world-offset)
 v=q*cc[:,4:5]
 v[:,1]*=-1
 xy=v[:,:2]+cc[:,5:]-wh*.5
 return wh*.5+xy/(1-q[:,2:]*cc[:,3:4])
def adjust():
 P=np.array(list(pt.values()),float)
 C0=np.array(list(cams.values()),float)
 X0=P[:,:3].copy();st=P[:,3:]*.001
 limit=np.tile([8,5,4,.075,45,68,72],(len(C0),1))
 limit[0]=[4,6,1.3,.064,14,30,36]
 limit[1]=[5,4,2,.041,12,30,55]
 for j in [2,3,4]:limit[j]=[4,6,2,.061,48,29,116]
 obs=[]
 for i,n in enumerate(ids):
  for key,d in marks[n].items():
   obs.append((i,land.index(key.lstrip('-')),-1 if key[0]=='-' else 1,*d[:2],d[2]if len(d)>2 else 4.5))
 obs=np.array(obs)
 I=obs[:,0].astype(int);J=obs[:,1].astype(int)
 xy=obs[:,3:5];sv=obs[:,5:6]
 M=np.ones((len(obs),3));M[:,0]=obs[:,2]
 def convert(v):
  return (C0+v[:C0.size].reshape(C0.shape)*limit,X0+st*v[C0.size:].reshape(X0.shape))
 def loss(v,full=False):
  c,f=convert(v)
  est=projection(f[J]*M,c[I],dims[I])
  residual=np.where(xy>=0,est-xy,0.)
  if full:return c,f,est,residual
  return np.concatenate([(residual/sv).ravel(),v,np.minimum(c[:,3]-.005,0)*520])
 z=np.zeros(C0.size+X0.size)
 fit=least_squares(loss,z,method='trf',loss='soft_l1',f_scale=1.5,max_nfev=44)
 C,X,proj,err=loss(fit.x,True)
 print('cost',fit.cost,'evals',fit.nfev)
 pack={}
 for i,(n,cam,W)in enumerate(zip(ids,C,dims)):
  basis=frame(cam[None,:])[0]
  th,el,rot,q,scale,u,v=cam
  fov=degrees(2*atan(W[1]*.5*q/scale))
  camworld=offset+basis[2]/q-basis[0]*(u-W[0]*.5)/scale+basis[1]*(v-W[1]*.5)/scale
  e=err[I==i]
  print('%3d'%n, np.round(cam,3),'fov %.3f'%fov,'at',np.round(camworld,3),'rmse %.2f'%np.sqrt((e**2).mean()))
  im=photo(n);draw=ImageDraw.Draw(im)
  points={}
  for k,key in enumerate(marks[n]):
   index=np.where(I==i)[0][k]
   pred=proj[index]
   observed=np.where(xy[index]>=0,xy[index],pred)
   points[key]=(observed.tolist(),pred.tolist())
   if np.linalg.norm(e[k])/sv[index,0]>2.5:print('   ',key,np.round(e[k],1))
   draw.ellipse([*list(observed-3),*list(observed+3)],outline='#ffdd3d',width=2)
   draw.line([tuple(pred),tuple(observed)],fill='#ff509e',width=1)
   draw.ellipse([*list(pred-1.6),*list(pred+1.6)],fill='#44f7f6')
  im.save(out/f'fit{n}.jpg',quality=93)
  pack[n]={'pos':camworld.tolist(),'R':basis.tolist(),'fov':fov,'size':W.tolist(),'lens':cam.tolist(),'observations':points}
 print('landmarks (mm)')
 for k,val in zip(land,X):print('%12s'%k,*(np.round(val*1000).astype(int)))
 (out/'measurements.json').write_text(json.dumps({'views':pack,'landmarks':dict(zip(land,X.tolist()))},indent=1))
if __name__=='__main__':adjust()

