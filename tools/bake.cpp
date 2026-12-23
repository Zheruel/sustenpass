// Small offline cutout rasterizer for the layered forest and meadow atlases.
#include <cstdint>
#include <cmath>
#include <algorithm>
using std::max;
using std::min;
extern "C" void drawPlant(int count, unsigned* indices, float *xyz, float *normal, float *uv,
 uint8_t* tex, int tw,int th, int w, int h, int parts, uint8_t* dest, float* depth,
 float co,float si,float centerX,float centerZ,float radius,float bottom,float top) {
 const float sx=(w-2)*.5/radius,sy=(h-3)/(top-bottom);
 const int pixels=w*h;
 for(int i=0;i<count;i+=3){
    float px[3],py[3],pz[3];
    for(int j=0;j<3;j++){
       unsigned k=indices[i+j];
       const float x=xyz[k*3]-centerX,z=xyz[k*3+2]-centerZ;
       px[j]=(x*co-z*si)*sx+.5*w;
       py[j]=(top-xyz[k*3+1])*sy+1.f;
       pz[j]=(x*si+z*co)/radius;
    }
    const int xa=max(0,(int)std::ceil(min(px[0],min(px[1],px[2]))-.5f));
    const int xb=min(w-1,(int)std::floor(max(px[0],max(px[1],px[2]))-.5f));
    const int ya=max(0,(int)std::ceil(min(py[0],min(py[1],py[2]))-.5f));
    const int yb=min(h-1,(int)std::floor(max(py[0],max(py[1],py[2]))-.5f));
    if(xb<xa||yb<ya) continue;
    const float den=(py[1]-py[2])*(px[0]-px[2])+(px[2]-px[1])*(py[0]-py[2]);
    if(std::abs(den)<1e-8f)continue;
    const float one=1.f/den;
    const unsigned a=indices[i],b=indices[i+1],c=indices[i+2];
    for(int y=ya;y<=yb;y++)for(int x=xa;x<=xb;x++){
      const float dx=x+.5f-px[2],dy=y+.5f-py[2];
      const float A=((py[1]-py[2])*dx+(px[2]-px[1])*dy)*one;
      const float B=((py[2]-py[0])*dx+(px[0]-px[2])*dy)*one;
      const float C=1.f-A-B;
      if(min(A,min(B,C))<-.00001f)continue;
      float z=pz[0]*A+pz[1]*B+pz[2]*C;
      int layer=std::clamp(int((z*.5f+.5f)*parts),0,parts-1);
      const int destIndex=layer*pixels+y*w+x;
      if(depth[destIndex]>=z)continue;
      const float u=uv[2*a]*A+uv[2*b]*B+uv[2*c]*C;
      const float v=uv[2*a+1]*A+uv[2*b+1]*B+uv[2*c+1]*C;
      uint8_t* sample=tex+4*(min(int(tw*(u-std::floor(u))),tw-1)+tw*min(int(th*(v-std::floor(v))),th-1));
      if(sample[3]<89)continue;
      float lx=normal[3*a]*A+normal[3*b]*B+normal[3*c]*C;
      float ly=normal[3*a+1]*A+normal[3*b+1]*B+normal[3*c+1]*C;
      float lz=normal[3*a+2]*A+normal[3*b+2]*B+normal[3*c+2]*C;
      float dp=std::abs(-.51f*lx+.82f*ly+.25f*lz);
      float ao=std::clamp(1.0f-y/float(h)*.45f+.28f*z,.4f,1.3f);
      float factor=(.65f+.57f*dp)*ao;
      depth[destIndex]=z;
      uint8_t* out=dest+4*destIndex;
      for(int k=0;k<3;k++)out[k]=(uint8_t)min(255.f,sample[k]*factor);
      out[3]=255;
    }
 }
}

