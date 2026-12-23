# Parked cars out of detailed models. For each: only what can be seen from
# outside, materials turned into the finishes of src/stock.js, two levels of
# detail, Swiss plates. Run in Blender, one or more names:
#   blender -b --factory-startup -P tools/parked.py -- <folder of glb> <out folder> passat golf ...
# then without Blender: python tools/parked.py pack <out folder> public/data/parked.bin
import sys,json,struct,os
import numpy as np
CARS={
 # length in metres, plate, material -> finish. First match wins, None drops it.
 'passat':(4.77,'BE 348 215',[('FFC0C0C0','paint'),('A0333D3C','glass'),('8C333333',None),('9B7C3333','red'),('latform',None),('Default_M',None),('env_19','chrome'),('env_12','rim'),('FF640000','red'),('vehiclelights','lens'),('CCCCCC',None),('FF0','black')]),
 'aclass':(4.36,'ZH 712 904',[('.004','paint'),('.007','glass'),('.019',None),('.031',None),('.011',None),('.029',None),('.012','red'),('.013','red'),('.021','red'),('.009','lamp'),('.017',None),('.028','rim'),('.027','rim'),('.014','chrome'),('.008','red'),('.016','chrome'),('.042','caliper'),('.032','paint'),('.025','tyre'),('','black')]),
 'defender':(4.98,'GR 9 416',[('body_1','paint'),('body_2','white'),('2020glass_bump','lens'),('glass_bump','red'),('r_glass','red'),('red','red'),('glass','glass'),('silver','satin'),('rims','rim'),('chrome','chrome'),('tire','tyre'),('black_shiny','gloss'),('d240',None),('logo','chrome'),('material',None),('interior',None),('','black')]),
 'astra':(4.47,'LU 88 120',[('bodypaint','paint'),('windshilds','glass'),('red_','red'),('glass','glass'),('aluminum','rim'),('chrome','chrome'),('Default22',None),('20_-_','rim'),('calipers','caliper'),('brake','rim'),('rubber','tyre'),('black_paint','gloss'),('','black')]),
 'p930':(4.29,'UR 911',[('coat',None),('paint','paint'),('glass','glass'),('refraction',None),('lights','texlamp'),('chromes','texmetal'),('rim','texmetal'),('tire','tyre'),('plate',None),('stickers',None),('material_0',None),('wunder',None),('black',None),('plastics','tex')]),
 'golf':(4.26,'OW 14 077',[('Car_Paint','paint'),('Glass_Tinted','glass'),('Glass_Clear',None),('GlassRed','red'),('Dark_Red','red'),('Light_Red','red'),('material','red'),('White_Paint','lamp'),('White',None),('Blue',None),('City',None),('Yellow',None),('Chrome2',None),('Chrome','chrome'),('Alumin','rim'),('Caliper','rim'),('Brake','rim'),('Piano','gloss'),('Black_Paint','gloss'),('Pure','black'),('Black',None),('Tire','tyre'),('Sidewall','tyre'),('Interiors',None),('Rear_R','lens'),('Solid','glass'),('','black')]),
}
FIN={'satin':(5,(.50,.51,.52)),'dark':(0,(.055,.056,.06)),'paint':(5,(.5,.5,.5)),'white':(5,(.86,.86,.84)),'gloss':(5,(.10,.10,.11)),'glass':(1,(.045,.082,.107)),'chrome':(2,(.62,.64,.66)),'rim':(2,(.50,.51,.53)),'red':(4,(.56,.030,.026)),'lamp':(4,(.90,.92,.93)),'lens':(2,(.50,.52,.55)),'black':(0,(.125,.128,.135)),'tyre':(0,(.150,.148,.146)),'caliper':(0,(.55,.06,.05)),'plate':(0,(.86,.86,.84)),'ink':(0,(.07,.07,.08)),'cross':(0,(.80,.06,.05)),'tex':(0,None),'texmetal':(2,None),'texlamp':(4,None)}
if sys.argv[1:2]==['pack']:
 src,out=sys.argv[2:4];names=[n for n in [*CARS,'t3'] if os.path.exists(f'{src}/{n}.npz')];head=[];body=b''
 def put(a):
  global body
  body+=b'\0'*(-len(body)%4);o=len(body);body+=a.tobytes();return o
 for n in names:
  z=np.load(f'{src}/{n}.npz');e={'name':n,'size':[round(float(x),3) for x in z['size']],'lods':[]}
  for l in range(2):
   if l and 'uv' in z:e['lods'].append(e['lods'][0]);continue
   p,nr,c,i=(z[f'{k}{l}'] for k in 'pnci');e['lods'].append([len(p),len(i),put(p.astype('<i2')),put(nr.astype('i1')),put(c.astype('u1')),put(i.astype('<u2' if len(p)<65536 else '<u4'))])
  
  if 'uv' in z:e['uv']=put(z['uv'].astype('<u2'))
  head.append(e);print(n,e)
 h=json.dumps(head).encode();h+=b' '*(-len(h)%4);open(out,'wb').write(struct.pack('<I',len(h))+h+body);print(len(body)/1e6,'MB');sys.exit()
import bpy,bmesh,math
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
src,out,*names=sys.argv[sys.argv.index('--')+1:]
def sample(mat):
 b=next((x for x in mat.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None) if mat.node_tree else None
 if not b:return None,(.2,.2,.2)
 s=b.inputs['Base Color']
 if s.is_linked:
  todo=[s.links[0].from_node]
  while todo:
   q=todo.pop()
   if q.type=='TEX_IMAGE':
    im=q.image;w,h=im.size;a=np.empty(w*h*4,'f4');im.pixels.foreach_get(a);return a.reshape(h,w,4)[:,:,:3],None
   todo+=[l.from_node for i in q.inputs for l in i.links]
 return None,tuple(s.default_value[:3])
def count(me):return sum(len(p.vertices)-2 for p in me.polygons)
def reduce(o,want):
 n=count(o.data)
 if n<=want:return
 bpy.context.view_layer.objects.active=o;m=o.modifiers.new('d','DECIMATE');m.ratio=want/n;m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
def inside(L,W,H,y0=.31):
 # A dark block between the wheels, or one looks straight through the arches.
 x,z=W*.5-.27,L*.5-.42;y1=H;c=[(a*x,b,d*z) for a in(-1,1) for b in(y0,y1) for d in(-1,1)]
 return np.array([[c[i] for i in t] for t in((0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(0,2,6),(0,6,4),(1,5,7),(1,7,3),(2,3,7),(2,7,6))],'f4')
def camper():
 # The VW bus is small enough as it is and lives from its painted texture.
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{src}/t3.glb');P=[];N=[];U=[];C=[]
 for o in bpy.data.objects:
  if o.type!='MESH':continue
  me=o.data;me.calc_loop_triangles();M=np.array(o.matrix_world);R=M[:3,:3];R=R/np.linalg.norm(R,axis=0);tv=np.array([t.vertices for t in me.loop_triangles]);tl=np.array([t.loops for t in me.loop_triangles]);v=np.array([x.co for x in me.vertices])@M[:3,:3].T+M[:3,3];nr=np.array([c.vector for c in me.corner_normals])@R.T;uv=np.array([x.uv for x in me.uv_layers.active.data])
  body='Body' in o.material_slots[0].material.name;im,_=sample(o.material_slots[0].material);u=uv[tl];m=u.mean(1)%1;h,w=im.shape[:2];q=im[(m[:,1]*h).astype(int)%h,(m[:,0]*w).astype(int)%w];glass=(~np.array(body))&(q[:,1]>q[:,0]*1.06)&(q[:,1]>.02)&(m[:,0]<.45)
  P.append(v[tv]);N.append(nr[tl]);U.append(np.stack([(u[:,:,0]%1.0001)*.5+(.5 if body else 0),1-u[:,:,1]%1.0001],2));c=np.zeros((len(tv),4));c[:]=(5,1,1,1) if body else (0,1,1,1);c[glass]=(1,*FIN['glass'][1]);U[-1][glass]=1;C.append(c.repeat(3,0))
 P=np.concatenate(P).reshape(-1,3);N=np.concatenate(N).reshape(-1,3);U=np.concatenate(U).reshape(-1,2);C=np.concatenate(C)
 def spin(a,w):return np.stack([a[:,0]*np.cos(w)-a[:,1]*np.sin(w),a[:,0]*np.sin(w)+a[:,1]*np.cos(w),a[:,2]],1)
 # It stands askew in its file.
 w=min(np.arange(0,np.pi/2,.002),key=lambda w:np.prod(np.ptp(spin(P,w)[:,:2],axis=0)));P=spin(P,w);N=spin(N,w)
 s=np.ptp(P,axis=0);ax=int(np.argmax(s[:2]));print('## t3',s.round(2),'long axis',ax,len(P)//3)
 f=float(os.environ.get('BACK','1'));k=4.57/s[ax];o=1-ax;mid=(P.min(0)+P.max(0))/2
 def turn(a,off):return np.stack([(a[:,o]-off[o])*f*(1 if ax==1 else -1),a[:,2]-off[2],-(a[:,ax]-off[ax])*f],1)
 mid[2]=P[:,2].min();Q=turn(P,mid)*k;n=turn(N,np.zeros(3));box=inside(4.57,1.84,.80).reshape(-1,3);m=len(box);Q=np.concatenate([Q,box]);n=np.concatenate([n,np.tile([[0,-1.,0]],(m,1))]);C=np.concatenate([C,np.tile([[0,*FIN['dark'][1]]],(m,1))]);U=np.concatenate([U,np.ones((m,2))]);rec=np.concatenate([np.round(Q*8000),np.round(n*127),C[:,:1],np.round(C[:,1:]*255),np.round(U*65535)],1).astype('i4');u,inv=np.unique(rec,axis=0,return_inverse=True);res={'size':np.ptp(Q,axis=0),'uv':u[:,10:]}
 for l in(0,1):res.update({f'p{l}':u[:,:3],f'n{l}':np.pad(u[:,3:6],((0,0),(0,1))),f'c{l}':u[:,6:10],f'i{l}':inv.reshape(-1)})
 np.savez(f'{out}/t3.npz',**res)
if 't3' in names:camper();names.remove('t3')
for name in names:
 length,plate,rules=CARS[name];bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{src}/{name}.glb')
 meshes=[o for o in bpy.data.objects if o.type=='MESH']
 # One flat list of triangles: place, finish, colour.
 co=[];fi=[];col=[];tex={}
 finishes=list(FIN)
 for o in meshes:
  me=o.data;me.calc_loop_triangles();M=np.array(o.matrix_world);n=len(me.vertices);a=np.empty(n*3,'f4');me.vertices.foreach_get('co',a);a=a.reshape(-1,3)@M[:3,:3].T+M[:3,3]
  k=len(me.loop_triangles);tv=np.empty(k*3,'i4');me.loop_triangles.foreach_get('vertices',tv);tl=np.empty(k*3,'i4');me.loop_triangles.foreach_get('loops',tl);tm=np.empty(k,'i4');me.loop_triangles.foreach_get('material_index',tm)
  uv=None
  if me.uv_layers.active:uv=np.empty(len(me.loops)*2,'f4');me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2)[tl].reshape(-1,3,2)
  tri=a[tv].reshape(-1,3,3)
  for s,slot in enumerate(o.material_slots or [None]):
   mat=slot.material if slot else None
   if not mat:continue
   f='tex'
   for key,val in rules:
    if key in mat.name:f=val;break
   if f is None:continue
   on=tm==s
   if not on.any():continue
   t=tri[on];co.append(t);fi.append(np.full(len(t),finishes.index(f)));c=np.zeros((len(t),3),'f4')
   if f.startswith('tex'):
    if mat.name not in tex:tex[mat.name]=sample(mat)
    im,flat=tex[mat.name]
    if im is None or uv is None:c[:]=np.sqrt(np.clip(flat or (.1,.1,.1),0,1))
    else:
     q=uv[on].mean(1)%1;h,w=im.shape[:2];c[:]=np.clip(im[(q[:,1]*h).astype(int)%h,(q[:,0]*w).astype(int)%w],0,1)**(1/1.1)
     if f=='tex':c=c*.8+.05
     if f=='texlamp':c=np.clip(c,.1,.9)
   else:c[:]=FIN[f][1]
   col.append(c)
 co=np.concatenate(co);fi=np.concatenate(fi);col=np.concatenate(col)
 red=np.isin(fi,[finishes.index(x) for x in('red','texlamp')]);body=fi==finishes.index('paint')
 lo,hi=(np.percentile(co[body].reshape(-1,3),q,axis=0) for q in(.05,99.95));L=max(hi-lo)
 ax=int(np.argmax((hi-lo)[:2]));mid=(lo+hi)/2
 keep=(np.abs(co-mid).max(1)<(L*np.where(np.arange(3)==ax,.56,.34))).all(1);co,fi,col,red,body=(x[keep] for x in(co,fi,col,red,body))
 # In the game: x right, y up, front towards -z.
 rm=co[red&(fi==finishes.index('red'))] if (fi==finishes.index('red')).any() else co[(fi==finishes.index('texlamp'))&(col[:,0]>2*col[:,2])]
 back=1 if rm[:,:,ax].mean()>mid[ax] else -1
 if name=='p930':back=float(os.environ.get('BACK',back))
 other=1-ax;side=1 if (ax==1)==(back<0) else -1
 q=np.stack([(co[:,:,other]-mid[other])*side*(-1 if ax==0 else 1),co[:,:,2],(co[:,:,ax]-mid[ax])*back],2)
 # A mirrored turn would swap left and right: x,y,z must stay a rotation.
 R=np.zeros((3,3));R[0,other]=side*(-1 if ax==0 else 1);R[1,2]=1;R[2,ax]=back
 if np.linalg.det(R)<0:q[:,:,0]*=-1
 if name=='passat':
  # This model has wheels on one side only.
  w=(np.abs(q[:,:,0]).min(1)>.30*(hi-lo)[other])&(q[:,:,1].max(1)<lo[2]+.16*L)&~body&(np.abs(np.abs(q[:,:,2]).mean(1)-.30*L)<.10*L);w&=np.sign(q[:,:,0].mean(1))==np.sign(np.median(q[w][:,:,0]));m=q[w].copy();m[:,:,0]*=-1;m=m[:,::-1];print('  mirrored',w.sum());q=np.concatenate([q,m]);fi=np.concatenate([fi,fi[w]]);col=np.concatenate([col,col[w]]);body=np.concatenate([body,body[w]])
 zmin,zmax=np.percentile(q[:,:,2],[.02,99.98]);k=length/(zmax-zmin);q*=k;q[:,:,2]-=(zmin+zmax)*k/2;q[:,:,1]-=np.percentile(q[:,:,1],.02)
 print('##',name,len(q),'triangles, size',np.ptp(q.reshape(-1,3),axis=0).round(2),'paint wide',np.ptp(q[body][:,:,0]).round(2))
 def build(q,fi,col):
  me=bpy.data.meshes.new('c');flat=q.reshape(-1,3);u,inv=np.unique(np.round(flat,5),axis=0,return_inverse=True);f=inv.reshape(-1,3);ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]);first=np.unique(np.sort(f,1),axis=0,return_index=True)[1];once=np.zeros(len(f),bool);once[first]=1;ok&=once;f=f[ok]
  me.from_pydata(u.tolist(),[],f.tolist());me.update()
  # A material for each finish and shade keeps edges between them.
  key=np.concatenate([fi[ok,None]*1.,np.round(col[ok]*(5 if name=='p930' else 60))],1);kk,ki=np.unique(key,axis=0,return_inverse=True)
  shade=[(int(x[0]),col[ok][ki.reshape(-1)==i].mean(0)) for i,x in enumerate(kk)]
  for i in range(len(kk)):me.materials.append(bpy.data.materials.new(str(i)))
  me.polygons.foreach_set('material_index',ki.reshape(-1).astype('i4'));o=bpy.data.objects.new('c',me);bpy.context.scene.collection.objects.link(o);return o,shade
 for o in list(bpy.data.objects):bpy.data.objects.remove(o)
 o,shade=build(q,fi,col);bpy.context.view_layer.objects.active=o;o.select_set(True)
 reduce(o,150000);me=o.data
 # What no eye outside can see goes: rays to all sides, glass counts as closed.
 tree=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices for p in me.polygons]);dirs=[]
 for i in range(56):
  y=-.12+1.1*((i*.61803)%1);a=i*2.39996;r=math.sqrt(max(0,1-min(1,y)**2));dirs.append(V((math.cos(a)*r,min(1,y),math.sin(a)*r)))
 hide=[]
 for p in me.polygons:
  c=p.center;seen=0
  for d in dirs:
   if tree.ray_cast(c+d*.0012,d,9)[0] is None:
    seen+=1
    if seen>=2:break
  if seen<2:hide.append(p.index)
 b=bmesh.new();b.from_mesh(me);b.faces.ensure_lookup_table();bmesh.ops.delete(b,geom=[b.faces[i] for i in hide],context='FACES');b.to_mesh(me);b.free();print('  seen from outside',len(me.polygons))
 size=np.ptp(q.reshape(-1,3),axis=0);res={'size':size}
 verts=np.array([v.co for v in me.vertices])
 def plates():
  # Two plates: small in front, long at the back, letters as geometry.
  parts=[]
  for back,w,h in((-1,.30,.08),(1,.50,.11)):
   mid_=np.abs(verts[:,0])<.12;y=PLATE[name][0 if back<0 else 1];sel=mid_&(np.abs(verts[:,1]-y)<h*.5);z=(verts[sel,2]*back).max()+.006
   def quad(x0,x1,y0,y1,z,f):
    a=[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)];t=np.array([[a[0],a[1],a[2]],[a[0],a[2],a[3]]],'f4');t[:,:,0]*=back;t[:,:,1]+=y;t[:,:,2]*=back;parts.append((t if back>0 else t,f))
   quad(-w/2-.008,w/2+.008,-h/2-.008,h/2+.008,z,'ink');quad(-w/2,w/2,-h/2,h/2,z+.004,'plate')
   s=h*.62
   for x in((-w/2+h*.36,w/2-h*.36) if back>0 else ()):quad(x-s*.42,x+s*.42,-s/2,s/2,z+.006,'cross');quad(x-s*.26,x+s*.26,-s*.09,s*.09,z+.008,'plate');quad(x-s*.09,x+s*.09,-s*.26,s*.26,z+.008,'plate')
   t=bpy.data.curves.new('t','FONT');t.body=plate;t.size=h*.98;t.align_x='CENTER';t.align_y='CENTER';t.resolution_u=2;ob=bpy.data.objects.new('t',t);bpy.context.scene.collection.objects.link(ob);bpy.context.view_layer.update()
   m=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()));m.calc_loop_triangles();vv=np.array([v.co for v in m.vertices]);vv[:,0]*=min(1,(w-.05-(h*1.1 if back>0 else 0))/np.ptp(vv[:,0]));tt=np.array([l.vertices for l in m.loop_triangles]);a=vv[tt].astype('f4');a[:,:,0]*=back;a[:,:,1]+=y;a[:,:,2]=(z+.0065)*back;parts.append((a,'ink'));bpy.data.objects.remove(ob)
  return parts
 PLATE={'passat':(.42,.66),'aclass':(.42,.83),'defender':(.60,.62),'astra':(.40,.50),'p930':(.38,.50),'golf':(.49,.55)}
 if os.environ.get('PLATES'):PLATE[name]=tuple(map(float,os.environ['PLATES'].split(',')))
 extra=plates()+[(inside(length,np.ptp(q[body][:,:,0]) if name!='passat' else 1.9,.60 if name=='p930' else .95 if name=='defender' else .74,.52 if name=='defender' else .31),'dark')];base=o
 for l,want in enumerate((int(os.environ.get('TRIS','30000')),9000)):
  o=base.copy();o.data=base.data.copy();bpy.context.scene.collection.objects.link(o)
  if l:
   b=bmesh.new();b.from_mesh(o.data);bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=.004);b.to_mesh(o.data);b.free()
  reduce(o,want);me=o.data
  for p in me.polygons:p.use_smooth=True
  me.set_sharp_from_angle(angle=math.radians(38 if l==0 else 100));me.calc_loop_triangles();nr=np.array([c.vector for c in me.corner_normals]);v=np.array([x.co for x in me.vertices]);ti=np.array([t.vertices for t in me.loop_triangles]);tl=np.array([t.loops for t in me.loop_triangles]);mi=np.array([t.material_index for t in me.loop_triangles])
  P=v[ti].reshape(-1,3);N=nr[tl].reshape(-1,3);C=np.array([[FIN[finishes[f]][0],*c] for f,c in shade])[mi].repeat(3,0);S=np.array([finishes[f]=='paint' for f,c in shade])[mi].repeat(3)
  for t,f in extra if l==0 else extra[:2]+[x for x in extra[2:-1] if len(x[0])==2][:2]+extra[-1:]:
   n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9;n=np.sign(t[:,:1,2])*np.array([[0,0,1.]]);P=np.concatenate([P,t.reshape(-1,3)]);N=np.concatenate([N,n.repeat(3,0)]);C=np.concatenate([C,np.tile([FIN[f][0],*FIN[f][1]],(len(t)*3,1))]);S=np.concatenate([S,np.zeros(len(t)*3,bool)])
  rec=np.concatenate([np.round(P*8000).clip(-32767,32767),np.round(N*127),(C[:,:1]+8*S[:,None]),np.round(C[:,1:]*255)],1).astype('i4');u,inv=np.unique(rec,axis=0,return_inverse=True);res[f'p{l}']=u[:,:3];res[f'n{l}']=np.pad(u[:,3:6],((0,0),(0,1)));res[f'c{l}']=u[:,6:10];res[f'i{l}']=inv.reshape(-1);print('  level',l,len(inv)//3,'triangles',len(u),'points')
 np.savez(f'{out}/{name}.npz',**res)
