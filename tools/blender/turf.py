"""Cards of alpine turf: strips of meadow, a metre wide, seen from the side.
Blender -b -P tools/blender/turf.py -- SCANDIR OUTDIR"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import kit;from kit import *
a=sys.argv[sys.argv.index('--')+1:];kit.SCAN,out,*want=a;R=random.Random(5);random.seed(5)
S=reset();green=(1.,1.,1.)
G1=scan('grass_medium_01');G2=scan('grass_medium_02');BE=scan('grass_bermuda_01');CE=scan('celandine_01');DA=scan('dandelion_01');NE=scan('nettle_plant')
own=flat(bpy.data.materials.new('own'));petal=flat(bpy.data.materials.new('petal'),flower=1.)
V=Vector;U=R.uniform
def stem(h,bend=.12):
 b=V((U(-1,1),U(-1,1),0))*bend*h;return [V((0,0,0)),b*.2+V((0,0,h*.4)),b*.55+V((0,0,h*.75)),b+V((0,0,h))]
GREEN=(.065,.115,.028);PALE=(.12,.17,.05)
def both(green,flowers,name):return [m for m in (green.mesh(name,own),flowers.mesh(name+'f',petal)) if m.vertices]
def umbel(h):
 g=Clay();f=Clay();p=stem(h);g.tube(p,.0028,.0018,GREEN)
 for top,r in [(p[-1],U(.032,.048)),(p[2]+V((U(-.05,.05),U(-.03,.03),.05)),U(.02,.03))][:R.choice((1,2,2))]:
  if top is not p[-1]:g.tube([p[1],(p[1]+top)*.5+V((0,0,.01)),top],.0018,.0014,GREEN)
  for i in range(17):
   t=i*2.4;q=math.sqrt((i+.5)/17)*r;e=top+V((math.cos(t)*q,math.sin(t)*q,.022-q*q*4.5+U(0,.003)));g.tube([top,e],.0006,.0005,PALE,3)
   for _ in range(9):f.ball(e+V((U(-1,1),U(-1,1),U(-.2,.4)))*.0056,.0021,[U(.62,.78)]*2+[U(.52,.66)],.5)
 for i in range(5):
  d=V((U(-1,1),U(-1,1),U(.1,.7)));r=p[0]+V((0,0,U(0,.35)*h))
  for k in range(-3,4):
   b=r+d.normalized()*(.035+.012*(3-abs(k)));g.leaf(b,(d.normalized()+d.cross(V((0,0,1)))*k*.45),V((0,0,1)),.045,.014,GREEN,PALE)
  g.tube([r,r+d.normalized()*.07],.001,.0007,GREEN,3)
 return both(g,f,'umbel')
def cup(h,col,n=5,size=.0115,heart=(.45,.3,.02)):
 g=Clay();f=Clay();p=stem(h,.2);g.tube(p,.0011,.0007,GREEN,4)
 ends=[p[-1]]+([p[2]+V((U(-.04,.04),U(-.04,.04),U(.03,.07)))] if R.random()<.6 else [])
 for e in ends:
  if e is not p[-1]:g.tube([p[2],e],.0008,.0006,GREEN,3)
  up=V((U(-.5,.5),U(-.9,.1),1)).normalized();x=up.orthogonal().normalized();y=up.cross(x)
  for i in range(n):t=i/n*6.283;f.leaf(e,x*math.cos(t)+y*math.sin(t)+up*.35,up,size,size*(5/n)**.6,[c*.8 for c in col],col,.5,.6,3)
  f.ball(e+up*.0015,.0026,heart)
 for i in range(4):
  t=U(0,6.28);d=V((math.cos(t),math.sin(t),U(.3,1)))
  for k in (-1,0,1):g.leaf(p[0]+d*.03,d+d.cross(V((0,0,1)))*k*.6,V((0,0,1)),.03,.011,GREEN,PALE)
  g.tube([p[0],p[0]+d*.032],.0007,.0006,GREEN,3)
 return both(g,f,'cup')
def spike(h,col,L=.045):
 g=Clay();f=Clay();p=stem(h,.08);g.tube(p,.0013,.0009,GREEN,4);d=(p[-1]-p[-2]).normalized()
 for i in range(95):t=i*2.4;z=i/95;r=.0068*math.sin(math.pi*min(1,z*.85+.12))**.6;f.ball(p[-1]+d*(z*L-.01)+V((math.cos(t)*r,math.sin(t)*r,0)),.0021,[c*U(.75,1.15) for c in col])
 for i in range(5):t=U(0,6.28);g.leaf(p[0],V((math.cos(t)*.6,math.sin(t)*.6,1)),V((-math.cos(t),-math.sin(t),.3)),U(.07,.13),.02,GREEN,PALE,.35)
 return both(g,f,'spike')
def globe(h,col):
 g=Clay();f=Clay();p=stem(h,.25);g.tube(p,.001,.0008,GREEN,4);
 for i in range(60):t=i*2.4;z=1-2*(i+.5)/60;r=math.sqrt(1-z*z);d=V((math.cos(t)*r,math.sin(t)*r,z));f.leaf(p[-1]+d*.003,d+V((0,0,.5)),V((0,0,1)),.0085,.0026,[c*.6 for c in col],col,.1,.7,2)
 for i in range(7):
  t=U(0,6.28);e=V((math.cos(t),math.sin(t),0))*U(.015,.05)+V((0,0,U(.03,.075)));g.tube([p[0],e],.0007,.0006,GREEN,3)
  for k in range(3):q=t+k*2.09;g.leaf(e,V((math.cos(q),math.sin(q),.12)),V((0,0,1)),.017,.013,GREEN,PALE,.15,.7,3)
 return both(g,f,'globe')
def bell(h,col):
 g=Clay();f=Clay();p=stem(h,.22);g.tube(p,.0009,.0006,GREEN,4)
 for i in range(R.choice((2,3))):
  e=p[-1]+V((U(-.02,.02),U(-.02,.02),-.02*i+.004));g.tube([p[2],e+V((0,0,.006)),e],.0005,.0004,GREEN,3);k=len(f.v)
  for z,r in ((0,.0022),(-.006,.0058),(-.014,.007),(-.019,.0095)):
   for j in range(8):t=j/8*6.283;q=r*(1+(.16 if z<-.018 and j%2 else 0));f.v.append(e+V((math.cos(t)*q,math.sin(t)*q,z)));f.c.append([c*(.7 if z>-.004 else 1.) for c in col])
  for i2 in range(3):
   for j in range(8):f.f.append((k+i2*8+j,k+i2*8+(j+1)%8,k+i2*8+8+(j+1)%8,k+i2*8+8+j))
 for i in range(4):t=U(0,6.28);g.leaf(p[0]+V((0,0,U(0,.4)*h)),V((math.cos(t),math.sin(t),1.2)),V((0,0,1)),.045,.004,GREEN,PALE)
 return both(g,f,'bell')
W=1.
def tile(name,plan,h=.5):
 if want and name not in want:return
 R.seed(name);random.seed(name)
 for o in list(bpy.data.objects):bpy.data.objects.remove(o)
 for make,count,size,edge in plan:
  for i in range(count):
   # Thin out to both ends, so no strip is cut like paper.
   x=.5+(U(-1,1)+U(-1,1)*.45)*.31*edge;y=U(-.11,.11);ms=make() ;ms=ms if isinstance(ms,list) else [ms];t=U(0,6.283);l=(U(-.13,.13),U(-.13,.13));s=U(*size)*(1-.35*min(1,(abs(x-.5)*2)**3))
   for m in ms:put(m,x,y,-.006,s,t,l)
 camera(S,.5,h/2,W,h,1536);shoot(S,f'{out}/{name}',40);print('TILE',name,flush=True)
pickm=lambda d,ks:(lambda:d[R.choice(ks)])
lg=pickm(G1,['large_a','large_b','large_c']);mid=pickm(G1,['mid_a','mid_b','mid_c','small_a','small_b']);tall=pickm(G1,['tall_a','tall_b','tall_c']);tiny=pickm(G1,['tiny_a','tiny_b','tiny_c','tiny_d','tiny_e','tiny_f'])
fine=pickm(G2,['a','b','c','d','e']);be=pickm(BE,[k for k in BE if k[:4] in('medi','smal','seed') ]);ce=pickm(CE,['a','b','e']);cef=pickm(CE,['c','d']);da=pickm(DA,['d','e','c']);daf=pickm(DA,['a','b']);ne=pickm(NE,['medium_a','medium_b','small_a','small_b'])
base=[(lg,13,(.5,.75),1.),(mid,44,(.55,.95),1.05),(be,90,(.7,1.2),1.1),(tiny,90,(.8,1.4),1.1)]
tile('t0',base+[(mid,14,(.6,.9),.9)])
tile('t1',base+[(mid,26,(.9,1.25),.95),(fine,8,(.7,1.),.9),(tall,3,(.7,1.),.7)])
tile('t2',base+[(ce,9,(.7,1.),.9),(da,6,(.6,.9),.9),(ne,8,(.6,1.),.9),(lambda:globe(U(.09,.15),(.55,.16,.30)),9,(.8,1.1),.85)])
tile('t3',base+[(fine,20,(.8,1.15),.9),(tall,22,(.9,1.3),.9)])
tile('t4',base+[(mid,12,(.8,1.1),.9),(daf,3,(.9,1.2),.6),(da,5,(.6,.9),.9),(lambda:cup(U(.16,.32),(.80,.55,.012)),26,(.9,1.15),.9)])
tile('t5',base+[(mid,18,(.8,1.2),.9),(ne,6,(.9,1.3),.9),(lambda:umbel(U(.24,.42)),8,(.85,1.1),.75)])
tile('t6',base+[(mid,14,(.8,1.2),.9),(lambda:spike(U(.2,.36),(.62,.24,.36)),13,(.9,1.1),.85),(lambda:cup(U(.15,.28),(.78,.78,.74),14,.013,(.65,.42,.02)),9,(.9,1.15),.85)])
tile('t7',base+[(fine,9,(.6,.9),.95),(lambda:bell(U(.12,.24),(.16,.14,.55)),13,(.9,1.2),.85),(lambda:cup(U(.09,.2),(.80,.50,.012)),9,(.8,1.),.85)])
