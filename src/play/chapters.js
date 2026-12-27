import {SUMMIT} from '../route.js'

/** Gates sit where a bend already sets the speed, so arriving faster than
 * the last attempt is a skill and not a longer run-up. Names are place names
 * from swissNAMES3D at the station they are given to. */
const list=[
  ['Obermad','the meadows above the village',780],
  ['Jungholz','first hairpins, in the young wood',2130],
  ['Saageli','the bends at the old sawmill',3240],
  ['Wendenwasser','tunnels, and a hairpin over the stream',4240],
  ['In der Chlüs','the narrow part of the gorge',5130],
  ['Feldmoos','out of the trees, round the long hairpin',6030],
  ['Bärfeden','five tunnels along the cliff',7630],
  ['Steingletscher','flat out to the glacier hotel',9670],
  ['Himmelrank','the bend into the sky',11230],
  ['Stöölweng','fast, high, between snow walls',12430],
  ['Passhöhe','last hairpins to the summit',14520]
]
export const CHAPTERS=list.map(([name,about,a],i)=>({id:i,name,about,a,b:list[i+1]?.[2]??SUMMIT}))
const START=CHAPTERS[0].a
export const key=(i,dir)=>(dir>0?'u':'d')+i
export const gate=(c,dir)=>dir>0?c.a:c.b
export const finish=(c,dir)=>dir>0?c.b:c.a
export const chapterAt=s=>s<START||s>SUMMIT?null:CHAPTERS.find(c=>s>=c.a&&s<c.b)||null
/** The next gate the car will cross, or null past the last one. */
export function nextChapter(s,dir){
  if(dir>0)return CHAPTERS.find(c=>c.a>s)||null
  return [...CHAPTERS].reverse().find(c=>c.b<s)||null
}
/** Places worth stopping at. Stop there and look, and the name appears once. */
export const PLACES=[
  {id:'post',s:410,name:'Gadmen, the post office',text:'The yellow bus stops here in summer. So did you.'},
  {id:'polen',s:3004,name:'The Polish stone',text:'Interned soldiers helped to build this road. They left a plaque in 1940.'},
  {id:'saageli',s:3712,name:'Saageli',text:'The little sawmill, in the local dialect.'},
  {id:'wenden',s:4745,name:'Over the Wendenwasser',text:'The stream comes down from the Wenden glacier.'},
  {id:'feldmoos',s:7434,name:'Feldmoos',text:'The old mule road climbed here in twenty-two hairpins.'},
  {id:'stein',s:11020,name:'Steingletscher',text:'Around 1825 the glacier came so far down that the road had to move.'},
  {id:'himmelrank',s:12226,name:'Himmelrank',text:'The road seems to end in the sky. It turns instead.'},
  {id:'pass',s:16040,name:'Sustenpass, 2224 m',text:'Opened in 1945, built for cars from the first day.'},
  {id:'grenze',s:16264,name:'Bern and Uri',text:'The border runs through the middle of the tunnel.'}
]
