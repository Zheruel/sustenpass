// Offline rasterizer for scanned and grown plants: every needle and leaf as it
// is, seen from one side. Used by tools/trees.py.
#include <cstdint>
#include <cmath>
#include <algorithm>
#include <vector>
using std::min;using std::max;
extern "C" {
// xyz: per corner, x and y in pixels, z towards the viewer. nor: per corner, in
// picture space. tint: per triangle. out: rgb, normal, depth, layers.
void raster(long n,const float*xyz,const float*uv,const float*nor,const float*tint,const uint8_t*tex,int tw,int th,int w,int h,float*rgb,float*normal,float*depth,float*layers){
 for(long i=0;i<n;i++){
  const float*p=xyz+i*9,*t=uv+i*6,*m=nor+i*9,*c=tint+i*3;
  int xa=max(0,(int)std::ceil(min(p[0],min(p[3],p[6]))-.5f)),xb=min(w-1,(int)std::floor(max(p[0],max(p[3],p[6]))-.5f));
  int ya=max(0,(int)std::ceil(min(p[1],min(p[4],p[7]))-.5f)),yb=min(h-1,(int)std::floor(max(p[1],max(p[4],p[7]))-.5f));
  if(xb<xa||yb<ya)continue;
  float den=(p[4]-p[7])*(p[0]-p[6])+(p[6]-p[3])*(p[1]-p[7]);if(std::fabs(den)<1e-9f)continue;den=1.f/den;
  for(int y=ya;y<=yb;y++)for(int x=xa;x<=xb;x++){
   float dx=x+.5f-p[6],dy=y+.5f-p[7],A=((p[4]-p[7])*dx+(p[6]-p[3])*dy)*den,B=((p[7]-p[1])*dx+(p[0]-p[6])*dy)*den,C=1.f-A-B;
   if(min(A,min(B,C))<-1e-5f)continue;
   float u=t[0]*A+t[2]*B+t[4]*C,v=t[1]*A+t[3]*B+t[5]*C;u-=std::floor(u);v-=std::floor(v);
   const uint8_t*s=tex+4*(min(int(u*tw),tw-1)+(long)tw*min(int(v*th),th-1));
   if(s[3]<110)continue;
   long k=(long)y*w+x;layers[k]+=1.f;
   float z=p[2]*A+p[5]*B+p[8]*C;if(z<=depth[k])continue;depth[k]=z;
   float a=m[0]*A+m[3]*B+m[6]*C,b=m[1]*A+m[4]*B+m[7]*C,d=m[2]*A+m[5]*B+m[8]*C,l=std::sqrt(a*a+b*b+d*d)+1e-9f;if(d<0)l=-l;
   normal[k*3]=a/l;normal[k*3+1]=b/l;normal[k*3+2]=d/l;
   for(int j=0;j<3;j++)rgb[k*3+j]=s[j]/255.f*c[j];
  }
 }
}
// How much of the sky a point in the crown sees, for each direction: light
// falls off through the foliage on its way. field: area of leaves per cell.
void see(long n,const float*pts,int nd,const float*dirs,const float*field,int X,int Y,int Z,const float*low,float cell,float dense,float*out){
 #pragma omp parallel for
 for(long i=0;i<n;i++)for(int d=0;d<nd;d++){
  float p[3],s=0;for(int j=0;j<3;j++)p[j]=(pts[i*3+j]-low[j])/cell+dirs[d*3+j]*.9f;
  for(int k=0;k<220;k++){
   int x=(int)std::floor(p[0]),y=(int)std::floor(p[1]),z=(int)std::floor(p[2]);
   if(x<0||y<0||z<0||x>=X||y>=Y||z>=Z){if((y>=Y&&dirs[d*3+1]>0)||k>90)break;}
   else s+=field[((long)y*Z+z)*X+x];
   for(int j=0;j<3;j++)p[j]+=dirs[d*3+j];if(s*dense>5.f)break;
  }
  out[i*nd+d]=std::exp(-s*dense);
 }
}
}
