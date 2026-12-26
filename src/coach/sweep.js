// The glass is developed onto its centre chord. Positions in this drawing
// are (transverse, up the glass) in mm. The axes below are the projected
// centres of rotation, not the splined spindles under the bonnet.
export const blades=[
 {pin:[-551,74],centre:[-193,69],start:-.125,travel:1.518,length:525,spindle:-.853},
 {pin:[-108,-68],centre:[362,122],start:.253,travel:1.52,length:575,spindle:-.184}
]
export const tilt=.431,run=Math.sqrt(1-tilt*tilt)
export function bladeLine({pin:[x,y],centre:[a,b],start,travel},position){
 const angle=travel*position,c=Math.cos(angle),s=Math.sin(angle)
 return [x+c*(a-x)-s*(b-y),y+s*(a-x)+c*(b-y),Math.cos(angle+start),Math.sin(angle+start)]
}
