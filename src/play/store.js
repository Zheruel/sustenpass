/** Local memory. Everything works without it, it just forgets when the page closes. */
const PREFIX='susten.1.'
let disk=null
try{
  const s=globalThis.localStorage
  s.setItem(PREFIX+'?','1');s.removeItem(PREFIX+'?');disk=s
}catch{}
const memory=new Map()
export const store={
  get saved(){return !!disk},
  get(name,fallback=null){
    let text=memory.get(name)
    if(text===undefined)try{text=disk?.getItem(PREFIX+name)??undefined}catch{}
    if(text===undefined||text===null)return fallback
    try{return JSON.parse(text)}catch{return fallback}
  },
  set(name,value){
    const text=JSON.stringify(value)
    memory.set(name,text)
    if(disk)try{disk.setItem(PREFIX+name,text)}catch{}
  },
  clear(){
    memory.clear()
    if(disk)try{for(const k of Object.keys(disk))if(k.startsWith(PREFIX))disk.removeItem(k)}catch{}
  }
}
