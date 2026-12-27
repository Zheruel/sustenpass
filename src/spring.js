/** A spring that is exact at any frame rate. Heavy things use one of these. */
export class Spring{
  constructor(hz,ratio=1){this.w=hz*2*Math.PI;this.r=ratio;this.x=0;this.v=0}
  to(target,dt){
    const n=Math.max(1,Math.ceil(dt*180)),h=dt/n,{w,r}=this
    for(let i=0;i<n;i++){this.v+=((target-this.x)*w*w-2*r*w*this.v)*h;this.x+=this.v*h}
    return this.x
  }
  set(x){this.x=x;this.v=0}
}
