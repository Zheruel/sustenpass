import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {read,VK_FORMAT_BC1_RGB_UNORM_BLOCK} from 'ktx-parse'
import {pack,packLand,surfaceKTX} from '../pack-assets.mjs'
import {unpack} from '../../src/world/payload.js'
import {unpackLand} from '../../src/world/mesh-stream.js'

test('offline scripts round-trip all byte values, escapes and tail lengths',()=>{
 const bytes=Buffer.from(Array.from({length:512},(_,i)=>i))
 for(let i=0;i<=bytes.length;i++){
  const input=bytes.subarray(0,i),source=pack(input)
  assert.doesNotMatch(source,/[\r\n"\\<\0]/)
  const parsed=new Script('"'+source+'"').runInThisContext()
  assert.ok(input.equals(unpack(parsed)),String(i))
 }
})
for(const name of ['land0','land1'])test(name+' retains the exact survey and triangle order',async()=>{
 const raw=readFileSync('public/data/'+name+'.bin')
 const encoded=await packLand(raw)
 assert.ok(encoded.length<raw.length)
 assert.ok(raw.equals(Buffer.from(await unpackLand(new Uint8Array(encoded).buffer))))
})
test('KTX2 retains all BC1 blocks down to the last mip',()=>{
 const levels=Array.from({length:11},(_,i)=>new Uint8Array(Math.max(8,524288>>2*i)).fill(i))
 const file=read(surfaceKTX(levels))
 assert.equal(file.vkFormat,VK_FORMAT_BC1_RGB_UNORM_BLOCK)
 assert.equal(file.pixelWidth,1024)
 assert.deepEqual(file.levels.map(l=>l.levelData),levels)
})
