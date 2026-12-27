// A panel in its own shadow still receives light from the surrounding
// pavement. Trace the same solar ray just above the roof to exclude the
// car itself. The unshifted, per-pixel shadow remains on direct highlights.
export const vehicleLight=`
 uniform vec4 sideLight[8];
 // Directional irradiance at sill and window height on both shoulders.
 vec4 roadside(vec3 p,vec3 n){
   float h=smoothstep(.34,1.55,p.y-carPos.y);
   float right=.5+.5*dot(n.xz,vec2(-carFront.z,carFront.x))*driveSign;
   vec4 light=mix(mix(sideLight[0],sideLight[1],right),mix(sideLight[2],sideLight[3],right),h);
   float forward=dot(n.xz,carFront.xz)*driveSign;
   vec4 end=mix(mix(sideLight[4],sideLight[5],.5+.5*forward),mix(sideLight[6],sideLight[7],.5+.5*forward),h);
   light=mix(light,end,forward*forward);
   return light*(1.-shade)*(1.-smoothstep(5.,16.,abs(travelSide)));
 }
 float roadFill(vec3 p){
   vec3 sky=daylight(p);
   float lift=max(.06,(1.59-(p.y-carPos.y))/sun.y);
   vec3 q=(shadowProj*vec4(p+sun*lift,1.)).xyz*.5+.5;
   // Bounce light integrates a broader area than the key. Two rings
   // straddle the moving edge without a temporal filter or a frame of lag.
   float available=.55*visibility(shadowMapDay,q,.00015,vec2(.0054,.0031))
                  +.45*visibility(shadowMapDay,q,.00015,vec2(.0038,.0122));
   float edge=max(abs(q.x-.5),abs(q.y-.5));
   if(edge>.38){
     vec3 farPos=(ridgeProj*vec4(p,1.)).xyz*.5+.5;
     float farEdge=max(abs(farPos.x-.5),abs(farPos.y-.5));
     float distant=mix(visibility(ridgeMap,farPos,.0003,vec2(.001,.002)),1.,smoothstep(.335,.497,farEdge));
     available=mix(available,distant,smoothstep(.38,.477,edge));
   }
   float open=available*smoothstep(.16,.91,sky.g);
   float ambient=clamp(sky.b/.87,.58,1.);
   return mix(ambient*(.395+.605*open),1.,shade);
 }`
