// Everything the car's geometry feeds, in order. Run after a change to
// src/coach, src/cabin or anything else that moves a point of the car.
// node tools/bake-car.mjs [rays per point=384]
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,statSync} from 'node:fs'
const rays=process.argv[2]||'384',solver='.tmp/exposure-solver',source='tools/visibility.cpp',quiet={...process.env,NODE_NO_WARNINGS:'1'}
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit',env:quiet})
mkdirSync('.tmp',{recursive:true})
if(!existsSync(solver)||statSync(solver).mtimeMs<statSync(source).mtimeMs)run('clang++','-O3','-std=c++20',source,'-o',solver)
run(process.execPath,'tools/bodyshell.mjs','--fast')
run(solver,'.tmp/car.dat','public/data/coach.bin',rays) // how much sky and road each point sees
for(const tool of ['coach','shade','far'])run(process.execPath,`tools/${tool}.mjs`) // packed car, its shadow, its far lists
