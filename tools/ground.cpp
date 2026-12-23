// Fast offline vertical queries against the same quantized TIN as the GPU.
#include <cstdint>
#include <vector>
#include <algorithm>
#include <cmath>
namespace {
struct Pt { double x,y,z; };
struct Query { double x,z; };
struct Result { float h,nx,ny,nz; };
struct Face { int32_t i,j,k; };
constexpr int W=1375,H=550;
const Pt *v;
const Face *faces;
std::vector<std::vector<int>> bins;
inline int ix(double x){return (int)std::floor((x+5500.)*.125);}
inline int iz(double z){return (int)std::floor((z+2200.)*.125);}
}
extern "C" void grid_init(const Pt *points,const Face *tri,int count){
 v=points;faces=tri;
 bins.clear();bins.resize(W*H);
 for(int i=0;i<count;i++){
  const Face& t=tri[i];
  const Pt &a=v[t.i],&b=v[t.j],&c=v[t.k];
  const int left=std::max(0,ix(std::min({a.x,b.x,c.x}))), right=std::min(W-1,ix(std::max({a.x,b.x,c.x})));
  const int bottom=std::max(0,iz(std::min({a.z,b.z,c.z}))),top=std::min(H-1,iz(std::max({a.z,b.z,c.z})));
  for(int z=bottom;z<=top;z++)for(int x=left;x<=right;x++)bins[z*W+x].push_back(i);
 }
}
extern "C" void sample_ground(const Query *pts,Result *out,int n){
 for(int i=0;i<n;++i){
  out[i]={-100000,0,1,0};
  const Query q=pts[i];
  const int x=ix(q.x),z=iz(q.z);
  if(x<0||x>=W||z<0||z>=H)continue;
  for(const int j:bins[z*W+x]){
    const Face &t=faces[j];
    const Pt &a=v[t.i],&b=v[t.j],&c=v[t.k];
    const double bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
    const double ux=q.x-a.x,uz=q.z-a.z;
    const double det=bx*cz-bz*cx;
    const double u=(ux*cz-uz*cx)/det;
    if(!(u>=-.000001&&u<=1.000001)) continue;
    const double w=(uz*bx-ux*bz)/det;
    if(!(w>=-.000001&&w+u<=1.000001))continue;
    const double by=b.y-a.y,cy=c.y-a.y;
    const double slopeX=(cz*by-bz*cy)/det,slopeZ=(bx*cy-cx*by)/det;
    const double inv=1./std::sqrt(1.+slopeX*slopeX+slopeZ*slopeZ);
    out[i]={(float)(a.y+by*u+cy*w),(float)(-slopeX*inv),(float)inv,(float)(-slopeZ*inv)};
    break;
  }
 }
}

