import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',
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
