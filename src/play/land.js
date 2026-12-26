import {clamp} from '../route.js'
import {groups} from '../verge.js'

const CELL=3
/** Heights around the road for cameras that leave it: bare ground, and
 * ground with trees, tall grass, walls and houses on top. Read from the meshes on
 * screen, a few milliseconds at a time, so it always matches them. */
export class Land{
  constructor(stage,road,data){
    this.road=road
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
    for(let s=0;s<=road.end;s+=20){const x=road.val(s,0),z=road.val(s,2);x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
    this.x0=x0-330;this.z0=z0-330
    this.w=Math.ceil((x1+330-this.x0)/CELL);this.h=Math.ceil((z1+330-this.z0)/CELL)
    this.ground=new Float32Array(this.w*this.h).fill(-1e4);this.top=null
    this.ready=false;this.work=this.build(stage,data)
  }
  /** Spend up to ms milliseconds. Returns true once finished. */
  step(ms=3){
    const end=performance.now()+ms
    while(!this.ready&&performance.now()<end)if(this.work.next().done){this.ready=true;this.work=null}
    return this.ready
  }
  *build(stage,data){
    const meshes=[]
    stage.scene.traverse(o=>{if(o.userData.land&&!o.userData.landProxy&&o.layers.isEnabled(0))meshes.push(o)})
    const {ground,w,h}=this
    // Coarse tiles first, so the detailed survey overwrites them.
    meshes.sort((a,b)=>b.geometry.boundingSphere.radius-a.geometry.boundingSphere.radius)
    this.meshes=meshes
    for(const mesh of meshes){
      const g=mesh.geometry,b=g.boundingSphere
      const cx=(b.center.x-this.x0)/CELL,cz=(b.center.z-this.z0)/CELL,r=b.radius/CELL
      if(cx+r<0||cz+r<0||cx-r>w||cz-r>h)continue
      const p=g.attributes.position.array,ix=g.index.array
      for(let i=0;i<ix.length;i+=3){
        if((i&1023)===0)yield
        const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
        const ax=(p[a]-this.x0)/CELL,az=(p[a+2]-this.z0)/CELL,bx=(p[b]-this.x0)/CELL,bz=(p[b+2]-this.z0)/CELL,cx=(p[c]-this.x0)/CELL,cz=(p[c+2]-this.z0)/CELL
        const u0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),u1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
        const v0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),v1=Math.min(h-1,Math.floor(Math.max(az,bz,cz)))
        if(u0>u1||v0>v1)continue
        const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
        if(Math.abs(det)<1e-9)continue
        for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){
          const k=((bz-cz)*(u-cx)+(cx-bx)*(v-cz))/det,l=((cz-az)*(u-cx)+(ax-cx)*(v-cz))/det,m=1-k-l
          if(k<-.001||l<-.001||m<-.001)continue
          ground[v*w+u]=k*p[a+1]+l*p[b+1]+m*p[c+1]
        }
      }
    }
    const top=this.top=ground.slice()
    const raise=(x,z,r,y)=>{
      const u0=Math.max(0,Math.ceil((x-r-this.x0)/CELL)),u1=Math.min(w-1,Math.floor((x+r-this.x0)/CELL))
      const v0=Math.max(0,Math.ceil((z-r-this.z0)/CELL)),v1=Math.min(h-1,Math.floor((z+r-this.z0)/CELL))
      for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++)if(top[v*w+u]<y)top[v*w+u]=y
    }
    const trees=data?.forest?new Float32Array(data.forest):[]
    for(let i=0;i<trees.length;i+=8){
      if((i&4095)===0)yield
      // Conifers are cones, broadleaves are domes.
      const x=trees[i],y=trees[i+1],z=trees[i+2],tall=trees[i+3],broad=trees[i+5],r=Math.max(1.6,trees[i+4]*(broad?1.2:1.1))
      const u0=Math.max(0,Math.ceil((x-r-this.x0)/CELL)),u1=Math.min(w-1,Math.floor((x+r-this.x0)/CELL))
      const v0=Math.max(0,Math.ceil((z-r-this.z0)/CELL)),v1=Math.min(h-1,Math.floor((z+r-this.z0)/CELL))
      for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){
        const f=Math.hypot(u*CELL+this.x0-x,v*CELL+this.z0-z)/r
        if(f>1)continue
        const q=y+tall*(broad?.55+.45*Math.sqrt(1-f*f):Math.max(.3,1-f*.85)),k=v*w+u
        if(top[k]<q)top[k]=q
      }
    }
    // Plants a lens could end up in. Scales as in verge.js.
    for(const [buffer,scale] of [[data?.sward,.005],[data?.brush,.0125]]){
      const list=[]
      if(buffer)groups(buffer,(...a)=>list.push(a))
      for(const [q,x,y,z] of list){
        yield
        for(let i=0;i<q.length;i+=4){
          const k=this.cell(x+q[i]/256,z+q[i+2]/256),up=y+q[i+1]/256+(q[i+3]&255)*scale
          if(k>=0&&top[k]<up)top[k]=up
        }
      }
    }
    for(const b of data?.buildings||[]){
      const o=b[0],v=b[4];let r=0,y=0
      for(let i=0;i+2<v.length;i+=3){r=Math.max(r,Math.abs(v[i]),Math.abs(v[i+2]));y=Math.max(y,v[i+1])}
      raise(o[0],o[2],r/100,o[1]+y/100)
    }
    // Parked cars, terraces with parasols and what stands in the yards.
    const size={car:[2.3,1.45],trailer:[2.6,1.9],terrace:[3.4,2.7],fountain:[2.6,1.9],garden:[2.6,1.3],laundry:[2,1.9],logs:[1.8,1.5],bike:[1,1.2]}
    for(const [kind,,,x,y,z] of data?.yards?.[1]||[]){const [r,h]=size[kind]||[1.6,1.2];raise(x,z,r,y+h)}
    yield
    // Rock and masonry as they are drawn, also the faces far from the road.
    const rock=[];stage.scene.traverse(o=>{const k=o.userData.roadStyle;if(o.isMesh&&(k===3||k===4||k===8))rock.push(o)})
    for(const {geometry:g} of rock){
      const q=g.attributes.position.array
      for(let i=0;i<q.length;i+=3){
        if((i&8191)===0)yield
        const k=this.cell(q[i],q[i+2]);if(k>=0&&top[k]<q[i+1])top[k]=q[i+1]
      }
    }
    // Walls and cuttings beside the road, then the road itself on top.
    const p={},{road}=this
    for(let s=0;s<road.end;s+=1){
      if(s%400===0)yield
      road.at(s,p)
      if(p.tunnel)continue
      for(const side of [-1,1]){
        const kind=side<0?p.left:p.right,tall=side<0?p.lh:p.rh
        if(kind>=3&&kind<=5)for(const l of [1,2.2,3.4])raise(p.x-p.sn*side*(p.width+l),p.z+p.c*side*(p.width+l),1.6,p.y+tall)
      }
    }
    for(let s=0;s<road.end;s+=1.5){
      road.at(s,p)
      if(p.tunnel)continue
      for(let l=-p.width;l<=p.width;l+=1.6){
        const k=this.cell(p.x-p.sn*l,p.z+p.c*l)
        if(k>=0)top[k]=p.y+p.bank*l
      }
    }
  }
  cell(x,z){
    const u=Math.round((x-this.x0)/CELL),v=Math.round((z-this.z0)/CELL)
    return u<0||v<0||u>=this.w||v>=this.h?-1:v*this.w+u
  }
  sample(a,x,z){
    const u=clamp((x-this.x0)/CELL,0,this.w-1.001),v=clamp((z-this.z0)/CELL,0,this.h-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*this.w+i
    return (a[k]*(1-f)+a[k+1]*f)*(1-g)+(a[k+this.w]*(1-f)+a[k+this.w+1]*f)*g
  }
  /** The drawn surface itself, for a lens lying in the grass. Keeps the
   * triangles around the last question. */
  exact(x,z){
    const R=9
    if(!this.near||Math.hypot(x-this.near.x,z-this.near.z)>R-2){
      const list=[]
      for(let j=this.meshes.length-1;j>=0;j--){
        const g=this.meshes[j].geometry,b=g.boundingSphere
        if(Math.hypot(b.center.x-x,b.center.z-z)>b.radius+R)continue
        const p=g.attributes.position.array,ix=g.index.array
        for(let i=0;i<ix.length;i+=3){
          const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
          if(Math.min(p[a],p[b],p[c])>x+R||Math.max(p[a],p[b],p[c])<x-R||Math.min(p[a+2],p[b+2],p[c+2])>z+R||Math.max(p[a+2],p[b+2],p[c+2])<z-R)continue
          list.push(p[a],p[a+1],p[a+2],p[b],p[b+1],p[b+2],p[c],p[c+1],p[c+2])
        }
      }
      this.near={x,z,list}
    }
    const q=this.near.list
    for(let i=0;i<q.length;i+=9){
      const d=(q[i+5]-q[i+8])*(q[i]-q[i+6])+(q[i+6]-q[i+3])*(q[i+2]-q[i+8])
      if(Math.abs(d)<1e-9)continue
      const k=((q[i+5]-q[i+8])*(x-q[i+6])+(q[i+6]-q[i+3])*(z-q[i+8]))/d,l=((q[i+8]-q[i+2])*(x-q[i+6])+(q[i]-q[i+6])*(z-q[i+8]))/d
      if(k>-1e-4&&l>-1e-4&&k+l<1.0001)return k*q[i+1]+l*q[i+4]+(1-k-l)*q[i+7]
    }
    return this.height(x,z)
  }
  height(x,z){return this.sample(this.ground,x,z)}
  cover(x,z){const k=this.cell(x,z);return k<0?1e4:this.top[k]}
  /** Can a lens at a see a car at b? */
  clear(ax,ay,az,bx,by,bz){
    const dx=bx-ax,dy=by-ay,dz=bz-az,d=Math.hypot(dx,dz),n=Math.ceil(d/2.6)
    for(let i=1;i<n;i++){
      const t=i/n,left=d*(1-t)
      if(left<3.4)break
      if(d*t<1.4)continue
      if(this.cover(ax+dx*t,az+dz*t)>ay+dy*t-.08)return false
    }
    return true
  }
}
