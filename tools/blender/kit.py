"""Shared by the picture makers: scans in, tiny plants of our own, flat renders of colour, normal and hollow."""
import bpy,os,math,random
from mathutils import Vector,Matrix,Euler
SCAN=None
def reset():
 bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
 S.render.engine='CYCLES';S.cycles.device='GPU';S.cycles.use_denoising=False;S.cycles.transparent_max_bounces=64;S.cycles.max_bounces=2
 p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices();[setattr(d,'use',True) for d in p.devices]
 S.render.film_transparent=True;S.view_settings.view_transform='Raw';S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='16'
 S.world=bpy.data.worlds.new('w');return S
def flat(mat,color=None,image=None,alpha=None,flower=0.,gain=(1,1,1),normal=None):
 """One material that can show colour, normal or hollow: the scene picks."""
 mat.use_nodes=True;t=mat.node_tree;t.nodes.clear();N=t.nodes.new;L=t.links.new
 out=N('ShaderNodeOutputMaterial');em=N('ShaderNodeEmission');tr=N('ShaderNodeBsdfTransparent');mix=N('ShaderNodeMixShader');L(tr.outputs[0],mix.inputs[1]);L(em.outputs[0],mix.inputs[2]);L(mix.outputs[0],out.inputs[0])
 if alpha:
  a=N('ShaderNodeTexImage');a.image=bpy.data.images.load(alpha,check_existing=True);a.image.colorspace_settings.name='Non-Color';L(a.outputs[0],mix.inputs[0])
 else:mix.inputs[0].default_value=1
 # colour, square root of the reflectance like all pictures of the game
 if image:
  c=N('ShaderNodeTexImage');c.image=bpy.data.images.load(image,check_existing=True);c.image.colorspace_settings.name='sRGB';src=c.outputs[0]
 else:
  c=N('ShaderNodeVertexColor');c.layer_name='tone';src=c.outputs[0]
 g=N('ShaderNodeVectorMath');g.operation='MULTIPLY';L(src,g.inputs[0]);g.inputs[1].default_value=gain
 r=N('ShaderNodeVectorMath');r.operation='POWER' if 'POWER' in [e.identifier for e in g.bl_rna.properties['operation'].enum_items] else 'MULTIPLY'
 sep=N('ShaderNodeSeparateXYZ');L(g.outputs[0],sep.inputs[0]);com=N('ShaderNodeCombineXYZ')
 for i in range(3):
  q=N('ShaderNodeMath');q.operation='SQRT';L(sep.outputs[i],q.inputs[0]);L(q.outputs[0],com.inputs[i])
 # normal towards the camera (which looks along +y): x right, y up
 geo=N('ShaderNodeNewGeometry');sn=N('ShaderNodeSeparateXYZ');
 if normal:
  ni=N('ShaderNodeTexImage');ni.image=bpy.data.images.load(normal,check_existing=True);ni.image.colorspace_settings.name='Non-Color';nm=N('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=1.;L(ni.outputs[0],nm.inputs['Color']);L(nm.outputs[0],sn.inputs[0])
 else:L(geo.outputs['Normal'],sn.inputs[0])
 def half(s,k=1.):
  m=N('ShaderNodeMath');m.operation='MULTIPLY_ADD';L(s,m.inputs[0]);m.inputs[1].default_value=.5*k;m.inputs[2].default_value=.5;return m.outputs[0]
 cn=N('ShaderNodeCombineXYZ');L(half(sn.outputs[0]),cn.inputs[0]);L(half(sn.outputs[2]),cn.inputs[1]);cn.inputs[2].default_value=flower
 ao=N('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.12;ao.samples=8
 pick=N('ShaderNodeValue');pick.name='pick';pick.outputs[0].default_value=0
 def mixv(a,b,at):
  gt=N('ShaderNodeMath');gt.operation='GREATER_THAN';L(pick.outputs[0],gt.inputs[0]);gt.inputs[1].default_value=at
  m=N('ShaderNodeMix');m.data_type='VECTOR';L(gt.outputs[0],m.inputs[0]);L(a,m.inputs[4]);L(b,m.inputs[5]);return m.outputs[1]
 L(mixv(mixv(com.outputs[0],cn.outputs[0],.5),ao.outputs['AO'],1.5),em.inputs[0]);return mat
def pick(v):
 for m in bpy.data.materials:
  if m.node_tree and 'pick' in m.node_tree.nodes:m.node_tree.nodes['pick'].outputs[0].default_value=v
def scan(n,gain=(1,1,1),flower=0.,fine=False):
 """Objects of one scanned model, hidden, to be copied."""
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{SCAN}/{n}/{n}.gltf');new=[o for o in bpy.data.objects if o not in before]
 tex=f'{SCAN}/{n}/textures';alpha=next((f'{tex}/{f}' for f in os.listdir(tex) if f.startswith('alpha')),None);diff=next(f'{tex}/{f}' for f in os.listdir(tex) if '_diff' in f)
 res={}
 for o in new:
  if o.type!='MESH':continue
  for s in o.material_slots:
   if 'pick' not in (s.material.node_tree.nodes if s.material.node_tree else {}):flat(s.material,image=diff,alpha=alpha,flower=flower,gain=gain,normal=next(f'{tex}/{f}' for f in os.listdir(tex) if '_nor_gl' in f) if fine else None)
  o.data.transform(o.matrix_world);q=[v.co for v in o.data.vertices];lo=min(c.z for c in q);hi=max(c.z for c in q);foot=[c for c in q if c.z<lo+.02+.08*(hi-lo)];k=len(foot);o.data.transform(Matrix.Translation((-sum(c.x for c in foot)/k,-sum(c.y for c in foot)/k,-lo)))
  res[o.name.replace(n+'_','').replace('_LOD0','')]=o.data
 for o in new:bpy.data.objects.remove(o)
 return res
def put(mesh,x,y,z=0,s=1.,turn=None,lean=(0,0),S=None):
 o=bpy.data.objects.new('p',mesh);o.location=(x,y,z);o.scale=(s,s,s) if not hasattr(s,'__len__') else s;o.rotation_euler=(lean[0],lean[1],random.random()*6.283 if turn is None else turn);bpy.context.scene.collection.objects.link(o);return o
class Clay:
 """Small own plants: tubes, leaves and petals with a colour per corner."""
 def __init__(s):s.v=[];s.f=[];s.c=[]
 def tube(s,pts,r0,r1,col,n=5):
  k=len(s.v);m=len(pts)
  for i,p in enumerate(pts):
   d=(pts[min(i+1,m-1)]-pts[max(i-1,0)]).normalized();a=d.orthogonal().normalized();b=d.cross(a);r=r0+(r1-r0)*i/(m-1)
   for j in range(n):t=j/n*6.283;s.v.append(p+(a*math.cos(t)+b*math.sin(t))*r);s.c.append(col)
  for i in range(m-1):
   for j in range(n):s.f.append((k+i*n+j,k+i*n+(j+1)%n,k+i*n+n+(j+1)%n,k+i*n+n+j))
 def leaf(s,root,along,up,L,W,col,tip=None,cup=.2,point=1.,seg=5,notch=0.):
  along=along.normalized();side=along.cross(up).normalized();up=side.cross(along);k=len(s.v);tip=tip or col
  for i in range(seg+1):
   t=i/seg;w=W*(math.sin(math.pi*min(1,t**.75))**point if i<seg else notch);c=[col[q]+(tip[q]-col[q])*t for q in range(3)]
   for e in (-1,0,1):s.v.append(root+along*(t*L)+side*(e*w*.5)+up*(cup*L*(t*t*-.6+t*.5)+abs(e)*w*.18));s.c.append([q*(.86 if e==0 else 1.) for q in c])
  for i in range(seg):
   for e in (0,1):a=k+i*3+e;s.f.append((a,a+1,a+4,a+3))
 def ball(s,p,r,col,sq=1.):
  k=len(s.v);n=6
  for a,b in ((0,1),(.8,.6),(.9,-.4)):
   for j in range(n):t=j/n*6.283;s.v.append(p+Vector((math.cos(t)*a*r,math.sin(t)*a*r,b*r*sq)));s.c.append([q*(.8+.2*max(0,b)) for q in col])
  for i in range(2):
   for j in range(n):s.f.append((k+i*n+j,k+i*n+(j+1)%n,k+i*n+n+(j+1)%n,k+i*n+n+j))
 def mesh(s,name,mat):
  m=bpy.data.meshes.new(name);m.from_pydata(s.v,[],s.f);a=m.color_attributes.new('tone','FLOAT_COLOR','POINT')
  for i,c in enumerate(s.c):a.data[i].color=(*c,1)
  m.materials.append(mat);[setattr(p,'use_smooth',True) for p in m.polygons];return m
def camera(S,cx,cz,w,h,px,far=9):
 cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(cam);S.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=max(w,h);cam.location=(cx,-far,cz);cam.rotation_euler=(math.pi/2,0,0)
 S.render.resolution_x=px;S.render.resolution_y=round(px*h/w);return cam
def shoot(S,out,samples=48):
 S.cycles.samples=samples
 for i,n in enumerate(('c','n','o')):pick(i);S.render.filepath=f'{out}_{n}.png';bpy.ops.render.render(write_still=True)
