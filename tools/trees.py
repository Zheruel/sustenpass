"""Grows the trees. Scanned fir sprays and modelled leaves become boughs,
boughs become trees with every needle in place, and from those come
 public/art/twigs.webp, twigsN.webp   boughs seen from above and from the side: colour, normal, thickness
 public/art/forest.webp, forestN.webp whole trees from four sides: colour, normal, how open
 public/art/crown.webp                slices that throw shadows
 public/data/trees.bin                the trees near the road, built from the bough cards
 public/data/sprigs.bin, art/leaves.webp   close stems and leaves on those same trees
Build from fir_sapling, shrub_01 and shrub_03 (tools/foliage_source.py), in raw/poly or $SCANS.
clang++ -std=c++17 -O3 -dynamiclib tools/plants.cpp -o raw/plants.dylib
python tools/trees.py boughs
python tools/trees.py trees
python tools/trees.py pack     (raw/grown keeps the steps)"""
import leaves
import sys,os,math,ctypes as ct,numpy as np,cv2 as cv
from functools import lru_cache
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
SCANS=os.environ.get('SCANS','raw/poly')
lib=ct.CDLL('raw/plants.dylib');ptr=lambda a:a.ctypes.data_as(ct.c_void_p)
OUT='raw/grown';os.makedirs(OUT,exist_ok=True)
V=lambda *a:np.float32(a)
def unit(v):v=np.asarray(v,'f4');return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def tex(diff,alpha=None):
    a=np.array(Image.open(os.path.join(SCANS,diff)).convert('RGBA'))
    if alpha:
        channel=Image.open(os.path.join(SCANS,alpha))
        a[...,3]=np.asarray(channel.resize(a.shape[1::-1]))//(257 if channel.mode.startswith('I') else 1)
    return np.ascontiguousarray(a)
def textures():
    return [tex('fir_sapling_twigs_diff_2k.png','fir_sapling_twigs_alpha_2k.png'),tex('fir_sapling_branches_diff_2k.png'),leaves.atlas(SCANS)]
class Cam:
    """Orthographic picture: right and up axes, box in metres."""
    def __init__(s,right,up,x0,x1,y0,y1,w,h,ss=4):
        s.r=np.float32(right);s.u=np.float32(up);s.v=np.cross(s.r,s.u);s.b=(x0,x1,y0,y1);s.w=w*ss;s.h=h*ss;s.ss=ss;n=s.w*s.h
        s.rgb=np.zeros((n,3),'f4');s.n=np.zeros((n,3),'f4');s.d=np.full(n,-1e9,'f4');s.l=np.zeros(n,'f4')
    def draw(s,p,uv,nor,tint,t):
        if not len(p):return s
        x0,x1,y0,y1=s.b;a=np.stack([(p@s.r-x0)/(x1-x0)*s.w,(y1-p@s.u)/(y1-y0)*s.h,p@s.v],-1).astype('f4');n=np.stack([nor@s.r,nor@s.u,nor@s.v],-1).astype('f4')
        a,n,c,u=map(np.ascontiguousarray,(a,n,np.float32(tint),np.float32(uv)))
        lib.raster(ct.c_long(len(p)),ptr(a),ptr(u),ptr(n),ptr(c),ptr(t),t.shape[1],t.shape[0],s.w,s.h,ptr(s.rgb),ptr(s.n),ptr(s.d),ptr(s.l));return s
    def out(s):
        k=s.ss;f=lambda a:a.reshape(s.h//k,k,s.w//k,k,-1).mean((1,3));m=(s.d>-1e8).astype('f4');A=f(m);D=np.where(m>0,s.d,0)
        return f(s.rgb)/np.maximum(A,1e-4),A[...,0],unit(f(s.n*m[:,None])),(f(D)/np.maximum(A,1e-4))[...,0],f(s.l)[...,0]
# ---------------------------------------------------------------- pieces
# A piece: triangles p, uv, normals, tint, texture number.
def move(q,R,o,k=1.,tint=1.):return [q[0]@np.float32(R).T*np.float32(k)+np.float32(o),q[1],q[2]@np.float32(R).T,q[3]*np.float32(tint),q[4]]
def join(l):
    out=[]
    for t in range(3):
        a=[q for q in l if q[4]==t]
        if a:out.append([np.concatenate([q[i] for q in a]) for i in range(4)]+[t])
    return out
def frame(d,up=(0,1,0)):
    """Columns: along d, up, across."""
    x=unit(d);z=unit(np.cross(x,np.float32(up)));y=np.cross(z,x);return np.stack([x,y,z],1)
def tube(pts,rad,tint=1.,n=6,tex=1,uv=(.05,1.6),continuous=False):
    pts=np.float32(pts);d=np.gradient(pts,axis=0);rings=[]
    for i,p in enumerate(pts):
        up=F[:,1] if continuous and i else (.13,.02,1) if abs(unit(d[i])[1])>.7 else (0,1,0)
        F=frame(d[i],up)
        a=np.arange(n+1)/n*2*np.pi
        q=np.cos(a)[:,None]*F[:,1]+np.sin(a)[:,None]*F[:,2]
        rings.append((p+q*rad[i],q))
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];P=[];N=[];U=[]
    for i in range(len(pts)-1):
        for j in range(n):
            c=[(i,j),(i,j+1),(i+1,j+1),(i,j),(i+1,j+1),(i+1,j)]
            for a,b in c:P.append(rings[a][0][b]);N.append(rings[a][1][b]);U.append((uv[0]*b/n,s[a]*uv[1]))
    P,N,U=(np.float32(x).reshape(-1,3,k) for x,k in ((P,3),(N,3),(U,2)))
    return [P,U,N,np.full((len(P),3),1.,'f4')*np.float32(tint),tex]
@lru_cache(maxsize=1)
def sprays():
    """Small scanned boughs, cut where the needles start, one metre long."""
    from sprays import branches
    return list(branches(SCANS))
def pine_shoots(*a):
    from sprays import pine_shoots
    return pine_shoots(*a)
# ---------------------------------------------------------------- boughs
def conifer(S,L,dip,lift,hang,step,seed,width=.4,larch=False,top=False,pine=False):
    """A bough grown along a curve: it dips, lifts its tip and lets its side
    twigs hang. hang 0 young and flat, 1 old and heavy."""
    r=np.random.default_rng(seed);c=lambda s:V(L*s,L*(-dip*s*(1-s)*2.2+lift*s**2.4),.03*L*math.sin(5*s+seed));t=np.linspace(0,1,9);out=[tube([c(s) for s in t],[(.012*L)*(1-s)**.8+.0022 for s in t],.8)]
    s=.07 if not top else .1;i=0
    while s<.985:
        tan=unit(c(min(1,s+.03))-c(s-.03));side=1 if i%2 else -1;l=L*width*(min(1,(s+.05)/.3)**.65*(1-s)**.62*1.18+.1)*r.uniform(.78,1.18)
        if top:l=L*width*((1-s)**.8+.06)*r.uniform(.8,1.2);side=0
        a=math.radians(r.uniform(56,72)-26*s);d=tan*math.cos(a)+V(0,0,1)*math.sin(a)*side+V(0,-hang*r.uniform(.25,.8),0)
        if top:f=i*2.4+r.uniform(-.3,.3);d=V(.62-.25*s,math.cos(f),math.sin(f))
        q=S[r.integers(len(S))];F=frame(d);F=F@np.float32([[1,0,0],[0,1,0],[0,0,r.choice([-1,1])]]);k=r.uniform(.8,1.12)
        for piece in q:out.append(move(piece,F,c(s),l,V(1.025,1.08,.94)*k*(1+.22*s)))
        if hang>.4 and r.random()<hang*.75:
            l2=l*r.uniform(.45,.8);d=V(.25*r.random(),-1,.35*side*r.random()+.2*(r.random()-.5));F=frame(d,(1,0,.2))
            for piece in S[r.integers(len(S))]:out.append(move(piece,F,c(s)+unit(d)*0,l2,V(.86,.9,.92)*k))
        s+=step*r.uniform(.75,1.25)/L;i+=1
    for piece in S[r.integers(len(S))]:out.append(move(piece,frame(c(1)-c(.94)),c(.96),L*.26*(1 if not top else .8),V(1.2,1.2,1.0)))
    out=join(out)
    for q in out:
        z=q[0][...,2];q[0][...,1]-=hang*.42*np.abs(z)**1.6/max(L*.4,.4)
        if larch and q[4]==0:
            n=len(q[0])//8;keep=np.repeat(r.random(n+1)<.5,8)[:len(q[0])]
            for i in range(4):q[i]=q[i][keep]
            q[3]=q[3]*V(1.12,1.2,.98)
    return out
# Reflectance of one needle or leaf, square root of it: that is how the game stores colour.
NEEDLE=V(.225,.295,.175)
BOUGHS=[('young',dict(L=1.5,dip=.06,lift=.14,hang=.12,step=.105,seed=1)),('young2',dict(L=1.2,dip=.02,lift=.22,hang=.05,step=.1,seed=2,width=.46)),
 ('mid',dict(L=2.3,dip=.14,lift=.12,hang=.4,step=.115,seed=3)),('mid2',dict(L=2.3,dip=.17,lift=.08,hang=.55,step=.12,seed=4,width=.36)),
 ('old',dict(L=3.,dip=.20,lift=-.06,hang=.85,step=.125,seed=5,width=.33)),('old2',dict(L=3.,dip=.24,lift=-.20,hang=1.,step=.13,seed=6,width=.3)),
 ('thin',dict(L=2.4,dip=.17,lift=.02,hang=.7,step=.24,seed=7,width=.32)),('top',dict(L=1.5,dip=0,lift=0,hang=0,step=.07,seed=8,width=.36,top=True)),
 ('larch',dict(L=2.2,dip=.14,lift=.122,hang=.45,step=.15,seed=9,width=.34,larch=True)),('larch2',dict(L=2.2,dip=.12,lift=.1,hang=.75,step=.17,seed=10,width=.3,larch=True)),
 # Mountain pine: short stiff boughs that turn up at the end.
 ('pine',dict(L=1.0,dip=-.03,lift=.34,hang=0,step=.062,seed=11,width=.58,pine=True)),('pine2',dict(L=.75,dip=0,lift=.52,hang=0,step=.055,seed=12,width=.66,pine=True))]
LEAVES=[('maple',dict(L=1.25,n=19,hang=.1,colour=(.235,.35,.17),seed=21)),('maple2',dict(L=1.15,n=18,hang=.28,colour=(.25,.36,.165),seed=22)),
 ('ash',dict(L=1.2,n=22,hang=.2,colour=(.24,.345,.18),seed=23)),('birch',dict(L=1.3,n=24,hang=.75,colour=(.275,.375,.185),seed=24)),
 ('birch2',dict(L=1.1,n=22,hang=.4,colour=(.285,.385,.18),seed=25)),('alder',dict(L=1.0,n=18,hang=.05,colour=(.148,.232,.128),seed=26))]
NAMES=[b[0] for b in BOUGHS+LEAVES]
CELL,COLS,ROWS,ABOVE=768,4,5,480 # a cell holds the view from above (480 high) and from the side (288 high)
def build_bough(i):
    n=NAMES[i];S=None
    if i<len(BOUGHS):S=list(pine_shoots(tube,frame,V(.377,.45,.226),NEEDLE)) if BOUGHS[i][1].get('pine') else sprays()
    q=conifer(S,**BOUGHS[i][1]) if S else leaves.bough(*LEAVES[i-len(BOUGHS)],tube,frame,join)
    all_=np.concatenate([x[0].reshape(-1,3) for x in q]);lo,hi=np.percentile(all_,.15,0),np.percentile(all_,99.85,0);pad=.02*(hi-lo);lo-=pad;hi+=pad
    lo[0]=min(lo[0],-.02);z=max(-lo[2],hi[2]);T=textures();o=[]
    for r,u,y0,y1,h in (([1,0,0],[0,0,-1],-z,z,ABOVE),([1,0,0],[0,1,0],lo[1],hi[1],CELL-ABOVE)):
        c=Cam(r,u,lo[0],hi[0],y0,y1,CELL,h,3)
        for x in q:c.draw(*x[:4],T[x[4]])
        o.append(c.out())
    # Middle height of the foliage, for a card that follows the bough.
    gx,gz=np.linspace(lo[0],hi[0],25),np.linspace(-z,z,17);leaf=np.concatenate([x[0].mean(1) for x in q if x[4]!=1]);from scipy.interpolate import griddata
    ix=np.clip(((leaf[:,0]-lo[0])/(hi[0]-lo[0])*24).round(),0,24).astype(int);iz=np.clip(((leaf[:,2]+z)/(2*z)*16).round(),0,16).astype(int);k=ix*17+iz;cnt=np.bincount(k,minlength=425);H=np.bincount(k,leaf[:,1],425)/np.maximum(cnt,1);ok=cnt>12;xy=np.stack(np.meshgrid(gx,gz,indexing='ij'),-1).reshape(-1,2);h=griddata(xy[ok],H[ok],xy,'nearest').reshape(25,17);h=cv.GaussianBlur(h,(0,0),2.2)
    # Leaf area by 8 cm, for the shade inside a crown.
    area=np.concatenate([.5*np.linalg.norm(np.cross(x[0][:,1]-x[0][:,0],x[0][:,2]-x[0][:,0]),axis=1)*(.5 if x[4]==0 else .44) for x in q if x[4]!=1]);key=np.floor(leaf/.08).astype(int);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();w=np.bincount(inv,area);ctr=np.stack([np.bincount(inv,leaf[:,j]*area)/w for j in range(3)],1)
    np.savez(f'{OUT}/{n}.npz',lo=lo,hi=hi,z=z,h=h,ctr=ctr.astype('f4'),area=w.astype('f4'),count=len(q),**{f'{a}{j}':x[k] for j,x in enumerate(q) for k,a in enumerate(('p','u','n','c','t'))},**{f'{a}{j}':v for j,view in enumerate(o) for a,v in zip(('rgb','al','nor','dep','lay'),view)})
    return n,sum(len(x[0]) for x in q),float(w.sum()),(hi-lo).round(2).tolist(),[(x[1]>.5).mean().round(2) for x in o]
# ---------------------------------------------------------------- trees
# Height and crown radius in metres; the game stretches them to the size of the survey.
KINDS=[dict(H=22,R=4.1,base=.07,n=165,seed=31,set=(('old','old2'),('mid2','old'),('mid','young'))),
 dict(H=18,R=3.5,base=.12,n=150,seed=32,set=(('old','mid2'),('mid','mid2'),('young','mid'))),
 dict(H=20,R=3.0,base=.2,n=140,seed=33,set=(('old2','thin'),('old2','mid2'),('mid','young'))),
 dict(H=20,R=3.4,base=.36,n=92,seed=34,rag=.4,set=(('thin','old2'),('thin','mid2'),('mid','thin'))),
 dict(H=6,R=1.6,base=.03,n=100,seed=35,set=(('mid','young'),('young','young2'),('young2','young'))),
 # Mountain pine: several curved stems from one foot, dense upturned boughs.
 dict(H=3.6,R=2.3,base=.03,n=252,seed=36,pine=True,set=(('pine','pine'),('pine','pine2'),('pine2','pine2'))),
 dict(H=17,R=3.3,base=.2,n=120,seed=37,rag=.25,larch=True,set=(('larch2','larch'),('larch','larch2'),('larch','larch'))),
 dict(H=10,R=2.2,base=.1,n=90,seed=38,rag=.2,larch=True,set=(('larch','larch2'),('larch','larch2'),('larch','larch'))),
 # Tall, layered spruce, a narrower one with long hanging sprays, a
 # wind-pruned forest edge and the short full trees in a pasture.
 dict(H=25,R=4.5,base=.19,n=158,seed=39,power=.55,tiers=.34,set=(('old2','old'),('old','mid2'),('mid','mid2'))),
 dict(H=19,R=3.0,base=.13,n=146,seed=40,power=.68,droop=15,tiers=.56,set=(('old2','thin'),('old2','mid2'),('mid','mid2'))),
 dict(H=17,R=3.6,base=.24,n=130,seed=45,power=.61,rag=.31,wind=.31,tiers=.78,set=(('thin','old'),('old2','mid'),('mid','young'))),
 dict(H=12,R=3.3,base=.07,n=152,seed=46,power=.87,tiers=.43,set=(('old','mid'),('mid2','mid'),('young2','mid'))),
 dict(H=14,R=4.6,foot=.24,n=520,seed=41,set=('maple','maple2'),k=1.04,bark=(1.05,1.02,.95)),
 dict(H=15,R=4.2,foot=.26,n=470,seed=42,set=('ash','ash'),k=1.1,bark=(1.12,1.08,1.)),
 dict(H=13,R=2.9,foot=.2,n=310,seed=43,set=('birch','birch2'),k=1.05,bark=(1,1,1),birch=True),
 dict(H=5,R=2.5,foot=.02,n=300,seed=44,set=('alder','alder'),k=.74,bark=(.5,.48,.42),stems=4)]
BROAD=12;WIDE=1.32;TALL=1.03;VIEWS=4;IW,IH=256,512
_lib={}
def lib_(n):
    if n not in _lib:b=np.load(f'{OUT}/{n}.npz');_lib[n]={k:b[k] for k in b.files if k[:3] not in ('rgb','lay','dep')}
    return _lib[n]
def aim(yaw,pitch,roll=0,flip=1):
    x=V(math.cos(yaw)*math.cos(pitch),math.sin(pitch),math.sin(yaw)*math.cos(pitch));F=frame(x);c,s=math.cos(roll),math.sin(roll)
    return (F@np.float32([[1,0,0],[0,c,-s],[0,s,c]])@np.diag(V(1,1,flip))).astype('f4')
def grow(k):
    """Where every bough of a tree sits: (name, matrix, foot, tint), and its wood."""
    o=KINDS[k];r=np.random.default_rng(o['seed']);H,R=o['H'],o['R'];put=[];wood=[]
    if o.get('pine'):
        return mountain_pine(o,r)
    if k<BROAD:
        rag=o.get('rag',.10)
        lean=o.get('wind',0)
        def bend(y):
            v=y/H
            return V(.011*H*(math.sin(v*3+k)-math.sin(k))+lean*R*v**2,y,
                     .008*H*(math.sin(v*2.3+2*k)-math.sin(2*k)))
        ys=np.r_[-.065*H,0,.012*H,.03*H,np.linspace(.07,.985,11)*H]
        rad=.0108*H*np.r_[1.95,1.66,1.3,1.1,(1-np.linspace(.07,.985,11))**.9+.02]
        wood.append((tube([bend(y) for y in ys],rad,.86,9,1,(.35,.34)),1))
        # Uneven annual whorls. Short interstitial branches fill the dark
        # gaps close to the trunk. Older branches sag under their own weight.
        n=o['n']
        whorls=max(9,n//6)
        heights=np.cumsum(r.uniform(.65,1.35,whorls+1))
        heights=(heights-heights[0])/(heights[-1]-heights[0])
        reach=r.uniform(.78,1.12,whorls)
        for i in range(n):
            level,angle=divmod(i*whorls/n,1.)
            j=int(level)
            u=angle+r.uniform(-.42,.42)*o.get('tiers',.73)
            t=np.clip(heights[j]+u*(heights[j+1]-heights[j]),0,.999)
            y=H*(o['base']+(.962-o['base'])*t)
            a=i*2.39996+r.uniform(-.62,.62)
            if r.random()<rag*.55:continue
            lump=1+.14*math.sin(2*a+t*8+k)+.145*math.sin(3*a-t*15)+lean*math.cos(a)
            taper=(1-t)**o.get('power',.765)*.98+.065
            l=R*taper*min(1,(t+.18)/.25)*lump*reach[j]*r.uniform(.74,1.19)
            l=min(l,1.14*R)*(1-rag*r.random()*.7)
            grp=o['set'][0 if t<.4 else 1 if t<.74 else 2]
            name=grp[int(r.random()<.42)]
            s=l/lib_(name)['hi'][0]
            pitch=math.radians(-8-o.get('droop',0)*(1-t)+31*t**2.5+r.uniform(-14,12))
            put.append((name,aim(a,pitch,r.uniform(-.39,.39),r.choice([-1,1]))*s,bend(y),r.uniform(.77,1.18)))
        s=.085*H/lib_('top')['hi'][0]
        put.append(('top',aim(k*2.4,math.pi/2-.043)*s,bend(.93*H),1.05 if not o.get('larch') else 1.2))
        # Dead wood below the living crown.
        for i in range(int(14+90*o['base'])):
            y=H*(.05+(o['base']+.12)*r.random());a=r.random()*6.28;l=R*r.uniform(.1,.42);d=V(math.cos(a),-.25*r.random(),math.sin(a));p=bend(y);wood.append((tube([p,p+d*l*.5,p+d*l+V(0,-.12*l,0)],[.0011*H,.0008*H,.0002*H],.7,3,1),1))
    else:
        return hardwood(o,r)
    return put,wood

def mountain_pine(o,r):
    """Pinus mugo: stems that leave the ground at a slant and turn up, each
    closed in short boughs, with low ones lying over the ground."""
    put=[];wood=[];H,R=o['H'],o['R'];stems=9
    for k in range(stems):
        a=k*6.283/stems+r.uniform(-.4,.4);out=V(math.cos(a),0,math.sin(a))
        reach=R*r.uniform(.3,.74);tall=H*(r.uniform(.5,.86) if k else .93)
        if not k:reach*=.25
        stem=lambda s,out=out,reach=reach,tall=tall:out*reach*s**.62+V(0,tall*s**1.45-.05,0)
        wood.append((tube([stem(s) for s in np.linspace(0,1,7)],[.075*(1-s)+.018 for s in np.linspace(0,1,7)],.62,7,1,(.35,.34)),1))
        n=o['n']//stems
        for i in range(n):
            t=.06+.94*(i+r.random())/n
            yaw=a+i*2.39996+r.uniform(-.5,.5)
            # Low boughs spread, the upper ones reach up.
            pitch=math.radians(-4+58*t**1.3+r.uniform(-12,12))
            name=o['set'][0 if t<.4 else 1 if t<.74 else 2][int(r.random()<.42)]
            length=R*(.62-.30*t)*r.uniform(.75,1.2)
            put.append((name,aim(yaw,pitch,r.uniform(-.4,.4),r.choice([-1,1]))*(length/lib_(name)['hi'][0]),stem(t),r.uniform(.8,1.15)))
        put.append(('pine2',aim(a,math.radians(78))*(.5/lib_('pine2')['hi'][0]),stem(.96),1.1))
    return put,wood

def hardwood(o,r):
    """Trunk, primary limbs, alternate forks and the shoots at their tips.
    Each new limb grows from a point on its parent. Short blind ends and
    an occasional empty fork leave windows in the outer crown.
    """
    put=[];wood=[]
    H,R=o['H'],o['R']
    mult=o.get('stems',1)
    birch=o.get('birch',False)
    shrub=mult>1
    bark=V(*o['bark'])
    kind=2 if birch else 1
    up=V(0,1,0)
    def radial(a):return V(math.cos(a),0,math.sin(a))
    def path(a,b,side,arch):
        return np.float32([a,a*.67+b*.33+side+up*arch*.81,a*.31+b*.69-side*.36+up*arch,b])
    def branch(pts,rad,k=1.,sides=5,skin=kind):
        wood.append((tube(pts,rad,bark*k,sides,1,(.47,.493),continuous=True),skin))
    def at(pts,s):
        u=s*(len(pts)-1)
        j=min(int(u),len(pts)-2)
        return pts[j]+(pts[j+1]-pts[j])*(u-j)

    @lru_cache(maxsize=6)
    def outline(name):
        # Only the extreme points of a shoot can cross an atlas boundary.
        from scipy.spatial import ConvexHull
        pts=lib_(name)['p1'].reshape(-1,3)
        return pts[ConvexHull(pts).vertices]

    # Root collars, shallow buttresses and a leader leaning into the light.
    stems=[]
    for j in range(mult):
        a=j*2.3996+r.uniform(-.45,.45)
        lean=radial(a)*R*(r.uniform(.24,.63) if shrub else r.uniform(.108,.29))
        foot=lean*(.15 if shrub else 0)
        t=np.array([-.06,0,.026,.067,.14,.24,.31,.405,.48,.576,.682,.775,.855,.94])
        p=foot+np.outer(np.maximum(0,t)**1.39,lean)+np.outer(t,up*H)
        p+=np.outer(np.sin(t*7.+j)*np.maximum(0,t)**.57,radial(a+1.24))*R*.097
        if shrub:p[:,1]*=r.uniform(.72,.975)
        p=p.astype('f4')
        base=H*(.0154 if birch else .0181)/math.sqrt(mult)
        radii=base*np.maximum(.04,1.-t)**1.23
        radii[:3]=base*V(1.81,1.395,1.112)
        branch(p,radii,sides=8 if shrub else 12)
        stems.append((p,radii))
        for i in range(3 if shrub else 7):
            az=i*2.4+r.uniform(-.47,.47)
            start=foot+radial(az)*base*.69
            end=foot+radial(az+r.uniform(-.36,.41))*base*r.uniform(2.6,4.7)
            branch([start+up*base*1.55,start*.67+end*.33+up*base*.18,end-up*base*1.19],
                   [base*.397,base*.447,base*.09],.71,sides=5)

    # Group the shoots on branch fans, so gaps reveal branching wood,
    # never a radial spray of straight sticks from the middle of the tree.
    count=20 if shrub else 17 if birch else 21
    forks=4 if birch or shrub else 5
    shootCount=o['n']/(count*forks)
    for i in range(count):
        p,radii=stems[i%mult]
        level=(i+r.uniform(.12,.89))/count
        az=i*2.39996+r.uniform(-.46,.46)
        # A shoot near the top grows more steeply than a low, laden one.
        where=o['foot']+(.821-o['foot'])*level
        start=at(p,np.interp(where,p[:,1]/H,np.linspace(0,1,len(p))))
        spread=(.16+.84*math.sin(math.pi*(.159+.824*level))**.61)
        length=R*spread*r.uniform(.485,.812)
        if shrub:length*=.84
        rise=min(.927*H-start[1],R*r.uniform(.18,.58)*(.85 if shrub else 1.))
        if birch:rise*=.83
        tip=start+radial(az)*length+up*rise
        limb=path(start,tip,radial(az+1.68)*R*r.uniform(-.082,.071),(.084 if birch else -.055)*R)
        root=min(radii[np.argmin(abs(p[:,1]-start[1]))]*.77,H*r.uniform(.0049,.0085))
        branch(limb,np.maximum(.004,root*V(1.,.684,.312,.045)),.93,sides=6)
        for j in range(forks):
            u=.21+.779*(j+r.uniform(-.12,.21))/(forks-1)
            u=min(1.,u)
            a=at(limb,u)
            turn=(1 if j%2 else -1)*r.uniform(.58,1.25) if j+1<forks else r.uniform(-.53,.39)
            direction=az+turn
            reach=(.183+.29*(1.-u))*R*r.uniform(.73,1.21)*spread
            pitch=r.uniform(-.41,.54)+.245*level-(.26 if birch else .04)
            b=a+(radial(direction)+up*pitch)*reach
            b[1]=min(b[1],.937*H)
            points=path(a,b,radial(direction+1.42)*reach*.077,reach*(.16 if birch else -.052))
            w=max(.006,root*(1.-u*.68)*.59)
            branch(points,[w,w*.746,w*.463,.0038],.86,sides=4)
            if r.random()<.077:continue
            n=max(2,round(shootCount*r.uniform(.746,1.47)))
            tone=r.uniform(.862,1.147)
            for k in range(n):
                along=min(1.,.233+.774*(k+r.uniform(.07,.88))/n)
                base=at(points,along)
                yaw=direction+(-1 if k%2 else 1)*r.uniform(.21,1.46)
                lift=r.uniform(-.71,.96)+level*.38-(.435 if birch else 0)
                reach=R*r.uniform(.061,.184)
                end=base+(radial(yaw)+up*lift)*reach
                end[1]=min(end[1],.929*H)
                branch([base,end],[.0062,.0038],.66,sides=3,skin=1)
                name=o['set'][int(r.random()<.5)]
                roll=r.uniform(-.83,.83)
                pitch=lift+r.uniform(-.47,.58)
                if birch:pitch+=.238
                size=o['k']*r.uniform(.73,1.186)
                # Reduce only the very tips; the trunk stays below the
                # crown and every side fits its own cell of the far atlas.
                if end[1]>.866*H:pitch=min(pitch,.51)
                if end[1]<.9:pitch=max(.052,pitch)
                basis=aim(yaw,pitch,roll,r.choice([-1,1]))
                delta=outline(name)@basis.T
                room=np.where(delta<0,end-V(-1.294*R,.006*H,-1.294*R),V(1.294*R,1.019*H,1.294*R)-end)
                size=min(size,float(np.min(room/np.maximum(np.abs(delta),1e-8))))
                shade=tone*r.uniform(.82,1.15)
                if size>0:put.append((name,basis*size,end,shade))
    return put,wood

CLUMP=.42
def directions():
    n=40;y=1-2*(np.arange(n)+.5)/n;f=np.arange(n)*2.39996;q=np.sqrt(1-y*y);return np.float32(np.stack([q*np.cos(f),y,q*np.sin(f)],1))
def field(put,H):
    pts=[];area=[]
    for n,M,p,_ in put:B=lib_(n);pts.append(B['ctr']@M.T+p);area.append(B['area']*np.linalg.norm(M[:,0])**2)
    return density(np.concatenate(pts),np.concatenate(area),H/72)
def density(pts,area,cell):
    low=pts.min(0)-cell;ix=((pts-low)/cell).astype(int);X,Y,Z=ix.max(0)+2;F=np.bincount((ix[:,1]*Z+ix[:,2])*X+ix[:,0],area,X*Y*Z).astype('f4')*.5/cell**2;return F,X,Y,Z,np.float32(low),cell
def openness(P,F):
    """Mean light from all around a point, and where it comes from: c0 + c.d"""
    D=directions();P=np.ascontiguousarray(np.float32(P));out=np.zeros((len(P),len(D)),'f4');f,X,Y,Z,low,cell=F;lib.see(ct.c_long(len(P)),ptr(P),len(D),ptr(D),ptr(f),int(X),int(Y),int(Z),ptr(low),ct.c_float(cell),ct.c_float(CLUMP),ptr(out))
    A=np.c_[np.ones(len(D)),D];c=out@np.linalg.pinv(A).T;up=np.maximum(D[:,1]+.25,0);return np.c_[c,(out*up).sum(1)/up.sum()].astype('f4')
def scale_of(k):
    """Brings the scan's needles to measured reflectance."""
    return V(1,1,1) if k>=BROAD else NEEDLE/V(.377,.45,.226)
def cards(k,put,wood,F):
    o=KINDS[k];pos=[];uv=[];nor=[];tan=[];idx=[];cen=[];n0=0
    def grid(P,U,N,T,t,style,c):
        nonlocal n0;a,b=P.shape[:2];pos.append(P.reshape(-1,3));uv.append(U.reshape(-1,2));nor.append(np.c_[N.reshape(-1,3),np.full(a*b,style)]);tan.append(np.c_[T.reshape(-1,3),np.full(a*b,t*hand)]);cen.append(np.tile(c,(a*b,1)))
        for i in range(a-1):
            for j in range(b-1):q=n0+i*b+j;idx.extend((q,q+1,q+b,q+b,q+1,q+b+1))
        n0+=a*b
    for n,M,p,t in put:
        B=lib_(n);i=NAMES.index(n);u0,v0=(i%COLS)/COLS,(i//COLS)/ROWS;lo,hi,z=B['lo'],B['hi'],float(B['z']);R=M/np.linalg.norm(M[:,0]);big=np.linalg.norm(M[:,0])*hi[0]/o['R'];nx=4 if big>.3 and k<BROAD else 3;eps=1.5/CELL;hand=float(np.sign(np.linalg.det(R)))
        gx,gz=np.linspace(0,1,nx),np.linspace(0,1,3);h=B['h'][(gx*24).round().astype(int)][:,(gz*16).round().astype(int)];X,Z=np.meshgrid(lo[0]+gx*(hi[0]-lo[0]),-z+gz*2*z,indexing='ij');P=np.stack([X,h,Z],-1)
        U=np.stack([u0+(eps+(1-2*eps)*np.broadcast_to(gx[:,None],h.shape))/COLS,v0+(eps+(1-2*eps)*np.broadcast_to(gz[None],h.shape))*ABOVE/CELL/ROWS],-1)
        dx=np.gradient(P,axis=0);dz=np.gradient(P,axis=1);T=unit(dx);N=unit(np.cross(dz,dx));c=V((lo[0]+hi[0])*.55,h.mean(),0)@M.T+p
        grid(P@M.T+p,U,N@R.T,T@R.T,t,0 if k<BROAD else 1,c)
        nx=3;gx=np.linspace(0,1,nx);gy=np.array([0,1.]);X,Y=np.meshgrid(lo[0]+gx*(hi[0]-lo[0]),hi[1]-gy*(hi[1]-lo[1]),indexing='ij');P=np.stack([X,Y,0*X],-1);U=np.stack([u0+(eps+(1-2*eps)*np.broadcast_to(gx[:,None],X.shape))/COLS,v0+(ABOVE/CELL+(eps+(1-2*eps)*np.broadcast_to(gy[None],X.shape))*(1-ABOVE/CELL))/ROWS],-1)
        N=np.broadcast_to(V(0,0,1),P.shape);T=np.broadcast_to(V(1,0,0),P.shape);grid(P@M.T+p,U,N@R.T,T@R.T,t,0 if k<BROAD else 1,c)
    leaf=n0
    for w in wood:
        q,kind=w[0],w[1];P,U,N=q[0].reshape(-1,3),q[1].reshape(-1,2),q[2].reshape(-1,3);key=np.round(np.c_[P,U]*4096).astype(np.int64);_,a,b=np.unique(key,axis=0,return_index=True,return_inverse=True);b=b.ravel()
        pos.append(P[a]);uv.append(U[a]);nor.append(np.c_[N[a],np.full(len(a),1+kind)]);tan.append(np.c_[np.tile(V(0,1,0),(len(a),1)),np.full(len(a),float(q[3].mean()))]);cen.append(P[a]);idx.extend((b+n0).tolist());n0+=len(a)
    pos,uv,nor,tan,cen=map(np.concatenate,(pos,uv,nor,tan,cen));see=openness(pos,F);see[:,:4]=np.clip(see[:,:4],-1,1);return pos,uv,nor,tan,see,np.array(idx),cen
def build_tree(k):
    o=KINDS[k];H,R=o['H'],o['R'];put,wood=grow(k);F=field(put,H);T=textures();ims=[];cols=scale_of(k)
    pos,uv,nor,tan,see,idx,cen=cards(k,put,wood,F)
    shoots=[]
    if k>=BROAD:
        # One 3x3 and one 3x2 patch per shoot. Their shared centre is
        # also the point used to select the close, individual leaves.
        centre=cen[:15*len(put):15]
        light=openness(centre,F)[:,:4]
        scale=V(R,H,R)
        for i,(name,M,p,t) in enumerate(put):
            pose=np.column_stack([M,p])/scale[:,None]
            shoots.append(np.r_[NAMES.index(name)-len(BOUGHS),i,pose.ravel(),light[i],t,centre[i]/scale])
    def draw(c):
        for n,M,p,t in put:
            B=lib_(n)
            Rm=M/np.linalg.norm(M[:,0])
            for j in range(int(B['count'])):c.draw(B[f'p{j}']@M.T+p,B[f'u{j}'],B[f'n{j}']@Rm.T,B[f'c{j}']*t*cols,T[int(B[f't{j}'])])
        for w in wood:c.draw(w[0][0],w[0][1],w[0][2],w[0][3]*V(.9,.88,.86)*(1 if w[1]==1 else 1.5),T[1])
        return c
    for v in range(VIEWS):
        a=v*2*math.pi/VIEWS;r=V(math.cos(a),0,-math.sin(a));c=draw(Cam(r,[0,1,0],-WIDE*R,WIDE*R,0,TALL*H,IW,IH,3));rgb,al,n,d,l=c.out()
        yy,xx=np.mgrid[2:IH:4,2:IW:4];P=((xx/IW*2-1)*WIDE*R)[...,None]*r+((1-yy/IH)*TALL*H)[...,None]*V(0,1,0)+(cv.blur(d*al,(5,5))/np.maximum(cv.blur(al,(5,5)),1e-3))[yy,xx][...,None]*c.v;s=openness(P.reshape(-1,3),F)[:,4].reshape(yy.shape);ims.append((rgb,al,n,cv.resize(s,(IW,IH),interpolation=cv.INTER_LINEAR)))
    slices=[]
    for a in (0,1):
        rr=V(1,0,0) if a==0 else V(0,0,1);D=np.cross(rr,V(0,1,0))
        # Three layers per direction, by depth.
        for s in range(3):
            c=Cam(rr,[0,1,0],-1.35*R,1.35*R,0,(1.156 if k>=BROAD else 1.035)*H,128,256,3);lo_,hi_=(s-1.5)*.9*R if s else -9*R,(s-.5)*.9*R if s<2 else 9*R
            for n,M,p,t in put:
                B=lib_(n)
                for j in range(int(B['count'])):
                    q=B[f'p{j}'][::2]@M.T+p;z=q[:,0]@D;m=(z>=lo_)&(z<hi_)
                    if m.any():c.draw(q[m],B[f'u{j}'][::2][m],B[f'n{j}'][::2][m],B[f'c{j}'][::2][m],T[int(B[f't{j}'])])
            if s==1:
                for w in wood:c.draw(*w[0][:4],T[1])
            slices.append(c.out()[1])
    np.savez(f'{OUT}/tree{k}.npz',pos=pos,uv=uv,nor=nor,tan=tan,see=see,idx=idx,cen=cen,shoots=np.float32(shoots),slices=np.float32(slices),**{f'{a}{v}':x for v,im in enumerate(ims) for a,x in zip(('rgb','al','nor','see_'),im)})
    return k,len(put),'tris',len(idx)//3,'verts',len(pos),'open',see[:,4].mean().round(2),np.percentile(see[:,4],[5,50,95]).round(2).tolist()
if __name__=='__main__' and sys.argv[1]=='boughs':
    ids=[NAMES.index(a) for a in sys.argv[2:]] or range(len(NAMES))
    with ProcessPoolExecutor(5) as p:
        for r in p.map(build_bough,ids):print(*r,flush=True)
    cells=[]
    for n in NAMES:
        b=np.load(f'{OUT}/{n}.npz');s=(b['hi'][0]-b['lo'][0]);im=[]
        for j in (0,1):
            m=b[f'rgb{j}']*b[f'al{j}'][...,None]*1.5+.82*(1-b[f'al{j}'][...,None]);hh=int(400*((2*b['z']) if j==0 else (b['hi'][1]-b['lo'][1]))/s);im.append(cv.resize(m,(400,max(hh,8)),interpolation=cv.INTER_AREA))
        m=(np.clip(np.vstack(im)[...,::-1],0,1)*255).astype('u1');c=np.full((620,400,3),209,np.uint8);c[:min(620,len(m))]=m[:620];cv.putText(c,n,(6,16),0,.5,(0,0,220),1);cells.append(c)
    while len(cells)%6:cells.append(cells[0]*0+209)
    cv.imwrite('.tmp/grown.jpg',np.vstack([np.hstack(cells[i:i+6]) for i in range(0,len(cells),6)]))

if __name__=='__main__' and sys.argv[1]=='trees':
    ids=[int(a) for a in sys.argv[2:]] or range(len(KINDS))
    with ProcessPoolExecutor(4) as p:
        for r in p.map(build_tree,ids):print(*r,flush=True)
    row=[]
    for v in (0,1):
        cells=[]
        for k in ids:
            b=np.load(f'{OUT}/tree{k}.npz');n=b[f'nor{v}'];sun=unit(V(-.5,.6,.6));light=np.clip(n@sun*.6+.4,0,1)[...,None]*1.6*b[f'see_{v}'][...,None]**1.2+b[f'see_{v}'][...,None]*V(.5,.6,.8)*.8
            c=np.sqrt(np.maximum(b[f'rgb{v}']**2*light*2.4,0));a=b[f'al{v}'][...,None];cells.append(np.clip(c*a+V(.62,.75,.9)*(1-a),0,1))
        row.append(np.hstack(cells))
    cv.imwrite('.tmp/trees.jpg',(np.vstack(row)[...,::-1]*255).astype('u1'))

def bleed(rgb,a):
    """Colour runs out under the transparent part, so edges never turn dark."""
    m=(a>.3).astype('f4');c=rgb*m[...,None];out=rgb.copy();w=m.copy();acc=c.copy()
    for s in (1,2,4,8,16,32):
        b=cv.GaussianBlur(c,(0,0),s);q=cv.GaussianBlur(m,(0,0),s);k=(w<.5)&(q>.02);out[k]=(b/np.maximum(q,1e-4)[...,None])[k];w[k]=1
    out[w<.5]=(c.sum((0,1))/m.sum());return out
def pack_sprigs():
    """Emit the branch templates once. The transforms come from the same
    tree bake as the card mesh. Row numbers identify the matching card pair."""
    Image.fromarray(leaves.atlas(SCANS)).save('public/art/leaves.webp',quality=91,method=6,alpha_quality=95)
    with open('public/data/sprigs.bin','wb') as f:
        np.uint32([len(LEAVES)]).tofile(f)
        for i,(name,_) in enumerate(LEAVES):
            k=next(k for k in range(BROAD,len(KINDS)) if name in KINDS[k]['set'])
            R,H=KINDS[k]['R'],KINDS[k]['H']
            with np.load(f'{OUT}/tree{k}.npz') as tree:
                poses=tree['shoots']
            poses=poses[poses[:,0]==i,1:]
            b=lib_(name)
            parts=[]
            for j in (0,1):
                p,u,n,c=(b[key+str(j)] for key in ('p','u','n','c'))
                if not j:
                    c=c*V(.495,.472,.438)
                    u=np.zeros_like(u)
                parts.append(np.c_[p.reshape(-1,3),n.reshape(-1,3),u.reshape(-1,2),np.repeat(c,3,axis=0),np.full(p.size//3,j)])
            v,idx=np.unique(np.vstack(parts).astype('<f4'),axis=0,return_inverse=True)
            assert len(v)<65536 and idx.size%6==0 and poses.shape[1]==21
            np.uint32([k,len(v),idx.size,len(poses)]).tofile(f)
            np.float32([R,H]).tofile(f)
            # Measure the cover of neighbouring leaves across each blade.
            # The crown field uses 8 cm clusters. Here we retain the actual
            # triangles, including gaps around narrow ash leaflets.
            a=b['p1']
            area=.33*np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)
            rays=openness(v[:,:3],density(a.mean(axis=1),area,.031))[:,:4]
            # One close vertex costs 20 bytes, including directional light.
            # Zero UV is reserved for twigs. Leaf cells have a small inset.
            assert np.abs(v[:,:3]).max()<2 and v[:,8:11].max()<1 and v[v[:,11]>0,6:8].min()>0
            (v[:,:3]*16383).round().astype('<i2').tofile(f)
            (v[:,6:8]*65535).round().astype('<u2').tofile(f)
            (v[:,3:6]*127).round().astype('i1').tofile(f)
            (v[:,8:11]*255).round().astype('u1').tofile(f)
            (np.clip(rays,-1.,1.)*127).round().astype('i1').tofile(f)
            idx.astype('<u2').tofile(f)
            poses.astype('<f4').tofile(f)

if __name__=='__main__' and sys.argv[1]=='sprigs':
    pack_sprigs()
if __name__=='__main__' and sys.argv[1]=='pack':
    pack_sprigs()
    A=np.zeros((ROWS*CELL,COLS*CELL,4),'f4');N=np.zeros((ROWS*CELL,COLS*CELL,3),'f4')
    for i,n in enumerate(NAMES):
        b=np.load(f'{OUT}/{n}.npz');x,y=(i%COLS)*CELL,(i//COLS)*CELL
        for j,(y0,h) in enumerate(((0,ABOVE),(ABOVE,CELL-ABOVE))):
            rgb,a=b[f'rgb{j}'],b[f'al{j}']
            # What lies deeper in the bough gets less light: leaves stand out from each other.
            g=lambda q:cv.GaussianBlur(q,(0,0),9);d=b[f'dep{j}'];mean=g(d*a)/np.maximum(g(a),.02);cave=np.clip((d-mean)/(.05 if i>=len(BOUGHS) else .09),-1,1)*np.minimum(a*2,1);rgb=rgb*(1+cave*np.where(cave<0,.52,.24))[...,None]
            c=bleed(rgb,a)*(scale_of(0) if i<len(BOUGHS) else 1);nn=bleed(b[f'nor{j}']*.5+.5,a);thin=np.exp(-.38*np.maximum(b[f'lay{j}']/np.maximum(a,.05)-1,0))
            A[y+y0:y+y0+h,x:x+CELL]=np.dstack([c,np.clip(a*1.15,0,1)]);N[y+y0:y+y0+h,x:x+CELL]=np.dstack([nn[...,:2],bleed(thin[...,None].repeat(3,2),a)[...,0]])
    # Twice as bright in the file: needles use the lower quarter of the scale otherwise.
    u=lambda a:(np.clip(a,0,1)*255+.5).astype('u1');A[...,:3]*=1.8
    Image.fromarray(u(A)).save('public/art/twigs.webp',quality=84,method=6,alpha_quality=90);Image.fromarray(u(N)).save('public/art/twigsN.webp',quality=82,method=6)
    K=len(KINDS);A=np.zeros((VIEWS*IH,K*IW,4),'f4');N=np.zeros((VIEWS*IH,K*IW,3),'f4');C=np.zeros((K*256,6*128),'f4');blob=[];head=[]
    for k in range(K):
        b=np.load(f'{OUT}/tree{k}.npz')
        for v in range(VIEWS):
            a=b[f'al{v}'];sl=np.s_[v*IH:(v+1)*IH,k*IW:(k+1)*IW];A[sl]=np.dstack([bleed(b[f'rgb{v}'],a),np.clip(a*1.2,0,1)]);N[sl]=np.dstack([bleed(b[f'nor{v}']*.5+.5,a)[...,:2],b[f'see_{v}']])
        C[k*256:(k+1)*256]=np.hstack(list(b['slices']))
        o=KINDS[k];pos=b['pos']/V(o['R'],o['H'],o['R']);wood=b['nor'][:,3]>1.5;uv=b['uv']*np.where(wood,.125,1)[:,None];i8=lambda a:(np.clip(a,-1,1)*127).round().astype('i1')
        style=b['nor'][:,3]/4;tan=b['tan'].copy();tan[:,3]*=.5;n=len(pos);i=b['idx'].astype('<u2');assert n<65536 and np.abs(uv).max()<2,(n,np.abs(uv).max())
        parts=[(np.clip(pos,-2,2)*16383).round().astype('<i2'),np.zeros(n,'<i2'),(uv*16383).round().astype('<i2'),i8(np.c_[b['nor'][:,:3],style]),i8(tan),i8(b['see'][:,:4])]
        rec=np.zeros(n,[('p','<i2',3),('_','<i2'),('u','<i2',2),('n','i1',4),('t','i1',4),('s','i1',4)])
        for f,x in zip(('p','_','u','n','t','s'),parts):rec[f]=x
        head+=[n,len(i)];blob+=[rec.tobytes(),i.tobytes()+b'\0'*(-2*len(i)%4)]
    A[...,:3]*=1.8;Image.fromarray(u(A)).save('public/art/forest.webp',quality=86,method=6,alpha_quality=92);Image.fromarray(u(N)).save('public/art/forestN.webp',quality=82,method=6)
    C=u(np.clip(C*1.2,0,1));Image.fromarray(np.dstack([C*0+255]*3+[C])).save('public/art/crown.webp',quality=70,method=6,alpha_quality=80)
    open('public/data/trees.bin','wb').write(np.int32([K]+head).tobytes()+b''.join(blob))
    for f in ('art/twigs.webp','art/twigsN.webp','art/forest.webp','art/forestN.webp','art/crown.webp','art/leaves.webp','data/trees.bin','data/sprigs.bin'):print(f,round(os.path.getsize('public/'+f)/1e6,2),'MB')
