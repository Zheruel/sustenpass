import {store} from './store.js'

/** Everything in here is simply there to be chosen. The car is blue until
 * the player says otherwise. */
export const SHARK='#1b67c9'
const of=rows=>rows.map(([name,value,hex=value])=>({name,value,hex}))
export const CHOICES={
  paint:of([['Shark blue',SHARK],['Firn','#f3f6f8'],['Silver thistle','#b9c2c8'],['Coal','#23262b'],['Alpine red','#c2121f'],['Lava','#ff5a14'],['Postauto yellow','#ffc400'],['Moss','#3f8f3a'],['Glacier','#8fe3f0'],['Enzian','#3b2bd6']]),
  rims:of([['Dark',null,'#2b2e35'],['Silver','#f2f4f5'],['Gold','#d9a93f'],['Bronze','#8a5a3a']]),
  plate:of([['BE · 911 992',null],['SUSTEN','SUSTEN'],['ALPINE','ALPINE'],['FOEHN','FOEHN']]),
  light:of([['Daylight','morning'],['Morning mist','mist'],['Golden hour','golden']])
}
const NEW=()=>({paint:SHARK,rims:null,plate:null,light:'morning'})
export class Garage{
  constructor(){
    // Whoever has chosen a colour in an older version keeps it.
    const old=store.get('career'),w=old?.wear?.own?old.wear:{}
    Object.assign(this,NEW(),store.get('garage',{paint:w.paint||SHARK,rims:w.rims||null,plate:w.plate||null}))
    // Keep the car and progress when an older save names retired weather.
    if(!CHOICES.light.some(o=>o.value===this.light))this.light='morning'
  }
  put(kind,value){this[kind]=value;const {paint,rims,plate,light}=this;store.set('garage',{paint,rims,plate,light})}
  clear(){Object.assign(this,NEW())}
}
