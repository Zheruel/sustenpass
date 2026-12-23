"""Scanned boulders in three sizes of mesh: public/data/stones.json, their pictures public/art/stones(.N).jpg
Blender -b -P tools/blender/boulders.py -- SCANDIR"""
import sys,os,json;sys.path.insert(0,os.path.dirname(__file__))
import bpy
from mathutils import Matrix
src=sys.argv[-1];n='rock_moss_set_02';bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{src}/{n}/{n}.gltf')
out=[]
for k in ('rock07','rock11','rock10','rock13'):
 o=next(x for x in bpy.data.objects if k in x.name);o.data.transform(o.matrix_world);o.matrix_world=Matrix.Identity(4);v=[p.co for p in o.data.vertices]
 lo=[min(c[i] for c in v) for i in range(3)];hi=[max(c[i] for c in v) for i in range(3)];s=1/max(hi[0]-lo[0],hi[1]-lo[1])
 # as wide as before: about one either way, the foot at the ground
 o.data.transform(Matrix.Scale(s,4)@Matrix.Translation([-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2]-(hi[2]-lo[2])*.22]));lods=[]
 for tris in (1500,320,70):
  bpy.ops.object.select_all(action='DESELECT');q=o.copy();q.data=o.data.copy();bpy.context.collection.objects.link(q);q.select_set(True);bpy.context.view_layer.objects.active=q
  m=q.modifiers.new('d','DECIMATE');m.ratio=tris/len(q.data.polygons);m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d');d=q.data;d.calc_loop_triangles();uv=d.uv_layers[0].data;seen={};V=[];I=[]
  nor=d.corner_normals
  for t in d.loop_triangles:
   for l in t.loops:
    c=d.vertices[d.loops[l].vertex_index].co;w=nor[l].vector;u=uv[l].uv;key=tuple(round(x,4) for x in (c.x,c.z,-c.y,w.x,w.z,-w.y,u.x,1-u.y))
    if key not in seen:seen[key]=len(seen);V.extend(key)
    I.append(seen[key])
  lods.append([V,I]);print('LOD',k,tris,len(I)//3,len(seen),[round(max(V[i::8])-min(V[i::8]),2) for i in range(3)])
 out.append(lods)
json.dump(out,open('public/data/stones.json','w'),separators=(',',':'))
