// Places where the vegetation is the picture, from the valley to above the trees.
const near=(name,at,side,up,turn,pitch,fov,mood)=>({name,at,from:[side,up],to:[turn,pitch],fov,mood,ground:true})
export const VIEWS=[
 near('gadmen',346,9,1.7,60,6,50),
 near('floor',1500,11,1.3,-60,-24,55),
 near('roots',2320,9,1.1,70,-14,55),
 near('birch',1880,-7,1.6,-35,6,45),
 near('wood',3700,-10,1.7,35,4,55),
 near('meadow',760,-9,1.2,-25,-12,55),
 near('fireweed',7430,8,1.3,40,-10,55),
 near('alp',11500,-9,1.0,30,-16,55),
 near('high',14000,9,1.0,-40,-16,55),
 {name:'stand',at:2600,chase:true},
 {name:'treeline',at:8600,from:[2,9],to:[-55,8],fov:58},
 {name:'slopes',at:10100,from:[0,30],to:[175,-4],fov:55}
]
