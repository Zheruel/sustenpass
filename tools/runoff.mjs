// Offline shallow-water flow on sections unwrapped along a surveyed brook.
// u and v live on faces, h in the cell. Pressure depends on the free
// surface. Only water above the higher lip can cross a face, so a pool can
// stand still above a step. Lengths are metres, times are seconds.
export function runoff(cols,rows,dx,bed,inlet){
 const n=cols*rows,dt=dx/16,k=dt/dx,g=9.81
 const field=()=>new Float32Array(n)
 const h=inlet.slice(),u=field(),v=field(),across=field(),down=field(),limit=field()
 function advance(a,b,speed){
   const z=bed[a]-bed[b],dh=h[a]+z-h[b]
   const depth=z>=0?Math.max(h[a],h[b]-z):Math.max(h[b],h[a]+z)
   if(depth<.003)return 0
   // Bed friction dissipates energy rapidly over shallow, broken ground.
   const friction=.092/(depth+.036)+.09
   const value=(speed+g*k*dh)/(1+dt*friction*Math.abs(speed))
   return Math.min(5.6,Math.max(-5.6,value))
 }
 function flux(a,b,speed){
   if(speed>0)return speed*Math.max(0,h[a]+Math.min(0,bed[a]-bed[b]))
   return speed*Math.max(0,h[b]+Math.min(0,bed[b]-bed[a]))
 }
 // A lightly damped solve seeded along the whole bed. The head and tail
 // remain open. Other faces always transfer exactly what the donor loses.
 for(let step=0;step<Math.ceil(7.5/dt);step++){
   for(let i=0;i<n;i++){
     if((i+1)%cols){
       u[i]=advance(i,i+1,u[i])
       across[i]=flux(i,i+1,u[i])
     }
     if(i+cols<n){
       v[i]=advance(i,i+cols,v[i])
       down[i]=flux(i,i+cols,v[i])
     }else{
       v[i]=Math.max(.92,v[i-cols])
       down[i]=v[i]*h[i]
     }
     const out=Math.max(0,across[i])+Math.max(0,down[i])-Math.min(0,i?across[i-1]:0)-Math.min(0,i>=cols?down[i-cols]:0)
     limit[i]=Math.min(k,h[i]/(out+.000001))
   }
   for(let i=0;i<n;i++){
     const a=across[i]*limit[across[i]>=0?i:i+1]
     const b=down[i]*limit[down[i]>=0?i:i+cols]
     if(a){h[i]-=a;h[i+1]+=a}
     if(b){h[i]-=b;if(i+cols<n)h[i+cols]+=b}
     if(i<cols)h[i]=inlet[i]
     // Small tributaries and infiltration are unresolved by the survey.
     // Relax slowly to the local supply to keep short clips independent.
     else h[i]=Math.max(0,h[i]+dt*(inlet[i]-h[i])*.21)
   }
 }
 const east=field(),south=field(),air=field()
 for(let i=0;i<n;i++){
   east[i]=.5*(u[i]+(i%cols?u[i-1]:0))
   south[i]=.5*(v[i]+(i>=cols?v[i-cols]:v[i]))
   if(h[i]<.006||i<cols||i>=n-cols||!((i+1)%cols)||!(i%cols))continue
   const turn=Math.hypot(u[i-cols]-u[i+cols],v[i-1]-v[i+1])
   const squeeze=v[i-cols]-v[i]+u[i-1]-u[i]
   const fall=bed[i-cols]+h[i-cols]-bed[i+cols]-h[i+cols]
   // White crests form below a step or where two currents meet. Carry
   // trapped air downstream; it outlasts the rapid that made it.
   air[i]=Math.min(1,Math.max(0,turn*.27+squeeze*.48+fall*.33/dx-.13))
 }
 for(let pass=0;pass<6;pass++){
   for(let i=n-cols-1;i>=cols;i--){
     if(h[i]<.008||!((i+1)%cols)||!(i%cols))continue
     const x=Math.sign(east[i]),y=south[i]>.16?cols:0
     const p=Math.min(.85,Math.abs(east[i])/(.2+Math.abs(south[i])))
     const upstream=air[i-y]*(1-p)+air[i-y-x]*p
     air[i]=Math.max(air[i],upstream*.881)
   }
 }
 return {h,east,south,air}
}
