/** One wind for grass, leaves, flags and smoke. */
export const wind=`
 // Gusts wander over the valley. x and y: push, z: strength from 0 to 1.
 vec3 breeze(vec2 p,float t){
  vec2 d=vec2(.86,.51);
  float a=fb((p-d*t*7.2)*.021),b=fb((p-d*t*10.5)*.083+a*2.);
  float g=smoothstep(.22,.86,a*.68+b*.42);
  float r=sin(dot(p,vec2(.61,.43))-t*3.1+b*5.);
  return vec3(d*(g*(.78+.22*r)+.1*r)+vec2(-d.y,d.x)*(b-.5)*.36,g);
 }`
