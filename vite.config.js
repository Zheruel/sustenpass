import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',
 plugins:[{name:'survey-pages',apply:'serve',configureServer(server){
   let pages
   server.middlewares.use(async(req,res,next)=>{
     const m=/^\/data\/page(\d{1,2})\.jpg$/.exec(req.url)
     if(!m)return next()
     try{
       pages??=import('./tools/survey-pages.mjs').then(m=>m.makePages())
       const image=await (await pages)(Number(m[1]))
       res.setHeader('Content-Type','image/jpeg');res.end(image)
     }catch(error){pages=null;next(error)}
   })
 }}],
 optimizeDeps:{entries:['index.html'],include:['three']},
 server:{
   watch:{ignored:['**/.tmp/**','**/.venv/**','**/raw/**','**/reports/**','**/tools/**','**/dist/**']},
   fs:{deny:['**/.tmp/**','**/.venv/**','**/raw/**','**/reports/**','**/.env','**/.env.*','**/*.{crt,pem}','**/.git/**']}
 },
 build:{
   target:'es2022',assetsInlineLimit:0,chunkSizeWarningLimit:960,
   modulePreload:false,
   rolldownOptions:{output:{format:'iife'}}
 }
})
