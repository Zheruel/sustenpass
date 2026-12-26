import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'

const port=+(process.env.STATIC_PORT||5185)
export const domain='http://127.0.0.1:'+port
export const nested='/archive/demo/swiss-west/'
export async function server(directory='dist'){
 const root=path.resolve(directory)
 const mime={'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.css':'text/css','.js':'text/javascript'}
 const web=createServer(async (req,res)=>{
  let url=decodeURIComponent(new URL(req.url,domain).pathname)
  if(url==='/embed'){
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end('<!doctype html><link rel="icon" href="data:,"><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style><iframe src="'+nested+'" sandbox="allow-scripts"></iframe>')
    return
  }
  if(url.startsWith(nested))url=url.slice(nested.length)
  if(url.startsWith('/'))url=url.slice(1)
  if(!url)url='index.html'
  const file=path.resolve(root,url)
  try {
    if(!file.startsWith(root+path.sep))throw Error()
    const content=await readFile(file)
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'})
    res.end(content)
  }catch{res.writeHead(404);res.end('Missing')}
 })
 await new Promise((resolve,reject)=>web.on('error',reject).listen(port,'127.0.0.1',resolve))
 return web
}
if(process.argv[1]?.endsWith('static.mjs'))await server()

