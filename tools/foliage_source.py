"""Download selected CC0 Poly Haven plants to the build-only cache."""
from materials import *
import time
SOURCES={'fir_tree_01':['bark_diff','twig_diff','twig_alpha','trunk_a_diff','trunk_b_diff','trunk_c_diff'],'tree_small_02':['Diffuse','leaves_alpha','leaves_diff','branch_diff'],'fir_sapling':['twigs_diff','twigs_alpha','branches_diff'],'shrub_03':['Diffuse','Alpha'],'grass_medium_01':['Diffuse','Alpha'],'flower_heliophila':['Diffuse','Alpha']}
SOURCES.update({k:['Diffuse','Alpha'] for k in ['dandelion_01','grass_medium_02','fern_02','shrub_01','shrub_02','flower_ursinia']})
SOURCES.update({k:['Diffuse'] for k in ['rock_moss_set_01','rock_moss_set_02','boulder_01','rock_07']})
def acquire(k):
 paths={}
 info=meta(k)
 asset=next(iter(info['gltf']['1k'].values()))
 if not (cache/(k+'.gltf')).exists():(cache/(k+'.gltf')).write_text(json.dumps(requests.get(asset['url']).json()))
 f=asset['include'][k+'.bin']
 for channel in [*SOURCES[k],'bin']:
  if channel!='bin':
   choices=info[channel]['2k']
   f=choices.get('png',choices.get('jpg'))
   if f is None:f=next(iter(choices.values()))
  else:f=asset['include'][k+'.bin']
  p=cache/Path(f['url']).name
  for i in range(4):
   if p.exists() and p.stat().st_size==f['size']:break
   try:
    with requests.get(f['url'],stream=True,timeout=60)as r:
     r.raise_for_status()
     with p.open('wb') as out:
      for b in r.iter_content(256*1024):out.write(b)
    print(p,round(p.stat().st_size/1e6,2))
   except Exception as e:print(e);time.sleep(i+1)
  paths[channel]=str(p)
 (cache/(k+'.assets')).write_text(json.dumps(paths))
if __name__=='__main__':
 with ThreadPoolExecutor(max_workers=4)as pool:list(pool.map(acquire,SOURCES))

