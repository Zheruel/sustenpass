"""A cut in gneiss, 24 by 12 m, that joins itself on all sides: scanned rock
faces pushed into each other, seen from the front.
Blender -b -P tools/blender/cliff.py -- SCANDIR OUT [px]"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import kit;from kit import *
import numpy as np
a=sys.argv[sys.argv.index('--')+1:];kit.SCAN,out=a[:2];px=int(a[2]) if len(a)>2 else 2048
R=random.Random(41);S=reset();W,H=24.,12.
kinds={}
for n,big in (('mountainside',10.5),('namaqualand_cliff_01',8.3),('rock_face_01',4.95),('rock_face_02',2.75)):
 m=list(scan(n,fine=True).values())[0];v=np.empty(len(m.vertices)*3,'f4');m.vertices.foreach_get('co',v);v=v.reshape(-1,3);c=(v.min(0)+v.max(0))/2
 # depth measured from the middle of the face, not from its deepest corner
 c[1]=np.median(v[:,1]);m.transform(Matrix.Translation(-Vector(c)));kinds[n]=(m,v.max(0)-v.min(0));print('KIND',n,kinds[n][1],len(m.polygons))
def lay(name,x,z,s,roll,depth,flip=False,yaw=0.,flat_=1.):
 m,_=kinds[name]
 for i in (-1,0,1):
  for j in (-1,0,1):
   X,Z=x+i*W,z+j*H;r=max(_[0],_[2])*s*.75
   if X<-r or X>W+r or Z<-r or Z>H+r:continue
   o=bpy.data.objects.new('r',m);o.matrix_world=Matrix.Translation((X,depth,Z))@Matrix.Diagonal((1,flat_,1,1))@Matrix.Rotation(roll,4,'Y')@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(s,4)@Matrix.Diagonal((-1 if flip else 1,1,1,1));S.collection.objects.link(o)
U=R.uniform
# Large bodies first, on a loose grid, then smaller ones in front of the seams.
for i in range(4):
 for j in range(2):lay('mountainside',(i+.5)*6+U(-1,1),(j+.5)*6+U(-.8,.8),U(.72,.95),U(-.3,.05)+(math.pi if R.random()<.35 else 0),U(-.15,.35),False,U(-.12,.12),.85)
for i in range(10):lay('mountainside',U(0,W),U(0,H),U(.42,.7),U(-.35,.05)+(math.pi if R.random()<.35 else 0),U(.0,.6),False,U(-.2,.2),.85)
for i in range(9):lay('rock_face_01',U(0,W),U(0,H),U(.8,1.5),U(-.65,-.35),U(.3,.95),False,U(-.2,.2),.8)
for i in range(9):lay('rock_face_02',U(0,W),U(0,H),U(.9,1.8),U(-.65,-.35),U(.3,.95),False,U(-.2,.2),.8)
camera(S,W/2,H/2,W,H,px)
shoot(S,out+'/cliff',16)
# depth, metres in front of the plane
S.view_layers[0].use_pass_z=True
g=bpy.data.materials.new('z');g.use_nodes=True;t=g.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');p=t.nodes.new('ShaderNodeNewGeometry');s=t.nodes.new('ShaderNodeSeparateXYZ');m=t.nodes.new('ShaderNodeMath');m.operation='MULTIPLY_ADD';m.inputs[1].default_value=-.2;m.inputs[2].default_value=.5
t.links.new(p.outputs['Position'],s.inputs[0]);t.links.new(s.outputs[1],m.inputs[0]);t.links.new(m.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0])
S.view_layers[0].material_override=g;S.cycles.samples=16;S.render.filepath=out+'/cliff_z.png';bpy.ops.render.render(write_still=True)
