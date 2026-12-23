"""Contact sheet: every object of the scanned models from the side, in a row per model.
Blender -b -P tools/blender/sheet.py -- SCANDIR OUT.png name..."""
import bpy,sys,os
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];src,out,names=a[0],a[1],a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def load(n):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{src}/{n}/{n}.gltf');new=[o for o in bpy.data.objects if o not in before]
 alpha=next((f'{src}/{n}/textures/{f}' for f in os.listdir(f'{src}/{n}/textures') if f.startswith('alpha')),None)
 for m in {s.material for o in new if o.type=='MESH' for s in o.material_slots if s.material}:
  t=m.node_tree;bs=next((x for x in t.nodes if x.type=='BSDF_PRINCIPLED'),None)
  if alpha and bs:
   i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(alpha,check_existing=True);i.image.colorspace_settings.name='Non-Color';t.links.new(i.outputs[0],bs.inputs['Alpha'])
 return [o for o in new if o.type=='MESH']
y=0;W=0
for n in names:
 x=0;top=0
 for o in load(n):
  w=o.matrix_world.to_3x3();c=[w@Vector(v) for v in o.bound_box];lo=[min(p[i] for p in c) for i in range(3)];hi=[max(p[i] for p in c) for i in range(3)]
  k=1/max(hi[0]-lo[0],hi[2]-lo[2]);o.scale=[s*k for s in o.scale];o.location=(x-lo[0]*k,-(lo[1]+hi[1])/2*k,y-lo[2]*k);x+=1.05
  print('OBJ',n,o.name,[round(hi[i]-lo[i],3) for i in range(3)],len(o.data.polygons))
 W=max(W,x);y+=1.08
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(cam);S.camera=cam
cam.data.type='ORTHO';cam.data.ortho_scale=max(W,y);cam.location=(W/2,-9,y/2);cam.rotation_euler=(1.5708,0,0)
S.render.resolution_x=int(1800*W/max(W,y));S.render.resolution_y=int(1800*y/max(W,y))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.85,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.8
l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));l.data.energy=3;l.rotation_euler=(.8,.3,.5);S.collection.objects.link(l)
S.render.engine='CYCLES';S.cycles.samples=16;S.cycles.use_denoising=False;S.cycles.device='GPU'
p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices();[setattr(d,'use',True) for d in p.devices]
S.view_settings.view_transform='Standard';S.render.filepath=out;bpy.ops.render.render(write_still=True)
