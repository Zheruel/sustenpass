from pathlib import Path
import pyogrio as pg,numpy as np,pickle,shapely
BBOX=(2666500,1172000,2679800,1179800)
def layer(k):
 p=Path('raw')/f'{k}.pkl'
 if p.exists():return pickle.load(p.open('rb'))
 info,ids,geo,values=pg.raw.read('raw/tlm/swisstlm3d_tlm_'+k+'.shp',bbox=BBOX,encoding='UTF-8')
 features=[dict(zip(info['fields'],v),g=shapely.from_wkb(w)) for w,v in zip(geo,zip(*values))]
 pickle.dump(features,p.open('wb'))
 return features
def project(v):
 e,n,h=v
 return [e-2673000,h,1176000-n]
if __name__=='__main__':
 from collections import Counter
 roads=layer('strasse')
 print(len(roads));print(Counter((a['OBJEKTART'],a['STRNAME']) for a in roads).most_common(24))
 for a in layer('haltestelle'):print(a['NAME'],a['g'])
 a=next(x for x in roads if 'Susten' in str(x['STRNAME']))
 print(a)
