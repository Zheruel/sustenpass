// Compatibility adapter for film cameras. The arrival-time renderer is in engine.js.
export class Ear {
 constructor(audio){this.audio=audio;this.far=false}
 wire(){return !!this.audio.context}
 near(){this.far=false;this.audio.listener=null}
 update(at,dt,cut=false){
   if(!at)return this.near()
   this.audio.listener={...at,cut:cut||!this.far}
   this.far=true
 }
}
