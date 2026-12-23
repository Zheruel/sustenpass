"""Reads the scanned Poly Haven plants (CC0) and cuts the firs into their boughs.
Source folder in SCANS, result in raw/trees_*.npz: tools/scans.py <name> <a|b|c>"""
import json,sys,os,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as cc
from scipy.spatial import cKDTree
def load(d,n):
    g=json.load(open(f'{d}/{n}/{n}.gltf'));b=open(f'{d}/{n}/{g["buffers"][0]["uri"]}','rb').read()
    T={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'};C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];t=np.dtype(T[a['componentType']]);c=C[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride',0)
        if s and s!=t.itemsize*c:return np.stack([np.frombuffer(b,t,c,o+k*s) for k in range(a['count'])])
        return np.frombuffer(b,t,a['count']*c,o).reshape(-1,c)
    out=[]
    for nd in g['nodes']:
        if 'mesh' not in nd:continue
        for p in g['meshes'][nd['mesh']]['primitives']:
            A=p['attributes'];m=g['materials'][p['material']]
            out.append(dict(node=nd['name'],mat=m['name'],pos=acc(A['POSITION'])+np.array(nd.get('translation',[0,0,0])),nor=acc(A['NORMAL']),uv=acc(A[next((k for k in A if k.startswith('TEXCOORD')),'POSITION')])[:,:2],idx=acc(p['indices']).reshape(-1,3)))
    return out
M=os.environ.get("SCANS","../../../../../Documents/kratos bench/alps/a/raw/ph/")+"mod"
def comps(m):
    q=np.round(m['pos']*2e4).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True);i=inv.ravel()[m['idx']]
    n=inv.max()+1;g=coo_matrix((np.ones(len(i)*2),(np.r_[i[:,0],i[:,1]],np.r_[i[:,1],i[:,2]])),(n,n));k,l=cc(g,directed=False);return k,l[i[:,0]]
def flat(m,sel=slice(None)):
    i=m['idx'][sel];return m['pos'][i].astype('f4'),m['uv'][i].astype('f4'),m['nor'][i].astype('f4')
name,tag=sys.argv[1:3]
ms={m['mat'].split(name+'_')[1]:m for m in load(M,name) if m['node'].endswith(tag+'_LOD0')}
sap='sapling' in name
branch=ms['branches' if sap else 'bark'];twig=ms['twigs' if sap else 'twig'];dead=ms['branches_dead' if sap else 'dead_branches']
if sap:
    k,l=comps(branch);t=np.argmax(np.bincount(l));trunk=flat(branch,l==t);keep=l!=t;branch=dict(branch,idx=branch['idx'][keep])
else:trunk=flat(ms['trunk_'+tag])
# The stem, by height.
T=trunk[0].reshape(-1,3);H=T[:,1].max();hs=np.arange(0,H+.3,.3);ax=np.array([T[np.abs(T[:,1]-h)<.35].mean(0)[[0,2]] if (np.abs(T[:,1]-h)<.35).any() else [np.nan]*2 for h in hs])
for c in (0,1):b=np.isnan(ax[:,c]);ax[b,c]=np.interp(hs[b],hs[~b],ax[~b,c])
foot=ax[0].copy();axis=lambda y:np.stack([np.interp(y,hs,ax[:,0]),np.interp(y,hs,ax[:,1])],-1)
k,l=comps(branch);l=np.unique(l,return_inverse=True)[1];k=l.max()+1;cp=branch['pos'][branch['idx']].mean(1)
info=[]
for c in range(k):
    q=cp[l==c];r=np.linalg.norm(q[:,[0,2]]-axis(q[:,1]),axis=1);a,b=np.argmin(r),np.argmax(r);far=np.argmax(np.linalg.norm(q-q[a],axis=1));info.append((r[a],np.linalg.norm(q[far]-q[a]),q[a],q[far]))
first=np.array([i for i,o in enumerate(info) if o[0]<.24 and o[1]>.25]);print(tag,'branches',k,'first order',len(first),'len',np.percentile([info[i][1] for i in first],[0,25,50,75,100]).round(2))
# Everything belongs to the nearest first-order branch; side branches by where they start.
pts=np.concatenate([cp[l==c] for c in first]);own=np.concatenate([np.full((l==c).sum(),n) for n,c in enumerate(first)]);tree=cKDTree(pts)
rest=np.setdiff1d(np.arange(k),first);of=np.full(k,-1);of[first]=np.arange(len(first))
for c in rest:
    q=cp[l==c];d,j=tree.query(q);of[c]=own[j[np.argmin(d)]]
all_=cKDTree(cp);t=twig['pos'][twig['idx']].mean(1);kk,tl=comps(twig)
# whole twigs stay together
cen=np.stack([np.bincount(tl,t[:,j])/np.bincount(tl) for j in range(3)],1);d,j=all_.query(cen,workers=6);town=of[l[j]][tl]
top=d[tl]>.55
P,U,N=flat(twig);bp,bu,bn=flat(branch);dp,du,dn=flat(dead)
for a in (P,bp,dp,trunk[0]):a[...,0]-=foot[0];a[...,2]-=foot[1]
np.savez(f'raw/trees_{name}_{tag}.npz',P=P,U=U,N=N,own=np.where(top,-1,town).astype('i4'),bp=bp,bu=bu,bn=bn,bown=of[l].astype('i4'),dp=dp,du=du,dn=dn,tp=trunk[0],tu=trunk[1],tn=trunk[2],hs=hs,ax=ax-foot,n=len(first))
print('twig tris',len(P),'unowned',int(top.sum()),'per bough',np.percentile(np.bincount(town[~top]),[0,25,50,75,100]).astype(int))
