"""Cards of alpine shrubs, two metres wide: alder scrub, alpenrose, juniper and bilberry, willow.
Blender -b -P tools/blender/shrub.py -- SCANDIR OUTDIR [name...]"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import kit;from kit import *
a=sys.argv[sys.argv.index('--')+1:];kit.SCAN,out,*want=a;R=random.Random(5);S=reset();V=Vector;U=R.uniform
own=flat(bpy.data.materials.new('own'));petal=flat(bpy.data.materials.new('petal'),flower=1.)
WOOD=(.05,.036,.025)
def bush(h,w,leaf,L,W_,n,tipc,flowers=None,up=.6,needles=False):
 """Branches from one foot, leaves in whorls towards their ends."""
 g=Clay();f=Clay()
 for i in range(n):
  t=i*2.4+U(-.3,.3);r=math.sqrt((i+.5)/n);d=V((math.cos(t)*r*w,math.sin(t)*r*w*.7,h*(1-r*r*.55)*U(.8,1.12)));p=[V((0,0,0)),d*.35+V((0,0,h*.05)),d*.7+V((0,0,h*.07)),d];g.tube(p,.0035,.0014,WOOD,3)
  for s in range(5):
   z_=.22+.78*s/4;e=(p[0]+(p[1]-p[0])*z_/.35) if z_<.35 else (p[1]+(p[2]-p[1])*(z_-.35)/.35 if z_<.7 else p[2]+(p[3]-p[2])*(z_-.7)/.3);along=(p[3]-p[2]).normalized()
   side=V((U(-1,1),U(-1,1),U(-.1,.6)))*.055*(0 if s==4 else 1);tip=e+side;g.tube([e,tip],.002,.001,WOOD,3)
   c=[q*U(.7,1.25)*(.62+.38*z_) for q in leaf];k=8 if not needles else 15
   for j in range(k):
    q=j*2.4;x=along.orthogonal().normalized();y=along.cross(x);o=(x*math.cos(q)+y*math.sin(q));g.leaf(tip+along*(j/k-.5)*L*.9,o+along*up,along,L*U(.7,1.1),W_,c,[a_+(b_-a_)*.6 for a_,b_ in zip(c,tipc)],.15,.8,3 if not needles else 2)
  if flowers and R.random()<flowers[1]:
   for j in range(11):
    q=j*2.4;z=1-j/11*.8;o=V((math.cos(q)*math.sqrt(1-z*z),math.sin(q)*math.sqrt(1-z*z),z));b=p[3]+V((0,0,.012));c=[q_*U(.8,1.2) for q_ in flowers[0]]
    for m in range(4):
     u=m*1.57;x=o.orthogonal().normalized();y=o.cross(x);f.leaf(b+o*.012,o+(x*math.cos(u)+y*math.sin(u))*.55,o,.017,.011,[v*.6 for v in c],c,.3,.7,2)
 return [m for m in (g.mesh('g',own),f.mesh('f',petal)) if m.vertices]
def tile(name,plan):
 if want and name not in want:return
 R.seed(name);random.seed(name)
 for o in list(bpy.data.objects):bpy.data.objects.remove(o)
 for make,count,edge in plan:
  for i in range(count):
   x=1+(U(-1,1)+U(-1,1)*.4)*.55*edge;y=U(-.25,.25);t=U(0,6.28);s=U(.8,1.15)*(1-.4*min(1,abs(x-1)**2.5))
   for m in make():put(m,x,y,-.02,s,t)
 camera(S,1,.5,2,1,1536);shoot(S,f'{out}/{name}',40);print('TILE',name,flush=True)
turf=scan('grass_medium_01');T_=[turf[k] for k in ('large_a','large_b','mid_a','mid_b','mid_c')];grass=lambda:[R.choice(T_)]
tile('b0',[(lambda:bush(U(.55,.8),U(.35,.5),(.040,.088,.020),.058,.040,75,(.10,.16,.045),up=.5),8,1.),(grass,40,1.4)])
tile('b1',[(lambda:bush(U(.32,.46),U(.24,.34),(.028,.062,.018),.034,.013,85,(.07,.12,.035),((.60,.13,.29),.24),up=.35),11,1.1),(grass,40,1.4)])
tile('b2',[(lambda:bush(U(.2,.34),U(.3,.42),(.030,.060,.026),.030,.0055,110,(.075,.12,.05),up=.9,needles=True),7,1.),(lambda:bush(U(.14,.22),U(.16,.24),(.045,.095,.022),.017,.012,60,(.12,.15,.04),up=.4),12,1.25),(grass,40,1.4)])
tile('b3',[(lambda:bush(U(.4,.66),U(.26,.4),(.062,.105,.048),.050,.015,80,(.13,.18,.085),up=.8),9,1.05),(grass,45,1.4)])
