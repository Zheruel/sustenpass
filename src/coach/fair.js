// The calmest surface through a given border: a thin plate, as a panel beater
// would leave it. grid[j][i] holds points. Border points stay. ghost(j,k)
// gives points k=1,2 beyond the last column, so the plate leaves the
// neighbouring panel without a break.
export function fair(grid,ghost,rounds=900){
 const V=grid.length,U=grid[0].length,out=grid.map(r=>r.map(p=>[...p]))
 for(let c=0;c<3;c++){
  const w=U+2,h=V,f=new Float64Array(w*h),open=new Uint8Array(w*h)
  for(let j=0;j<V;j++){
   for(let i=0;i<U;i++){f[j*w+i]=grid[j][i][c];open[j*w+i]=i>0&&i<U-1&&j>0&&j<V-1?1:0}
   for(let k=0;k<2;k++)f[j*w+U+k]=ghost(j,k+1)[c]
  }
  // Conjugate gradients on the squared Laplacian.
  const lap=(x,y)=>{y.fill(0);for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){const a=j*w+i;y[a]=4*x[a]-x[a-1]-x[a+1]-x[a-w]-x[a+w]}}
  const back=(x,y)=>{y.fill(0);for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){const a=j*w+i,t=x[a];y[a]+=4*t;y[a-1]-=t;y[a+1]-=t;y[a-w]-=t;y[a+w]-=t}for(let a=0;a<w*h;a++)if(!open[a])y[a]=0}
  const t=new Float64Array(w*h),r=new Float64Array(w*h),A=new Float64Array(w*h)
  lap(f,t);back(t,r);for(let a=0;a<w*h;a++)r[a]=-r[a]
  const p=r.slice();let rr=0;for(const x of r)rr+=x*x
  const start=rr
  for(let n=0;n<rounds&&rr>start*1e-14;n++){
   lap(p,t);back(t,A);let q=0;for(let a=0;a<w*h;a++)q+=p[a]*A[a]
   const s=rr/q;let next=0
   for(let a=0;a<w*h;a++){f[a]+=s*p[a];r[a]-=s*A[a];next+=r[a]*r[a]}
   const b=next/rr;rr=next;for(let a=0;a<w*h;a++)p[a]=r[a]+b*p[a]
  }
  for(let j=0;j<V;j++)for(let i=0;i<U;i++)out[j][i][c]=f[j*w+i]
 }
 return out
}
