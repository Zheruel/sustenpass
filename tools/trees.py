"""Grows the trees. Scanned fir sprays and modelled leaves become boughs,
boughs become trees with every needle in place, and from those come
 public/art/twigs.webp, twigsN.webp   boughs seen from above and from the side: colour, normal, thickness
 public/art/forest.webp, forestN.webp whole trees from four sides: colour, normal, how open
 public/art/crown.webp                slices that throw shadows
 public/data/trees.bin                the trees near the road, built from the bough cards
Usage: trees.py boughs | trees [kind ...] | pack     (raw/grown keeps the steps)"""
import sys,os,json,math,ctypes as ct,numpy as np,cv2 as cv
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
SCANS=os.environ.get('SCANS','raw/ph/')
lib=ct.CDLL('raw/plants.dylib');ptr=lambda a:a.ctypes.data_as(ct.c_void_p)
OUT='raw/grown';os.makedirs(OUT,exist_ok=True)
V=lambda *a:np.float32(a)
def unit(v):v=np.asarray(v,'f4');return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def tex(diff,alpha=None):
    a=np.array(Image.open(SCANS+diff).convert('RGBA'))
    if alpha:a[...,3]=np.array(Image.open(SCANS+alpha).convert('L').resize(a.shape[1::-1]))
    return np.ascontiguousarray(a)
WHITE=np.full((2,2,4),255,np.uint8)
def textures():
    n='mod/fir_sapling_medium/textures/fir_sapling_medium_'
    return [tex(n+'twigs_diff_2k.jpg','alpha/fir_sapling_medium.png'),tex(n+'branches_diff_2k.jpg'),WHITE]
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
def tube(pts,rad,tint=1.,n=6,tex=1,uv=(.05,1.6)):
    pts=np.float32(pts);d=np.gradient(pts,axis=0);rings=[]
    for i,p in enumerate(pts):
        F=frame(d[i],(.13,.02,1) if abs(unit(d[i])[1])>.7 else (0,1,0));a=np.arange(n+1)/n*2*np.pi;q=np.cos(a)[:,None]*F[:,1]+np.sin(a)[:,None]*F[:,2];rings.append((p+q*rad[i],q))
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];P=[];N=[];U=[]
    for i in range(len(pts)-1):
        for j in range(n):
            c=[(i,j),(i,j+1),(i+1,j+1),(i,j),(i+1,j+1),(i+1,j)]
            for a,b in c:P.append(rings[a][0][b]);N.append(rings[a][1][b]);U.append((uv[0]*b/n,s[a]*uv[1]))
    P,N,U=(np.float32(x).reshape(-1,3,k) for x,k in ((P,3),(N,3),(U,2)))
    return [P,U,N,np.full((len(P),3),1.,'f4')*np.float32(tint),tex]
def sprays():
    """Small scanned boughs, cut where the needles start, one metre long."""
    out=[]
    for t,ids in (('c',(25,28,32)),('b',(23,27)),('a',(13,65,57))):
        d=np.load(f'raw/trees_fir_sapling_medium_{t}.npz');P,U,N,own,bp,bu,bn,bo,hs,ax=(d[k] for k in ('P','U','N','own','bp','bu','bn','bown','hs','ax'))
        for i in ids:
            tw=own==i;b=bo==i;B=bp[b];A=np.stack([np.interp(B[...,1],hs,ax[:,k]) for k in (0,1)],-1);r=np.linalg.norm(B[...,[0,2]]-A,axis=-1);root=B[np.unravel_index(np.argmin(r),r.shape)]
            p=P[tw]-root;B=B-root;L=np.percentile(np.linalg.norm(p.reshape(-1,3),axis=1),99);far=np.linalg.norm(B,axis=-1);cut=B[np.abs(far-.34*L)<.05*L].mean(0)
            F=frame(p.reshape(-1,3)[np.linalg.norm(p.reshape(-1,3),axis=1)>.75*L].mean(0)-cut);p=(p-cut)@F;B=(B-cut)@F;k=1/np.percentile(p[...,0],98.5)
            q=(p.mean(1)[:,0]>-.02)&(np.abs(p.mean(1)[:,2])<.62/k)&(np.abs(p.mean(1)[:,1])<.42/k);c=B.mean(1)[:,0]>0
            out.append([[p[q]*k,U[tw][q],N[tw][q]@F,np.ones((q.sum(),3),'f4'),0],[B[c]*k,bu[b][c],bn[b][c]@F,np.ones((c.sum(),3),'f4')*.8,1]])
    return out
# ---------------------------------------------------------------- boughs
def conifer(S,L,dip,lift,hang,step,seed,width=.4,larch=False,top=False):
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
        for piece in q:out.append(move(piece,F,c(s),l,V(1.02,1.03,.96)*k*(1+.22*s)))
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
def leafshape(kind):
    """Outline of a leaf, one unit long, a little folded along its midrib."""
    if kind=='maple':
        o=[(0,0),(.16,.3),(.1,.52),(.38,.4),(.46,.62),(.62,.34),(.78,.36),(1,0)];w=1
    elif kind=='birch':o=[(0,0),(.18,.3),(.36,.36),(.66,.2),(1,0)]
    else:o=[(0,0),(.16,.24),(.42,.36),(.7,.31),(.92,.14),(1,0)]
    P=[];N=[]
    for s in (1,-1):
        for a,b in zip(o[:-1],o[1:]):
            m=(max(a[0],.02)+b[0])/2
            for q in ((0.0+m*.0,0),a,b) if a!=(0,0) else ():pass
        for a,b in zip(o[1:-1],o[2:]):
            P+=[(.0,0,0),(a[0],.16*a[1]-.1*a[0]**2,s*a[1]),(b[0],.16*b[1]-.1*b[0]**2,s*b[1])];N+=[unit((.12,1,-.3*s))]*3
        P+=[(0,0,0),(o[1][0],.16*o[1][1],s*o[1][1]),(.3,-.01,0)];N+=[unit((.12,1,-.3*s))]*3
    return np.float32(P).reshape(-1,3,3),np.float32(N).reshape(-1,3,3)
def leafy(kind,L,size,n,hang,colour,seed):
    """The end of a broadleaf branch with all its twigs and leaves."""
    r=np.random.default_rng(seed);lp,ln=leafshape(kind);out=[];c=lambda s:V(L*s,L*(.1*s-.16*s*s-hang*.45*s**2),.05*L*math.sin(4*s+seed));t=np.linspace(0,1,7)
    out.append(tube([c(s) for s in t],[.008*L*(1-s)+.0018 for s in t],(.62,.56,.5) if kind!='birch' else (.5,.4,.36)));tips=[]
    for i in range(n):
        s=.06+.92*(i+.6*r.random())/n;side=1 if i%2 else -1;l=L*(.44*(1-.55*s)+.05)*r.uniform(.7,1.2)*(min(1,s*3.2)**.5);a=math.radians(r.uniform(38,68))
        f0=i*2.39996+r.uniform(-.5,.5);d=unit(V(math.cos(a)*r.uniform(.6,1.2),math.cos(f0)*math.sin(a)*.8+.12-hang*.8,math.sin(f0)*math.sin(a)));o=c(s);f=lambda u,o=o,d=d,l=l:o+d*l*u+V(0,-(.10+hang*.55)*l*u*u,0);tt=np.linspace(0,1,4);out.append(tube([f(u) for u in tt],[.0034*(1-u)+.0011 for u in tt],(.6,.55,.45),4));tips.append((f,d,l))
    tips.append((c,V(1,0,0),L));P=[];N=[];T=[]
    for f,d,l in tips:
        m=max(3,int(l/size*2.1))
        for j in range(m):
            for side in (1,-1):
                u=(j+.7+.3*r.random())/m;u=.12+.88*u;z=unit(np.cross(d,V(0,1,0)))*side;k=size*r.uniform(.65,1.18)*(1.08-.3*u)
                go=unit(d*r.uniform(.1,.7)+z*r.uniform(.2,1.)+V(r.uniform(-.4,.4),r.uniform(-.75,.25)-hang*.5,r.uniform(-.4,.4)));F=frame(go,unit(V(r.uniform(-.7,.7),1,r.uniform(-.7,.7))+z*.3));o=f(min(u,1))+go*size*.28
                P.append(lp@F.T*k+o);N.append(ln@F.T);T.append(np.tile(np.float32(colour)*r.uniform(.78,1.2)*V(r.uniform(.92,1.12),1,r.uniform(.85,1.1)),(len(lp),1)))
    P,N,T=map(np.concatenate,(P,N,T));out.append([P.astype('f4'),np.zeros((len(P),3,2),'f4')+.5,N.astype('f4'),T.astype('f4'),2]);return join(out)
# Reflectance of one needle or leaf, square root of it: that is how the game stores colour.
NEEDLE=V(.225,.295,.175)
BOUGHS=[('young',dict(L=1.5,dip=.06,lift=.24,hang=.12,step=.105,seed=1)),('young2',dict(L=1.2,dip=.02,lift=.3,hang=.05,step=.1,seed=2,width=.46)),
 ('mid',dict(L=2.3,dip=.2,lift=.2,hang=.4,step=.115,seed=3)),('mid2',dict(L=2.3,dip=.26,lift=.14,hang=.55,step=.12,seed=4,width=.36)),
 ('old',dict(L=3.,dip=.34,lift=.1,hang=.85,step=.125,seed=5,width=.33)),('old2',dict(L=3.,dip=.3,lift=.02,hang=1.,step=.13,seed=6,width=.3)),
 ('thin',dict(L=2.4,dip=.3,lift=.12,hang=.7,step=.24,seed=7,width=.32)),('top',dict(L=1.5,dip=0,lift=0,hang=0,step=.07,seed=8,width=.36,top=True)),
 ('larch',dict(L=2.2,dip=.2,lift=.22,hang=.45,step=.15,seed=9,width=.34,larch=True)),('larch2',dict(L=2.2,dip=.12,lift=.2,hang=.75,step=.17,seed=10,width=.3,larch=True))]
LEAVES=[('maple',dict(kind='maple',L=1.25,size=.078,n=19,hang=.1,colour=(.235,.35,.17),seed=21)),('maple2',dict(kind='maple',L=1.15,size=.074,n=18,hang=.28,colour=(.25,.36,.165),seed=22)),
 ('ash',dict(kind='ash',L=1.2,size=.074,n=22,hang=.2,colour=(.24,.345,.18),seed=23)),('birch',dict(kind='birch',L=1.3,size=.066,n=24,hang=.75,colour=(.275,.375,.185),seed=24)),
 ('birch2',dict(kind='birch',L=1.1,size=.062,n=22,hang=.4,colour=(.285,.385,.18),seed=25)),('alder',dict(kind='ash',L=1.0,size=.082,n=18,hang=.05,colour=(.21,.32,.16),seed=26))]
NAMES=[b[0] for b in BOUGHS+LEAVES]
CELL,COLS,ROWS,ABOVE=768,4,4,480 # a cell holds the view from above (480 high) and from the side (288 high)
def build_bough(i):
    n=NAMES[i];S=sprays() if i<len(BOUGHS) else None;q=conifer(S,**BOUGHS[i][1]) if S else leafy(**LEAVES[i-len(BOUGHS)][1])
    all_=np.concatenate([x[0].reshape(-1,3) for x in q]);lo,hi=np.percentile(all_,.15,0),np.percentile(all_,99.85,0);pad=.02*(hi-lo);lo-=pad;hi+=pad
    lo[0]=min(lo[0],-.02);z=max(-lo[2],hi[2]);T=textures();o=[]
    for r,u,y0,y1,h in (([1,0,0],[0,0,-1],-z,z,ABOVE),([1,0,0],[0,1,0],lo[1],hi[1],CELL-ABOVE)):
        c=Cam(r,u,lo[0],hi[0],y0,y1,CELL,h,3)
        for x in q:c.draw(*x[:4],T[x[4]])
        o.append(c.out())
    # Middle height of the foliage, for a card that follows the bough.
    gx,gz=np.linspace(lo[0],hi[0],25),np.linspace(-z,z,17);leaf=np.concatenate([x[0].mean(1) for x in q if x[4]!=1]);from scipy.interpolate import griddata
    ix=np.clip(((leaf[:,0]-lo[0])/(hi[0]-lo[0])*24).round(),0,24).astype(int);iz=np.clip(((leaf[:,2]+z)/(2*z)*16).round(),0,16).astype(int);k=ix*17+iz;cnt=np.bincount(k,minlength=425);H=np.bincount(k,leaf[:,1],425)/np.maximum(cnt,1);ok=cnt>12;xy=np.stack(np.meshgrid(gx,gz,indexing='ij'),-1).reshape(-1,2);h=griddata(xy[ok],H[ok],xy,'nearest').reshape(25,17);h=cv.GaussianBlur(h,(0,0),2.2)
    # Leaf area by 6 cm, for the shade inside a crown.
    area=np.concatenate([.5*np.linalg.norm(np.cross(x[0][:,1]-x[0][:,0],x[0][:,2]-x[0][:,0]),axis=1)*(.5 if x[4]==0 else 1) for x in q if x[4]!=1]);key=np.floor(leaf/.08).astype(int);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();w=np.bincount(inv,area);ctr=np.stack([np.bincount(inv,leaf[:,j]*area)/w for j in range(3)],1)
    np.savez(f'{OUT}/{n}.npz',lo=lo,hi=hi,z=z,h=h,ctr=ctr.astype('f4'),area=w.astype('f4'),count=len(q),**{f'{a}{j}':x[k] for j,x in enumerate(q) for k,a in enumerate(('p','u','n','c','t'))},**{f'{a}{j}':v for j,view in enumerate(o) for a,v in zip(('rgb','al','nor','dep','lay'),view)})
    return n,sum(len(x[0]) for x in q),float(w.sum()),(hi-lo).round(2).tolist(),[(x[1]>.5).mean().round(2) for x in o]
# ---------------------------------------------------------------- trees
# Height and crown radius in metres; the game stretches them to the size of the survey.
KINDS=[dict(H=22,R=4.1,base=.07,n=165,seed=31,set=(('old','old2'),('mid2','old'),('mid','young'))),
 dict(H=18,R=3.5,base=.12,n=150,seed=32,set=(('old','mid2'),('mid','mid2'),('young','mid'))),
 dict(H=20,R=3.0,base=.2,n=140,seed=33,set=(('old2','thin'),('old2','mid2'),('mid','young'))),
 dict(H=20,R=3.4,base=.36,n=92,seed=34,rag=.4,set=(('thin','old2'),('thin','mid2'),('mid','thin'))),
 dict(H=6,R=1.6,base=.03,n=100,seed=35,set=(('mid','young'),('young','young2'),('young2','young'))),
 dict(H=5,R=1.25,base=.05,n=78,seed=36,rag=.2,set=(('young','young2'),('young2','young'),('young2','young'))),
 dict(H=17,R=3.3,base=.2,n=120,seed=37,rag=.25,larch=True,set=(('larch2','larch'),('larch','larch2'),('larch','larch'))),
 dict(H=10,R=2.2,base=.1,n=90,seed=38,rag=.2,larch=True,set=(('larch','larch2'),('larch','larch2'),('larch','larch'))),
 dict(H=14,R=4.6,foot=.24,n=520,seed=41,set=('maple','maple2'),k=1.04,bark=(1.05,1.02,.95)),
 dict(H=15,R=4.2,foot=.26,n=470,seed=42,set=('ash','ash'),k=1.1,bark=(1.12,1.08,1.)),
 dict(H=13,R=2.9,foot=.2,n=310,seed=43,set=('birch','birch2'),k=1.05,bark=(1,1,1),birch=True),
 dict(H=5,R=2.5,foot=.02,n=300,seed=44,set=('alder','alder'),k=.74,bark=(.5,.48,.42),stems=4)]
BROAD=8;WIDE=1.32;TALL=1.03;VIEWS=4;IW,IH=256,512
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
    if k<BROAD:
        rag=o.get('rag',.08);bend=lambda y:V(.012*H*math.sin(y/H*3+k),y,.01*H*math.sin(y/H*2.3+2*k));ys=np.r_[-.03*H,0,.012*H,.03*H,np.linspace(.07,.985,11)*H];rad=.0125*H*np.r_[2.0,1.75,1.3,1.1,(1-np.linspace(.07,.985,11))**.9+.02]
        wood.append((tube([bend(y) for y in ys],rad,.86,9,1,(.35,.34)),1))
        n=o['n']
        for i in range(n):
            t=((i+r.random()*.9)/n)**.93;y=H*(o['base']+(.955-o['base'])*t);a=i*2.39996+r.uniform(-.45,.45)
            lump=1+.13*math.sin(2*a+t*9+k)+.1*math.sin(3*a-t*17);l=R*((1-t)**.8*.97+.05)*min(1,(t+.16)/.24)*lump*r.uniform(.8,1.14)
            if r.random()<rag*.55:continue
            l*=1-rag*r.random()*.8;grp=o['set'][0 if t<.42 else 1 if t<.76 else 2];n_=grp[int(r.random()<.42)];B=lib_(n_);s=l/B['hi'][0]
            pitch=math.radians(-13+50*t**1.7+r.uniform(-8,8));put.append((n_,aim(a,pitch,r.uniform(-.22,.22),r.choice([-1,1]))*s,bend(y),r.uniform(.84,1.14)))
        B=lib_('top');s=.085*H/B['hi'][0];put.append(('top',aim(0,math.pi/2-.03)*s*V(1.,1.,1.),bend(.93*H),1.05 if not o.get('larch') else 1.2))
        # Dead wood below the living crown.
        for i in range(int(14+90*o['base'])):
            y=H*(.05+(o['base']+.12)*r.random());a=r.random()*6.28;l=R*r.uniform(.1,.42);d=V(math.cos(a),-.25*r.random(),math.sin(a));p=bend(y);wood.append((tube([p,p+d*l*.5,p+d*l+V(0,-.12*l,0)],[.0011*H,.0008*H,.0002*H],.7,3,1),1))
    else:
        m=o.get('stems',1);foot=o['foot']*H;top=.9*H;mid=foot+(top-foot)*.47;lump=lambda d:(1.15 if m==1 else .7)*(.15*math.sin(d[0]*3.1+k*2+1.7*d[1])+.13*math.sin(d[2]*3.7-k+2.3*d[1])+.11*math.sin(d[1]*6.1+d[0]*4.7+k)+.06*math.sin(d[2]*9+d[0]*8))
        def skin(d,q):
            q=q*(1+lump(d));h=(top-mid) if d[1]>0 else (mid-foot);return V(d[0]*R*q,mid+d[1]*h*q,d[2]*R*q)
        def way(i,n,j):y=1-2*(i+.5)/n;f=i*2.39996+j;q=math.sqrt(1-y*y);return V(q*math.cos(f),y,q*math.sin(f))
        kind=2 if o.get('birch') else 1;fork=foot*1.5 if m==1 else .05*H;nodes=[]
        for j in range(m):
            lean=V(math.cos(j*2.1),0,math.sin(j*2.1))*(.22*R if m>1 else .03*R);pts=[V(0,-.03*H,0)+lean*.3,V(0,.0,0)+lean*.35,V(0,.03*H,0)+lean*.4]+[lean*(.4+u)+V(.05*R*math.sin(u*5+j),.03*H+u*(.8*H-.03*H),.05*R*math.cos(u*4+j)) for u in np.linspace(.15,1,7)];w=.021*H/m**.5;rad=[1.5*w,1.25*w,w]+[w*(1-u)**.8+.004 for u in np.linspace(.15,.97,7)]
            wood.append((tube(pts,rad,o['bark'],9,1,(.4,.3)),kind));nodes+=[(p,q) for p,q in zip(pts[4:],rad[4:])]
        L=11 if m==1 else 8
        for i in range(L):
            d=way(i,L,r.random()*.8);d[1]=max(-.4,d[1]);tip=skin(d,.8);a,q=min(nodes[:max(3,len(nodes))],key=lambda n:abs(n[0][1]-(fork+(tip[1]-fork)*.42))+.3*np.linalg.norm(n[0]-tip)*.1);b=a+(tip-a)*.5-V(0,.05*R,0)*0+V(0,.1*R*(.5-d[1]),0)*0+V(0,-.05*R,0);w=min(q*.62,.0085*H)
            pts=[a,a+(b-a)*.5+V(0,.03*R,0),b,b+(tip-b)*.5+V(0,.02*R,0),tip];wood.append((tube(pts,[w,w*.8,w*.6,w*.38,.005],V(*o['bark'])*.92,5,1,(.3,.4)),kind));nodes_=[pts[2],pts[3],pts[4]];wood[-1]+=(nodes_,)
        hold=np.array([p for w in wood if len(w)>2 for p in w[2]]);n=o['n']
        for i in range(n):
            d=way(i,n,r.random()*.7);q=.42+.5*r.random()**.5
            if lump(V(d[2]*1.7+q,d[0]*1.9,d[1]*1.5))<(-.13 if m==1 else -.17):continue
            p=skin(d,q);go=unit(V(d[0],0,d[2])*.7+V(0,.75*d[1]+.3,0)+r.normal(0,.42,3).astype('f4'));yaw,pitch=math.atan2(go[2],go[0]),math.asin(np.clip(go[1],-1,1));n_=o['set'][int(r.random()<.45)];s=o['k']*r.uniform(.78,1.2);p=p-go*.45*s
            put.append((n_,aim(yaw,pitch,r.uniform(-1.5,1.5),r.choice([-1,1]))*s,p,r.uniform(.86,1.13)))
            h=hold[np.argmin(((hold-p)**2).sum(1))]
            if i%2==0:wood.append((tube([h,(h+p)*.5+V(0,-.04*np.linalg.norm(h-p),0),p],[.0016*H,.0011*H,.0007*H],V(*o['bark'])*.7,3,1),1))
    return put,wood
CLUMP=.42
DIRS=None
def directions():
    n=40;y=1-2*(np.arange(n)+.5)/n;f=np.arange(n)*2.39996;q=np.sqrt(1-y*y);return np.float32(np.stack([q*np.cos(f),y,q*np.sin(f)],1))
def field(put,H):
    pts=[];area=[]
    for n,M,p,_ in put:B=lib_(n);pts.append(B['ctr']@M.T+p);area.append(B['area']*np.linalg.norm(M[:,0])**2)
    pts,area=np.concatenate(pts),np.concatenate(area);cell=H/72;low=pts.min(0)-cell;ix=((pts-low)/cell).astype(int);X,Y,Z=ix.max(0)+2;F=np.bincount((ix[:,1]*Z+ix[:,2])*X+ix[:,0],area,X*Y*Z).astype('f4')*.5/cell**2;return F,X,Y,Z,np.float32(low),cell
def openness(P,F):
    """Mean light from all around a point, and where it comes from: c0 + c.d"""
    D=directions();P=np.ascontiguousarray(np.float32(P));out=np.zeros((len(P),len(D)),'f4');f,X,Y,Z,low,cell=F;lib.see(ct.c_long(len(P)),ptr(P),len(D),ptr(D),ptr(f),int(X),int(Y),int(Z),ptr(low),ct.c_float(cell),ct.c_float(CLUMP),ptr(out))
    A=np.c_[np.ones(len(D)),D];c=out@np.linalg.pinv(A).T;up=np.maximum(D[:,1]+.25,0);return np.c_[c,(out*up).sum(1)/up.sum()].astype('f4')
def scale_of(k):
    """Brings the scan's needles to measured reflectance."""
    return V(1,1,1) if k>=BROAD else NEEDLE/V(.345,.385,.228)
def cards(k,put,wood,F):
    o=KINDS[k];pos=[];uv=[];nor=[];tan=[];tone=[];idx=[];cen=[];n0=0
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
        if k<BROAD or len(pos)%3:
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
    BIRCH=np.array(WHITE)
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
    np.savez(f'{OUT}/tree{k}.npz',pos=pos,uv=uv,nor=nor,tan=tan,see=see,idx=idx,cen=cen,slices=np.float32(slices),**{f'{a}{v}':x for v,im in enumerate(ims) for a,x in zip(('rgb','al','nor','see_'),im)})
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
        for k in range(len(KINDS)):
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
if __name__=='__main__' and sys.argv[1]=='pack':
    A=np.zeros((ROWS*CELL,COLS*CELL,4),'f4');N=np.zeros((ROWS*CELL,COLS*CELL,3),'f4')
    for i,n in enumerate(NAMES):
        b=np.load(f'{OUT}/{n}.npz');x,y=(i%COLS)*CELL,(i//COLS)*CELL
        for j,(y0,h) in enumerate(((0,ABOVE),(ABOVE,CELL-ABOVE))):
            rgb,a=b[f'rgb{j}'],b[f'al{j}']
            # What lies deeper in the bough gets less light: leaves stand out from each other.
            g=lambda q:cv.GaussianBlur(q,(0,0),9);d=b[f'dep{j}'];mean=g(d*a)/np.maximum(g(a),.02);cave=np.clip((d-mean)/(.05 if i>=len(BOUGHS) else .09),-1,1)*np.minimum(a*2,1);rgb=rgb*(1+cave*np.where(cave<0,.52,.24))[...,None]
            c=bleed(rgb,a)*(NEEDLE/V(.345,.385,.228) if i<len(BOUGHS) else 1);nn=bleed(b[f'nor{j}']*.5+.5,a);thin=np.exp(-.38*np.maximum(b[f'lay{j}']/np.maximum(a,.05)-1,0))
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
    for f in ('art/twigs.webp','art/twigsN.webp','art/forest.webp','art/forestN.webp','art/crown.webp','data/trees.bin'):print(f,round(os.path.getsize('public/'+f)/1e6,2),'MB')
