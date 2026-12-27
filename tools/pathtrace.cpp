// Offline multibounce path tracer for the light probes along the pass.
// Triangles are the surveyed land, road, walls, bores and buildings. Crowns are
// ellipsoids of thin foliage that light can enter and leave.
// Built and run by tools/light-probes.mjs. Light is in the units of the shaders:
// a uniform sky of radiance L gives an irradiance of L.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <future>
#include <numeric>
#include <thread>
#include <vector>
using namespace std;
struct V{float x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float f)const{return{x*f,y*f,z*f};}V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V&operator+=(V b){x+=b.x;y+=b.y;z+=b.z;return*this;}
 float operator[](int i)const{return i==0?x:i==1?y:z;}};
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static V unit(V a){return a*(1.f/sqrtf(max(1e-20f,dot(a,a))));}
static V vmin(V a,V b){return{min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
static V vmax(V a,V b){return{max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
static float lum(V c){return .26f*c.x+.64f*c.y+.10f*c.z;}
struct Rng{uint64_t s;
 float operator()(){s=s*6364136223846793005ull+1442695040888963407ull;uint32_t x=uint32_t(((s>>18)^s)>>27),r=uint32_t(s>>59);x=(x>>r)|(x<<((-r)&31));return (x>>8)*0x1p-24f;}};
struct Prim{V a,e1,e2;};              // crown: centre, radii, unused
struct Node{V lo;uint32_t at;V hi;uint32_t n;}; // n=0: children at, at+1
static vector<Prim> prims;static vector<uint32_t> id;static vector<Node> tree;
static vector<V> albedo;static vector<uint8_t> kind;static uint32_t crowns0;
static atomic<uint32_t> used{1};
struct Ref{V lo,hi,c;uint32_t i;};
static vector<Ref> refs;
static void split(uint32_t node,uint32_t from,uint32_t to,int depth){
 V lo{1e9,1e9,1e9},hi=lo*-1.f,cl=lo,ch=hi;
 for(uint32_t i=from;i<to;i++){lo=vmin(lo,refs[i].lo);hi=vmax(hi,refs[i].hi);cl=vmin(cl,refs[i].c);ch=vmax(ch,refs[i].c);}
 tree[node]={lo,from,hi,to-from};
 if(to-from<=4)return;
 float best=1e30f;int axis=-1,cut=0;const int B=16;
 for(int a=0;a<3;a++){
  float w=ch[a]-cl[a];if(w<1e-5f)continue;
  struct{V lo{1e9,1e9,1e9},hi{-1e9,-1e9,-1e9};uint32_t n=0;}bin[B];
  for(uint32_t i=from;i<to;i++){int b=min(B-1,int((refs[i].c[a]-cl[a])/w*B));bin[b].lo=vmin(bin[b].lo,refs[i].lo);bin[b].hi=vmax(bin[b].hi,refs[i].hi);bin[b].n++;}
  auto area=[](V l,V h){V d=h-l;return d.x*d.y+d.y*d.z+d.z*d.x;};
  float right[B];V l{1e9,1e9,1e9},h=l*-1.f;uint32_t n=0;
  for(int b=B-1;b>0;b--){l=vmin(l,bin[b].lo);h=vmax(h,bin[b].hi);n+=bin[b].n;right[b]=n?area(l,h)*n:0;}
  l={1e9,1e9,1e9};h=l*-1.f;n=0;
  for(int b=0;b<B-1;b++){l=vmin(l,bin[b].lo);h=vmax(h,bin[b].hi);n+=bin[b].n;if(!n||n==to-from)continue;float c=area(l,h)*n+right[b+1];if(c<best){best=c;axis=a;cut=b;}}
 }
 if(axis<0)return;
 float w=ch[axis]-cl[axis],o=cl[axis];
 auto m=partition(refs.begin()+from,refs.begin()+to,[&](const Ref&r){return min(B-1,int((r.c[axis]-o)/w*B))<=cut;});
 uint32_t mid=uint32_t(m-refs.begin());if(mid==from||mid==to)return;
 uint32_t c=used.fetch_add(2);tree[node].at=c;tree[node].n=0;
 if(depth<5){auto f=async(launch::async,split,c,from,mid,depth+1);split(c+1,mid,to,depth+1);f.get();}
 else{split(c,from,mid,depth+1);split(c+1,mid,to,depth+1);}
}
struct Hit{float t=1e9;uint32_t i=~0u;V n;};
static const float SIGMA=.5f;
// any: stop at the first thing in the way. mask: kinds that are ignored.
static bool trace(V o,V d,Hit&h,Rng&r,bool any,uint32_t mask=0){
 V inv{1.f/(fabsf(d.x)<1e-9f?1e-9f:d.x),1.f/(fabsf(d.y)<1e-9f?1e-9f:d.y),1.f/(fabsf(d.z)<1e-9f?1e-9f:d.z)};
 uint32_t stack[96];int top=0;stack[top++]=0;
 auto box=[&](const Node&n){V a=(n.lo-o)*inv,b=(n.hi-o)*inv,l=vmin(a,b),u=vmax(a,b);float s=max(max(l.x,l.y),max(l.z,0.f)),e=min(min(u.x,u.y),min(u.z,h.t));return s<=e?s:1e30f;};
 if(box(tree[0])>1e29f)return false;
 while(top){
  const Node&n=tree[stack[--top]];
  if(n.n){
   for(uint32_t k=n.at;k<n.at+n.n;k++){
    const Prim&p=prims[k];uint32_t i=id[k];
    if(mask>>kind[i]&1)continue;
    if(i>=crowns0){
     V q=o-p.a;q={q.x/p.e1.x,q.y/p.e1.y,q.z/p.e1.z};V w{d.x/p.e1.x,d.y/p.e1.y,d.z/p.e1.z};
     float A=dot(w,w),B=dot(q,w),C=dot(q,q)-1.f,D=B*B-A*C;if(D<=0)continue;
     D=sqrtf(D);float t0=max(0.f,(-B-D)/A),t1=(-B+D)/A;if(t1<=t0)continue;
     float t=t0-logf(max(1e-7f,1.f-r()))/SIGMA;
     if(t<t1&&t<h.t){h.t=t;h.i=i;if(any)return true;}
    }else{
     V s=cross(d,p.e2);float det=dot(p.e1,s);if(fabsf(det)<1e-12f)continue;
     float f=1.f/det;V q=o-p.a;float u=f*dot(q,s);if(u<-1e-6f||u>1.000001f)continue;
     V w=cross(q,p.e1);float v=f*dot(d,w);if(v<-1e-6f||u+v>1.000001f)continue;
     float t=f*dot(p.e2,w);if(t>.004f&&t<h.t){h.t=t;h.i=i;h.n=cross(p.e1,p.e2);if(any)return true;}
    }
   }
  }else{
   float a=box(tree[n.at]),b=box(tree[n.at+1]);uint32_t x=n.at,y=n.at+1;if(b<a){swap(a,b);swap(x,y);}
   if(b<1e29f)stack[top++]=y;if(a<1e29f)stack[top++]=x;
  }
 }
 return h.i!=~0u;
}
static V suns[2],sunInk[2],skyInk[2];
static V sphere(float a,float b){float y=1-2*a,q=sqrtf(max(0.f,1-y*y)),p=6.2831853f*b;return{cosf(p)*q,y,sinf(p)*q};}
// Light arriving at o from d, for both suns along one path. True: open sky.
static bool path(V o,V d,V out[2],Rng&r,int bounces){
 out[0]=out[1]={0,0,0};V thr{1,1,1};
 for(int k=0;k<=bounces;k++){
  Hit h;
  if(!trace(o,d,h,r,false)){
   if(k==0)return true;
   // Below the horizon beyond the map there is land, not sky.
   if(d.y>-.02f)for(int s=0;s<2;s++)out[s]+=thr*skyInk[s];
   return false;
  }
  if(k==bounces)return false;
  bool leaf=h.i>=crowns0;V n{0,1,0};V p=o+d*h.t;thr=thr*albedo[h.i];
  if(!leaf){n=unit(h.n);if(dot(n,d)>0)n=n*-1.f;p+=n*.02f;}
  for(int s=0;s<2;s++){
   V to=unit(suns[s]+sphere(r(),r())*.0046f);float c=leaf?.25f:dot(n,to);
   if(c<=0)continue;Hit q;if(!trace(p,to,q,r,true))out[s]+=thr*sunInk[s]*c;
  }
  V w=sphere(r(),r());d=leaf?w:unit(n+w*.999f);o=p;
 }
 return false;
}
template<class F>static void spread(uint32_t n,F f){
 atomic<uint32_t> next{0};vector<thread> pool;
 // Leave two cores for whoever else uses the machine.
 unsigned count=max(1u,thread::hardware_concurrency()-2);
 for(unsigned t=0;t<count;t++)pool.emplace_back([&]{for(;;){uint32_t a=next.fetch_add(64);if(a>=n)break;for(uint32_t i=a;i<min(n,a+64);i++)f(i);}});
 for(auto&t:pool)t.join();
}
template<class T>static vector<T> load(FILE*f,size_t n){vector<T> v(n);if(fread(v.data(),sizeof(T),n,f)!=n){fprintf(stderr,"short scene\n");exit(1);}return v;}
int main(int c,char**v){
 if(c<3){fprintf(stderr,"pathtrace scene out\n");return 1;}
 auto clock=[t0=chrono::steady_clock::now()]{return chrono::duration<double>(chrono::steady_clock::now()-t0).count();};
 FILE*f=fopen(v[1],"rb");if(!f)return 1;
 auto head=load<uint32_t>(f,8);uint32_t nt=head[0],nc=head[1],nf=head[2],nb=head[3],spp=head[4],bspp=head[5],bounces=head[6];
 auto light=load<V>(f,6);for(int s=0;s<2;s++){suns[s]=unit(light[s*3]);sunInk[s]=light[s*3+1];skyInk[s]=light[s*3+2];}
 auto tri=load<V>(f,size_t(nt)*3);albedo=load<V>(f,nt);kind=load<uint8_t>(f,nt);
 auto crown=load<float>(f,size_t(nc)*6);
 auto field=load<V>(f,nf);auto bank=load<V>(f,nb);fclose(f);
 crowns0=nt;uint32_t total=nt+nc;refs.resize(total);
 for(uint32_t i=0;i<nt;i++){V a=tri[3*i],b=tri[3*i+1],d=tri[3*i+2];refs[i]={vmin(a,vmin(b,d)),vmax(a,vmax(b,d)),(a+b+d)*(1/3.f),i};}
 for(uint32_t i=0;i<nc;i++){float*q=&crown[6*i];V p{q[0],q[1],q[2]},e{q[3],q[4],q[3]};refs[nt+i]={p-e,p+e,p,nt+i};bool broad=q[5]>.5f;albedo.push_back(broad?V{.13f,.21f,.055f}:V{.085f,.13f,.05f});kind.push_back(7);}
 tree.resize(size_t(total)*2+2);split(0,0,total,0);tree.resize(used);
 prims.resize(total);id.resize(total);
 for(uint32_t k=0;k<total;k++){uint32_t i=id[k]=refs[k].i;if(i<nt)prims[k]={tri[3*i],tri[3*i+1]-tri[3*i],tri[3*i+2]-tri[3*i]};else{float*q=&crown[6*(i-nt)];prims[k]={{q[0],q[1],q[2]},{q[3],q[4],q[3]},{0,0,0}};}}
 vector<Ref>().swap(refs);vector<V>().swap(tri);
 printf("bvh %u primitives, %.1f s\n",total,clock());fflush(stdout);
 // Field probes stand .7 m above the land. y<0 asks for the ground here,
 // y>0 is the height of the road. Out: valid, y, open, then for each sun
 // rgb and the mean direction of that light.
 vector<float> out(size_t(nf)*15);
 spread(nf,[&](uint32_t i){
  Rng r{i*0x9E3779B97F4A7C15ull+77};float*q=&out[size_t(i)*15];V p=field[i];
  if(p.y<0){Hit h;if(!trace({p.x,4500,p.z},{0,-1,0},h,r,false,~1u))return;p.y=4500-h.t;}
  q[1]=p.y;p.y+=.7f;
  Hit roof;if(trace(p,{0,1,0},roof,r,false,~(1u<<3))&&roof.t<18)return;
  q[0]=1;
  V sum[2]{},dir[2]{};float all=0,open=0,ground=0,o0=r(),o1=r();
  for(uint32_t k=0;k<spp;k++){
   V d=sphere(fmodf((k+.5f)/spp+o0/spp,1.f),fmodf(k*.61803398875f+o1,1.f)),L[2];bool sky=path(p,d,L,r,bounces);
   if(d.y>0){all+=d.y;if(sky)open+=d.y;}
   if(!sky){ground++;for(int s=0;s<2;s++){sum[s]+=L[s];dir[s]+=d*lum(L[s]);}}
  }
  q[2]=open/all;
  for(int s=0;s<2;s++){float m=max(1e-6f,lum(sum[s]));V a=sum[s]*(1.f/max(1.f,ground)),b=dir[s]*(1.f/m);float*w=q+3+6*s;w[0]=a.x;w[1]=a.y;w[2]=a.z;w[3]=b.x;w[4]=b.y;w[5]=b.z;}
 });
 printf("field %u probes, %.1f s\n",nf,clock());fflush(stdout);
 // Bank probes: position, then a heading. Four directions each, side by
 // side: left, right, back, ahead. Out: sky lost, rgb per sun.
 uint32_t np=nb/2;vector<float> side(size_t(np)*28);
 spread(np,[&](uint32_t i){
  Rng r{i*0xD1342543DE82EF95ull+5};V p=bank[2*i],h=bank[2*i+1];V dirs[4]={{h.z,0,-h.x},{-h.z,0,h.x},{h.x*-1,0,-h.z},{h.x,0,h.z}};
  float*q=&side[size_t(i)*28],w[4]{},up[4]{},lost[4]{};float o0=r(),o1=r();
  for(uint32_t k=0;k<bspp;k++){
   V d=sphere(fmodf((k+.5f)/bspp+o0/bspp,1.f),fmodf(k*.61803398875f+o1,1.f)),L[2];bool sky=path(p,d,L,r,bounces);
   for(int j=0;j<4;j++){float cs=dot(d,dirs[j]);if(cs<=0)continue;w[j]+=cs;if(d.y>0){up[j]+=cs;if(!sky)lost[j]+=cs;}
    if(!sky)for(int s=0;s<2;s++){float*t=q+j*7+1+3*s;t[0]+=cs*L[s].x;t[1]+=cs*L[s].y;t[2]+=cs*L[s].z;}}
  }
  for(int j=0;j<4;j++){q[j*7]=lost[j]/up[j];for(int k=1;k<7;k++)q[j*7+k]/=w[j];}
 });
 printf("banks %u probes, %.1f s\n",np,clock());
 f=fopen(v[2],"wb");fwrite(out.data(),4,out.size(),f);fwrite(side.data(),4,side.size(),f);return fclose(f);
}
