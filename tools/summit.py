"""The end of the road. The survey has a point every eight metres there, which
is a wall of wedges next to a parked car. Splits the triangles around it down
to a metre, lays a curved surface through the survey points, breaks it into
ledges, and levels a place to turn. The snow round the car park on the
pass gets the same. Old points stay in the file, so mids.bin and levels.bin
keep working. Reads raw/summit/land0.bin, the state before."""
import struct,json,numpy as np
from pathlib import Path
from shutil import copyfile
from scipy.interpolate import CloughTocher2DInterpolator as Smooth,LinearNDInterpolator as Flat
from scipy.spatial import cKDTree
src=Path('raw/summit/land0.bin');src.parent.mkdir(parents=True,exist_ok=True)
if not src.exists():copyfile('public/data/land0.bin',src)
buf=src.read_bytes()
END=np.array([4456.067,-322.885]);Y=2205.759;H=-1.57979;GRADE=-.0778;F=np.array([np.cos(H),np.sin(H)]);R=np.array([-F[1],F[0]])
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
def noise(p,cell,seed):
    q=p/cell+1000;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);h=lambda a,b:np.modf(np.abs(np.sin(a*127.1+b*311.7+seed*74.7)*43758.5453))[0]
    a,b=i[:,0],i[:,1];return (h(a,b)*(1-f[:,0])+h(a+1,b)*f[:,0])*(1-f[:,1])+(h(a,b+1)*(1-f[:,0])+h(a+1,b+1)*f[:,0])*f[:,1]-.5
TYPE=np.dtype([('p','<u2',3),('n','u1',2),('c','u1',2)])
def tiles():
    at=0;out=[]
    while at<len(buf):
        n,t,size,x,y,z,step=struct.unpack_from('<IIIffff',buf,at);v=np.frombuffer(buf,TYPE,n,at+28);out.append([v['p']*step+np.array([x,y,z]),v,np.frombuffer(buf,'<u2',t*3,at+28+10*n).reshape(-1,3).astype(int),(size,x,y,z,step)]);at+=28+10*n+6*t
    return out
LAND=tiles()
# The first of the two bytes says how closed the snow is: 255 as the weather
# has it, 0 a drift without a gap.
for q in LAND:q[1]=q[1].copy();q[1]['c'][:,0]=255
def through(centre,reach):
    """The survey near a place, once as a curved and once as a flat surface."""
    p=np.unique(np.concatenate([q[0][centre(q[0][:,::2])<reach] for q in LAND if q[3][0]==256]),axis=0);_,k=np.unique(p[:,::2],axis=0,return_index=True);p=p[k];return Smooth(p[:,::2],p[:,1]),Flat(p[:,::2],p[:,1])
def local(p):d=p-END;return d@F,d@R
# Boulders with real height, half drowned: x, z and radius. Snow drifts up on
# their windward side and trails away behind them.
dice=np.random.default_rng(77)
ROCKS=[(*(END+F*a+R*b),c) for a,b,c in [(4.5,-6.9,1.5),(7.6,-7.8,2.3),(9.4,-5.9,.8),(12.6,-7.4,1.7),(15.6,-5.4,1.1),(17.8,-2.2,2.1),(19.6,1.2,1.2),(16.9,4.1,.75),(14.,7.6,1.3),(3.,-6.2,.7),(11.,-6.1,.55),(18.6,-5.9,2.6),(8.5,8.,.9)]]
def drift(p,rocks,deep):
    y=np.zeros(len(p))
    for x,z,q in rocks:
        d=p-np.array([x,z]);u=d@[.8,.6];v=d@[-.6,.8];u=np.where(u>0,u*.5,u);y=np.maximum(y,deep*q*np.exp(-(u*u+v*v)/(1.5*q)**2))
    return y
def blocks(p,cell,seed):
    # Steps of a broken face: every block has its own height and tilt.
    q=p/cell;i0=np.floor(q);best=np.full(len(p),9e9);out=np.zeros(len(p));h=lambda a,b,k:np.modf(np.abs(np.sin(a*127.1+b*311.7+(seed+k)*74.7)*43758.5453))[0]
    for a in (-1,0,1):
        for b in (-1,0,1):
            i=i0+[a,b];c=i+np.stack([h(i[:,0],i[:,1],1),h(i[:,0],i[:,1],2)],1);e=q-c;d=(e*e).sum(1);t=h(i[:,0],i[:,1],3)-.5+.7*e[:,0]*(h(i[:,0],i[:,1],4)-.5)+.7*e[:,1]*(h(i[:,0],i[:,1],5)-.5);k=d<best;out=np.where(k,t,out);best=np.where(k,d,best)
    return out
REACH=62.
from_end=lambda p:np.hypot(*(p-END).T)
curved,flat=through(from_end,REACH+45)
def pad(s,l):
    """Metres outside the place to turn, negative on it."""
    return np.hypot(np.maximum(0,np.maximum(s-11,-6-s)),np.maximum(0,np.maximum(l-3.2,-1.6-l)))-3.4
def height(p):
    s,l=local(p);far=np.hypot(s,l);y=np.where(np.isnan(curved(p)),flat(p),curved(p));y0=flat(p);k=ss(REACH,REACH-22,far);y=y0+(y-y0)*k
    # Beside the road the ground stays where wheels and rock walls expect it.
    free=np.where(s<0,ss(5.5,9.5,np.abs(l)),1)
    q=np.stack([s+.35*y,l],1);r=1.5*noise(p,9,1)+.8*noise(p,4.1,2)+.42*noise(p,1.9,3)+.22*noise(p,.95,4)
    # Beds of gneiss: steps on the steep side.
    bed=(y+.5*r+.22*s)/1.7;led=(np.floor(bed)+ss(.55,1.,bed-np.floor(bed)))*1.7-.5*r-.22*s-y;up=ss(-4,-9,l)
    y=y+k*free*(r*(.35+.65*up)+.8*up*led*ss(-.3,.25,noise(p,17,6)+.15))
    d=pad(s,l);w=np.where(s<0,ss(-1.,0,s),1)
    # The shoulder of rock that takes over from the blasted wall.
    y=y+w*1.2*np.exp(-((s-1)/4)**2-((l+7.6)/2.4)**2)*(1+.8*noise(p,2.2,8))
    face=ss(-5.2,-7.2,l)*ss(-26,-17,l)*np.where(s<0,ss(9.5,12,np.abs(l)),1)*k*ss(40,24,np.abs(s-4))
    gx=[np.nan_to_num(curved(p+np.array(o))-curved(p-np.array(o)))/2 for o in ((1.,0),(0,1.))];face=face*ss(.6,1.05,np.hypot(*gx))
    y=y+face*(4.2*blocks(np.stack([s,l*.8],1),2.9,3)+1.6*blocks(np.stack([s,l],1),1.5,9))
    # Behind it the slope was wedges as steep as a roof. A field of old snow
    # lies there now, at the angle at which snow stays.
    field=Y+GRADE*np.clip(s,0,12)*.8+.2+.74*np.maximum(0,d-1.2)-.012*np.maximum(0,d-6)**2*(d<30)+.7*noise(p,8,31)+.22*noise(p,3.1,32);low=w*ss(-.6,3.6,s+.12*np.minimum(0,l+5))*ss(1.5,-3.,l)*ss(34,24,from_end(p))
    y=y-low*.5*(y-field+np.sqrt((y-field)**2+.5))
    plane=Y-.1+GRADE*np.minimum(s,12)*.8+.05*noise(p,1.3,7)
    y=y+(plane-y)*w*ss(3.2,.2,d)
    # What the plough left when it turned here.
    y=y+w*(1.75+1.3*noise(p,2.7,9)+.5*noise(p,.9,10))*np.exp(-(np.abs(d-2.5)/1.35)**2.4)*ss(3.,8.5,s+.8*np.maximum(0,l-2))
    y=y+w*ss(.4,2.,d)*drift(p,ROCKS,.42)
    return y
def edge_end(p,edge):
    # How far the asphalt or the place to turn is: gravel, then soil, then turf.
    s,l=local(p);return np.where(s>-1,np.minimum(edge,np.maximum(.35,pad(s,l)+.9)),edge)
def still_end(p):s,l=local(p);return (s<0)&(np.abs(l)<9.5)
# The car park: metres from the middle of the road.
LOT=np.array(json.loads(Path('raw/summit/lot.json').read_text()));lot=cKDTree(LOT[LOT[:,5]==0][:,[1,3]]);from_lot=lambda p:lot.query(p)[0]
curvedL,flatL=through(from_lot,105)
def soft(p):
    # Mean of the curved survey over some metres: no fold is left standing.
    out=0;n=0
    for a in range(12):
        for q in (1.7,3.6):
            v=curvedL(p+q*np.array([np.cos(a*.5236),np.sin(a*.5236)]));bad=np.isnan(v);v=np.where(bad,flatL(p),v);out=out+v;n+=1
    return out/n
# Rocks stand in the bank and on the snowfield, never near a wall of the house.
LROCKS=[]
def height_lot(p):
    d=from_lot(p);a,b=soft(p),flatL(p);a=np.where(np.isnan(a),b,a);k=ss(10.5,13.,d)*ss(58,42,d)
    # Snow drifts lie in long waves across the wind.
    q=np.stack([p@[.8,.6],p@[-.6,.8]*2.2],1)
    return b+(a-b)*k+k*ss(15,24,d)*(.6*noise(q,11,21)+.2*noise(q,4.9,22))+k*drift(p,LROCKS,.4)
def deep_end(p,ny):
    # One closed cover of snow wherever it is not steep, or the ground sticks out.
    s,l=local(p);return np.maximum(ss(.55,.68,ny)*ss(-7.6,-9.5,l),ss(.2,.36,ny)*ss(.9,1.7,pad(s,l))*ss(1.5,4,s))*ss(46,34,from_end(p))
def deep_lot(p,ny):
    d,i=lot.query(p);o=LOT[LOT[:,5]==0][i];house=(p[:,1]-o[:,3])*np.cos(o[:,4])-(p[:,0]-o[:,1])*np.sin(o[:,4])>0
    return np.where(house,ss(10.2,11.2,d),ss(17,20,d))*ss(54,44,d)*(o[:,0]<16078)*(o[:,0]>15900)
PLACES=[dict(d=from_end,reach=REACH,target=lambda d:.72+np.maximum(0,d-19)*.085,mesh=True,h=height,deep=deep_end,edge=edge_end,still=still_end),
 dict(d=from_lot,reach=58.,target=lambda d:np.where(d<10.3,99,1.5+np.maximum(0,d-34)*.12),h=height_lot,deep=deep_lot,edge=lambda p,e:e,still=lambda p:from_lot(p)<10.6)]
def refine(P,v,tri,o):
    n=len(P);xz=[tuple(a) for a in P[:,::2]];col=[c for c in v['c'].astype(float)]
    for turn in range(5):
        pts=np.array(xz);e=np.stack([np.sort(tri[:,[0,1]],1),np.sort(tri[:,[1,2]],1),np.sort(tri[:,[2,0]],1)],1);u,inv=np.unique(e.reshape(-1,2),axis=0,return_inverse=True);inv=inv.reshape(-1,3)
        A,B=pts[u[:,0]],pts[u[:,1]];M=(A+B)/2;D=o['d'](M);cut=(np.hypot(*(A-B).T)>o['target'](D)*1.35)&(D<o['reach']-4)
        if not cut.any():break
        mid=np.full(len(u),-1);k=np.flatnonzero(cut);mid[k]=np.arange(len(k))+len(xz)
        for q in k:xz.append(tuple(M[q]));col.append((col[u[q,0]]+col[u[q,1]])/2)
        out=[]
        for f,m in zip(tri,mid[inv]):
            c=(m>=0).sum()
            if c==0:out.append(f);continue
            if c==3:out+=[(f[0],m[0],m[2]),(m[0],f[1],m[1]),(m[2],m[1],f[2]),(m[0],m[1],m[2])];continue
            while not(m[0]>=0 and (c==1 or m[1]>=0)):f=np.roll(f,-1);m=np.roll(m,-1)
            if c==1:out+=[(f[0],m[0],f[2]),(m[0],f[1],f[2])]
            else:out+=[(m[0],f[1],m[1]),(f[0],m[0],m[1]),(f[0],m[1],f[2])]
        tri=np.array(out)
    xz=np.array(xz);col=np.array(col);N=len(xz);y=np.r_[P[:,1],np.zeros(N-n)];w=o['d'](xz)<o['reach'];fix=np.arange(N)<n;q=xz[w];height=o['h'];y[w]=height(q)
    # Points the road hangs on do not move.
    keep=fix&(o['still'](xz)|~w);y[keep]=P[keep[:n],1]
    g=1. if not o.get('mesh') else .4;hx=height(q+[g,0])-height(q-[g,0]);hz=height(q+[0,g])-height(q-[0,g]);nn=np.stack([-hx,np.full(len(q),2*g),-hz],1);nn/=np.linalg.norm(nn,axis=1)[:,None]
    if o.get('mesh'):
        a=np.stack([xz[:,0],y,xz[:,1]],1);f=np.cross(a[tri[:,1]]-a[tri[:,0]],a[tri[:,2]]-a[tri[:,0]]);f*=np.sign(f[:,1:2]);m=np.zeros((N,3))
        for c in range(3):np.add.at(m,tri[:,c],f)
        m/=np.linalg.norm(m,axis=1)[:,None].clip(1e-9);nn=m[w]
    nb=np.r_[v['n'],np.zeros((N-n,2),'u1')].astype(float);k=ss(o['reach'],o['reach']-18,o['d'](q))[:,None];nb[w]=np.where(fix[w][:,None],nb[w]+(127+127*nn[:,::2]-nb[w])*k,127+127*nn[:,::2]);nb[keep]=v['n'][keep[:n]]
    e=col[w,1]/255*18.2143-1.143;col[w,1]=np.where(fix[w]&keep[w],col[w,1],np.clip((o['edge'](q,e)+1.143)/18.2143*255,0,255))
    col[w,0]=np.minimum(col[w,0],255*(1-o['deep'](q,nn[:,1])))
    return xz,y,nb,col,tri
def dig():
    # A seat for every rock on the snow: where the bank is not too steep.
    got=[]
    for _ in range(900):
        i=dice.integers(4,len(LOT)-14);h=LOT[i,4];a=dice.uniform(14.5,30)*dice.choice([-1,1]);x=LOT[i,1]-np.sin(h)*a;z=LOT[i,3]+np.cos(h)*a;q=dice.choice([.5,.6,.8,1.,1.4,1.9],p=[.25,.25,.2,.15,.1,.05])
        if from_lot(np.array([[x,z]]))[0]<13.5+q or any(np.hypot(x-c[0],z-c[1])<2.2*(q+c[2])+2.5*dice.random() for c in got):continue
        if any(np.hypot(x-c[0],z-c[1])<q+c[2]+3 for c in WALLS):continue
        got.append((x,z,q))
        if len(got)==34:break
    return got
WALLS=[(b[0],b[2],.5*np.hypot(b[3],b[4])+1) for b in json.loads(Path('public/data/chalets.json').read_text()) if b[9]>15900]
LROCKS+=dig()
out=[]
for P,v,tri,(size,ox,oy,oz,step) in LAND:
    for o in PLACES:
        if size!=256 or o['d'](P[:,::2]).min()>o['reach']-4:continue
        n,t=len(P),len(tri);xz,y,nb,col,tri=refine(P,v,tri,o);N=len(xz);assert N<65536
        v=np.zeros(N,TYPE);v['p'][:,0]=np.rint((xz[:,0]-ox)/step);v['p'][:,1]=np.clip(np.rint((y-oy)/step),0,65535);v['p'][:,2]=np.rint((xz[:,1]-oz)/step);v['n']=np.clip(np.rint(nb),0,254);v['c']=np.rint(col);P=v['p']*step+np.array([ox,oy,oz])
        print('corners',n,'->',N,'triangles',t,'->',len(tri))
    out.append(struct.pack('<IIIffff',len(v),len(tri),size,ox,oy,oz,step)+v.tobytes()+tri.astype('<u2').tobytes())
Path('public/data/land0.bin').write_bytes(b''.join(out))
# The rocks themselves, added to boulders.bin from raw/summit.
add=b''
for rocks,h,sink in ((ROCKS,height,.18),(LROCKS,height_lot,.2)):
    a=np.array(rocks);y=h(a[:,:2])-sink*a[:,2];o=np.floor(np.array([a[:,0].min(),y.min(),a[:,1].min()]));groups_=np.floor((a[:,0]-o[0])/100).astype(int)
    for g in np.unique(groups_):
        b=a[groups_==g];yb=y[groups_==g];o=np.floor(np.array([b[:,0].min(),yb.min(),b[:,1].min()]));q=np.empty((len(b),4),'<u2');q[:,0]=np.rint((b[:,0]-o[0])*256);q[:,1]=np.rint((yb-o[1])*256);q[:,2]=np.rint((b[:,1]-o[2])*256);q[:,3]=np.rint(b[:,2]*51)+256*dice.integers(0,256,len(b));add+=struct.pack('<Ifff',len(b),*o)+q.tobytes()
Path('public/data/boulders.bin').write_bytes(Path('raw/summit/boulders.bin').read_bytes()+add)
