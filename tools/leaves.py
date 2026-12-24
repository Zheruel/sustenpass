"""Broadleaf material and geometry shared by the canopy and the close mesh.

The scans are from Poly Haven Shrub 01 and Shrub 03 (CC0). Grain follows
the scan, dimensions, folds and the outline follow each local species.
Run as part of tools/trees.py, with SCANS pointing at the build cache.
"""
import math
import os
from functools import lru_cache

import cv2 as cv
import numpy as np
from PIL import Image

S=384
SPECIES=['maple','ash','birch','alder']
V=lambda *a:np.float32(a)

def unit(v):
    return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)

def smooth(p,n=14):
    """A closed curve through points, corners kept where a point is given twice."""
    p=np.float32(p);out=[]
    for i in range(len(p)-1):
        a,b=p[i],p[i+1];pa=p[max(i-1,0)];pb=p[min(i+2,len(p)-1)];ta=(b-pa)*.5 if not np.allclose(pa,a) else (b-a);tb=(pb-a)*.5 if not np.allclose(pb,b) else (b-a)
        t=np.linspace(0,1,n,endpoint=False)[:,None];out.append((2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*ta*.8+(-2*t**3+3*t**2)*b+(t**3-t**2)*tb*.8)
    return np.concatenate(out+[p[-1:]])
def serrate(c,depth,every,r):
    d=np.gradient(c,axis=0);n=np.stack([-d[:,1],d[:,0]],1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]
    q=np.linspace(0,s[-1],900);c=np.stack([np.interp(q,s,c[:,k]) for k in (0,1)],1);n=np.stack([np.interp(q,s,n[:,k]) for k in (0,1)],1);w=(q/every)%1
    return c+n*(depth*(w-.35)*(.7+.5*np.sin(q/every*2.1+r)))[:,None]
# Half outlines: x from the stalk to the tip, y to the side, one unit long.
HALF=dict(
 maple=[(.10,0),(.02,.10),(-.06,.22),(-.02,.34),(.08,.36),(.12,.46),(.20,.40),(.27,.33),(.30,.36),(.42,.52),(.50,.50),(.54,.56),(.66,.54),(.60,.40),(.56,.36),(.52,.22),(.52,.17),(.62,.20),(.68,.27),(.74,.20),(.82,.18),(.86,.10),(1.,0)],
 ash=[(0,0),(.08,.05),(.25,.145),(.45,.17),(.68,.13),(.88,.05),(1,0)],
 birch=[(0,0),(.03,.12),(.14,.30),(.28,.34),(.46,.27),(.70,.13),(.88,.045),(1,0)],
 alder=[(0,0),(.05,.10),(.2,.30),(.42,.41),(.66,.42),(.85,.32),(.95,.15),(.97,0)])
SAW=dict(maple=(.026,.075),ash=(.012,.05),birch=(.030,.055),alder=(.018,.045))
def leaf(kind,seed):
    """One leaf as a picture: S by S, stalk at the left, midrib in the middle."""
    r=np.random.default_rng(seed);h=smooth(HALF[kind]);a=serrate(h,*SAW[kind],seed);b=serrate(h*V(1,1),*SAW[kind],seed+3)*V(1,-1);o=np.concatenate([a,b[::-1]]);K=4;X=lambda p:((np.float32(p)*V(.82,.82)+V(.14,.5))*S*K).round().astype(np.int32)
    m=np.zeros((S*K//2*2,S*K),np.uint8);cv.fillPoly(m,[X(o)],255);m=cv.resize(m,(S,S),interpolation=cv.INTER_AREA)/255.
    v=np.zeros((S*2,S*2),np.float32)
    def line(p,w0,w1):
        p=(np.float32(p)*.82+V(.14,.5))*S*2
        for i in range(len(p)-1):cv.line(v,tuple(p[i].round().astype(int).tolist()),tuple(p[i+1].round().astype(int).tolist()),1.,max(1,int(round((w0+(w1-w0)*i/len(p))*S*2))),cv.LINE_AA)
    curve=lambda a,b,bend:[(1-t)*np.float32(a)+t*np.float32(b)+np.float32([-(b[1]-a[1]),b[0]-a[0]])*bend*4*t*(1-t) for t in np.linspace(0,1,12)]
    if kind=='maple':
        ribs=[((0,0),(.98,0),0)]+[((0,0),(.64,s*.52),s*.04) for s in (1,-1)]+[((0,0),(.12,s*.43),s*.03) for s in (1,-1)]
    else:ribs=[((0,0),(.97,0),.0)]
    for a_,b_,bend in ribs:
        c=curve(a_,b_,bend);line(c,.011,.003);L=np.linalg.norm(np.float32(b_));d=unit(np.float32(b_));n=np.float32([-d[1],d[0]]);k=7 if kind=='maple' else dict(ash=9,birch=7,alder=7)[kind]
        for i in range(k):
            u=(.12+.8*i/k) if kind!='maple' else .3+.62*i/k
            for s in (1,-1):
                l=(.30 if kind=='maple' else .46)*L*(1-u*.55);a2=c[int(u*11)];b2=a2+d*l*.72+n*s*l*.72;line(curve(a2,b2,s*.07),.0045,.0015)
    v=cv.resize(cv.GaussianBlur(v,(0,0),1.),(S,S),interpolation=cv.INTER_AREA);v=np.clip(v*1.3,0,1)
    net=cv.GaussianBlur(r.normal(0,1,(S,S)).astype('f4'),(0,0),5);net/=net.std();cell=np.exp(-np.abs(net)*5)*.35
    big=cv.GaussianBlur(r.normal(0,1,(S,S)).astype('f4'),(0,0),46);big/=big.std();edge=1-cv.GaussianBlur((m>.5).astype('f4'),(0,0),16)
    near=cv.GaussianBlur(v,(0,0),7);puff=np.clip(1-near*5,0,1)
    t=np.ones((S,S,3),'f4')*(.93+.06*big+.10*puff-.05*cell)[...,None];t*=1+v[...,None]*V(.26,.17,.20);t*=1+np.clip(edge*2-.7,0,1)[...,None]*V(.16,.02,-.1)
    spots=cv.GaussianBlur(r.normal(0,1,(S,S)).astype('f4'),(0,0),7);spots=np.clip(spots/spots.std()-2.7,0,1)[...,None];t=t*(1-.5*spots)+spots*.5*V(.95,.62,.45)
    stalk=np.zeros((S*2,S*2),np.uint8);cv.line(stalk,(0,S),(int(.18*S*2),S),255,int(.012*S*2),cv.LINE_AA);stalk=cv.resize(stalk,(S,S),interpolation=cv.INTER_AREA)/255.
    t=np.where((stalk*(1-m)>.3)[...,None],V(1.07,1.022,.76),t)
    m=np.maximum(m,stalk)
    out=np.dstack([np.clip(t*.72,0,1),m]);return np.ascontiguousarray((out*255+.5).astype('u1'))
# Two serrated, tapered leaves and two broader ones. These regions contain
# a single specimen apiece, including the stalk. Rotate their midribs into
# the same local frame as the mesh. Keep veins and damage in the colour.
CUTS=[(1,900,0,502,827),(1,412,839,557,808),(3,64,637,573,688),(3,979,1237,554,672)]

@lru_cache(maxsize=1)
def atlas(scans):
    rows=[]
    scans_in=[]
    for number,x,y,w,h in CUTS:
        root=os.path.join(scans,f'shrub_{number:02d}')
        rgb=np.asarray(Image.open(root+'_diff_2k.png').convert('RGB'))[y:y+h,x:x+w]
        a=cv.imread(root+'_alpha_2k.png',cv.IMREAD_GRAYSCALE)[y:y+h,x:x+w]
        _,mask,stats,_=cv.connectedComponentsWithStats((a>118).astype('u1'))
        a=a*(mask==np.argmax(stats[1:,4])+1)
        rgb=cv.resize(np.rot90(rgb,-1),(S,S),interpolation=cv.INTER_AREA).astype('f4')
        a=cv.resize(np.rot90(a,-1),(S,S),interpolation=cv.INTER_AREA)
        grain=rgb/np.mean(rgb[a>128],axis=0)
        # Keep the petiole rooted even with changes of leaf width.
        root=np.median(np.where(a[:,:12]>128)[0])
        tip=np.median(np.where(a[:,-9:]>128)[0])
        gy,gx=np.mgrid[0:S,0:S].astype('f4')
        gy=np.float32((gy-S*.5)*1.13+root+(tip-root)*gx/S)
        grain=cv.remap(grain,gx,gy,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
        a=cv.remap(a,gx,gy,cv.INTER_LINEAR)
        # Keep the scan's small-scale colour while normalising its cast.
        luminance=grain@V(.26,.64,.1)
        grain=grain*.53+luminance[...,None]*.47
        scans_in.append((grain,a))
    for j,kind in enumerate(SPECIES):
        row=[]
        for variant in range(4):
            q=leaf(kind,1304+100*j+variant)
            color=q[...,:3].astype('f4')
            grain,alpha=scans_in[(variant+2*(j==2))%4]
            if j<2:
                # The compound ash leaflet is much narrower than the scan.
                # Preserve the palmate veins of a sycamore, too.
                color*=1+.76*(grain-1)*(alpha/255.)[...,None]
            else:
                center=np.arange(S,dtype='f4')[:,None]/S-.5
                width=.659 if kind=='birch' else .837
                gy=np.broadcast_to(S*(.5+center/width),(S,S)).copy()
                gx=np.broadcast_to(np.linspace(0,S-1,S,dtype='f4'),(S,S)).copy()
                q[...,3]=cv.remap(alpha,gx,gy,cv.INTER_LINEAR)
                q[:,-2:,3]=0
                grain=cv.remap(grain,gx,gy,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
                color=grain*176.5*(.84+.16*color/184.)
                stalk=q[...,3].copy()
                cv.line(stalk,(0,S//2),(S//6,S//2),255,4)
                q[...,3]=stalk
            # Mip-safe local colour even round minute teeth and holes.
            live=(q[...,3]>100).astype('f4')
            for size in (2,7,23):
                blur=lambda im:cv.blur(im,(size*2+1,size*2+1))
                weight=blur(live)
                fill=(live==0)&(weight>.002)
                color[fill]=(blur(color*live[...,None])/np.maximum(.002,weight[...,None]))[fill]
                live[fill]=1
            color[live==0]=180
            q[...,:3]=np.clip(color,0,255).astype('u1')
            row.append(cv.resize(q,(256,256),interpolation=cv.INTER_AREA))
        rows.append(np.hstack(row))
    return np.ascontiguousarray(np.vstack(rows))

def blade(kind,r):
    """Fold and twist a leaf about its midrib. X is the petiole to tip."""
    half={'maple':.498,'ash':.17,'birch':.322,'alder':.397}[kind]
    x,y=np.meshgrid(np.array([0.,.212,.605,1.]),[-half,0.,half],indexing='ij')
    fold=r.uniform(.09,.47)
    curl=r.uniform(-.135,.24)
    twist=r.uniform(-.61,.61)
    bend=r.uniform(-.026,.046)
    z=fold*np.abs(y)+curl*x**2+twist*y*x+bend*np.sin(4.1*x)
    p=np.stack([x,z,y],-1)
    uv=np.stack([x,.5+y],-1)
    n=unit(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0)))
    # Winding and normals agree. Texture edges have a two-texel inset.
    idx=np.array([[i,i+1,i+3,i+1,i+4,i+3] for i in [0,1,3,4,6,7]]).reshape(-1,3)
    take=lambda a:a.reshape(-1,a.shape[-1])[idx].astype('f4')
    return take(p),take(uv)*.987+.0065,take(n)

def bough(name,parameters,tube,frame,join):
    """The same physical spray for close leaves, crossed cards and shadows."""
    L,n,hang,colour,seed=(parameters[k] for k in ('L','n','hang','colour','seed'))
    kind=name.rstrip('2')
    r=np.random.default_rng(seed)
    out=[]
    c=lambda s:V(L*s,L*(.097*s-.153*s*s-hang*.451*s*s),.052*L*(math.sin(4*s+seed)-math.sin(seed)))
    t=np.linspace(0,1,8)
    wood=V(.65,.598,.506) if kind!='birch' else V(.55,.447,.39)
    out.append(tube([c(s) for s in t],[.008*L*(1-s)+.0014 for s in t],wood,6))
    tips=[(c,V(1,0,0),L)]
    for i in range(n):
        s=.055+.934*(i+.58*r.random())/n
        length=L*(.443*(1-.55*s)+.05)*r.uniform(.74,1.27)*min(1,s*3.2)**.5
        a=math.radians(r.uniform(39,71))
        turn=i*2.39996+r.uniform(-.52,.52)
        d=unit(V(math.cos(a)*r.uniform(.61,1.19),math.cos(turn)*math.sin(a)*.8+.15-hang*.72,math.sin(turn)*math.sin(a)))
        def shoot(u,root=c(s),dir=d,l=length):
            return root+dir*l*u+V(0,-(.09+hang*.61)*l*u*u,0)
        t=np.linspace(0,1,4)
        out.append(tube([shoot(u) for u in t],[.003*L*(length/L)**.5*(1-u)+.0012 for u in t],wood,4))
        tips.append((shoot,d,length))
    spacing,length={'maple':(.062,.132),'ash':(.135,.076),'birch':(.018,.069),'alder':(.032,.096)}[kind]
    leaves=[]
    forms=[blade(kind,r) for _ in range(28)]
    def emit(root,go,up,k,tone):
        p,u,norm=forms[r.integers(len(forms))]
        F=frame(go,up)
        cell=V(r.integers(4),SPECIES.index(kind))
        leaves.append((p@F.T*k+root,(u+cell)/4,norm@F.T,np.tile(np.float32(colour)*tone/.69,(len(p),1))))
    for f,d,l in tips:
        m=max(2,int(l/spacing))
        for j in range(m+1):
            u=min(1.,.134+.866*(j+.35*r.random())/m)
            end=j==m
            turn=j*(math.pi/2 if kind in ('maple','ash') else 2.4)+r.uniform(-.52,.52)
            for side in ((1,-1) if kind in ('maple','ash') and not end else (1,)):
                across=unit(np.cross(d,V(0,1,0)))
                a=across*math.cos(turn)+np.cross(across,d)*math.sin(turn)*.6
                away=a*side if not end else V(0,0,0)
                go=unit(d*r.uniform(.35,.8)+away*r.uniform(.6,1.1)+V(0,-.13-hang*.32,0)+V(*r.normal(0,.162,3)))
                k=length*r.uniform(.74,1.18)*(1.09-.25*u)
                up=unit(V(0,1,0)+V(*r.normal(0,.43,3))+away*.25)
                tone=r.uniform(.802,1.157)*V(r.uniform(.905,1.119),1,r.uniform(.81,1.14))
                base=f(u)
                if kind!='ash':
                    emit(base,go,up,k,tone)
                    continue
                # Several pairs on a rachis ending in a single leaflet.
                q=k*3.17*r.uniform(.77,1.1)
                flop=r.uniform(.2,.62)
                stalk=lambda w:base+go*q*w+V(0,-flop*q*w*w*.5,0)
                out.append(tube([stalk(w) for w in (0,.5,1.)],[.0014,.001,.00055],V(.47,.601,.318),3))
                z=unit(np.cross(go,up))
                for w in (.285,.496,.732):
                    for e in (1,-1):
                        emit(stalk(w),unit(go*.61+z*e+V(0,r.uniform(-.35,.05),0)),unit(up+V(*r.normal(0,.212,3))),k*r.uniform(.84,1.12),tone)
                emit(stalk(1.),unit(go+V(0,-.18,0)),up,k*1.04,tone)
    out.append([np.concatenate(part).astype('f4') for part in zip(*leaves)]+[2])
    return join(out)
