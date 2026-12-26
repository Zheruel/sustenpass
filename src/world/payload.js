// Change this directory when the on-disk encoding changes. Returning
// players may still have the original base64 scripts in their HTTP cache.
export const packDirectory='packs-v2'

// Seven bits per UTF-8 byte in a double-quoted classic script. Escape
// unsafe characters together with the next group into a two-byte scalar.
export const reserved=[0,10,13,34,92,60]
export function unpack(s){
 const out=new Uint8Array(s.length*7>>2)
 let k=0,bits=0,word=0
 for(let i=0;i<s.length;i++){
  const c=s.charCodeAt(i)
  if(c<128){word=word<<7|c;bits+=7}
  else{
   word=word<<7|(c>=896?c&127:reserved[(c>>7)-1]);bits+=7
   if(c<896){word=word<<7|c&127;bits+=7}
  }
  while(bits>=8){bits-=8;out[k++]=word>>bits}
 }
 return out.subarray(0,k)
}
