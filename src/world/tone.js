/** Colour of the day, for every world material. 1 is this morning. Whoever
 * changes the light sets stage.u.sunTint and stage.u.skyTint, or rewrites
 * these two functions. Nothing in the world paints sunlight any other way. */
import {Vector3} from 'three'
export function tones(stage){
 stage.u.sunTint||={value:new Vector3(1,1,1)}
 stage.u.skyTint||={value:new Vector3(1,1,1)}
 return stage.u
}
export const tone=`
 #ifndef WORLD_TONE
 #define WORLD_TONE
 uniform vec3 sunTint,skyTint;
 vec3 sunTone(){return vec3(1.212,.998,.744)*sunTint;}
 vec3 skyTone(float up){return mix(vec3(.334,.357,.393),vec3(.381,.506,.663),clamp(.38+.62*up,0.,1.))*skyTint;}
 #endif
`
