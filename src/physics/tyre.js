// One curve for every direction. x is slip measured in units of the slip at
// which the tyre gives most. It rises early, rounds the top slowly and falls
// gently: a slide announces itself and can be held.
const B=1.267,C=1.5,E=-1.28
export const grip=x=>{const b=B*x;return Math.sin(C*Math.atan(b-E*(b-Math.atan(b))))}
/** Slip at the top: lengthwise as a ratio, sideways as a tangent. */
export const PEAK={x:.10,front:.118,rear:.104}
/** Friction by what lies under the wheel, and what it costs to roll there. */
export const SURFACE={
 road:{mu:1.30,roll:.0115,soft:0,bump:0},
 gravel:{mu:.80,roll:.036,soft:.5,bump:.010},
 grass:{mu:.66,roll:.058,soft:.8,bump:.021},
 snow:{mu:.40,roll:.07,soft:.9,bump:.008},
 rock:{mu:.95,roll:.03,soft:.1,bump:.028},
 water:{mu:.55,roll:.15,soft:.8,bump:.01}
}
