"""New foliage for the broadleaf boughs in twigs.webp: leaves with their real
outline, veins, stalks and curl, in the same cells and boxes, so the trees in
trees.bin fit them as before. Usage: leaves.py [sheet only]"""
import sys,math,numpy as np,cv2 as cv
sys.argv=[sys.argv[0]]+(sys.argv[1:] or ['all'])
from PIL import Image
import trees as T
from trees import V,unit,frame,tube,join,Cam,LEAVES,BOUGHS,CELL,COLS,ABOVE,leafy,bleed
S=768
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
    fine=np.zeros_like(v);main=[]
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
    y=np.abs(np.linspace(-1,1,S))[:,None];near=cv.GaussianBlur(v,(0,0),7);puff=np.clip(1-near*5,0,1)
    t=np.ones((S,S,3),'f4')*(.93+.06*big+.10*puff-.05*cell)[...,None];t*=1+v[...,None]*V(.26,.17,.20);t*=1+np.clip(edge*2-.7,0,1)[...,None]*V(.16,.02,-.1)
    spots=cv.GaussianBlur(r.normal(0,1,(S,S)).astype('f4'),(0,0),7);spots=np.clip(spots/spots.std()-2.7,0,1)[...,None];t=t*(1-.5*spots)+spots*.5*V(.95,.62,.45)
    stalk=np.zeros((S*2,S*2),np.uint8);cv.line(stalk,(0,S),(int(.18*S*2),S),255,int(.012*S*2),cv.LINE_AA);stalk=cv.resize(stalk,(S,S),interpolation=cv.INTER_AREA)/255.
    if kind!='ash':t=np.where((stalk*(1-m)>.3)[...,None],V(1.25,.92,.8),t);m=np.maximum(m,stalk)
    out=np.dstack([np.clip(bleed(t,m)*.72,0,1),m]);return np.ascontiguousarray((out*255+.5).astype('u1'))
def blade(kind,r):
    """A leaf as a small curved sheet, one unit long, fitting its picture."""
    nx,ny=7,6;x=np.linspace(0,1,nx+1);y=np.linspace(-1,1,ny+1);fold=r.uniform(.05,.45);tip=r.uniform(-.1,.55);roll=r.uniform(-.5,.5);wave=r.uniform(.0,.07);ph=r.uniform(0,6)
    X,Y=np.meshgrid(x,y,indexing='ij');s=(X-.14)/.82;w=(Y*.5)/.82;half=.62 if kind!='ash' else .30;keep=np.abs(Y)
    z=fold*np.abs(w)*.9-tip*s**2*.45+roll*w*s*.5+wave*np.sin(s*9+ph+w*7)*np.abs(w)*4;P=np.stack([s,z,w],-1);U=np.stack([X,.5+Y*.5],-1);du=np.gradient(P,axis=0);dv=np.gradient(P,axis=1);N=unit(np.cross(dv,du));N=np.where(N[...,1:2]<0,-N,N)
    pq=[];uq=[];nq=[]
    for i in range(nx):
        for j in range(ny):
            for tri in (((0,0),(1,0),(1,1)),((0,0),(1,1),(0,1))):
                for a,b in tri:pq.append(P[i+a,j+b]);uq.append(U[i+a,j+b]);nq.append(N[i+a,j+b])
    f=lambda q,k:np.float32(q).reshape(-1,3,k);return f(pq,3),f(uq,2),f(nq,3)
def bough(name,lim,kind,L,size,n,hang,colour,seed):
    """The skeleton of trees.leafy with real leaves on it."""
    r=np.random.default_rng(seed);out=[];c=lambda s:V(L*s,L*(.1*s-.16*s*s-hang*.45*s**2),.05*L*math.sin(4*s+seed));t=np.linspace(0,1,12)
    wood=(.62,.56,.5) if kind!='birch' else (.5,.4,.36);out.append(tube([c(s) for s in t],[.0075*L*(1-s)+.0014 for s in t],wood,7));tips=[(c,V(1,0,0),L)]
    for i in range(n):
        s=.06+.92*(i+.6*r.random())/n;l=L*(.44*(1-.55*s)+.05)*r.uniform(.7,1.2)*(min(1,s*3.2)**.5);a=math.radians(r.uniform(38,68));f0=i*2.39996+r.uniform(-.5,.5)
        d=unit(V(math.cos(a)*r.uniform(.6,1.2),math.cos(f0)*math.sin(a)*.8+.12-hang*.8,math.sin(f0)*math.sin(a)));o=c(s);f=lambda u,o=o,d=d,l=l:o+d*l*u+V(0,-(.10+hang*.55)*l*u*u,0);tt=np.linspace(0,1,6)
        out.append(tube([f(u) for u in tt],[.0032*L*(l/L)**.5*(1-u)+.0009 for u in tt],np.float32(wood)*V(1.05,1.05,1.),5));tips.append((f,d,l))
    what='ash' if name=='ash' else kind if kind in ('maple','birch') else 'alder';step,big=dict(maple=(.094,.118),ash=(.105,.056),birch=(.0165,.056),alder=(.040,.076))[what]
    P=[];U=[];N=[];C=[];forms=[blade(what,r) for _ in range(24)];kinds=[leaf(what,seed*7+q) for q in range(2)]
    def put(o,go,up,k,tone):
        lp,lu,ln=forms[r.integers(24)];F=frame(go,up);P.append(lp@F.T*k+o);U.append(lu*V(.5,1)+V(.5*r.integers(2),0));N.append(ln@F.T);C.append(np.tile(np.float32(colour)*tone/.72,(len(lp),1)))
    for f,d,l in tips:
        m=max(2,int(l/step))
        for j in range(m+1):
            u=min(1,.16+.84*(j+.35*r.random())/m);end=j==m;turn=j*(math.pi/2 if what in('maple','ash') else 2.4)+r.uniform(-.5,.5)
            for side in ((1,-1) if what in ('maple','ash') and not end else (1,)):
                a=V(0,1,0);z=unit(np.cross(d,a));y=np.cross(z,d);out_=(z*math.cos(turn)*side+y*math.sin(turn)*side*.6) if not end else V(0,0,0)
                go=unit(d*r.uniform(.35,.8)+out_*r.uniform(.6,1.1)+V(0,-.16-hang*.35,0)+r.normal(0,.16,3).astype('f4'));k=big*r.uniform(.68,1.18)*(1.06-.28*u);up=unit(V(0,1,0)+V(*r.normal(0,.42,3))+out_*.25);tone=r.uniform(.80,1.16)*V(r.uniform(.93,1.12),1,r.uniform(.84,1.1));base=f(u)
                if what=='ash':
                    # Leaflets in pairs along a stalk, one at its end.
                    q=k*3.6*r.uniform(.8,1.1);droop=r.uniform(.2,.6);g=lambda w:base+go*q*w+V(0,-droop*q*w*w*.5,0);out.append(tube([g(w) for w in (0,.35,.7,1.)],[.0011,.0009,.0008,.0005],V(.42,.52,.3)*1.1,3));zz=unit(np.cross(go,up))
                    for w in (.3,.47,.64,.81):
                        for e in (1,-1):put(g(w),unit(go*.62+zz*e+V(0,r.uniform(-.35,.05),0)),unit(up+r.normal(0,.2,3).astype('f4')),k*r.uniform(.85,1.1),tone)
                    put(g(1.),unit(go+V(0,-.2,0)),up,k*1.05,tone)
                else:put(base,go,up,k/.82,tone)
    # Whatever would be cut by the edge of the picture stays out of it.
    ok=[i for i,p in enumerate(P) if (p.reshape(-1,3).min(0)>lim[0]).all() and (p.reshape(-1,3).max(0)<lim[1]).all()];P,U,N,C=([q[i] for i in ok] for q in (P,U,N,C))
    out=[q for q in out if (q[0].reshape(-1,3).max(0)[[0,2]]<lim[1][[0,2]]).all() or len(q[0])>60]
    P,U,N,C=map(np.concatenate,(P,U,N,C));out.append([P.astype('f4'),U.astype('f4'),N.astype('f4'),C.astype('f4'),2]);return join(out),np.ascontiguousarray(np.concatenate(kinds,1))
def box(q):
    all_=np.concatenate([x[0].reshape(-1,3) for x in q]);lo,hi=np.percentile(all_,.15,0),np.percentile(all_,99.85,0);pad=.02*(hi-lo);lo=lo-pad;hi=hi+pad;lo[0]=min(lo[0],-.02);return lo,hi,max(-lo[2],hi[2])
def render(i):
    name,o=LEAVES[i];lo,hi,z=box(leafy(**o));q,pic=bough(name,(V(lo[0]-.01,lo[1],-z),V(hi[0],hi[1],z)),**o);bark=np.full((4,4,4),255,np.uint8);TX=[bark,bark,pic];out=[]
    for r,u,y0,y1,h in (([1,0,0],[0,0,-1],-z,z,ABOVE),([1,0,0],[0,1,0],lo[1],hi[1],CELL-ABOVE)):
        c=Cam(r,u,lo[0],hi[0],y0,y1,CELL,h,4)
        for x in q:
            tint=x[3]*(V(.40,.36,.32) if x[4]==1 and x[3].mean()>.40 else 1);c.draw(x[0],x[1],x[2],tint,TX[x[4]])
        out.append(c.out())
    return i,out
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    A=np.asarray(Image.open('public/art/twigs.webp').convert('RGBA')).astype('f4')/255;N=np.asarray(Image.open('public/art/twigsN.webp').convert('RGB')).astype('f4')/255;A,N=A.copy(),N.copy();old=[]
    with ProcessPoolExecutor(3) as p:res=list(p.map(render,range(len(LEAVES))))
    for i,out in res:
        k=len(BOUGHS)+i;x,y=(k%COLS)*CELL,(k//COLS)*CELL
        for j,(y0,h) in enumerate(((0,ABOVE),(ABOVE,CELL-ABOVE))):
            rgb,a,nor,dep,lay=out[j];s=np.s_[y+y0:y+y0+h,x:x+CELL];b=A[s];was=[(b[...,:3]*b[...,3:]).sum((0,1))/b[...,3].sum(),b[...,3].mean()]
            g=lambda q:cv.GaussianBlur(q,(0,0),9);mean=g(dep*a)/np.maximum(g(a),.02);cave=np.clip((dep-mean)/.05,-1,1)*np.minimum(a*2,1);rgb=rgb*(1+cave*np.where(cave<0,.50,.20))[...,None]
            c=bleed(rgb,a)*1.8;now=(c*a[...,None]).sum((0,1))/a.sum();c*=(was[0]/now)*V(1.02,1.,.98);nn=bleed(nor*.5+.5,a);thin=np.exp(-.38*np.maximum(lay/np.maximum(a,.05)-1,0))
            print(LEAVES[i][0],j,'cover',was[1].round(3),'->',a.mean().round(3),'colour',was[0].round(2),(now).round(2));A[s]=np.dstack([np.clip(c,0,1),np.clip(a*1.15,0,1)]);N[s]=np.dstack([nn[...,:2],bleed(thin[...,None].repeat(3,2),a)[...,0]])
    u=lambda a:(np.clip(a,0,1)*255+.5).astype('u1');A,N=u(A),u(N);bg=Image.new('RGB',(3072,3072),(120,140,170));im=Image.fromarray(A);bg.paste(im,mask=im.split()[3]);bg.crop((0,1536,3072,3072)).save('.tmp/d/leaves.jpg',quality=92)
    if 'sheet' not in sys.argv:im.save('public/art/twigs.webp',quality=86,method=6,alpha_quality=90);Image.fromarray(N).save('public/art/twigsN.webp',quality=82,method=6)
