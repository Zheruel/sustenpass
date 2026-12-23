// Per-vertex sky transfer and small-scale contact for the articulated car.
// Input geometry is from the exact game assembly in millimetres. No offline
// reference images participate. Compile with clang++ -O3 -std=c++20.
#include <cstdint>
#include <cmath>
#include <cfloat>
#include <cstdio>
#include <atomic>
#include <algorithm>
#include <array>
#include <vector>
#include <thread>
#include <chrono>
#include <numeric>
#include <stdexcept>
using namespace std;
struct Vec {
 float x,y,z;
 float at(int n)const{return n==0?x:n==1?y:z;}
 Vec operator+(Vec r)const{return {x+r.x,y+r.y,z+r.z};}
 Vec operator-(Vec r)const{return {x-r.x,y-r.y,z-r.z};}
 Vec operator*(float f)const{return {x*f,y*f,z*f};}
 Vec operator*(Vec r)const{return {x*r.x,y*r.y,z*r.z};}
};
float dot(Vec a,Vec b){return a.x*b.x+a.y*b.y+a.z*b.z;}
float len(Vec a){return sqrtf(dot(a,a));}
Vec cross(Vec a,Vec b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
Vec unit(Vec a){return a*(1.f/max(0.0000001f,len(a)));}
Vec vmin(Vec p,Vec q){return {min(p.x,q.x),min(p.y,q.y),min(p.z,q.z)};}
Vec vmax(Vec p,Vec q){return {max(p.x,q.x),max(p.y,q.y),max(p.z,q.z)};}
float hi(Vec p){return max(p.x,max(p.y,p.z));}
float lo(Vec p){return min(p.x,min(p.y,p.z));}
struct Point{
 Vec p,n;
 float material,mesh;
};
struct Tri{
 Vec a,b,c;
 uint32_t mask;
};
struct Box{
 Vec l{1e8f,1e8f,1e8f},h{-1e8f,-1e8f,-1e8f};
 void add(Vec p){l=vmin(l,p);h=vmax(h,p);}
 void add(Box b){l=vmin(l,b.l);h=vmax(h,b.h);}
 float area()const{Vec p=h-l;return p.x*(p.y+p.z)+p.y*p.z;}
};
struct Node{
 Box box;
 uint32_t offset=0;
 uint16_t count=0;
 uint8_t axis=0,mask=0;
};
struct Item{
 Vec center;Box box;
 int tri;
};
vector<Point> pts;
vector<Tri> source,triangles;
vector<Item> items;
vector<Node> tree;
vector<array<int,3>> adjacent;
struct Stats{
 uint32_t part,nV,nI,res;
};
struct Hit{
 Vec p,ray,inv;
 uint32_t flags;
 float dist;
 inline bool intersects(const Box &b)const{
   Vec a=(b.l-p)*inv,c=(b.h-p)*inv;
   const Vec far=vmax(a,c),near=vmin(a,c);
   return max(hi(near),.03f)<=min(lo(far),dist);
 }
 inline void test(const Tri&t){
   if(!(t.mask&flags))return;
   Vec v=cross(ray,t.c);
   float det=dot(v,t.b);
   if(fabsf(det)<1.e-10f)return;
   float invdet=1.f/det;
   Vec side=p-t.a;
   float x=dot(side,v)*invdet;
   if(x<0||x>1)return;
   Vec h=cross(side,t.b);
   float y=dot(ray,h)*invdet;
   if(y<0||x+y>1)return;
   float d=dot(t.c,h)*invdet;
   if(d>.094f)dist=min(dist,d);
 }
};
float trace(Vec p,Vec d,uint32_t flags,float length){
 Hit h{p,d,{1.f/(d.x+1.93e-15f),1.f/(d.y+1.97e-15f),1.f/(d.z+2.01e-15f)},flags,length};
 uint32_t stack[96],k=0,i=0;
 while(true){
   const Node &n=tree[i];
   if((n.mask&flags)&&h.intersects(n.box)){
     if(n.count){
        for(int j=0;j<n.count;++j)h.test(triangles[n.offset+j]);
     }else{
        uint32_t f=n.offset,g=f+1;
        if(d.at(n.axis)<0)swap(f,g);
        stack[k++]=g;
        i=f;
        continue;
     }
   }
   if(k==0||h.dist<.43f)break;
   i=stack[--k];
 }
 return h.dist;
}
void build(uint32_t idx,int a,int b,int depth){
 Node node;
 Box centers;
 for(int k=a;k<b;++k){
   const Item &item=items[k];node.box.add(item.box);centers.add(item.center);
   node.mask|=source[item.tri].mask;
 }
 int dim=0,split=0;
 float best=(b-a-.25f)*node.box.area();
 const int N=14;
 if(b-a>5&&depth<61){
    for(int ax=0;ax<3;++ax){
      float dx=centers.h.at(ax)-centers.l.at(ax);
      if(dx<.001f)continue;
      float left=centers.l.at(ax),scale=(N-.0003f)/dx;
      Box box[N];int counts[N]={};
      for(int k=a;k<b;k++){
        const auto &item=items[k];int c=clamp(int((item.center.at(ax)-left)*scale),0,N-1);
        box[c].add(item.box);++counts[c];
      }
      Box x,y;int n=0,m=0;float area[N]={};
      for(int j=0;j<N-1;j++){
        x.add(box[j]);n+=counts[j];
        if(n)area[j]=n*x.area();
      }
      for(int j=N-1;j>=1;j--){
        y.add(box[j]);m+=counts[j];
        if(m==0||m==b-a)continue;
        float cost=area[j-1]+m*y.area();
        if(cost<best){best=cost;dim=ax;split=j;}
      }
    }
 }
 if(!split){
    if(b-a>65535)throw runtime_error("Degenerate triangle cluster");
    node.offset=triangles.size();node.count=b-a;
    for(int k=a;k<b;k++)triangles.push_back(source[items[k].tri]);
    tree[idx]=node;return;
 }
 float mid=centers.l.at(dim)+(centers.h.at(dim)-centers.l.at(dim))*split/(N-.0003f);
 int c=partition(items.begin()+a,items.begin()+b,[&](const Item&it){return it.center.at(dim)<mid;})-items.begin();
 if(c<=a||c>=b)c=(a+b)/2;
 node.axis=dim;node.offset=tree.size();tree[idx]=node;
 tree.resize(tree.size()+2);
 build(node.offset,a,c,depth+1);build(node.offset+1,c,b,depth+1);
}
uint32_t category(uint32_t mesh){
 if(mesh==0||mesh==1)return 1;
 if(mesh<4)return 2;
 if(mesh<7)return 4;
 if(mesh<17)return 8;
 return mesh%2?16:32;
}
void load(const char*path){
 FILE *f=fopen(path,"rb");if(!f)throw runtime_error("Run bodyshell.mjs first");
 uint32_t m,n,nt,version;
 auto read=[f](void*p,size_t n){if(fread(p,1,n,f)!=n)throw runtime_error("Unexpected end of geometry");};
 read(&m,4);read(&n,4);read(&nt,4);read(&version,4);
 source.reserve(nt);adjacent.reserve(nt);pts.resize(n);items.reserve(nt);
 uint32_t offset=0;
 for(unsigned key=0;key<m;key++){
   Stats s;read(&s,sizeof(Stats));
   if(key!=s.part||offset+s.nV>n||s.nI%3)throw runtime_error("Invalid object");
   read(pts.data()+offset,s.nV*sizeof(Point));
   vector<uint32_t> index(s.nI);read(index.data(),index.size()*4);
   for(unsigned j=0;j<s.nI;j+=3){
      int a=offset+index[j],b=offset+index[j+1],c=offset+index[j+2];
      const int mat=pts[a].material;
      if(mat==5||mat==18||mat==20||mat==23||mat==29||mat==33||mat==41)continue;
      Vec A=pts[a].p,B=pts[b].p,C=pts[c].p;
      Vec u=B-A,v=C-A;
      Vec nm=cross(u,v);if(dot(nm,nm)<.000003f)continue;
      adjacent.push_back({a,b,c});
      if(mat==8)continue;
      Box r;r.add(A);r.add(B);r.add(C);
      items.push_back({(r.l+r.h)*.5f,r,int(source.size())});
      source.push_back({A,u,v,category(key)});
   }
   offset+=s.nV;
 }
 fclose(f);
 tree.reserve(nt);tree.resize(1);triangles.reserve(nt);
 build(0,0,int(source.size()),0);
 source.clear();source.shrink_to_fit();items.clear();items.shrink_to_fit();
 fprintf(stderr,"%zu points, %zu opaque faces, %zu visibility nodes\n",pts.size(),triangles.size(),tree.size());
}
uint32_t hash32(uint32_t a){
 a^=a>>16;a*=0x7feb352d;a^=a>>15;a*=0x846ca68b;a^=a>>16;
 return a;
}
float rand01(uint32_t a){return (hash32(a)>>8)*(1.f/16777216.f);}
struct Exposure { float visibility=1,sky=1; };
vector<Exposure> access;
vector<Vec> directions;
struct Pair {float x,y,z;};
int samples=48;
Exposure sampleHemi(const Point&pt,Vec n,int i,Vec U,Vec V,float sign){
 uint32_t group=category(pt.mesh);
 uint32_t mask=1|2|4|8|16|32;
 if(group!=8)mask^=8;
 if(group==16)mask=16;
 if(group==1)mask=1|2|16|32;
 if(group==2)mask=1|2;
 if(group==4)mask=4|2;
 bool cabin=group==8||group==4||group==2;
 bool rim=group==16||group==32;
 float rad=group==1?109.f:rim?62.f:group==4?51.f:group==8?56.f:136.f;
 float limit=rad*4.3f;
 if(pt.material==8)rad*=.84f;
 // The cap vertices of a moulded part and its rolled bead coincide.
 // Start outside that bead so a cosmetic 2 mm roundover does not black
 // out the entire triangulated face (particularly end plates and stalks).
 bool cap=pt.material==2||pt.material==10||pt.material==14||pt.material>=24;
 float offset=rim?.98f:cap?2.54f:.71f;
 Vec p=pt.p+n*(sign*offset);
 float vis=0,sky=0;
 for(const Vec &dir:directions){
    Vec ray=U*dir.x+V*dir.y+n*(sign*dir.z);
    const float d=trace(p,ray,mask,limit);
    const float f=d/rad;
    const float avail=d<limit?1.f-1.f/(1.f+f*f):1.f;
    vis+=avail;
    sky+=d<limit?max(.01f,.31f*avail):1.f;
 }
 return {vis/samples,sky/samples};
}
void sample(int i){
 const Point &v=pts[i];
 int kind=v.material;
 if(kind==5||kind==18||kind==20||kind==23||kind==33||kind==7||kind==6||kind==11||kind==41||kind==42)return;
 Vec n=unit(v.n);
 if(len(n)<.9f)return;
 Vec x=unit(cross(n,fabsf(n.y)>.78f?Vec{1,0,0}:Vec{0,1,0})),y=cross(n,x);
 float theta=6.2831853f*rand01(i);
 float c=cosf(theta),s=sinf(theta);
 Vec u=x*c+y*s,vv=y*c-x*s;
 Exposure front=sampleHemi(v,n,i,u,vv,1.f);
 Exposure rear=sampleHemi(v,n,i,u,vv,-1.f);
 float d=(front.visibility+.27f*front.sky)-(rear.visibility+.27f*rear.sky);
 access[i]=d>0?front:rear;
}
void blur(){
 vector<Exposure> sum(pts.size());vector<float> count(pts.size());
 for(int pass=0;pass<3;++pass){
   for(int i=0;i<pts.size();i++){
      count[i]=4.6f;
      sum[i]={4.6f*access[i].visibility,4.6f*access[i].sky};
   }
   for(auto ids:adjacent)for(int j=0;j<3;j++){
      int i=ids[j],k=ids[(j+1)%3];
      const Point &a=pts[i],&b=pts[k];
      const Exposure &p=access[i],&q=access[k];
      float d=len(a.p-b.p);
      float norm=fabsf(dot(a.n,b.n));
      if(norm<.53f)continue;
      float edge=1.f/(1.f+10.f*(p.visibility-q.visibility)*(p.visibility-q.visibility));
      float w=(.23f+.77f*norm)*edge/(1.f+d*.039f);
      sum[i].visibility+=w*q.visibility;sum[k].visibility+=w*p.visibility;
      sum[i].sky+=w*q.sky;sum[k].sky+=w*p.sky;
      count[i]+=w;count[k]+=w;
   }
   for(int i=0;i<pts.size();i++){
      access[i]={sum[i].visibility/count[i],sum[i].sky/count[i]};
   }
 }
}
void save(const char*out){
 FILE *f=fopen(out,"wb");if(!f)throw runtime_error("Cannot create output");
 uint32_t count=pts.size();fwrite(&count,4,1,f);
 for(auto a:access){
   auto byte=[](float v){return uint8_t(roundf(clamp(v,0.f,1.f)*255));};
   uint8_t b[2]={byte(a.visibility),byte(a.sky)};
   fwrite(b,2,1,f);
 }
 fclose(f);
}
int main(int argc,char**argv){
 auto t0=chrono::steady_clock::now();
 if(argc<3)return 1;
 load(argv[1]);
 samples=argc>=4?max(4,atoi(argv[3])):48;
 for(int j=0;j<samples;j++){
    float a=2.39996323f*j,t=(j+.5f)/samples;
    directions.push_back({sqrtf(t)*cosf(a),sqrtf(t)*sinf(a),sqrtf(1-t)});
 }
 access.resize(pts.size());
 atomic<int> start{0};vector<thread> threads;
 for(int i=0;i<8;i++)threads.emplace_back([&]{
   for(;;){
     int a=start.fetch_add(160);if(a>=pts.size())break;
     for(int k=a;k<min(a+160,int(pts.size()));k++)sample(k);
   }
 });
 for(auto &t:threads)t.join();
 blur();save(argv[2]);
 fprintf(stderr,"%.2f s for %d samples per hemisphere\n",chrono::duration<double>(chrono::steady_clock::now()-t0).count(),samples);
}

